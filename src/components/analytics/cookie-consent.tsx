"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { readConsentChoice, setConsent } from "@/lib/analytics/client";

/** Fired by the footer link so the choice can be changed at any time. */
const OPEN_CONSENT_EVENT = "formivo:open-consent";

export function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(readConsentChoice() === null);
    const open = () => setVisible(true);
    window.addEventListener(OPEN_CONSENT_EVENT, open);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, open);
  }, []);

  function choose(granted: boolean) {
    setConsent(granted);
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="cookie-consent-title"
      aria-describedby="cookie-consent-body"
      className="fixed inset-x-3 bottom-3 z-[60] rounded-xl border border-border bg-surface p-4 shadow-[0_20px_60px_-20px_rgb(11_18_32/0.45)] sm:right-5 sm:bottom-5 sm:left-auto sm:w-[400px]"
    >
      <p id="cookie-consent-title" className="text-sm font-semibold text-foreground">
        Cookies and analytics
      </p>
      <p
        id="cookie-consent-body"
        className="mt-1.5 text-[12.5px] leading-5 text-foreground-secondary"
      >
        Google Analytics starts in consent mode and stores nothing until you accept. PostHog and
        Clarity load only if you accept. They show which pages help and where visitors get stuck.
        Sign-in, theme and this choice always work without them.
      </p>
      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => choose(true)}
          className="rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90"
        >
          Accept analytics
        </button>
        <button
          type="button"
          onClick={() => choose(false)}
          className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground-secondary transition-colors hover:bg-surface-muted hover:text-foreground"
        >
          Essential only
        </button>
        <Link href="/privacy#cookies" className="ml-auto text-xs text-accent hover:underline">
          Privacy details
        </Link>
      </div>
    </div>
  );
}

export function CookieSettingsButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))}
      className="text-left text-foreground-secondary transition-colors hover:text-foreground"
    >
      Cookie settings
    </button>
  );
}
