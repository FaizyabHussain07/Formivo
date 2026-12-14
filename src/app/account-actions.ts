"use server";

import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth/server";
import { getSessionIdentity, getSessionUserId } from "@/lib/auth/session";
import { getSessionUser } from "@/lib/auth/viewer";
import { withoutContext, withTenant } from "@/lib/db/tenant";
import { errorMessage } from "@/lib/errors";

export type AccountState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
};

function read(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function updateProfileAction(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const user = await getSessionUser();
  if (!user) return { error: "Your session expired. Sign in again." };

  const displayName = read(formData, "displayName");
  if (displayName.length < 1 || displayName.length > 100) {
    return { fieldErrors: { displayName: "Use between 1 and 100 characters." } };
  }

  try {
    await withTenant(user.id, async (client) => {
      await client.query(
        "update public.profiles set display_name = $1, updated_at = now() where user_id = $2",
        [displayName, user.id],
      );
    });

    revalidatePath("/settings");
    revalidatePath("/client/settings");
    refresh();
    return { success: "Profile updated." };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}

/**
 * Changing a password needs the current password. Managed Auth verifies it and
 * revokes the other sessions, so a stolen cookie stops working after a reset.
 */
export async function changePasswordAction(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const user = await getSessionUser();
  if (!user?.email) return { error: "Your session expired. Sign in again." };

  const currentPassword = read(formData, "currentPassword");
  const newPassword = read(formData, "newPassword");
  const confirmPassword = read(formData, "confirmPassword");

  if (!currentPassword) return { fieldErrors: { currentPassword: "Enter your current password." } };
  if (newPassword.length < 8) {
    return { fieldErrors: { newPassword: "Use at least 8 characters." } };
  }
  if (newPassword.length > 72) {
    return { fieldErrors: { newPassword: "Use at most 72 characters." } };
  }
  if (newPassword !== confirmPassword) {
    return { fieldErrors: { confirmPassword: "The two passwords do not match." } };
  }

  const { error } = await auth.changePassword({
    currentPassword,
    newPassword,
    revokeOtherSessions: true,
  });
  if (error) {
    const message = error.message ?? "";
    if (/invalid|incorrect/i.test(message)) {
      return { fieldErrors: { currentPassword: "That password is not correct." } };
    }
    return { error: message || "The password could not be changed." };
  }

  return { success: "Password updated. Other devices were signed out." };
}

/**
 * Account deletion. Order is fixed: app data first, then the auth user.
 * If the second step fails the request stays queued and a retry can finish it.
 * The API key is server-only and scoped to this project.
 */
export async function deleteAccountAction(
  _prev: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const userId = await getSessionUserId();
  const identity = await getSessionIdentity();
  if (!userId || !identity) return { error: "Your session expired. Sign in again." };

  if (read(formData, "confirm").toLowerCase() !== "delete") {
    return { fieldErrors: { confirm: 'Type "delete" to confirm.' } };
  }

  try {
    await withoutContext(async (client) => {
      await client.query(
        `insert into public.deletion_requests (user_id, status)
         values ($1, 'pending')
         on conflict (user_id) where status <> 'auth_deleted' do nothing`,
        [userId],
      );
      await client.query("select public.delete_account_data($1)", [userId]);
      await client.query(
        `update public.deletion_requests set status = 'app_deleted', updated_at = now()
          where user_id = $1 and status <> 'auth_deleted'`,
        [userId],
      );
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }

  const apiKey = process.env.NEON_API_KEY;
  const projectId = process.env.NEON_PROJECT_ID;
  const branchId = process.env.NEON_BRANCH_ID;

  if (!apiKey || !projectId || !branchId) {
    return {
      error:
        "Your Formivo data was deleted, but the sign-in record could not be removed because the deletion key is not configured. Contact support with your email address.",
    };
  }

  try {
    const response = await fetch(
      `https://console.neon.tech/api/v2/projects/${projectId}/branches/${branchId}/auth/users/${userId}`,
      {
        method: "DELETE",
        headers: { authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(15_000),
      },
    );

    if (response.status !== 204) {
      await withoutContext(async (client) => {
        await client.query(
          `update public.deletion_requests
              set status = 'failed', attempts = attempts + 1, last_error = $2, updated_at = now()
            where user_id = $1 and status <> 'auth_deleted'`,
          [userId, `http_${response.status}`],
        );
      });
      return {
        error:
          "Your Formivo data was deleted, but the sign-in record could not be removed yet. It will be retried automatically.",
      };
    }

    await withoutContext(async (client) => {
      await client.query(
        `update public.deletion_requests set status = 'auth_deleted', updated_at = now()
          where user_id = $1`,
        [userId],
      );
    });
  } catch {
    return {
      error:
        "Your Formivo data was deleted. The sign-in record will be removed by the retry job.",
    };
  }

  await auth.signOut().catch(() => undefined);
  redirect("/?deleted=1");
}
