import "server-only";

import { z } from "zod";

import { requireUserId } from "@/lib/auth/session";
import { assertCanCreateForm } from "@/lib/billing/entitlements";
import { assertCanActivateForm } from "@/lib/billing/form-limit";
import { withTenant } from "@/lib/db/tenant";
import { AppError } from "@/lib/errors";

import { normalizeOrigin } from "./origins";

export { isOriginAllowed, normalizeOrigin, parseAllowedOrigins } from "./origins";

export const formInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Give the form a name.")
    .max(120, "Keep the name under 120 characters."),
  description: z
    .string()
    .trim()
    .max(2000, "Keep the description under 2,000 characters.")
    .optional()
    .transform((value) => value || null),
  notificationEmail: z
    .union([z.literal(""), z.email("Enter a valid email address.")])
    .optional()
    .transform((value) => value || null),
});

export type FormRecord = {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  status: string;
  notificationEmail: string | null;
  allowedOrigins: string[];
  createdAt: string;
  updatedAt: string;
};

type FormRow = {
  id: string;
  workspace_id: string;
  name: string;
  description: string | null;
  status: string;
  notification_email: string | null;
  allowed_origins: string[];
  created_at: string;
  updated_at: string;
};

function toFormRecord(row: FormRow): FormRecord {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    description: row.description,
    status: row.status,
    notificationEmail: row.notification_email,
    allowedOrigins: row.allowed_origins ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const FORM_COLUMNS =
  "id, workspace_id, name, description, status, notification_email, allowed_origins, created_at, updated_at";

function invalid(error: z.ZodError): AppError {
  return new AppError(
    "VALIDATION_ERROR",
    "Please check the form details.",
    Object.fromEntries(
      error.issues.map((issue) => [String(issue.path[0] ?? "form"), issue.message]),
    ),
  );
}

export async function createForm(input: {
  workspaceId: string;
  userId: string;
  values: unknown;
}): Promise<{ formId: string }> {
  const parsed = formInputSchema.safeParse(input.values);
  if (!parsed.success) throw invalid(parsed.error);

  await assertCanCreateForm(input.workspaceId);

  return withTenant(input.userId, async (client) => {
    const { rows } = await client.query<{ id: string }>(
      `insert into public.forms (workspace_id, name, description, notification_email)
       values ($1, $2, $3, $4) returning id`,
      [input.workspaceId, parsed.data.name, parsed.data.description, parsed.data.notificationEmail],
    );
    const formId = rows[0]?.id;
    if (!formId) throw new AppError("INTERNAL_ERROR");

    await client.query(
      `insert into public.audit_logs (actor_user_id, workspace_id, action, target_type, target_id, metadata)
       values ($1, $2, 'form.created', 'form', $3, $4::jsonb)`,
      [input.userId, input.workspaceId, formId, JSON.stringify({ name: parsed.data.name })],
    );

    return { formId };
  });
}

export async function getOwnedForm(formId: string, workspaceId: string): Promise<FormRecord> {
  const userId = await requireUserId();
  const rows = await withTenant(userId, async (client) => {
    const { rows } = await client.query<FormRow>(
      `select ${FORM_COLUMNS} from public.forms where id = $1 and workspace_id = $2`,
      [formId, workspaceId],
    );
    return rows;
  });
  if (!rows[0]) throw new AppError("FORM_NOT_FOUND");
  return toFormRecord(rows[0]);
}

export async function listForms(workspaceId: string): Promise<FormRecord[]> {
  const userId = await requireUserId();
  const rows = await withTenant(userId, async (client) => {
    const { rows } = await client.query<FormRow>(
      `select ${FORM_COLUMNS} from public.forms where workspace_id = $1 order by created_at desc`,
      [workspaceId],
    );
    return rows;
  });
  return rows.map(toFormRecord);
}

/** Workspace for a form the caller has already been authorized to read. */
export async function getFormWorkspaceId(formId: string): Promise<string> {
  const userId = await requireUserId();
  const rows = await withTenant(userId, async (client) => {
    const { rows } = await client.query<{ workspace_id: string }>(
      "select workspace_id from public.forms where id = $1",
      [formId],
    );
    return rows;
  });
  if (!rows[0]) throw new AppError("FORM_NOT_FOUND");
  return rows[0].workspace_id;
}

export async function updateForm(input: {
  formId: string;
  workspaceId: string;
  userId: string;
  name: string;
  description?: string | null;
  notificationEmail?: string | null;
}): Promise<void> {
  const parsed = formInputSchema.safeParse({
    name: input.name,
    description: input.description ?? "",
    notificationEmail: input.notificationEmail ?? "",
  });
  if (!parsed.success) throw invalid(parsed.error);

  await getOwnedForm(input.formId, input.workspaceId);

  await withTenant(input.userId, async (client) => {
    await client.query(
      `update public.forms
          set name = $1, description = $2, notification_email = $3, updated_at = now()
        where id = $4 and workspace_id = $5`,
      [
        parsed.data.name,
        parsed.data.description,
        parsed.data.notificationEmail,
        input.formId,
        input.workspaceId,
      ],
    );
    await client.query(
      `insert into public.audit_logs (actor_user_id, workspace_id, action, target_type, target_id)
       values ($1, $2, 'form.updated', 'form', $3)`,
      [input.userId, input.workspaceId, input.formId],
    );
  });
}

/** Saves the optional browser-origin allow-list (empty array = any origin). */
export async function updateFormAllowedOrigins(input: {
  formId: string;
  workspaceId: string;
  userId: string;
  origins: string[];
}): Promise<string[]> {
  await getOwnedForm(input.formId, input.workspaceId);

  const normalized: string[] = [];
  for (const value of input.origins) {
    const origin = normalizeOrigin(value);
    if (!origin) {
      throw new AppError("VALIDATION_ERROR", `“${value}” is not a valid https origin.`, {
        allowedOrigins: `Use an origin such as https://example.com (http is only allowed for localhost).`,
      });
    }
    if (!normalized.includes(origin)) normalized.push(origin);
  }
  if (normalized.length > 20) {
    throw new AppError("VALIDATION_ERROR", "Add at most 20 allowed origins.");
  }

  await withTenant(input.userId, async (client) => {
    await client.query(
      "update public.forms set allowed_origins = $1, updated_at = now() where id = $2 and workspace_id = $3",
      [normalized, input.formId, input.workspaceId],
    );
    await client.query(
      `insert into public.audit_logs (actor_user_id, workspace_id, action, target_type, target_id, metadata)
       values ($1, $2, 'form.origins_updated', 'form', $3, $4::jsonb)`,
      [
        input.userId,
        input.workspaceId,
        input.formId,
        JSON.stringify({ count: normalized.length }),
      ],
    );
  });

  return normalized;
}

export async function setFormStatus(input: {
  formId: string;
  workspaceId: string;
  userId: string;
  status: "active" | "paused";
}): Promise<void> {
  await getOwnedForm(input.formId, input.workspaceId);
  if (input.status === "active") {
    await assertCanActivateForm(input.workspaceId, input.formId);
  }

  await withTenant(input.userId, async (client) => {
    await client.query(
      "update public.forms set status = $1, updated_at = now() where id = $2 and workspace_id = $3",
      [input.status, input.formId, input.workspaceId],
    );
    await client.query(
      `insert into public.audit_logs (actor_user_id, workspace_id, action, target_type, target_id)
       values ($1, $2, $3, 'form', $4)`,
      [
        input.userId,
        input.workspaceId,
        input.status === "active" ? "form.resumed" : "form.paused",
        input.formId,
      ],
    );
  });
}

export type FormWithCounts = FormRecord & { submissionCount: number; newCount: number };

export async function listFormsWithCounts(workspaceId: string): Promise<FormWithCounts[]> {
  const forms = await listForms(workspaceId);
  if (forms.length === 0) return [];

  const userId = await requireUserId();
  const counts = await withTenant(userId, async (client) => {
    const { rows } = await client.query<{ form_id: string; total: string; fresh: string }>(
      `select form_id,
              count(*)::text as total,
              count(*) filter (where status = 'new')::text as fresh
         from public.submissions
        where form_id = any($1::uuid[])
        group by form_id`,
      [forms.map((form) => form.id)],
    );
    return rows;
  });

  const byForm = new Map(
    counts.map((row) => [row.form_id, { total: Number(row.total), fresh: Number(row.fresh) }]),
  );

  return forms.map((form) => ({
    ...form,
    submissionCount: byForm.get(form.id)?.total ?? 0,
    newCount: byForm.get(form.id)?.fresh ?? 0,
  }));
}

/** The single public endpoint for a form. No secret or key is involved. */
export function formSubmissionEndpoint(appUrl: string, formId: string): string {
  return `${appUrl.replace(/\/+$/, "")}/api/f/${formId}`;
}
