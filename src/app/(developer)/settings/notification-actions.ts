"use server";

import { revalidatePath } from "next/cache";

import { requireDeveloper } from "@/lib/auth/viewer";
import {
  getNotificationPreferences,
  listFormNotificationSettings,
  saveFormNotificationSetting,
  saveNotificationPreferences,
} from "@/lib/notifications/queries";

/**
 * Saves the signed-in user's own preferences. The user id comes from the session.
 * Every form the user can see is written explicitly, so an unchecked box really
 * means off instead of "leave the old value".
 */
export async function saveNotificationPreferencesAction(formData: FormData): Promise<void> {
  const developer = await requireDeveloper();
  const current = await getNotificationPreferences(developer.user.id);

  await saveNotificationPreferences(developer.user.id, {
    emailNewSubmission: formData.get("emailNewSubmission") === "on",
    emailInvitation: formData.get("emailInvitation") === "on",
    pushEnabled: current.pushEnabled,
    marketingOptIn: formData.get("marketingOptIn") === "on",
  });

  const forms = await listFormNotificationSettings(developer.user.id);
  for (const form of forms) {
    await saveFormNotificationSetting(
      developer.user.id,
      form.formId,
      formData.get(`form:${form.formId}`) === "on",
    );
  }

  revalidatePath("/settings");
  revalidatePath("/notifications");
}
