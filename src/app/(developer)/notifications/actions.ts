"use server";

import { revalidatePath } from "next/cache";

import { requireDeveloper } from "@/lib/auth/viewer";
import { markAllNotificationsRead, markNotificationRead } from "@/lib/notifications/queries";

export async function markNotificationReadAction(formData: FormData): Promise<void> {
  const developer = await requireDeveloper();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await markNotificationRead(developer.user.id, id);
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
}

export async function markAllNotificationsReadAction(): Promise<void> {
  const developer = await requireDeveloper();
  await markAllNotificationsRead(developer.user.id);
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
}
