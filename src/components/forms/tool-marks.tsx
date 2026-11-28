import {
  siClaude,
  siCursor,
  siGithubcopilot,
  siGooglegemini,
  siV0,
  siWindsurf,
} from "simple-icons";

/**
 * Brand marks for the agent picker, imported one by one from Simple Icons (CC0) so the
 * client bundle contains six paths rather than the whole icon set. A mark that is not
 * listed falls back to a neutral glyph in the UI; no logo is invented.
 */
export type BrandIcon = { path: string; color: string };

export const TOOL_MARKS: Partial<Record<string, BrandIcon>> = {
  "claude-code": { path: siClaude.path, color: "#D97757" },
  cursor: { path: siCursor.path, color: "currentColor" },
  copilot: { path: siGithubcopilot.path, color: "currentColor" },
  windsurf: { path: siWindsurf.path, color: "#0EA5E9" },
  v0: { path: siV0.path, color: "currentColor" },
};

export const AGENT_MARKS: Record<string, BrandIcon | null> = {
  "Claude Code": { path: siClaude.path, color: "#D97757" },
  // Simple Icons does not ship an OpenAI mark; a neutral glyph is used instead.
  "Codex / ChatGPT": null,
  "Gemini CLI": { path: siGooglegemini.path, color: "#4285F4" },
  Cursor: { path: siCursor.path, color: "currentColor" },
};

export function BrandMarkIcon({ icon, className }: { icon: BrandIcon; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={className}
      fill={icon.color}
    >
      <path d={icon.path} />
    </svg>
  );
}
