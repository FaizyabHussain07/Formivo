/**
 * Marketing-only facts that are not in the product configuration.
 *
 * `heroUsage` stays null until a verified figure exists. While it is null the hero
 * shows the real launch-discussion participants without any invented count.
 */
export const heroUsage: { count: number; label: string } | null = null;

/**
 * Public participants from the Formivo launch discussion who gave feedback.
 * Used only for initials in the hero proof row; no photos or invented titles.
 */
export const launchParticipants = [
  "Talha Umair",
  "Ahmad Abbasi",
  "Muhammad Rizwan",
  "Muhammad Zahid",
  "Mohamed Tawfik",
  "Abdul Rafay",
] as const;

/** The verified AI agents Formivo's skill is written for. Nothing else is claimed. */
export const supportedAgents = [
  { name: "Claude Code", icon: "siClaude", color: "#D97757" },
  // Simple Icons removed the OpenAI mark, so Codex/ChatGPT uses a neutral glyph.
  { name: "Codex / ChatGPT", icon: null, color: "#0B1F1C" },
  { name: "Gemini CLI", icon: "siGooglegemini", color: "#4285F4" },
  { name: "Cursor", icon: "siCursor", color: "#0B1F1C" },
] as const;
