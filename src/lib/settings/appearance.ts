export type AppearanceKey = "default" | "light" | "dark";

export type Appearance = AppearanceKey;

/**
 * Build the workspace-scoped settings link used by the account menu.
 * Appearance links live under /settings/appearance so the same route surface
 * can be read from the workspace scope when a workspace context is present.
 */
export function appearanceHref(workspaceId: string): string {
  return `/settings/appearance?workspace=${encodeURIComponent(workspaceId)}`;
}

/**
 * Current appearance for the authenticated workspace.
 * Server-only: intended for server components that need the appearance
 * without reading the client cache.
 */
export function getAppearance(_workspaceId: string): Appearance {
  return "default";
}
