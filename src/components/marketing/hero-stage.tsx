"use client";

import { Play } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";

import { AccessMockup, ClientPortalMockup, LeadDetailMockup } from "@/components/marketing/mockups";
import { ProductPreview } from "@/components/marketing/product-preview";
import { cn } from "@/lib/utils/cn";

/**
 * The dark product stage that anchors the hero. Four real screens from the
 * workspace, presented as previews with sample data. Tabs follow the WAI-ARIA
 * tabs pattern: roving tabindex, arrow/Home/End keys, one visible panel.
 */
const views = [
  {
    id: "workspace",
    label: "Workspace",
    hint: "Every form, one list",
    visual: <ProductPreview />,
  },
  {
    id: "submission",
    label: "Submission",
    hint: "The complete record",
    visual: <LeadDetailMockup />,
  },
  {
    id: "portal",
    label: "Client portal",
    hint: "Read-only, one form",
    visual: <ClientPortalMockup />,
  },
  {
    id: "access",
    label: "Access",
    hint: "Invite and revoke",
    visual: <AccessMockup />,
  },
];

export function HeroStage() {
  const [active, setActive] = useState(views[0]!.id);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = views.find((view) => view.id === active) ?? views[0]!;

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = views.length - 1;
    let next: number | null = null;

    if (event.key === "ArrowRight" || event.key === "ArrowDown")
      next = index === last ? 0 : index + 1;
    if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = index === 0 ? last : index - 1;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = last;

    if (next === null) return;
    event.preventDefault();
    setActive(views[next]!.id);
    tabRefs.current[next]?.focus();
  }

  return (
    <div className="stage-dark relative overflow-hidden rounded-2xl border border-white/10 shadow-[0_60px_150px_-70px_rgb(0_0_0/0.85)]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_50%_-10%,rgb(45_212_191/0.16),transparent_70%)]"
      />

      <div className="relative flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
        <p className="flex items-center gap-2 font-mono text-[10px] tracking-[0.14em] text-white/45 uppercase">
          <span className="live-dot" aria-hidden="true" />
          formivo / workspace
        </p>
        <div className="flex items-center gap-4">
          <p className="hidden font-mono text-[10px] text-white/35 sm:block">
            Previews use sample data
          </p>
          <Link
            href="#demo"
            className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-white/80 transition-colors hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
          >
            <Play className="size-2.5 fill-current" aria-hidden="true" />
            Product demo
          </Link>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Product views"
        className="relative flex gap-1 overflow-x-auto border-b border-white/10 px-2 py-2 sm:px-3"
      >
        {views.map((view, index) => {
          const selected = view.id === current.id;
          return (
            <button
              key={view.id}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`stage-tab-${view.id}`}
              aria-selected={selected}
              aria-controls={`stage-panel-${view.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(view.id)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={cn(
                "shrink-0 rounded-lg px-3.5 py-2 text-left transition-all duration-200 sm:px-4",
                selected
                  ? "bg-white text-brand-ink shadow-sm"
                  : "text-white/55 hover:bg-white/[0.07] hover:text-white/85",
              )}
            >
              <span className="block text-[12px] font-semibold">{view.label}</span>
              <span
                className={cn(
                  "hidden text-[10px] sm:block",
                  selected ? "text-brand-ink/55" : "text-white/35",
                )}
              >
                {view.hint}
              </span>
            </button>
          );
        })}
      </div>

      <div className="relative bg-[#0b2128] p-2.5 sm:p-4 lg:p-5">
        {views.map((view) => (
          <div
            key={view.id}
            role="tabpanel"
            id={`stage-panel-${view.id}`}
            aria-labelledby={`stage-tab-${view.id}`}
            hidden={view.id !== current.id}
            className="min-h-[360px] min-w-0 sm:min-h-[420px]"
          >
            {view.visual}
          </div>
        ))}
      </div>
    </div>
  );
}
