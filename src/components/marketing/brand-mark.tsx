import * as simpleIcons from "simple-icons";

import { cn } from "@/lib/utils/cn";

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
  const path = (simpleIcons as unknown as Record<string, { path?: string } | undefined>)[icon]
    ?.path;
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
