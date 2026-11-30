import { DirectoryBadgeImage } from "@/components/marketing/directory-badge-image";
import { directories, type DirectoryListing } from "@/config/directories";

/** The footer strip is only for real badge assets; link-only listings stay on /featured-on. */
const badgeDirectories = directories.filter(
  (item): item is DirectoryListing & { badge: NonNullable<DirectoryListing["badge"]> } =>
    Boolean(item.badge),
);

/**
 * One-line, continuously scrolling strip of the real directory badges.
 *
 * The list is rendered twice and the track is translated by exactly half its width, so
 * the loop is seamless with no JavaScript and no layout shift. Hovering pauses it, and
 * `prefers-reduced-motion` stops the animation entirely (the strip is still readable
 * because the first copy stays in place).
 */
export function FeaturedBadgesMarquee() {
  const row = (key: string, duplicated = false) => (
    <ul
      key={key}
      aria-hidden={duplicated ? "true" : undefined}
      className="flex shrink-0 items-center gap-8 pr-8"
    >
      {badgeDirectories.map((item) => (
        <li key={`${key}-${item.name}`} className="shrink-0">
          <a
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${item.name} — ${item.note}`}
            className="group/badge inline-flex items-center opacity-80 transition-opacity hover:opacity-100"
          >
            <DirectoryBadgeImage
              badge={item.badge}
              className="h-8 w-auto max-w-[180px] object-contain"
            />
          </a>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="group relative overflow-hidden border-b border-border bg-surface-muted/30">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-surface to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-surface to-transparent"
      />
      <div className="flex w-max animate-[badge-marquee_55s_linear_infinite] items-center py-4 group-hover:[animation-play-state:paused] motion-reduce:animate-none">
        {row("primary")}
        {row("duplicate", true)}
      </div>
    </div>
  );
}
