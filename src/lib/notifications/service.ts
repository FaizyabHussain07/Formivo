import "server-only";

import { withoutContext } from "@/lib/db/tenant";
import { sendEmail } from "@/lib/email/resend";
import { getPublicEnv } from "@/lib/env/public";

import { submissionNotificationEmail } from "./email-template";

/**
 * Fans a saved submission out to the people allowed to see it.
 *
 * The database function decides the recipients from the form, the workspace and the
 * live client grants, so the caller cannot choose them. It also writes the in-app
 * notification and one email job per recipient, both deduplicated, so a retry
 * cannot create a second notice.
 *
 * Failures are swallowed on purpose: a notification must never make the public
 * endpoint fail after the submission was already saved.
 */
export async function enqueueSubmissionNotifications(submissionId: string): Promise<number> {
  try {
    return await withoutContext(async (client) => {
      const { rows } = await client.query<{ count: number }>(
        "select public.create_submission_notifications($1) as count",
        [submissionId],
      );
      return Number(rows[0]?.count ?? 0);
    });
  } catch (error) {
    console.error(
      "[formivo] could not enqueue submission notifications:",
      error instanceof Error ? error.message : "unknown error",
    );
    return 0;
  }
}

type EmailJob = {
  id: string;
  kind: string;
  payload: { notificationId?: string; userId?: string; submissionId?: string; formId?: string };
  attempts: number;
};

type EmailContext = {
  email: string;
  name: string;
  formName: string | null;
  createdAt: string | null;
  href: string | null;
  title: string | null;
  summary: string;
  suppressed: boolean;
  emailEnabled: boolean;
};

export type JobRunResult = { claimed: number; sent: number; skipped: number; failed: number };

/**
 * Sends the notification emails that are due. Called by the cron route, never by a
 * page. Jobs are claimed with a database lock, so two cron runs cannot send the same
 * email twice, and a crash leaves the job for the next run.
 */
export async function processEmailJobs(limit = 20): Promise<JobRunResult> {
  const jobs = await withoutContext(async (client) => {
    const { rows } = await client.query<EmailJob>("select * from public.claim_email_jobs($1)", [
      limit,
    ]);
    return rows;
  });

  const result: JobRunResult = { claimed: jobs.length, sent: 0, skipped: 0, failed: 0 };
  if (jobs.length === 0) return result;

  const appUrl = getPublicEnv().NEXT_PUBLIC_APP_URL;

  for (const job of jobs) {
    try {
      if (job.kind !== "submission_email" || !job.payload.notificationId) {
        await completeJob(job.id, true);
        result.skipped += 1;
        continue;
      }

      const context = await notificationContext(job.payload.notificationId);
      if (!context || !context.email || !context.emailEnabled || context.suppressed) {
        await completeJob(job.id, true);
        result.skipped += 1;
        continue;
      }

      const email = submissionNotificationEmail({
        recipientName: context.name || context.email.split("@")[0] || "there",
        formName: context.formName ?? "Your form",
        createdAt: context.createdAt ? new Date(context.createdAt) : new Date(),
        fieldSummary: context.summary,
        href: new URL(context.href ?? "/submissions", appUrl).toString(),
        appUrl,
        reason: context.href?.startsWith("/client") ? "client" : "owner",
      });

      const delivery = await sendEmail({ to: context.email, ...email });
      if (!delivery.sent) {
        // A provider cap is temporary; keep the job for the next run.
        await completeJob(job.id, false, delivery.reason);
        result.failed += 1;
        continue;
      }

      await logEmail({
        recipient: context.email,
        providerId: delivery.id,
        dedupeKey: `notification:${job.payload.notificationId}`,
        status: "sent",
      });
      await completeJob(job.id, true);
      result.sent += 1;
    } catch (error) {
      await completeJob(job.id, false, error instanceof Error ? error.message : "unknown error");
      result.failed += 1;
    }
  }

  return result;
}

async function notificationContext(notificationId: string): Promise<EmailContext | null> {
  return withoutContext(async (client) => {
    const { rows } = await client.query<{ context: EmailContext | null }>(
      "select public.notification_email_context($1) as context",
      [notificationId],
    );
    return rows[0]?.context ?? null;
  });
}

async function completeJob(id: string, ok: boolean, error?: string): Promise<void> {
  await withoutContext(async (client) => {
    await client.query("select public.complete_email_job($1, $2, $3)", [id, ok, error ?? null]);
  });
}

async function logEmail(input: {
  recipient: string;
  providerId: string | null;
  dedupeKey: string;
  status: "sent" | "failed";
}): Promise<void> {
  await withoutContext(async (client) => {
    await client.query(
      `insert into public.email_log (kind, recipient, provider_id, status, dedupe_key)
       values ('notification', $1, $2, $3, $4)
       on conflict (dedupe_key) do nothing`,
      [input.recipient, input.providerId, input.status, input.dedupeKey],
    );
  }).catch(() => undefined);
}
