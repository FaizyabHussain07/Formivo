"use client";

import { useState } from "react";

const GoogleMark = () => (
  <svg viewBox="0 0 18 18" aria-hidden className="size-[18px]">
    <path
      fill="#4285F4"
      d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z"
    />
    <path
      fill="#34A853"
      d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18Z"
    />
    <path
      fill="#FBBC05"
      d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33Z"
    />
    <path
      fill="#EA4335"
      d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.59C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z"
    />
  </svg>
);

/**
 * Google sign-in through the Managed Auth proxy.
 *
 * The browser posts to our own `/api/auth` handler, which forwards to Managed Auth
 * and returns the provider URL. No Google secret and no token is handled here.
 * The session cookie is set by the handler on our origin.
 */
export function GoogleButton({ next, label }: { next: string; label: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startGoogle(): Promise<void> {
    setPending(true);
    setError(null);
    try {
      const callbackURL = `${window.location.origin}/auth/google?next=${encodeURIComponent(next)}`;
      const response = await fetch("/api/auth/sign-in/social", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          provider: "google",
          callbackURL,
        }),
      });
      const payload = (await response.json().catch(() => null)) as { url?: string } | null;
      if (!response.ok || !payload?.url) {
        setError("Google sign-in is not available right now. Use email and password instead.");
        setPending(false);
        return;
      }
      window.location.assign(payload.url);
    } catch {
      setError("Google sign-in could not start. Check your connection and try again.");
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={startGoogle}
        disabled={pending}
        className="inline-flex h-10 w-full items-center justify-center gap-2.5 rounded-lg border border-border-strong bg-surface text-sm font-medium text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-60"
      >
        {pending ? (
          <span className="size-4 animate-spin rounded-full border-2 border-border-strong border-t-transparent" />
        ) : (
          <GoogleMark />
        )}
        {pending ? "Opening Google…" : label}
      </button>
      {error ? (
        <p role="alert" className="text-xs leading-5 text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
