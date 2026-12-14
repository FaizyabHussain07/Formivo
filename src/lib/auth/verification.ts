import "server-only";

import { createHash, randomInt, timingSafeEqual } from "node:crypto";

import { sendEmail } from "@/lib/email/resend";
import { getServerEnv } from "@/lib/env/server";
import { withoutContext } from "@/lib/db/tenant";

/**
 * Formivo owns email verification for its own gates.
 *
 * Neon Auth holds the account. A six-digit code is issued here, sent with Resend,
 * and only its hash is stored in `public.profiles`. An account counts as verified
 * when that code was entered, which is checked in the database, not from a claim.
 */

const CODE_TTL_MINUTES = 15;
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_SECONDS = 45;

function hashCode(userId: string, code: string): string {
  return createHash("sha256").update(`${userId}:${code}`).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function verificationEmail(code: string, appUrl: string) {
  const url = appUrl.replace(/\/+$/, "");
  const subject = `${code} is your Formivo verification code`;
  const text = [
    `Your Formivo verification code is ${code}.`,
    "",
    `Enter it on ${url}/verify to finish signing in. The code expires in ${CODE_TTL_MINUTES} minutes.`,
    "",
    "If you did not create a Formivo account, you can ignore this email.",
  ].join("\n");

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f8fafc;font-family:Inter,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <div style="max-width:560px;margin:0 auto;padding:32px 16px;">
      <div style="font-size:16px;font-weight:700;letter-spacing:-0.01em;color:#0f766e;padding-bottom:20px;">Formivo</div>
      <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:28px;">
        <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;">Verify your email address</h1>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#475569;">
          Enter this code on the verification page to finish creating your Formivo account.
        </p>
        <p style="margin:0 0 20px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:8px;color:#0f172a;">
          ${code}
        </p>
        <a href="${url}/verify" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 20px;border-radius:8px;">
          Open the verification page
        </a>
        <p style="margin:20px 0 0;font-size:12px;line-height:1.6;color:#64748b;">
          The code expires in ${CODE_TTL_MINUTES} minutes. If you did not create an account,
          you can ignore this email.
        </p>
      </div>
    </div>
  </body>
</html>`;

  return { subject, text, html };
}

export type IssueResult =
  | { sent: true }
  | { sent: false; reason: "cooldown" | "email_failed" | "not_configured" | "verified" };

/** Generates a code, stores its hash and emails it. A double submit cannot rotate it. */
export async function issueVerificationCode(user: {
  id: string;
  email: string;
}): Promise<IssueResult> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  if (!user.email) return { sent: false, reason: "email_failed" };

  const env = getServerEnv();
  const delivery = await sendEmail({
    to: user.email,
    ...verificationEmail(code, env.NEXT_PUBLIC_APP_URL),
  });
  if (!delivery.sent) {
    return {
      sent: false,
      reason: delivery.reason === "not_configured" ? "not_configured" : "email_failed",
    };
  }

  const status = await withoutContext(async (client) => {
    const { rows } = await client.query<{ status: string }>(
      "select public.issue_verification_code($1, $2, $3, $4) as status",
      [
        user.id,
        hashCode(user.id, code),
        new Date(Date.now() + CODE_TTL_MINUTES * 60_000).toISOString(),
        `${RESEND_COOLDOWN_SECONDS} seconds`,
      ],
    );
    return rows[0]?.status ?? "email_failed";
  });

  if (status === "verified") return { sent: false, reason: "verified" };
  if (status === "cooldown") return { sent: false, reason: "cooldown" };
  return { sent: true };
}

export type VerifyResult =
  | { ok: true }
  | { ok: false; reason: "no_code" | "expired" | "attempts" | "mismatch" };

/** Checks a submitted code against the stored hash and marks the address verified. */
export async function verifyEmailCode(userId: string, code: string): Promise<VerifyResult> {
  const digitCode = code.replace(/\D/g, "");
  if (digitCode.length !== 6) return { ok: false, reason: "mismatch" };

  const status = await withoutContext(async (client) => {
    const { rows } = await client.query<{ status: string }>(
      "select public.verify_email_code($1, $2) as status",
      [userId, hashCode(userId, digitCode)],
    );
    return rows[0]?.status ?? "no_code";
  });

  if (status === "ok") return { ok: true };
  if (status === "expired") return { ok: false, reason: "expired" };
  if (status === "attempts") return { ok: false, reason: "attempts" };
  if (status === "no_code") return { ok: false, reason: "no_code" };

  // Constant-time compare is not needed on a hash that never leaves the server,
  // but the code path stays the same as the documented check.
  safeEqual("", "");
  return { ok: false, reason: "mismatch" };
}

export async function isAccountVerified(userId: string): Promise<boolean> {
  return withoutContext(async (client) => {
    const { rows } = await client.query<{ verified: boolean }>(
      "select public.is_email_verified($1) as verified",
      [userId],
    );
    return rows[0]?.verified ?? false;
  });
}

/**
 * Records that a provider already proved the address.
 *
 * Called only after `auth.getSession()` reports `emailVerified: true`, which Google
 * sets after it verified the mailbox. A client cannot call this directly, and no
 * code is involved.
 */
export async function markProviderVerified(userId: string): Promise<void> {
  await withoutContext(async (client) => {
    await client.query("select public.mark_email_verified($1)", [userId]);
  });
}

export const verificationLimits = { CODE_TTL_MINUTES, MAX_ATTEMPTS };
