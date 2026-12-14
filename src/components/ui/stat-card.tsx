import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  className?: string;
}) {
  const shortHint = typeof hint === "string" && hint.length <= 28;
  return (
    <div
      className={cn(
        "group flex h-full flex-col justify-between gap-4 rounded-xl border border-border bg-surface p-4 transition-colors hover:border-border-strong sm:p-5",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[12px] leading-4 font-medium tracking-[0.02em] text-foreground-muted">
          {label}
        </p>
        {Icon ? (
          <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-surface-muted text-accent">
            <Icon className="size-4" aria-hidden="true" />
          </span>
        ) : null}
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[26px] leading-8 font-semibold tracking-[-0.03em] text-foreground tabular-nums">
            {value}
          </p>
          {hint && shortHint ? (
            <p className="shrink-0 rounded-full bg-surface-muted px-2 py-0.5 text-[11px] leading-4 font-medium text-foreground-muted tabular-nums">
              {hint}
            </p>
          ) : null}
        </div>
        {hint && !shortHint ? (
          <p className="text-[11px] leading-4 text-foreground-muted">{hint}</p>
        ) : null}
      </div>
    </div>
  );
}

export function UsageBar({ used, limit, label }: { used: number; limit: number; label: string }) {
  const ratio = limit <= 0 ? 0 : Math.min(100, Math.round((used / limit) * 100));
  const nearLimit = ratio >= 80;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] font-medium text-foreground">{label}</span>
        <span className="text-[12px] text-foreground-muted tabular-nums">
          {used.toLocaleString("en-US")} / {limit.toLocaleString("en-US")}
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={Math.min(used, limit)}
        aria-label={label}
        className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width]",
            nearLimit ? "bg-warning" : "bg-accent",
          )}
          style={{ width: `${ratio}%` }}
        />
      </div>
      <p className="text-[11px] leading-4 text-foreground-muted">
        {nearLimit
          ? "You are close to your monthly limit. Upgrade before submissions start failing."
          : `${Math.max(0, limit - used).toLocaleString("en-US")} submissions remaining this month.`}
      </p>
    </div>
  );
}
