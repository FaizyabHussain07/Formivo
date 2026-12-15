"use client";

import { useState, type ReactNode } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

import { ThemeToggle } from "@/components/theme/theme-toggle";
import type { NavGroup, NavItem } from "@/config/navigation";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils/cn";

import { Logo } from "./logo";
import { MobileNav } from "./mobile-nav";
import { NavLink } from "./nav-link";
import { SidebarCollapsedContext } from "./sidebar-context";

type AppShellProps = {
  nav: NavItem[];
  groups?: NavGroup[];
  navLabel: string;
  contextLabel: string;
  homeHref: string;
  exactHrefs?: string[];
  footer?: ReactNode;
  /** Optional primary action under the brand, for example "New form". */
  primaryAction?: ReactNode;
  children: ReactNode;
};

/**
 * Authenticated application frame: a persistent sidebar on desktop and a sheet
 * menu below `lg`. The sidebar collapses to an icon rail. Follows the global
 * light/dark theme rather than forcing one.
 */
export function AppShell({
  nav,
  groups,
  navLabel,
  contextLabel,
  homeHref,
  exactHrefs = [],
  footer,
  primaryAction,
  children,
}: AppShellProps) {
  const sections: NavGroup[] = groups ?? [{ label: navLabel, items: nav }];
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="flex min-h-full flex-1 bg-background text-foreground">
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border bg-surface transition-[width] duration-200 lg:flex",
          collapsed ? "w-[76px]" : "w-64",
        )}
      >
        <div
          className={cn(
            "group/sidebar relative flex h-16 shrink-0 items-center gap-2 border-b border-border",
            collapsed ? "justify-center px-2" : "px-4",
          )}
        >
          <Logo href={homeHref} compact={collapsed} />
          {collapsed ? null : (
            <Badge tone="accent" className="ml-auto">
              {contextLabel}
            </Badge>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={cn(
              "inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-foreground-secondary transition-colors hover:bg-surface-muted hover:text-foreground",
              collapsed
                ? "absolute inset-0 m-auto size-full rounded-none border-0 opacity-0 group-hover/sidebar:opacity-100 focus-visible:opacity-100"
                : "ml-1",
            )}
          >
            {collapsed ? (
              <PanelLeftOpen className="size-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="size-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {primaryAction && !collapsed ? (
          <div className="border-b border-border px-3 py-3">{primaryAction}</div>
        ) : null}

        <nav
          aria-label={navLabel}
          className={cn(
            "no-scrollbar flex flex-1 flex-col gap-6 overflow-y-auto py-4",
            collapsed ? "px-2" : "px-3",
          )}
        >
          {sections.map((section) => (
            <div key={section.label} className="flex flex-col gap-1">
              {section.label && !collapsed ? (
                <p className="px-2.5 pb-1.5 text-[10px] font-semibold tracking-[0.16em] text-foreground-muted uppercase">
                  {section.label}
                </p>
              ) : null}
              <ul className="flex flex-col gap-1">
                {section.items.map((item) => (
                  <li key={item.href}>
                    <NavLink
                      item={item}
                      variant="side"
                      exact={exactHrefs.includes(item.href)}
                      collapsed={collapsed}
                    />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <SidebarCollapsedContext.Provider value={collapsed}>
          <div
            className={cn(
              "border-t border-border bg-surface",
              collapsed ? "flex justify-center p-2" : "p-3",
            )}
            data-tour="workspace"
          >
            {footer}
          </div>
        </SidebarCollapsedContext.Provider>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/90 px-4 backdrop-blur lg:hidden">
          <div className="flex min-w-0 items-center gap-2">
            <Logo href={homeHref} />
            <Badge className="hidden sm:inline-flex">{contextLabel}</Badge>
          </div>
          <div className="flex min-w-0 items-center gap-2">
            <SidebarCollapsedContext.Provider value={false}>
              {footer ? <div className="min-w-0">{footer}</div> : null}
            </SidebarCollapsedContext.Provider>
            <ThemeToggle />
            <MobileNav items={nav} groups={groups} label={navLabel} exactHrefs={exactHrefs} />
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 focus:outline-none">
          <div className="mx-auto w-full max-w-[84rem] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
