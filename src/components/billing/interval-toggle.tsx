"use client";

import { cn } from "@/lib/utils/cn";
import type { BillingInterval } from "@/lib/billing/plans";

/**
 * Monthly / Yearly switch. A plain button group with aria-pressed so it works with
 * screen readers and keyboards without inventing a custom listbox.
 */
export function IntervalToggle({
  value,
  onChange,
  yearlyAvailable = true,
  className,
}: {
  value: BillingInterval;
  onChange: (value: BillingInterval) => void;
  yearlyAvailable?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <div
        role="group"
        aria-label="Billing interval"
        className="inline-flex items-center gap-1 rounded-full border border-border bg-surface p-1 shadow-[0_1px_2px_rgb(11_31_28/0.04)]"
      >
        {(["month", "year"] as const).map((interval) => {
          const active = value === interval;
          return (
            <button
              key={interval}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(interval)}
              className={cn(
                "relative inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
                active
                  ? "bg-accent text-accent-foreground shadow-[0_1px_2px_rgb(15_118_110/0.25)]"
                  : "text-foreground-secondary hover:text-foreground",
              )}
            >
              {interval === "month" ? "Monthly" : "Yearly"}
              {interval === "year" ? (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase",
                    active ? "bg-white/15 text-accent-foreground" : "bg-success/10 text-success",
                  )}
                >
                  2 months free
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      {!yearlyAvailable ? (
        <p className="text-xs text-foreground-muted">
          Yearly checkout is being configured. Monthly billing is available now.
        </p>
      ) : null}
    </div>
  );
}
