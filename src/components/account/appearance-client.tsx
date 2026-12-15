"use client";

import { useTheme, applyTheme } from "@/components/theme/theme-toggle";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type AppearanceClientProps = {
  onToggle?: () => void;
  className?: string;
};

export function AppearanceClient({ onToggle, className }: AppearanceClientProps) {
  const theme = useTheme();
  const current = theme;

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 text-sm",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => {
          applyTheme(current === "dark" ? "light" : "dark");
          onToggle?.();
        }}
        className="inline-flex size-7 items-center justify-center rounded-md border border-border bg-surface text-foreground-secondary transition-colors hover:bg-surface-muted hover:text-foreground"
        aria-label={current === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      >
        {current === "dark" ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
      </button>
      <span className="text-foreground-secondary">
        {current === "dark" ? "Dark theme" : "Light theme"}
      </span>
    </div>
  );
}
