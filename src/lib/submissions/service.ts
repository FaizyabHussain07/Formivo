import "server-only";

import { AppError, mapDatabaseError } from "@/lib/errors";
import { withoutContext } from "@/lib/db/tenant";
import { isOriginAllowed } from "@/lib/forms/origins";
import { planFor } from "@/lib/billing/plans";
import { enqueueSubmissionNotifications } from "@/lib/notifications/service";
import { hashRequestBody } from "@/lib/security/tokens";

import { parseSubmissionPayload } from "./validation";

type IntakePolicy = {
  form_id: string;
  workspace_id: string;
  form_name: string;
  status: string;
  allowed_origins: string[];
  notification_email: string | null;
  plan_key: string;
  plan_status: string;
  period_start: string | null;
  period_end: string | null;
};

const ENTITLED_STATUSES = new Set(["active", "on_trial", "past_due", "cancelled"]);

/** The form's intake policy. Public data only: no submissions, no other forms. */
export async function getFormIntakePolicy(formId: string): Promise<IntakePolicy | null> {
  const policy = await withoutContext(async (client) => {
    const { rows } = await client.query<{ policy: IntakePolicy | null }>(
      "select public.get_form_intake_policy($1) as policy",
      [formId],
    );
    return rows[0]?.policy ?? null;
  });
  return policy;
}

export type FormOriginPolicy = { allowedOrigins: string[]; status: string };

/** Origin policy for CORS/preflight, without running the submission pipeline. */
export async function getFormOriginPolicy(formId: string): Promise<FormOriginPolicy | null> {
  const policy = await getFormIntakePolicy(formId);
  if (!policy) return null;
  return { allowedOrigins: policy.allowed_origins ?? [], status: policy.status };
}

async function enforceRateLimit(bucket: string, limit: number, label: string): Promise<void> {
  const windowStart = new Date(Math.floor(Date.now() / 60_000) * 60_000).toISOString();
  try {
    await withoutContext(async (client) => {
      await client.query("select public.consume_rate_limit($1, $2, $3)", [
        bucket,
        windowStart,
        limit,
      ]);
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes("RATE_LIMITED")) {
      // Operational signal only. No IPs, payloads or personal data.
      console.warn(`[formivo] rate limit reached (${label})`);
      throw new AppError("RATE_LIMITED");
    }
    throw error;
  }
}

type IdempotencyClaim = { kind: "claimed" } | { kind: "replay"; submissionId: string };

async function claimIdempotency(
  formId: string,
  key: string,
  requestHash: string,
): Promise<IdempotencyClaim> {
  const normalizedKey = key.trim().slice(0, 255);
  const result = await withoutContext(async (client) => {
    const { rows } = await client.query<{ result: { status: string; submission_id?: string } }>(
      "select public.claim_idempotency($1, $2, $3) as result",
      [formId, normalizedKey, requestHash],
    );
    return rows[0]?.result;
  });

  if (result?.status === "replay" && result.submission_id) {
    return { kind: "replay", submissionId: result.submission_id };
  }
  if (result?.status === "claimed") return { kind: "claimed" };
  throw new AppError(
    "IDEMPOTENCY_CONFLICT",
    "A request with this key is still processing or used a different body.",
  );
}

type IngestInput = {
  formId: string;
  payload: unknown;
  sourceOrigin?: string | null;
  requestOrigin?: string | null;
  idempotencyKey?: string | null;
  clientIp?: string | null;
  internal?: boolean;
};

export type IngestResult = {
  submissionId: string;
  replayed: boolean;
  usageCount: number;
  usageLimit: number;
};

/**
 * The single submission pipeline used by the public endpoint and the dashboard's
 * test action. Security comes from the form lifecycle, origin policy, rate limits,
 * the plan quota and the definer function. There is no secret or token in the flow.
 */
export async function ingestSubmission(input: IngestInput): Promise<IngestResult> {
  const policy = await getFormIntakePolicy(input.formId);
  if (!policy) throw new AppError("FORM_NOT_FOUND");
  if (policy.status !== "active") throw new AppError("FORM_INACTIVE");

  if (!input.internal) {
    if (!isOriginAllowed(input.requestOrigin ?? null, policy.allowed_origins ?? [])) {
      throw new AppError(
        "FORBIDDEN",
        "This website is not allowed to submit to this form. Ask the form owner to allow its origin.",
      );
    }

    // Distributed fixed-window limits: per form, per IP, and per form+IP.
    await enforceRateLimit(`submission:form:${policy.form_id}`, 120, "form");
    if (input.clientIp) {
      await enforceRateLimit(`submission:ip:${input.clientIp}`, 60, "ip");
      await enforceRateLimit(
        `submission:form-ip:${policy.form_id}:${input.clientIp}`,
        30,
        "form-ip",
      );
    }
  }

  const payload = parseSubmissionPayload(input.payload);
  const requestHash = hashRequestBody({ data: payload.data, metadata: payload.metadata });

  const entitled = ENTITLED_STATUSES.has(policy.plan_status ?? "active");
  const plan = planFor(entitled ? policy.plan_key : "free");
  const maxSubmissions = plan.monthlyLeads;

  const window = {
    start: policy.period_start ?? currentMonthStart(),
    end: policy.period_end ?? currentMonthEnd(),
  };

  const idempotencyKey = input.idempotencyKey?.trim();
  let claim: IdempotencyClaim | null = null;
  if (idempotencyKey) {
    claim = await claimIdempotency(policy.form_id, idempotencyKey, requestHash);
    if (claim.kind === "replay") {
      return {
        submissionId: claim.submissionId,
        replayed: true,
        usageCount: 0,
        usageLimit: maxSubmissions,
      };
    }
  }

  try {
    const result = await withoutContext(async (client) => {
      const { rows } = await client.query<{
        result: { submission_id?: string; usage_count?: number; usage_limit?: number } | null;
      }>("select public.record_submission($1, $2, $3, $4, $5, $6, $7, $8) as result", [
        policy.form_id,
        window.start,
        window.end,
        maxSubmissions,
        JSON.stringify(payload.data),
        input.sourceOrigin ?? null,
        JSON.stringify(payload.metadata),
        searchTextFor(payload.data),
      ]);
      return rows[0]?.result ?? null;
    });

    const submissionId = result?.submission_id;
    if (!submissionId) throw new AppError("INTERNAL_ERROR");

    if (idempotencyKey) {
      await withoutContext(async (client) => {
        await client.query("select public.complete_idempotency($1, $2, $3)", [
          policy.form_id,
          idempotencyKey.trim().slice(0, 255),
          submissionId,
        ]);
      });
    }

    // Best effort, after the submission is committed. A notification failure must
    // never turn a saved submission into an error for the client website.
    await enqueueSubmissionNotifications(submissionId);

    return {
      submissionId,
      replayed: false,
      usageCount: result?.usage_count ?? 0,
      usageLimit: result?.usage_limit ?? maxSubmissions,
    };
  } catch (error) {
    if (idempotencyKey) {
      await withoutContext(async (client) => {
        await client.query("select public.release_idempotency($1, $2)", [
          policy.form_id,
          idempotencyKey.trim().slice(0, 255),
        ]);
      }).catch(() => undefined);
    }
    if (error instanceof AppError) throw error;
    throw mapDatabaseError(error instanceof Error ? error.message : "INTERNAL_ERROR");
  }
}

function currentMonthStart(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

function currentMonthEnd(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString();
}

/** Lowercased values of the submitted fields, for trigram search. Never returned raw. */
function searchTextFor(data: Record<string, unknown>): string {
  const parts: string[] = [];
  for (const value of Object.values(data)) {
    if (typeof value === "string") parts.push(value);
    else if (typeof value === "number" || typeof value === "boolean") parts.push(String(value));
  }
  return parts.join(" ").toLowerCase().slice(0, 4000);
}
