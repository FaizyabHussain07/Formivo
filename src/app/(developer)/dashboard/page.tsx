import type { Metadata } from "next";

import { OverviewView } from "@/components/dashboard/overview-view";
import { requireDeveloper } from "@/lib/auth/viewer";
import { enforceActiveFormLimit } from "@/lib/billing/form-limit";
import { getPublicEnv } from "@/lib/env/public";
import { listFormsWithCounts } from "@/lib/forms/service";
import { getWorkspaceSubmissionStats } from "@/lib/submissions/queries";

export const metadata: Metadata = { title: "Overview" };

export default async function Page({ searchParams }: { searchParams: Promise<{ tour?: string }> }) {
  const developer = await requireDeveloper();
  const query = await searchParams;
  const limit = await enforceActiveFormLimit(developer.workspace.id);
  const [forms, stats] = await Promise.all([
    listFormsWithCounts(developer.workspace.id),
    getWorkspaceSubmissionStats(developer.workspace.id),
  ]);

  return (
    <OverviewView
      developer={developer}
      forms={forms}
      stats={stats}
      appUrl={getPublicEnv().NEXT_PUBLIC_APP_URL}
      limit={limit}
      showTour={query.tour === "1" || !developer.workspace.tourCompletedAt}
    />
  );
}
