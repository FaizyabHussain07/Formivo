"use server";

import { redirect } from "next/navigation";

import { queueAnalyticsEvent } from "@/lib/analytics/intent";
import { resolvePostAuthPath } from "@/lib/auth/landing";
import { auth } from "@/lib/auth/server";
import { getSessionUserId } from "@/lib/auth/session";
import { issueVerificationCode } from "@/lib/auth/verification";
import { ensureAccountForSession } from "@/lib/auth/viewer";
import { isAccountVerified } from "@/lib/auth/verification";
import { getPublicEnv } from "@/lib/env/public";
import { errorMessage } from "@/lib/errors";

export type AuthState = {
  error?: string;
  notice?: string;
  values?: { email?: string; displayName?: string };
};

function readString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function safeNext(value: string): string {
  return value.startsWith("/") && !value.startsWith("//") ? value : "/dashboard";
}

function validateEmail(email: string): string | null {
  if (!email) return "Enter your email address.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid email address.";
  if (email.length > 254) return "That email address is too long.";
  return null;
}

function validatePassword(password: string): string | null {
  if (!password) return "Enter a password.";
  if (password.length < 8) return "Use at least 8 characters.";
  if (password.length > 72) return "Use at most 72 characters.";
  return null;
}

/** Provider messages are technical and alarming; show an actionable sentence instead. */
function friendlyAuthError(message: string): string {
  const normalized = message.toLowerCase();
  if (normalized.includes("rate limit") || normalized.includes("too many")) {
    return "Too many requests were made in a short time. Wait about a minute, then try again.";
  }
  if (normalized.includes("already exists") || normalized.includes("user already")) {
    return "An account with this email already exists. Sign in instead.";
  }
  if (normalized.includes("invalid email or password") || normalized.includes("invalid_password")) {
    return "That email and password combination is not correct.";
  }
  return message;
}

export async function signUpAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const displayName = readString(formData, "displayName");
  const email = readString(formData, "email").toLowerCase();
  const password = readString(formData, "password");
  const next = safeNext(readString(formData, "next") || "/dashboard");

  const emailError = validateEmail(email);
  const passwordError = validatePassword(password);
  if (!displayName || emailError || passwordError) {
    return {
      error: !displayName ? "Enter your name." : (emailError ?? passwordError ?? undefined),
      values: { email, displayName },
    };
  }

  const { data, error } = await auth.signUp.email({ email, password, name: displayName });
  if (error) {
    return {
      error: friendlyAuthError(error.message ?? "The account could not be created."),
      values: { email, displayName },
    };
  }

  const user = data?.user;
  if (!user) {
    return {
      error: "The account could not be created. Try again.",
      values: { email, displayName },
    };
  }

  try {
    await ensureAccountForSession({ id: user.id, email, name: displayName }, next);
  } catch (setupError) {
    return { error: errorMessage(setupError), values: { email, displayName } };
  }

  const issued = await issueVerificationCode({ id: user.id, email });
  await queueAnalyticsEvent("sign_up");
  redirect(
    `/verify?email=${encodeURIComponent(email)}&next=${encodeURIComponent(next)}&sent=${
      issued.sent ? "signup" : issued.reason
    }`,
  );
}

export async function signInAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = readString(formData, "email").toLowerCase();
  const password = readString(formData, "password");
  const next = safeNext(readString(formData, "next") || "/dashboard");

  const emailError = validateEmail(email);
  if (emailError) return { error: emailError, values: { email } };
  if (!password) return { error: "Enter your password.", values: { email } };

  const { data, error } = await auth.signIn.email({ email, password });
  if (error || !data?.user) {
    return {
      error: friendlyAuthError(error?.message ?? "invalid email or password"),
      values: { email },
    };
  }

  const user = data.user;
  try {
    await ensureAccountForSession({ id: user.id, email, name: user.name ?? "" }, next);
  } catch (setupError) {
    return { error: errorMessage(setupError), values: { email } };
  }

  if (!(await isAccountVerified(user.id))) {
    const issued = await issueVerificationCode({ id: user.id, email });
    redirect(
      `/verify?email=${encodeURIComponent(email)}&next=${encodeURIComponent(next)}&sent=${
        issued.sent ? "login" : issued.reason
      }`,
    );
  }

  const destination = await resolvePostAuthPath(user.id, next);
  await queueAnalyticsEvent("login");
  redirect(destination);
}

export async function requestPasswordResetAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const email = readString(formData, "email").toLowerCase();
  const emailError = validateEmail(email);
  if (emailError) return { error: emailError, values: { email } };

  const appUrl = getPublicEnv().NEXT_PUBLIC_APP_URL;
  try {
    // Supported path: the request creates a one-time link that opens our own
    // /reset-password page. The page uses the session the link establishes.
    await auth.requestPasswordReset({
      email,
      redirectTo: `${appUrl}/reset-password`,
    });
  } catch {
    // Same response either way, so the form cannot be used to enumerate accounts.
  }

  return {
    notice: "If an account exists for that email, a password reset link is on its way.",
    values: { email },
  };
}

export async function updatePasswordAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const password = readString(formData, "password");
  const confirm = readString(formData, "confirmPassword");

  const passwordError = validatePassword(password);
  if (passwordError) return { error: passwordError };
  if (password !== confirm) return { error: "The two passwords do not match." };

  const userId = await getSessionUserId();
  if (!userId) {
    return {
      error:
        "This page needs a valid reset link. Open the link from your email again, or request a new one.",
    };
  }

  const { error } = await auth.resetPassword({ newPassword: password });
  if (error)
    return { error: friendlyAuthError(error.message ?? "The password could not be changed.") };

  redirect("/dashboard");
}

export async function signOutAction(): Promise<void> {
  try {
    await auth.signOut();
  } catch {
    // A failed sign-out still redirects: the session cookie is cleared on the client.
  }
  redirect("/login");
}
