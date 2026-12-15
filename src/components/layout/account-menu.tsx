"use client";

import Link from "next/link";
import { CreditCard, LogOut, Moon, Palette, Settings, Sun, UserRound } from "lucide-react";
import { usePathname } from "next/navigation";

import { signOutAction } from "@/app/(auth)/actions";
import { AccountMenuButton } from "@/components/account/account-menu-button";
import { Avatar } from "@/components/account/avatar";
import { useSession } from "@/components/auth/session-hook";
import { applyTheme, useTheme } from "@/components/theme/theme-toggle";

type AccountMenuProps = {
  name: string;
  email: string;
  context?: string;
  profileHref: string;
  settingsHref: string;
  billingHref?: string;
  badge?: string;
};

export function AccountMenu({
  name,
  email,
  context,
  profileHref,
  settingsHref,
  billingHref,
  badge,
}: AccountMenuProps) {
  const [open, setOpen] = useSession();
  const pathname = usePathname();
  const theme = useTheme();
  const isDark = theme === "dark";

  if (!name) return null;

  const close = () => setOpen(false);
  const isActive = (href: string) => {
    const base = href.split("#")[0] ?? href;
    return pathname === base || pathname.startsWith(base + "/");
  };

  return (
    <AccountMenuButton
      avatar={<Avatar name={name} email={email} size={32} />}
      label={context ?? name}
      open={open}
      onOpenChange={setOpen}
    >
      <div className="shadow-pop overflow-hidden rounded-xl border border-border bg-surface">
        <div className="flex items-center gap-3 border-b border-border px-3 py-3">
          <Avatar name={name} email={email} size={36} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">{name}</p>
            <p className="truncate text-xs text-foreground-muted">{email}</p>
            {context || badge ? (
              <p className="mt-0.5 truncate text-[11px] text-foreground-muted">
                {context ?? badge}
              </p>
            ) : null}
          </div>
        </div>

        <div className="py-1">
          <MenuLink href={profileHref} active={isActive(profileHref)} onNavigate={close}>
            <UserRound className="size-3.5 text-foreground-muted" aria-hidden="true" />
            <span>Profile</span>
          </MenuLink>
          <MenuLink href={settingsHref} active={isActive(settingsHref)} onNavigate={close}>
            <Settings className="size-3.5 text-foreground-muted" aria-hidden="true" />
            <span>Settings</span>
          </MenuLink>
          <div className="flex items-center gap-2 px-3 py-1.5 text-sm text-foreground-secondary">
            <Palette className="size-3.5 text-foreground-muted" aria-hidden="true" />
            <span>Appearance</span>
            <button
              type="button"
              onClick={() => applyTheme(isDark ? "light" : "dark")}
              aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
              title={isDark ? "Switch to light theme" : "Switch to dark theme"}
              aria-pressed={isDark}
              className="ml-auto inline-flex size-7 items-center justify-center rounded-md border border-border text-foreground-secondary transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              {isDark ? (
                <Sun className="size-3.5" aria-hidden="true" />
              ) : (
                <Moon className="size-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
          {billingHref ? (
            <MenuLink href={billingHref} active={isActive(billingHref)} onNavigate={close}>
              <CreditCard className="size-3.5 text-foreground-muted" aria-hidden="true" />
              <span>Billing</span>
            </MenuLink>
          ) : null}
        </div>

        <div className="border-t border-border py-1">
          <form action={signOutAction}>
            <button
              type="submit"
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-foreground-secondary transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              <LogOut className="size-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </form>
        </div>
      </div>
    </AccountMenuButton>
  );
}

function MenuLink({
  href,
  active,
  onNavigate,
  children,
}: {
  href: string;
  active: boolean;
  onNavigate: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className={`flex items-center gap-2 px-3 py-2 text-sm transition-colors ${
        active
          ? "bg-surface-muted font-medium text-foreground"
          : "text-foreground-secondary hover:bg-surface-muted hover:text-foreground"
      }`}
    >
      {children}
    </Link>
  );
}
