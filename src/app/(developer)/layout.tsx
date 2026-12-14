import { Plus } from "lucide-react";
import { Suspense } from "react";

import { IdentifyUser } from "@/components/analytics/identify-user";
import { AccountMenu } from "@/components/layout/account-menu";
import { AppShell } from "@/components/layout/app-shell";
import { AutoRefresh } from "@/components/layout/auto-refresh";
import { ButtonLink } from "@/components/ui/button";
import { developerNav, developerNavGroups } from "@/config/navigation";
import { getDeveloperContext } from "@/lib/auth/viewer";

export const metadata = { robots: { index: false } };
export const instant = false;

async function DeveloperIdentity() {
  const developer = await getDeveloperContext();
  if (!developer) return null;
  return (
    <>
      <IdentifyUser userId={developer.user.id} role="developer" />
      <AccountMenu
        name={developer.user.displayName}
        email={developer.user.email}
        context={developer.workspace.name}
        profileHref="/settings#profile"
        settingsHref="/settings"
        billingHref="/billing"
      />
    </>
  );
}

export default function DeveloperLayout({ children }: LayoutProps<"/">) {
  return (
    <AppShell
      nav={developerNav}
      groups={developerNavGroups}
      navLabel="Developer"
      contextLabel="Dev"
      homeHref="/dashboard"
      primaryAction={
        <ButtonLink href="/forms/new" size="sm" className="w-full justify-center">
          <Plus aria-hidden="true" />
          New form
        </ButtonLink>
      }
      footer={
        <Suspense fallback={<div className="h-12 animate-pulse rounded-lg bg-surface-muted" />}>
          <DeveloperIdentity />
        </Suspense>
      }
    >
      <AutoRefresh />
      {children}
    </AppShell>
  );
}
