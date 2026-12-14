import type { NavIconName } from "@/components/layout/nav-icons";

export type NavItem = {
  href: string;
  label: string;
  icon?: NavIconName;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

export const marketingNav: NavItem[] = [
  { href: "/features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
  { href: "/docs", label: "Docs" },
  { href: "/guides", label: "Guides" },
  { href: "/blog", label: "Blog" },
];

export const legalNav: NavItem[] = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

export const developerNav: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: "overview" },
  { href: "/forms", label: "Forms", icon: "forms" },
  { href: "/submissions", label: "Submissions", icon: "submissions" },
  { href: "/notifications", label: "Notifications", icon: "notifications" },
  { href: "/analytics", label: "Analytics", icon: "analytics" },
  { href: "/clients", label: "Client access", icon: "clients" },
  { href: "/billing", label: "Billing", icon: "billing" },
  { href: "/settings", label: "Settings", icon: "settings" },
];

export const developerNavGroups: NavGroup[] = [
  { label: "", items: developerNav.slice(0, 5) },
  { label: "Manage", items: developerNav.slice(5) },
];

export const clientNav: NavItem[] = [
  { href: "/client", label: "Shared forms", icon: "forms" },
  { href: "/client/notifications", label: "Notifications", icon: "notifications" },
  { href: "/client/settings", label: "Settings", icon: "settings" },
];

export const clientNavGroups: NavGroup[] = [{ label: "Client portal", items: clientNav }];
