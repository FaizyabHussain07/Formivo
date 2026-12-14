"use server";

import { revalidatePath } from "next/cache";

import { requireClient } from "@/lib/auth/viewer";
import { markAllNotificationsRead, markNotificationRead } from "@/lib/notifications/queries";

export async function markNotificationReadAction(formData: FormData): Promise<void> {
  const client = await requireClient();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await markNotificationRead(client.user.id, id);
  revalidatePath("/client/notifications");
}

export async function markAllNotificationsReadAction(): Promise<void> {
  const client = await requireClient();
  await markAllNotificationsRead(client.user.id);
  revalidatePath("/client/notifications");
}
