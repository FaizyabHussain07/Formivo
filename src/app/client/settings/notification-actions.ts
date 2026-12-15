"use server";

import { revalidatePath } from "next/cache";

import { requireClient } from "@/lib/auth/viewer";
import {
  getNotificationPreferences,
  saveNotificationPreferences,
} from "@/lib/notifications/queries";

export async function saveClientNotificationPreferencesAction(formData: FormData): Promise<void> {
  const client = await requireClient();
  const current = await getNotificationPreferences(client.user.id);

  await saveNotificationPreferences(client.user.id, {
    emailNewSubmission: formData.get("emailNewSubmission") === "on",
    emailInvitation: current.emailInvitation,
    pushEnabled: current.pushEnabled,
    marketingOptIn: formData.get("marketingOptIn") === "on",
  });

  revalidatePath("/client/settings");
  revalidatePath("/client/notifications");
}
