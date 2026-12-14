"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireDeveloper } from "@/lib/auth/viewer";
import { withTenant } from "@/lib/db/tenant";

/**
 * Tour state belongs to the workspace, so it survives a new browser or device.
 * The workspace id always comes from the session, never from the form.
 */
async function setTourCompleted(completed: boolean): Promise<void> {
  const developer = await requireDeveloper();
  await withTenant(developer.user.id, async (client) => {
    await client.query(
      "update public.workspaces set tour_completed_at = $1, updated_at = now() where id = $2 and owner_user_id = $3",
      [completed ? new Date().toISOString() : null, developer.workspace.id, developer.user.id],
    );
  });

  revalidatePath("/dashboard");
  revalidatePath("/settings");
}

export async function completeWelcomeTourAction(): Promise<void> {
  await setTourCompleted(true);
}

export async function restartWelcomeTourAction(): Promise<void> {
  await setTourCompleted(false);
  redirect("/dashboard?tour=1");
}
