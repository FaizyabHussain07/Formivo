import { Suspense } from "react";

import { IdentifyUser } from "@/components/analytics/identify-user";
import { AccountMenu } from "@/components/layout/account-menu";
import { AppShell } from "@/components/layout/app-shell";
import { AutoRefresh } from "@/components/layout/auto-refresh";
import { clientNav, clientNavGroups } from "@/config/navigation";
import { getClientContext } from "@/lib/auth/viewer";

export const metadata = { robots: { index: false } };
export const instant = false;

async function ClientIdentity() {
  const client = await getClientContext();
  if (!client) return null;
  return (
    <>
      <IdentifyUser userId={client.user.id} role="client" />
      <AccountMenu
        name={client.user.displayName}
        email={client.user.email}
        context="Client portal"
        profileHref="/client/settings#profile"
        settingsHref="/client/settings"
      />
    </>
  );
}

export default function ClientLayout({ children }: LayoutProps<"/client">) {
  return (
    <AppShell
      nav={clientNav}
      groups={clientNavGroups}
      navLabel="Portal"
      contextLabel="Client"
      homeHref="/client"
      exactHrefs={["/client"]}
      footer={
        <Suspense fallback={<div className="h-12 animate-pulse rounded-lg bg-surface-muted" />}>
          <ClientIdentity />
        </Suspense>
      }
    >
      <AutoRefresh intervalMs={15_000} />
      {children}
    </AppShell>
  );
}
