import "server-only";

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

export const auth = createNeonAuth({
  baseUrl: baseUrl ?? "http://127.0.0.1:9/neondb/auth",
  cookies: {
    secret: secret ?? "development-only-placeholder-secret-32-chars",
  },
  logLevel: process.env.NODE_ENV === "production" ? "warn" : "error",
});

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  image?: string | null;
};
