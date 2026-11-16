import type { ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

export function SectionHeading({
  eyebrow,
  title,
  description,
  actions,
  align = "left",
  className,
  titleClassName,
}: {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  align?: "left" | "center";
  className?: string;
  titleClassName?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-5",
        align === "center" ? "items-center text-center" : "items-start",
        className,
      )}
    >
      <span className="eyebrow">{eyebrow}</span>
      <div
        className={cn(
          "w-full gap-4",
          align === "center"
            ? "flex flex-col items-center"
            : "grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end",
        )}
      >
        <h2
          className={cn(
            "min-w-0 max-w-2xl text-3xl leading-[1.12] font-semibold tracking-[-0.022em] text-balance text-foreground sm:text-4xl lg:text-[2.65rem]",
            titleClassName,
          )}
        >
          {title}
        </h2>
        {description ? (
          <p
            className={cn(
              "max-w-2xl text-[15px] leading-7 text-foreground-secondary sm:text-base",
              align === "center" ? "mx-auto" : "sm:col-start-1 sm:row-start-2",
            )}
          >
            {description}
          </p>
        ) : null}
        {actions ? (
          <div
            className={cn(
              "shrink-0",
              align === "left" && "sm:col-start-2 sm:row-start-1 sm:self-end",
            )}
          >
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );
}
