"use server";

import { redirect } from "next/navigation";

import { queueAnalyticsEvent } from "@/lib/analytics/intent";
import { resolvePostAuthPath } from "@/lib/auth/landing";
import { getSessionIdentity } from "@/lib/auth/session";
import { issueVerificationCode, verifyEmailCode } from "@/lib/auth/verification";
import { ensureAccountForSession } from "@/lib/auth/viewer";
import { errorMessage } from "@/lib/errors";

export type VerifyState = {
  error?: string;
  notice?: string;
  /** Seconds until another code may be requested. */
  cooldown?: number;
};

const COOLDOWN_SECONDS = 60;

function readString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function safeNext(value: string): string {
  return value.startsWith("/") && !value.startsWith("//") ? value : "/dashboard";
}

function verifyError(reason: "no_code" | "expired" | "attempts" | "mismatch"): string {
  switch (reason) {
    case "expired":
      return "That code has expired. Request a new one and use the newest email.";
    case "attempts":
      return "Too many incorrect attempts. Request a new code to continue.";
    case "no_code":
      return "There is no code waiting for this account. Request a new one.";
    default:
      return "That code is not correct. Check the six digits in your inbox and try again.";
  }
}

/**
 * The account already has a session: Neon Auth signs the user in at sign-up, and our
 * own gate holds them on this page until the code is entered. No second login step.
 */
export async function verifyEmailOtpAction(
  _prev: VerifyState,
  formData: FormData,
): Promise<VerifyState> {
  const code = readString(formData, "token").replace(/\s+/g, "");
  const next = safeNext(readString(formData, "next") || "/dashboard");

  if (!/^\d{6}$/.test(code)) return { error: "Enter the six-digit code from the email." };

  const identity = await getSessionIdentity();
  if (!identity) {
    return {
      error: "Your session ended. Sign in again, then enter the code.",
    };
  }

  let result: Awaited<ReturnType<typeof verifyEmailCode>>;
  try {
    result = await verifyEmailCode(identity.id, code);
  } catch (verificationError) {
    return { error: errorMessage(verificationError) };
  }
  if (!result.ok) return { error: verifyError(result.reason) };

  let destination: string;
  try {
    await ensureAccountForSession(identity, next);
    await queueAnalyticsEvent("email_verified", "sign_up");
    destination = await resolvePostAuthPath(identity.id, next);
  } catch (setupError) {
    return { error: errorMessage(setupError) };
  }

  redirect(destination);
}

export async function resendVerificationAction(
  _prev: VerifyState,
  _formData: FormData,
): Promise<VerifyState> {
  const identity = await getSessionIdentity();
  if (!identity) {
    return {
      error: "Your session ended. Sign in again, then request a new code.",
      cooldown: 15,
    };
  }

  const issued = await issueVerificationCode({ id: identity.id, email: identity.email });
  if (!issued.sent) {
    if (issued.reason === "cooldown") {
      return {
        error: "A code was sent moments ago. Wait a few seconds before requesting another.",
        cooldown: 15,
      };
    }
    if (issued.reason === "not_configured") {
      return {
        error:
          "Email delivery is not configured. Contact faizyabdev@gmail.com and the account will be verified manually.",
        cooldown: COOLDOWN_SECONDS,
      };
    }
    return {
      error: "The email could not be sent. Check the address, then try again.",
      cooldown: COOLDOWN_SECONDS,
    };
  }

  return {
    notice:
      "A new six-digit code is on its way and replaces any earlier code. It works for 15 minutes.",
    cooldown: COOLDOWN_SECONDS,
  };
}
