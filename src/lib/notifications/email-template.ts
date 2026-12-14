import { escapeHtml } from "@/lib/email/resend";

/**
 * Transactional "new submission" email.
 *
 * The recipient is always addressed by their own name, and the email explains why
 * they got it: owner, workspace member or a client with access to this form.
 * No data from another form and no other recipient address is ever included.
 */
export function submissionNotificationEmail(input: {
  recipientName: string;
  formName: string;
  createdAt: Date;
  fieldSummary: string;
  href: string;
  appUrl: string;
  reason: "owner" | "member" | "client";
}): { subject: string; html: string; text: string } {
  const reasonLine =
    input.reason === "client"
      ? "You receive this because this form is shared with you and you turned on email notifications."
      : input.reason === "member"
        ? "You receive this because you are a member of this workspace and you turned on email notifications."
        : "You receive this because you own this form and you turned on email notifications.";

  const when = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(input.createdAt);

  const subject = `New submission for ${input.formName}`;

  const text = [
    `Hi ${input.recipientName},`,
    "",
    `${input.formName} received a new submission.`,
    "",
    `When: ${when} UTC`,
    `Fields: ${input.fieldSummary}`,
    "",
    `Open it: ${input.href}`,
    "",
    reasonLine,
    "Change this in your notification settings: " + input.appUrl + "/settings",
    "",
    `Formivo: ${input.appUrl}`,
  ].join("\n");

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f8fafc;font-family:Inter,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <div style="max-width:560px;margin:0 auto;padding:32px 16px;">
      <div style="font-size:16px;font-weight:700;letter-spacing:-0.01em;color:#0f766e;padding-bottom:20px;">Formivo</div>
      <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:28px;">
        <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;">New submission</h1>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">
          Hi ${escapeHtml(input.recipientName)}, <strong style="color:#0f172a;">${escapeHtml(input.formName)}</strong>
          received a new submission.
        </p>
        <table role="presentation" style="width:100%;border-collapse:collapse;font-size:13px;color:#475569;">
          <tr>
            <td style="padding:6px 0;width:90px;color:#64748b;">When</td>
            <td style="padding:6px 0;color:#0f172a;">${escapeHtml(when)} UTC</td>
          </tr>
          <tr>
            <td style="padding:6px 0;color:#64748b;">Fields</td>
            <td style="padding:6px 0;color:#0f172a;">${escapeHtml(input.fieldSummary)}</td>
          </tr>
        </table>
        <p style="margin:24px 0 0;">
          <a href="${escapeHtml(input.href)}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 20px;border-radius:8px;">
            Open submission
          </a>
        </p>
      </div>
      <p style="margin:20px 4px 0;font-size:12px;line-height:1.6;color:#64748b;">
        ${escapeHtml(reasonLine)}
        <a href="${escapeHtml(input.appUrl)}/settings" style="color:#0f766e;">Notification settings</a>
      </p>
    </div>
  </body>
</html>`;

  return { subject, html, text };
}
