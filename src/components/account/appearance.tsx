"use client";

import { Sun, Moon } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type AppearanceProps = {
  appearance: "light" | "dark";
  className?: string;
};

export function Appearance({ appearance, className }: AppearanceProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground-secondary",
        className,
      )}
    >
      {appearance === "dark" ? (
        <Moon className="size-4" aria-hidden="true" />
      ) : (
        <Sun className="size-4" aria-hidden="true" />
      )}
      <span>{appearance === "dark" ? "Dark mode" : "Light mode"}</span>
    </div>
  );
}
