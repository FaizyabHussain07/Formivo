import type { Metadata } from "next";

import { signOutAction } from "@/app/(auth)/actions";
import { restartWelcomeTourAction } from "@/app/(developer)/dashboard/actions";
import { NotificationPreferencesForm } from "@/components/notifications/preferences-form";
import { PasswordForm, ProfileForm, WorkspaceForm } from "@/components/settings/account-forms";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { requireDeveloper } from "@/lib/auth/viewer";
import { formatDate } from "@/lib/format";
import {
  getNotificationPreferences,
  listFormNotificationSettings,
} from "@/lib/notifications/queries";

import { saveNotificationPreferencesAction } from "./notification-actions";

export const metadata: Metadata = { title: "Settings" };

const SECTIONS = [
  { id: "profile", label: "Profile" },
  { id: "workspace", label: "Workspace" },
  { id: "notifications", label: "Notifications" },
  { id: "security", label: "Security" },
  { id: "session", label: "Session" },
  { id: "tour", label: "Welcome tour" },
];

export default async function Page() {
  const developer = await requireDeveloper();
  const [preferences, forms] = await Promise.all([
    getNotificationPreferences(developer.user.id),
    listFormNotificationSettings(developer.user.id),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Settings"
        description="Your profile, workspace, notifications and account security."
      />

      <div className="grid gap-6 lg:grid-cols-[200px_1fr]">
        <nav aria-label="Settings sections" className="lg:sticky lg:top-6 lg:self-start">
          <ul className="flex flex-wrap gap-1 lg:flex-col">
            {SECTIONS.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="block rounded px-3 py-2 text-[13px] text-foreground-secondary transition-colors hover:bg-surface-muted hover:text-foreground"
                >
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex min-w-0 flex-col gap-5">
          <section
            id="profile"
            aria-labelledby="profile-heading"
            className="flex scroll-mt-6 flex-col gap-3 rounded-lg border border-border bg-surface p-4 sm:p-5"
          >
            <div className="flex flex-col gap-1">
              <h2
                id="profile-heading"
                className="text-[15px] leading-6 font-semibold text-foreground"
              >
                Profile
              </h2>
              <p className="text-[13px] text-foreground-muted">
                Signed in as{" "}
                <span className="text-foreground-secondary">{developer.user.email}</span> ·
                workspace created {formatDate(developer.workspace.createdAt)}
              </p>
            </div>
            <ProfileForm initialName={developer.user.displayName} />
          </section>

          <section
            id="workspace"
            aria-labelledby="workspace-heading"
            className="flex scroll-mt-6 flex-col gap-3 rounded-lg border border-border bg-surface p-4 sm:p-5"
          >
            <div className="flex flex-col gap-1">
              <h2
                id="workspace-heading"
                className="text-[15px] leading-6 font-semibold text-foreground"
              >
                Workspace
              </h2>
              <p className="text-[13px] text-foreground-muted">
                The name shown on your dashboard and in client emails.
              </p>
            </div>
            <WorkspaceForm initialName={developer.workspace.name} />
          </section>

          <section
            id="notifications"
            aria-labelledby="notifications-heading"
            className="flex scroll-mt-6 flex-col gap-3 rounded-lg border border-border bg-surface p-4 sm:p-5"
          >
            <div className="flex flex-col gap-1">
              <h2
                id="notifications-heading"
                className="text-[15px] leading-6 font-semibold text-foreground"
              >
                Notifications
              </h2>
              <p className="text-[13px] text-foreground-muted">
                Choose which emails Formivo sends you.
              </p>
            </div>
            <NotificationPreferencesForm
              action={saveNotificationPreferencesAction}
              preferences={preferences}
              forms={forms}
              showMarketing
            />
          </section>

          <section
            id="security"
            aria-labelledby="security-heading"
            className="flex scroll-mt-6 flex-col gap-3 rounded-lg border border-border bg-surface p-4 sm:p-5"
          >
            <div className="flex flex-col gap-1">
              <h2
                id="security-heading"
                className="text-[15px] leading-6 font-semibold text-foreground"
              >
                Security
              </h2>
              <p className="text-[13px] text-foreground-muted">
                Change the password used to sign in.
              </p>
            </div>
            <PasswordForm />
          </section>

          <section
            id="session"
            aria-labelledby="session-heading"
            className="flex scroll-mt-6 flex-col gap-3 rounded-lg border border-border bg-surface p-4 sm:p-5"
          >
            <div className="flex flex-col gap-1">
              <h2
                id="session-heading"
                className="text-[15px] leading-6 font-semibold text-foreground"
              >
                Session
              </h2>
              <p className="text-[13px] text-foreground-muted">
                Signing out ends this browser session. Your forms keep receiving submissions.
              </p>
            </div>
            <form action={signOutAction}>
              <Button type="submit" variant="secondary">
                Sign out
              </Button>
            </form>
          </section>

          <section
            id="tour"
            aria-labelledby="tour-heading"
            className="flex scroll-mt-6 flex-col gap-3 rounded-lg border border-border bg-surface p-4 sm:p-5"
          >
            <div className="flex flex-col gap-1">
              <h2 id="tour-heading" className="text-[15px] leading-6 font-semibold text-foreground">
                Welcome tour
              </h2>
              <p className="text-[13px] text-foreground-muted">
                {developer.workspace.tourCompletedAt
                  ? "Replay the guided tour of your workspace, forms, endpoints and client access."
                  : "You skipped or have not finished the guided tour. You can start it again here."}
              </p>
            </div>
            <form action={restartWelcomeTourAction}>
              <Button type="submit" variant="secondary">
                Replay welcome tour
              </Button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
