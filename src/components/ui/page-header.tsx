import type { ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

type PageHeaderProps = {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
  className?: string;
};

/** Quiet page title block: 24px title, muted context line, actions on the right. */
export function PageHeader({ title, description, actions, eyebrow, className }: PageHeaderProps) {
  return (
    <div
      className={cn("flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}
    >
      <div className="flex min-w-0 flex-col gap-1">
        {eyebrow ? (
          <p className="text-[12px] leading-4 font-medium text-foreground-muted">{eyebrow}</p>
        ) : null}
        <h1 className="text-[26px] leading-9 font-semibold tracking-[-0.03em] text-foreground">
          {title}
        </h1>
        {description ? (
          <p className="max-w-2xl text-[13px] leading-6 text-foreground-muted">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
