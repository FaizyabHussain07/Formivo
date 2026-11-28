"use client";

import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";

import { completeWelcomeTourAction } from "@/app/(developer)/dashboard/actions";
import { Button } from "@/components/ui/button";

/**
 * First-run tour. It is deliberately small and dismissible: a new developer sees it
 * once, everyone else never sees it, and Settings can replay it on request.
 *
 * The tour highlights real elements through a CSS class instead of an overlay, so the
 * page stays scrollable and an element that is not on screen (for example the desktop
 * sidebar on a phone) is simply not highlighted rather than inventing a target.
 */
type TourStep = {
  title: string;
  body: string;
  target?: string;
  hint?: string;
};

const STEPS: TourStep[] = [
  {
    title: "Welcome to Formivo",
    body: "Formivo gives your existing forms one reliable endpoint. No builder, no API key and nothing to install. This short tour shows where everything lives.",
  },
  {
    title: "Your workspace",
    body: "Your workspace holds your forms, leads and plan. Your name, email and plan badge are at the bottom of the sidebar, along with the theme switch. One account owns one workspace.",
    target: '[data-tour="workspace"]',
    hint: "On a phone the same panel is behind the menu button.",
  },
  {
    title: "Forms",
    body: "Every endpoint you connect is a form. Each form keeps its own leads, client access and settings, so separate websites and separate clients never mix.",
    target: '[data-tour="forms"]',
  },
  {
    title: "Your starter form",
    body: "We created My First Form with your workspace so you can test the full flow immediately. Rename it, or pause it and create a form for a real project.",
    target: '[data-tour="starter-form"]',
  },
  {
    title: "The endpoint",
    body: "Each form has one public POST endpoint. Paste it into an HTML form, a server route or an AI coding prompt. It accepts JSON, form-encoded and multipart bodies and returns a lead id.",
    target: '[data-tour="endpoint"]',
  },
  {
    title: "Submissions",
    body: "These counters show active forms, leads received this period, total leads and new leads waiting for review. The usage bar follows your plan's monthly limit.",
    target: '[data-tour="stats"]',
  },
  {
    title: "Lead management",
    body: "Open any lead to read the full payload and move it through new, read, contacted, qualified, converted or archived. You can search, filter and export CSV on the plan that includes it.",
    target: '[data-tour="leads"]',
  },
  {
    title: "Client portals",
    body: "Invite a client to see one form's leads without exposing the rest of your workspace. A client signs in to their own portal and only ever sees the forms you shared.",
    target: '[data-tour="clients"]',
  },
  {
    title: "You're ready",
    body: "That is the whole product. Copy a form's endpoint, send one test submission, and you will see the lead here within a second. You can replay this tour from Settings whenever you want.",
  },
];

const TOTAL = STEPS.length;

export function WelcomeTour({ start }: { start: boolean }) {
  const [open, setOpen] = useState(start);
  const [index, setIndex] = useState(0);
  const [, startTransition] = useTransition();
  const cardRef = useRef<HTMLDivElement>(null);
  const step = STEPS[index] ?? STEPS[0]!;

  const finish = useCallback(() => {
    setOpen(false);
    // Persisting is best-effort: the tour closes either way and can be replayed.
    startTransition(() => {
      void completeWelcomeTourAction().catch(() => undefined);
    });
  }, []);

  const goTo = useCallback((next: number) => {
    setIndex(Math.min(Math.max(next, 0), TOTAL - 1));
  }, []);

  // Highlight only elements that are actually rendered and visible.
  useEffect(() => {
    if (!open || !step.target) return;
    const element = document.querySelector<HTMLElement>(step.target);
    if (!element) return;
    const hasBox = element.getClientRects().length > 0 && element.offsetParent !== null;
    if (!hasBox) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    element.classList.add("formivo-tour-target");
    return () => element.classList.remove("formivo-tour-target");
  }, [open, step.target]);

  useEffect(() => {
    if (open) cardRef.current?.focus();
  }, [open, index]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        finish();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        if (index === TOTAL - 1) finish();
        else goTo(index + 1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        goTo(index - 1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, index, finish, goTo]);

  if (!open) return null;

  const last = index === TOTAL - 1;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[70] p-3 sm:right-6 sm:bottom-6 sm:left-auto sm:w-[420px] sm:p-0">
      <div
        ref={cardRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="false"
        aria-labelledby="welcome-tour-title"
        aria-describedby="welcome-tour-body"
        className="pointer-events-auto flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-[0_24px_60px_-24px_rgb(11_18_32/0.45)] outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10.5px] font-semibold tracking-[0.14em] text-accent uppercase">
              Step {index + 1} of {TOTAL}
            </span>
            <div aria-hidden="true" className="flex gap-1">
              {STEPS.map((item, dot) => (
                <span
                  key={item.title}
                  className={
                    dot === index
                      ? "size-1.5 rounded-full bg-accent"
                      : "size-1.5 rounded-full bg-border-strong"
                  }
                />
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={finish}
            aria-label="Skip the welcome tour"
            className="-mt-1 -mr-1 rounded-md p-1 text-foreground-muted transition-colors hover:bg-surface-muted hover:text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div aria-live="polite" className="flex flex-col gap-1.5">
          <h2 id="welcome-tour-title" className="text-[15px] font-semibold text-foreground">
            {step.title}
          </h2>
          <p id="welcome-tour-body" className="text-[13px] leading-6 text-foreground-secondary">
            {step.body}
          </p>
          {step.hint ? (
            <p className="text-[11.5px] leading-5 text-foreground-muted">{step.hint}</p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => goTo(index - 1)}
            disabled={index === 0}
          >
            <ArrowLeft aria-hidden="true" />
            Back
          </Button>
          <div className="flex items-center gap-2">
            {!last ? (
              <Button type="button" variant="ghost" size="sm" onClick={finish}>
                Skip
              </Button>
            ) : null}
            <Button type="button" size="sm" onClick={() => (last ? finish() : goTo(index + 1))}>
              {last ? "Start using Formivo" : "Next"}
              {!last ? <ArrowRight aria-hidden="true" /> : null}
            </Button>
          </div>
        </div>
        <p className="text-[10.5px] text-foreground-muted">
          Use the arrow keys to move, Esc to close. Replay this tour from Settings.
        </p>
      </div>
    </div>
  );
}
