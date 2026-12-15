import type { Metadata } from "next";

import { signOutAction } from "@/app/(auth)/actions";
import { NotificationPreferencesForm } from "@/components/notifications/preferences-form";
import { PasswordForm, ProfileForm } from "@/components/settings/account-forms";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { requireClient } from "@/lib/auth/viewer";
import { getNotificationPreferences } from "@/lib/notifications/queries";

import { saveClientNotificationPreferencesAction } from "./notification-actions";

export const metadata: Metadata = { title: "Client settings" };

export default async function Page() {
  const client = await requireClient();
  const preferences = await getNotificationPreferences(client.user.id);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Settings" description="Your profile and account security." />

      <section
        aria-labelledby="profile-heading"
        className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 sm:p-5"
      >
        <h2 id="profile-heading" className="text-[15px] leading-6 font-semibold text-foreground">
          Profile
        </h2>
        <div>
          <p className="mb-4 text-sm text-foreground-secondary">
            Signed in as <span className="text-foreground">{client.user.email}</span>
          </p>
          <ProfileForm initialName={client.user.displayName} />
        </div>
      </section>

      <section
        aria-labelledby="notifications-heading"
        className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 sm:p-5"
      >
        <h2
          id="notifications-heading"
          className="text-[15px] leading-6 font-semibold text-foreground"
        >
          Notifications
        </h2>
        <div>
          <NotificationPreferencesForm
            action={saveClientNotificationPreferencesAction}
            preferences={preferences}
            showMarketing
          />
        </div>
      </section>

      <section
        aria-labelledby="security-heading"
        className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 sm:p-5"
      >
        <h2 id="security-heading" className="text-[15px] leading-6 font-semibold text-foreground">
          Security
        </h2>
        <div>
          <PasswordForm />
        </div>
      </section>

      <section
        aria-labelledby="session-heading"
        className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 sm:p-5"
      >
        <h2 id="session-heading" className="text-[15px] leading-6 font-semibold text-foreground">
          Session
        </h2>
        <form action={signOutAction}>
          <Button type="submit" variant="secondary">
            Sign out
          </Button>
        </form>
      </section>
    </div>
  );
}
