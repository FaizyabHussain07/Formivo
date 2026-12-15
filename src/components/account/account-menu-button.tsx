"use client";

import * as React from "react";

import { ThemeToggle } from "@/components/theme/theme-toggle";
import { useSidebarCollapsed } from "@/components/layout/sidebar-context";

type AccountMenuButtonProps = {
  avatar: React.ReactNode;
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
};

const PANEL_WIDTH = 256;
const VIEWPORT_MARGIN = 8;

/**
 * The trigger lives in the shell footer at the bottom-left of the window. The panel is
 * placed with fixed coordinates so it opens upward, never leaves the viewport and is
 * never clipped by the sidebar.
 */
export function AccountMenuButton({
  avatar,
  label,
  open,
  onOpenChange,
  children,
}: AccountMenuButtonProps) {
  const compact = useSidebarCollapsed();
  const containerRef = React.useRef<HTMLDivElement>(null);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const [position, setPosition] = React.useState<{
    left: number;
    top?: number;
    bottom?: number;
  } | null>(null);

  const place = React.useCallback(() => {
    const button = buttonRef.current;
    if (!button) return;

    const rect = button.getBoundingClientRect();
    const width = Math.min(PANEL_WIDTH, window.innerWidth - VIEWPORT_MARGIN * 2);
    const left = Math.min(
      Math.max(rect.left, VIEWPORT_MARGIN),
      window.innerWidth - width - VIEWPORT_MARGIN,
    );

    const spaceBelow = window.innerHeight - rect.bottom;
    const opensUp = spaceBelow < 380;

    setPosition(
      opensUp
        ? { left, bottom: window.innerHeight - rect.top + VIEWPORT_MARGIN }
        : { left, top: rect.bottom + VIEWPORT_MARGIN },
    );
  }, []);

  const toggle = () => {
    if (open) {
      setPosition(null);
    } else {
      place();
    }
    onOpenChange(!open);
  };

  React.useEffect(() => {
    if (!open) return;

    place();

    const onPointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        onOpenChange(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onOpenChange(false);
    };

    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onOpenChange, place]);

  return (
    <div
      ref={containerRef}
      className={compact ? "relative flex justify-center" : "relative flex items-center gap-1.5"}
    >
      {compact ? null : <ThemeToggle className="size-8 shrink-0 rounded-full" />}
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account menu for ${label}`}
        title={compact ? label : undefined}
        className={
          compact
            ? "inline-flex items-center justify-center rounded-full border border-border bg-surface p-1 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-surface-muted"
            : "inline-flex min-w-0 flex-1 items-center gap-2 rounded-full border border-border bg-surface px-2.5 py-1.5 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-surface-muted hover:text-foreground"
        }
      >
        {avatar}
        {compact ? null : <span className="max-w-[140px] truncate">{label}</span>}
        <svg
          className={`ml-1 size-3.5 shrink-0 transition-transform ${open ? "rotate-180" : ""} ${compact ? "hidden" : ""}`}
          viewBox="0 0 12 12"
          aria-hidden="true"
        >
          <path
            d="M3 4.5l3 3 3-3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open && position ? (
        <div
          role="menu"
          style={{
            position: "fixed",
            left: `${position.left}px`,
            top: position.top === undefined ? undefined : `${position.top}px`,
            bottom: position.bottom === undefined ? undefined : `${position.bottom}px`,
            width: `min(${PANEL_WIDTH}px, calc(100vw - ${VIEWPORT_MARGIN * 2}px))`,
            maxHeight: "min(70vh, 420px)",
            overflowY: "auto",
          }}
          className="z-50"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
