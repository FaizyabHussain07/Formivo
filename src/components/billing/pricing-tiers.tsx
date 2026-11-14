"use client";

import { Check } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { TierSubscribeButton } from "@/components/billing/tier-subscribe-button";
import { loadPaddle, lineItemTotal, type PaddleGlobal } from "@/components/billing/paddle-loader";
import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/utils/cn";

export type PricingTierView = {
  planKey: "light" | "pro" | "agency";
  name: string;
  description: string;
  features: string[];
  featured: boolean;
  priceId: { month: string; year: string };
};

type Cycle = "month" | "year";

/**
 * Localized tier prices from Paddle.
 *
 * The country comes from the server (`x-vercel-ip-country`). When it is absent the
 * preview omits the address entirely, so Paddle detects the visitor from their IP
 * instead of receiving a made-up country code. Only Paddle's `formattedTotals` strings
 * are rendered: no client-side price math and no re-formatting.
 */
export function PricingTiers({
  tiers,
  environment,
  clientToken,
  countryCode,
  annualAvailable,
  signedIn,
  email,
  checkoutEnabled,
  checkoutNote,
}: {
  tiers: PricingTierView[];
  environment: "sandbox" | "production";
  clientToken: string;
  countryCode: string | null;
  annualAvailable: boolean;
  signedIn: boolean;
  email: string | null;
  checkoutEnabled: boolean;
  checkoutNote: string;
}) {
  const [cycle, setCycle] = useState<Cycle>("month");
  const [totals, setTotals] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [paddle, setPaddle] = useState<PaddleGlobal | null>(null);

  const items = useMemo(
    () => tiers.map((tier) => ({ priceId: tier.priceId[cycle], quantity: 1 })),
    [tiers, cycle],
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const instance = await loadPaddle();
      if (cancelled) return;
      if (!instance) {
        setError("Paddle could not load, so live prices are unavailable in this browser.");
        return;
      }
      instance.Environment.set(environment);
      instance.Initialize({ token: clientToken });
      setPaddle(instance);
    })();
    return () => {
      cancelled = true;
    };
  }, [clientToken, environment]);

  useEffect(() => {
    if (!paddle) return;
    let cancelled = false;
    void (async () => {
      try {
        const result = await paddle.PricePreview({
          items,
          ...(countryCode ? { address: { countryCode } } : {}),
        });
        if (cancelled) return;
        const lineItems = result.data?.details?.lineItems ?? result.data?.details?.line_items ?? [];
        const next: Record<string, string> = {};
        lineItems.forEach((item, index) => {
          const total = lineItemTotal(item);
          const priceId = item.price?.id ?? items[index]?.priceId;
          if (priceId && total) next[priceId] = total;
        });
        setTotals(next);
        setError(null);
      } catch {
        if (!cancelled) setError("Paddle could not price these plans for your region right now.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [paddle, items, countryCode]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-3">
        <div
          role="group"
          aria-label="Billing cycle"
          className="inline-flex items-center rounded-full border border-border bg-surface p-1"
        >
          {(["month", "year"] as const).map((option) => {
            const disabled = option === "year" && !annualAvailable;
            const active = cycle === option;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={active}
                disabled={disabled}
                onClick={() => setCycle(option)}
                className={cn(
                  "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                  active ? "bg-accent text-accent-foreground" : "text-foreground-secondary",
                  !active && !disabled ? "hover:text-foreground" : null,
                  disabled ? "cursor-not-allowed opacity-50" : null,
                )}
              >
                {option === "month" ? "Monthly" : "Yearly"}
                {option === "year" ? (
                  <span className={cn("ml-1.5 text-xs", active ? "text-accent-foreground/80" : "text-foreground-muted")}>
                    save 2 months
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-foreground-muted">
          {countryCode
            ? `Prices localized for ${countryCode} by Paddle.`
            : "Prices localized for your location by Paddle."}
        </p>
      </div>

      {error ? <Alert tone="warning" title={error} /> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {tiers.map((tier) => {
          const total = totals[tier.priceId[cycle]];
          return (
            <section
              key={tier.planKey}
              aria-labelledby={`tier-${tier.planKey}`}
              className={cn(
                "relative flex flex-col gap-5 rounded-2xl border bg-surface p-6",
                tier.featured
                  ? "border-accent/60 shadow-[0_16px_40px_-24px_rgb(15_118_110/0.45)]"
                  : "border-border shadow-[0_1px_2px_rgb(11_31_28/0.04)]",
              )}
            >
              {tier.featured ? (
                <span className="absolute -top-3 left-6 rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-medium text-accent-foreground">
                  Most popular
                </span>
              ) : null}
              <div className="flex flex-col gap-1">
                <h2 id={`tier-${tier.planKey}`} className="text-[15px] font-semibold text-foreground">
                  {tier.name}
                </h2>
                <p className="text-sm text-foreground-secondary">{tier.description}</p>
              </div>
              <p className="flex items-baseline gap-1">
                <span
                  className="text-4xl font-semibold tracking-tight text-foreground"
                  aria-live="polite"
                >
                  {total ?? (error ? "—" : "…")}
                </span>
                <span className="text-sm text-foreground-muted">
                  {cycle === "month" ? "/ month" : "/ year"}
                </span>
              </p>
              {cycle === "year" && total ? (
                <p className="-mt-3 text-xs text-foreground-muted">Billed once a year.</p>
              ) : null}
              <ul className="flex flex-1 flex-col gap-2.5 text-sm text-foreground-secondary">
                {tier.features.map((feature) => (
                  <li key={feature} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                    {feature}
                  </li>
                ))}
              </ul>
              {checkoutEnabled && total ? (
                <TierSubscribeButton
                  plan={tier.planKey}
                  cycle={cycle}
                  label={signedIn ? `Subscribe to ${tier.name}` : `Choose ${tier.name}`}
                  variant={tier.featured ? "primary" : "secondary"}
                  signedIn={signedIn}
                  email={email}
                />
              ) : (
                <p className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-center text-xs text-foreground-muted">
                  {checkoutEnabled ? "Loading price…" : checkoutNote}
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
