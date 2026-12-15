import type { ComponentProps } from "react";

import { cn } from "@/lib/utils/cn";

export function Label({ className, ...props }: ComponentProps<"label">) {
  return (
    <label
      className={cn("text-[12px] leading-4 font-medium text-foreground-secondary", className)}
      {...props}
    />
  );
}
