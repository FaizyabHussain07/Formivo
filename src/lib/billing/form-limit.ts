import "server-only";

import { AppError } from "@/lib/errors";
import { withoutContext } from "@/lib/db/tenant";

import { getWorkspaceEntitlements } from "./entitlements";

export type LimitEnforcement = {
  /** Forms that were switched to paused by this call, oldest-first. */
  paused: Array<{ id: string; name: string }>;
  activeCount: number;
  allowed: number;
  planName: string;
  withinLimit: boolean;
};

/**
 * Keeps one workspace inside its plan's active-form allowance.
 * Extra forms are paused, not deleted, so the developer picks which one is live.
 */
export async function enforceActiveFormLimit(workspaceId: string): Promise<LimitEnforcement> {
  const entitlements = await getWorkspaceEntitlements(workspaceId);
  const allowed = entitlements.plan.forms;

  const result = await withoutContext(async (client) => {
    const { rows } = await client.query<{ result: { paused: Array<{ id: string; name: string }> } }>(
      "select public.enforce_active_form_limit($1, $2) as result",
      [workspaceId, allowed],
    );
    return rows[0]?.result ?? { paused: [] };
  });

  const paused = result.paused ?? [];
  return {
    paused,
    activeCount: entitlements.activeFormCount - paused.length,
    allowed,
    planName: entitlements.plan.name,
    withinLimit: paused.length === 0,
  };
}

/** Blocks resuming a form when the plan's active-form allowance is already used. */
export async function assertCanActivateForm(workspaceId: string, formId: string): Promise<void> {
  const entitlements = await getWorkspaceEntitlements(workspaceId);
  try {
    await withoutContext(async (client) => {
      await client.query("select public.assert_can_activate_form($1, $2, $3)", [
        workspaceId,
        formId,
        entitlements.plan.forms,
      ]);
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes("PLAN_LIMIT_REACHED")) {
      throw new AppError(
        "PLAN_LIMIT_REACHED",
        `Your ${entitlements.plan.name} plan keeps ${entitlements.plan.forms} active ${
          entitlements.plan.forms === 1 ? "form" : "forms"
        } at a time. Pause another form, or upgrade to Pro to run them all at once.`,
      );
    }
    throw error;
  }
}
