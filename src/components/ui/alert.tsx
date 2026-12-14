import { AlertTriangle, CheckCircle2, Info, XCircle, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

export type AlertTone = "info" | "success" | "warning" | "error";

const tones: Record<AlertTone, { className: string; icon: LucideIcon }> = {
  info: { className: "border-border bg-surface", icon: Info },
  success: { className: "border-success/30 bg-success/10", icon: CheckCircle2 },
  warning: { className: "border-warning/30 bg-warning/10", icon: AlertTriangle },
  error: { className: "border-error/30 bg-error/10", icon: XCircle },
};

const iconColor: Record<AlertTone, string> = {
  info: "text-brand-mint",
  success: "text-success",
  warning: "text-warning",
  error: "text-error",
};

type AlertProps = {
  tone?: AlertTone;
  title: ReactNode;
  children?: ReactNode;
  className?: string;
};

/** Errors are announced assertively (role="alert"); other tones politely (role="status"). */
export function Alert({ tone = "info", title, children, className }: AlertProps) {
  const { className: toneClass, icon: Icon } = tones[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("flex gap-2.5 rounded border p-3.5", toneClass, className)}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", iconColor[tone])} aria-hidden="true" />
      <div className="flex flex-col gap-1">
        <p className="text-[13px] leading-5 font-semibold text-foreground">{title}</p>
        {children ? (
          <div className="text-[13px] leading-5 text-foreground-secondary">{children}</div>
        ) : null}
      </div>
    </div>
  );
}
