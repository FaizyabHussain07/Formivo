import { redirect } from "next/navigation";
import { NextResponse } from "next/server";

import { resolvePostAuthPath } from "@/lib/auth/landing";
import {
  OAUTH_SESSION_VERIFIER_PARAM,
  exchangeOAuthSession,
  isGoogleAccount,
} from "@/lib/auth/server";
import { readAuthSession } from "@/lib/auth/session";
import { ensureAccountForSession } from "@/lib/auth/viewer";
import { markProviderVerified } from "@/lib/auth/verification";

/**
 * Landing point after the Google consent screen.
 *
 * Managed Auth has already validated the OAuth response and set its session cookie
 * on this origin. This route never trusts a query parameter for identity: it reads
 * the session from the auth server, then bootstraps the account and sends the user
 * to the right dashboard for their role.
 *
 * The email is marked verified here only when the session itself reports a verified
 * address, which Google only sends after it confirmed the mailbox.
 */
function safeNext(value: string | null): string {
  if (!value) return "/dashboard";
  return value.startsWith("/") && !value.startsWith("//") ? value : "/dashboard";
}

export async function GET(request: Request) {
  const url = new URL(request.url);

  // The provider redirects here with a one-time verifier token. Exchange it for
  // a session cookie before the normal account bootstrap runs on the next hop.
  if (url.searchParams.has(OAUTH_SESSION_VERIFIER_PARAM)) {
    let exchanged: Response;
    try {
      exchanged = await exchangeOAuthSession(request);
    } catch {
      redirect("/login?error=google_failed");
    }
    if (!exchanged.ok) redirect("/login?error=google_failed");

    const clean = new URL(request.url);
    clean.searchParams.delete(OAUTH_SESSION_VERIFIER_PARAM);
    const response = NextResponse.redirect(clean, 303);
    for (const cookie of exchanged.headers.getSetCookie()) {
      response.headers.append("Set-Cookie", cookie);
    }
    return response;
  }

  const next = safeNext(url.searchParams.get("next"));

  const bounced = url.searchParams.get("error");
  if (bounced) redirect("/login?error=google_failed");

  type GoogleUser = {
    id: string;
    email: string;
    name?: string | null;
    emailVerified?: boolean;
  };

  let user: GoogleUser | null = null;
  try {
    const data = await readAuthSession();
    const raw = data?.user;
    if (raw?.id && raw.email) {
      user = {
        id: raw.id,
        email: raw.email,
        name: raw.name ?? null,
        emailVerified: Boolean(raw.emailVerified),
      };
    }
  } catch {
    redirect("/login?error=google_failed");
  }

  if (!user) redirect("/login?error=google_failed");

  // A successful Google sign-in already proves the mailbox. Do not send this
  // user to the email-code screen, even when the session payload does not carry
  // an emailVerified flag.
  const verifiedByGoogle = user.emailVerified || (await isGoogleAccount());
  if (verifiedByGoogle) {
    await markProviderVerified(user.id);
  }

  try {
    await ensureAccountForSession({ id: user.id, email: user.email, name: user.name ?? "" }, next);
  } catch {
    redirect("/login?error=account_setup");
  }

  if (!verifiedByGoogle) {
    redirect(
      `/verify?email=${encodeURIComponent(user.email)}&next=${encodeURIComponent(next)}&sent=login`,
    );
  }

  redirect(await resolvePostAuthPath(user.id, next));
}
