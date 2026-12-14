import "server-only";

import { cache } from "react";

import { auth } from "./server";

/**
 * The signed-in user id, or null.
 *
 * Services use this to get the tenant context. They never take a user id from a
 * request body or an action argument: the session cookie is the only source.
 */
export const getSessionUserId = cache(async (): Promise<string | null> => {
  try {
    const { data } = await auth.getSession();
    const id = data?.user?.id;
    return typeof id === "string" && id.length > 0 ? id : null;
  } catch {
    return null;
  }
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
  try {
    const { data } = await auth.getSession();
    const user = data?.user;
    if (!user?.id) return null;
    return {
      id: user.id,
      email: user.email ?? "",
      name: user.name?.trim() || (user.email ?? "").split("@")[0] || "Developer",
    };
  } catch {
    return null;
  }
});
