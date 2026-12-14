import "server-only";

import { withTenant } from "@/lib/db/tenant";

/**
 * Account roles. A user can legitimately hold both roles.
 * Roles live in `account_roles`, which is readable only by its owner (RLS). A user
 * can never self-promote through a profile update or a request payload.
 */
export type Role = "developer" | "client";

const ROLE_VALUES: readonly Role[] = ["developer", "client"];

export async function getUserRoles(userId: string): Promise<Role[]> {
  if (!userId) return [];

  const rows = await withTenant(userId, async (client) => {
    const { rows } = await client.query<{ role: string }>(
      "select role from public.account_roles where user_id = $1",
      [userId],
    );
    return rows;
  });

  return rows
    .map((row) => row.role as Role)
    .filter((role): role is Role => ROLE_VALUES.includes(role));
}

export async function userHasRole(userId: string, role: Role): Promise<boolean> {
  const roles = await getUserRoles(userId);
  return roles.includes(role);
}
