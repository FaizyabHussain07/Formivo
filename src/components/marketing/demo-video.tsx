"use client";

/* eslint-disable @next/next/no-img-element -- YouTube serves the official video thumbnail */
import { Play } from "lucide-react";
import { useState } from "react";

import { JsonLd } from "@/components/marketing/structured-data";

const YOUTUBE_ID = "lRbQby2jWHM";
const EMBED_SRC = `https://www.youtube-nocookie.com/embed/${YOUTUBE_ID}?autoplay=1&rel=0`;
const WATCH_URL = `https://www.youtube.com/watch?v=${YOUTUBE_ID}`;
const THUMBNAIL_SRC = `https://i.ytimg.com/vi/${YOUTUBE_ID}/maxresdefault.jpg`;

/**
 * The homepage walkthrough. The player is only fetched after an explicit click, so
 * YouTube sets no cookies and the embed does not slow down the first paint.
 */
export function DemoVideo() {
  const [playing, setPlaying] = useState(false);

  return (
    <figure
      id="demo"
      className="scroll-mt-24 overflow-hidden rounded-2xl border border-border bg-brand-ink shadow-[0_50px_120px_-60px_rgb(11_31_42/0.7)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-white/[0.03] px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-white/15" aria-hidden="true" />
          <span className="size-2.5 rounded-full bg-white/15" aria-hidden="true" />
          <span className="size-2.5 rounded-full bg-white/15" aria-hidden="true" />
          <span className="ml-2 rounded-md border border-white/10 px-2.5 py-0.5 font-mono text-[10px] text-white/45">
            formivo.faizyab.me
          </span>
        </div>
        <span className="hidden rounded-md border border-white/10 bg-white/[0.06] px-2.5 py-0.5 font-mono text-[10px] text-white/55 sm:inline">
          Walkthrough · Formivo V2
        </span>
      </div>

      {playing ? (
        <div className="relative aspect-video w-full bg-brand-ink">
          <iframe
            src={EMBED_SRC}
            title="Formivo V2 walkthrough"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="size-full"
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          className="group relative block aspect-video w-full overflow-hidden text-left focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-brand-mint"
          aria-label="Play the Formivo V2 walkthrough on YouTube"
        >
          <img
            src={THUMBNAIL_SRC}
            alt="Formivo V2 walkthrough video thumbnail"
            width={1280}
            height={720}
            loading="eager"
            decoding="async"
            className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 bg-[linear-gradient(180deg,rgb(4_20_26/0.18)_0%,rgb(4_20_26/0.12)_45%,rgb(4_20_26/0.62)_100%)] transition-colors duration-300 group-hover:bg-[rgb(4_20_26/0.22)]"
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgb(4_20_26/0.28),transparent_58%)]"
          />

          <span className="absolute top-3 left-3 hidden items-center gap-2 rounded-full border border-white/20 bg-brand-ink/55 px-3 py-1 font-mono text-[10px] tracking-[0.12em] text-white/85 uppercase backdrop-blur-sm sm:top-4 sm:left-4 sm:inline-flex">
            <span className="live-dot" aria-hidden="true" />
            Product demo
          </span>
          <span className="absolute top-3 right-3 rounded-full border border-white/20 bg-brand-ink/55 px-2.5 py-1 font-mono text-[10px] text-white/80 backdrop-blur-sm sm:top-4 sm:right-4">
            YouTube
          </span>

          <span className="absolute inset-0 flex flex-col items-center justify-center gap-3">
            <span className="relative inline-flex size-16 items-center justify-center rounded-full border border-white/40 bg-white/15 shadow-[0_0_0_10px_rgb(255_255_255/0.06)] backdrop-blur-md transition-all duration-300 group-hover:scale-105 group-hover:bg-white/25 group-hover:shadow-[0_0_0_16px_rgb(255_255_255/0.08)] sm:size-[4.5rem]">
              <Play className="ml-0.5 size-6 fill-white text-white sm:size-7" aria-hidden="true" />
            </span>
            <span className="rounded-full bg-black/40 px-3 py-1 font-mono text-[10px] tracking-[0.12em] text-white/90 uppercase backdrop-blur-sm max-sm:px-2.5 max-sm:text-[9.5px] sm:text-[10.5px]">
              Play the walkthrough
            </span>
          </span>

          <span className="absolute inset-x-3 bottom-3 hidden items-center justify-between gap-3 sm:inset-x-4 sm:bottom-4 sm:flex">
            <span className="text-[11px] leading-5 font-medium text-white/85">
              Connect a form · manage every lead · share a read-only client view
            </span>
          </span>
        </button>
      )}

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "VideoObject",
          name: "Formivo V2 walkthrough",
          description:
            "A walkthrough of Formivo V2: connecting a website form, managing the submissions and sharing a read-only client view.",
          thumbnailUrl: [THUMBNAIL_SRC],
          uploadDate: "2026-11-29",
          duration: "PT1M57S",
          embedUrl: `https://www.youtube-nocookie.com/embed/${YOUTUBE_ID}`,
          contentUrl: WATCH_URL,
        }}
      />
    </figure>
  );
}
