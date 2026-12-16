import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/forms",
  "/submissions",
  "/leads",
  "/analytics",
  "/clients",
  "/billing",
  "/settings",
  "/client",
  "/invite",
];

const AUTH_PAGES = new Set(["/login", "/signup", "/forgot-password"]);

/**
 * Session cookie name set by Neon Managed Auth. The proxy only checks that this
 * cookie exists; it never verifies it. Real authorization always runs server-side
 * in `requireDeveloper` / `requireClient` and in the database through RLS.
 *
 * Keeping this file free of auth imports keeps the middleware bundle tiny and
 * avoids an extra auth-host request on every protected navigation. Public pages
 * do not match the matcher at all, so they never enter middleware.
 */
const SESSION_COOKIE = "__Secure-neon-auth.session_token";

/** Optimistic navigation only. */
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
  const isAuthPage = AUTH_PAGES.has(path);

  if (!isProtected && !isAuthPage) return NextResponse.next();

  const signedIn = Boolean(request.cookies.get(SESSION_COOKIE)?.value);

  if (!signedIn && isProtected && !path.startsWith("/invite/")) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${path}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (signedIn && isAuthPage) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/forms/:path*",
    "/submissions/:path*",
    "/leads/:path*",
    "/analytics/:path*",
    "/clients/:path*",
    "/billing/:path*",
    "/settings/:path*",
    "/client/:path*",
    "/invite/:path*",
    "/login",
    "/signup",
    "/forgot-password",
  ],
};
