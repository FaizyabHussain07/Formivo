import { siClaude, siCursor, siGooglegemini, siPerplexity } from "simple-icons";

import { cn } from "@/lib/utils/cn";

/**
 * Named imports only: importing the whole `simple-icons` namespace adds about
 * 5 MB of unused marks to the Worker bundle and costs CPU on every cold start.
 */
const MARKS: Record<string, { path?: string } | undefined> = {
  siClaude,
  siCursor,
  siGooglegemini,
  siPerplexity,
};

/**
 * Renders a Simple Icons mark (CC0) by export name. Returns nothing when the name is
 * unknown so a missing glyph can never break a layout or hide an adjacent label.
 */
export function BrandMark({
  icon,
  color,
  className,
}: {
  icon: string;
  color: string;
  className?: string;
}) {
  const path = MARKS[icon]?.path;
  if (typeof path !== "string") return null;

  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={cn("size-5 shrink-0", className)}
      fill={color}
    >
      <path d={path} />
    </svg>
  );
}
