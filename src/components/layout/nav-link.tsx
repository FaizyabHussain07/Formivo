"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import type { NavItem } from "@/config/navigation";
import { cn } from "@/lib/utils/cn";

import { navIcons } from "./nav-icons";

export function isActivePath(pathname: string, href: string, exact = false): boolean {
  if (exact || href === "/") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

type NavLinkProps = {
  item: NavItem;
  variant?: "top" | "side";
  exact?: boolean;
  collapsed?: boolean;
  onNavigate?: () => void;
};

export function NavLink({ item, variant = "top", exact, collapsed, onNavigate }: NavLinkProps) {
  const pathname = usePathname();
  const active = isActivePath(pathname, item.href, exact);
  const Icon = item.icon ? navIcons[item.icon] : undefined;

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      title={collapsed ? item.label : undefined}
      aria-label={collapsed ? item.label : undefined}
      className={cn(
        "transition-colors",
        variant === "top" &&
          "rounded-lg px-3 py-2 text-[13.5px] text-foreground-secondary hover:text-foreground aria-[current=page]:font-medium aria-[current=page]:text-foreground",
        variant === "side" &&
          "group relative flex items-center gap-2.5 rounded-lg border border-transparent px-2.5 py-2 text-[13px] font-medium text-foreground-secondary transition-colors hover:bg-surface-muted/70 hover:text-foreground aria-[current=page]:border-border aria-[current=page]:bg-surface-muted aria-[current=page]:text-foreground",
        variant === "side" && collapsed && "justify-center px-0",
      )}
    >
      {variant === "side" && !collapsed ? (
        <span
          aria-hidden="true"
          className={cn(
            "absolute top-1/2 left-0 h-4 w-0.5 -translate-y-1/2 rounded-full bg-brand-mint transition-opacity",
            active ? "opacity-100" : "opacity-0",
          )}
        />
      ) : null}
      {Icon ? (
        <Icon
          className={cn(
            "size-[17px] shrink-0 transition-colors",
            active
              ? "text-brand-mint"
              : "text-foreground-muted group-hover:text-foreground-secondary",
          )}
          aria-hidden="true"
        />
      ) : null}
      {collapsed ? null : <span className="min-w-0 flex-1 truncate">{item.label}</span>}
    </Link>
  );
}
