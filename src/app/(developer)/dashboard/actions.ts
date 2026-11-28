"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireDeveloper } from "@/lib/auth/viewer";
import { requireAdminClient } from "@/lib/supabase/admin";

/**
 * Tour state belongs to the workspace, so it survives a new browser or device.
 * The workspace id always comes from the session, never from the form.
 */
async function setTourCompleted(completed: boolean): Promise<void> {
  const developer = await requireDeveloper();
  const admin = requireAdminClient();
  const { error } = await admin
    .from("workspaces")
    .update({ tour_completed_at: completed ? new Date().toISOString() : null })
    .eq("id", developer.workspace.id)
    .eq("owner_user_id", developer.user.id);
  if (error) throw new Error(error.message);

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
