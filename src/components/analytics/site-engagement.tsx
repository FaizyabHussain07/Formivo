"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { isConsentGranted, trackOutboundClick, trackScrollDepth } from "@/lib/analytics/client";

const THRESHOLDS = [25, 50, 75, 100] as const;

/**
 * Scroll depth and outbound clicks. PostHog already autocaptures in-app clicks and
 * Clarity renders heatmaps; these two events cover what GA4 does not collect by
 * default. Navigation resets the milestones so each page reports its own depth.
 */
export function SiteEngagement() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reached = new Set<number>();
    let frame = 0;

    const fire = (percent: number) => {
      if (reached.has(percent)) return;
      reached.add(percent);
      trackScrollDepth(percent, pathname);
    };

    const measure = () => {
      frame = 0;
      if (!isConsentGranted()) return;
      const doc = document.documentElement;
      const height = Math.max(doc.scrollHeight, document.body.scrollHeight);
      if (height <= window.innerHeight) {
        fire(100);
        return;
      }
      const percent = Math.min(
        100,
        Math.round(((window.scrollY + window.innerHeight) / height) * 100),
      );
      for (const threshold of THRESHOLDS) {
        if (percent >= threshold) fire(threshold);
      }
    };

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("formivo:consent-changed", measure);
    measure();

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("formivo:consent-changed", measure);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [pathname]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      const target = event.target as Element | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (!/^https?:$/.test(url.protocol) || url.hostname === window.location.hostname) return;
      trackOutboundClick(url.href, anchor.textContent ?? undefined);
    }

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}
