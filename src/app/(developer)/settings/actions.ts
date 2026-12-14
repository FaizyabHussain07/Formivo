"use server";

import { refresh, revalidatePath } from "next/cache";

import { requireDeveloper } from "@/lib/auth/viewer";
import { withTenant } from "@/lib/db/tenant";
import { errorMessage } from "@/lib/errors";

export type WorkspaceState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
};

export async function updateWorkspaceAction(
  _prev: WorkspaceState,
  formData: FormData,
): Promise<WorkspaceState> {
  const developer = await requireDeveloper();
  const name = String(formData.get("name") ?? "").trim();

  if (name.length < 1 || name.length > 80) {
    return { fieldErrors: { name: "Use between 1 and 80 characters." } };
  }

  try {
    await withTenant(developer.user.id, async (client) => {
      await client.query(
        "update public.workspaces set name = $1, updated_at = now() where id = $2 and owner_user_id = $3",
        [name, developer.workspace.id, developer.user.id],
      );
    });

    revalidatePath("/settings");
    revalidatePath("/dashboard");
    refresh();
    return { success: "Workspace name saved." };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}
