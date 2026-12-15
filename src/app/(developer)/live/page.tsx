import type { Metadata } from "next";

import { LiveActivity, RealtimeRoot } from "@/components/realtime/live-activity";
import { PageHeader } from "@/components/ui/page-header";
import { requireDeveloper } from "@/lib/auth/viewer";
import { getServerEnv } from "@/lib/env/server";
import { loadActivity, sealActivity } from "@/lib/realtime/activity";

import { addLiveNoteAction } from "./actions";

export const metadata: Metadata = { title: "Live activity" };

export default async function Page() {
  const developer = await requireDeveloper();
  const [initial, sealedQuery] = await Promise.all([
    loadActivity(developer.user.id, developer.workspace.id),
    sealActivity(developer.workspace.id),
  ]);
  const url = getServerEnv().NEON_REALTIME_URL;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Live activity"
        description="A small feed that updates by itself. It reads one query, sealed on the server for this workspace."
      />
      {url ? (
        <RealtimeRoot key={sealedQuery.queryFingerprint} url={url}>
          <LiveActivity
            initialRows={initial.rows}
            sealedQuery={sealedQuery}
            add={addLiveNoteAction}
          />
        </RealtimeRoot>
      ) : (
        <p className="text-sm text-foreground-muted">
          Live updates are not configured on this deployment. Set <code>NEON_REALTIME_URL</code> and{" "}
          <code>NEON_REALTIME_SECRET</code>.
        </p>
      )}
    </div>
  );
}
