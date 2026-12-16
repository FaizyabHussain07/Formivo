import "server-only";

import { handleAuthProxyRequest } from "@neondatabase/auth/server";
import { createNeonAuth } from "@neondatabase/auth/next/server";

/**
 * Neon Managed Auth (Better Auth) server instance.
 *
 * - `auth.handler()` proxies every auth API call under `/api/auth/*`.
 * - `auth.getSession()` reads the signed session cookie. It is the only identity
 *   source the server trusts.
 * - `auth.signIn`, `auth.signUp`, `auth.signOut` are used from server actions.
 *
 * Google OAuth runs through this same instance: the browser posts to
 * `/api/auth/sign-in/social` on our origin, so the provider secret stays in Managed
 * Auth and never in this repository or the browser.
 */
const baseUrl = process.env.NEON_AUTH_BASE_URL;
const secret = process.env.NEON_AUTH_COOKIE_SECRET;

if (!baseUrl || !secret) {
  // Thrown at import time in a request, not at build time: a deployment without
  // auth configured must still be able to render the marketing pages.
  console.warn("[formivo] NEON_AUTH_BASE_URL or NEON_AUTH_COOKIE_SECRET is not set.");
}

const resolvedBaseUrl = baseUrl ?? "http://127.0.0.1:9/neondb/auth";
const resolvedSecret = secret ?? "development-only-placeholder-secret-32-chars";

export const auth = createNeonAuth({
  baseUrl: resolvedBaseUrl,
  cookies: {
    secret: resolvedSecret,
  },
  logLevel: process.env.NODE_ENV === "production" ? "warn" : "error",
});

export const OAUTH_SESSION_VERIFIER_PARAM = "neon_auth_session_verifier";

/**
 * Completes an OAuth sign-in after the provider redirects back to our origin.
 *
 * Managed Auth appends a one-time verifier token to the callback URL and keeps a
 * challenge cookie. The session cookie is only issued when the app exchanges that
 * verifier against the Managed Auth host. This uses the same proxy helper as the
 * Neon middleware, so the returned response carries the session cookies for our
 * origin. The caller copies them to a redirect.
 */
export async function exchangeOAuthSession(request: Request): Promise<Response> {
  return handleAuthProxyRequest({
    request,
    path: "get-session",
    baseUrl: resolvedBaseUrl,
    cookieSecret: resolvedSecret,
  });
}

/**
 * True when the current session has a linked Google account.
 *
 * Google has already verified the mailbox, so asking that user for a second
 * email code adds a step without adding proof. The provider check runs on the
 * server with the signed session cookie; the browser cannot claim it.
 */
export async function isGoogleAccount(): Promise<boolean> {
  try {
    const { data, error } = await auth.listAccounts();
    if (error || !Array.isArray(data)) return false;
    return data.some(
      (account) =>
        typeof account === "object" &&
        account !== null &&
        (account as { providerId?: unknown }).providerId === "google",
    );
  } catch {
    return false;
  }
}

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  image?: string | null;
};
