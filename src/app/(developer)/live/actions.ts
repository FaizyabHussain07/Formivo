"use server";

import { revalidatePath } from "next/cache";

import { requireDeveloper } from "@/lib/auth/viewer";
import { addActivity } from "@/lib/realtime/activity";

/** The workspace always comes from the session, never from the form. */
export async function addLiveNoteAction(formData: FormData): Promise<void> {
  const developer = await requireDeveloper();
  const body = String(formData.get("body") ?? "")
    .trim()
    .slice(0, 280);
  if (!body) return;

  await addActivity(developer.user.id, developer.workspace.id, body);
  revalidatePath("/live");
}
