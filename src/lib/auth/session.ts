import "server-only";

import { cache } from "react";

import { auth } from "./server";

export type AuthSessionData = {
  user?: {
    id: string;
    email?: string | null;
    name?: string | null;
    emailVerified?: boolean | null;
  } | null;
} | null;

/**
 * One upstream session read per request.
 *
 * Managed Auth verifies the signed cookie or calls the auth host. Server pages,
 * layouts, actions and services read the session many times in one render, so the
 * result is cached for the request and shared by every helper below.
 */
export const readAuthSession = cache(async (): Promise<AuthSessionData> => {
  try {
    const { data } = await auth.getSession();
    return (data ?? null) as unknown as AuthSessionData;
  } catch {
    return null;
  }
});

/**
 * The signed-in user id, or null.
 *
 * Services use this to get the tenant context. They never take a user id from a
 * request body or an action argument: the session cookie is the only source.
 */
export const getSessionUserId = cache(async (): Promise<string | null> => {
  const session = await readAuthSession();
  const id = session?.user?.id;
  return typeof id === "string" && id.length > 0 ? id : null;
});

export async function requireUserId(): Promise<string> {
  const userId = await getSessionUserId();
  if (!userId) throw new Error("Not signed in.");
  return userId;
}

export type SessionIdentity = {
  id: string;
  email: string;
  name: string;
};

export const getSessionIdentity = cache(async (): Promise<SessionIdentity | null> => {
  const session = await readAuthSession();
  const user = session?.user;
  if (!user?.id) return null;
  return {
    id: user.id,
    email: user.email ?? "",
    name: user.name?.trim() || (user.email ?? "").split("@")[0] || "Developer",
  };
});
