/* eslint-disable @next/next/no-img-element -- official third-party badge assets, served by each provider */
import type { DirectoryListing } from "@/config/directories";
import { cn } from "@/lib/utils/cn";

/**
 * Renders the provider's official badge. Some directories ship a separate asset for
 * dark interfaces; both are in the DOM and CSS shows the one that matches the theme.
 */
export function DirectoryBadgeImage({
  badge,
  className,
}: {
  badge: NonNullable<DirectoryListing["badge"]>;
  className?: string;
}) {
  const dimensions = {
    width: badge.width,
    height: badge.height,
    loading: "lazy" as const,
  };

  if (!badge.srcDark)
    return <img src={badge.src} alt={badge.alt} {...dimensions} className={className} />;

  return (
    <>
      <img
        src={badge.src}
        alt={badge.alt}
        {...dimensions}
        className={cn("badge-theme-light", className)}
      />
      <img
        src={badge.srcDark}
        alt={badge.alt}
        {...dimensions}
        className={cn("badge-theme-dark", className)}
      />
    </>
  );
}
