/**
 * GA4 and Clarity identifiers are public project ids, not secrets, so the site's own
 * ids ship here. The environment variable still wins when a deployment overrides it.
 */
export const DEFAULT_GA_MEASUREMENT_ID = "G-N7V87Q6L1P";
export const CLARITY_PROJECT_ID = "zkiv14e1vr";

export const GA_MEASUREMENT_ID = (
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? DEFAULT_GA_MEASUREMENT_ID
).trim();

/** GA4 measurement IDs always look like G-XXXXXXX. Anything else would never report. */
export function isGaMeasurementId(value: string): boolean {
  return /^G-[A-Z0-9]{6,}$/i.test(value.trim());
}
