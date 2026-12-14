import { NextResponse, type NextRequest } from "next/server";

import { auth } from "@/lib/auth/server";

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
 * Optimistic navigation only. Real authorization happens server-side in
 * `requireDeveloper` / `requireClient` and in the database through RLS.
 */
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
  const isAuthPage = AUTH_PAGES.has(path);

  if (!isProtected && !isAuthPage) return NextResponse.next();

  let signedIn = false;
  try {
    const { data } = await auth.getSession();
    signedIn = Boolean(data?.user);
  } catch {
    signedIn = false;
  }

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
    "/((?!_next/static|_next/image|favicon.ico|icon.png|formivo-logo.png|api/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
  ],
};
