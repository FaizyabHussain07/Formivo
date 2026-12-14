import { siteConfig } from "@/config/site";

/**
 * Canonical origin for every indexable URL. It is a build-time constant on purpose:
 * canonicals, Open Graph URLs, sitemaps and structured data must never depend on the
 * runtime deployment host (preview domains, localhost, etc.).
 */
export const SITE_URL = siteConfig.productionUrl;

/** Absolute canonical URL for a public page. Nested paths carry no trailing slash, so
 * the homepage canonical, sitemap entry and social URL are all the same string. */
export function canonicalUrl(path = "/"): string {
  if (path === "/" || path === "") return `${SITE_URL}/`;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${normalized}`;
}

export type OgKind = "product" | "blog" | "guide" | "comparison" | "docs";

/** Absolute URL of the generated social card for a page.
 *
 * Content pages use the dynamic `/og` route so each shared link has a distinct card.
 * The homepage and brand-level shares use a static product card instead.
 */
export function ogImageUrl({
  title,
  subtitle,
  kind = "product",
}: {
  title: string;
  subtitle?: string;
  kind?: OgKind;
}): string {
  const params = new URLSearchParams({ title, kind });
  if (subtitle) params.set("subtitle", subtitle);
  return `${SITE_URL}/og?${params.toString()}`;
}

/** Static social card for the homepage and brand-level shares.
 *
 * It is a single production asset, so the main product card does not depend on a
 * runtime image route and can be validated and cached as one file.
 */
export const SITE_SOCIAL_IMAGE = {
  url: `${SITE_URL}/og-product.jpg`,
  width: 1200,
  height: 630,
  alt:
    "Formivo, forms to leads and leads to clients. A simple form backend for developers and agencies.",
} as const;

/** Ready-made `openGraph.images` / `twitter.images` entry for a page. */
export function socialImage({
  title,
  subtitle,
  kind,
  alt,
}: {
  title: string;
  subtitle?: string;
  kind?: OgKind;
  alt?: string;
}) {
  return {
    url: ogImageUrl({ title, subtitle, kind }),
    width: 1200,
    height: 630,
    alt: alt ?? title,
  };
}

/** Robots rules: public marketing and docs are open, application routes are closed. */
const PRIVATE_PREFIXES = [
  "/admin",
  "/dashboard",
  "/forms",
  "/submissions",
  "/analytics",
  "/clients",
  "/billing",
  "/settings",
  "/client",
  "/invite",
  "/api",
  "/auth",
  "/login",
  "/signup",
  "/verify",
  "/checkout",
  "/forgot-password",
  "/reset-password",
] as const;

export const DISALLOWED_PATHS: string[] = [...PRIVATE_PREFIXES];

export const SITEMAP_PATHS = [
  "/",
  "/features",
  "/how-it-works",
  "/client-portal",
  "/pricing",
  "/solutions",
  "/integrations",
  "/compare",
  "/alternatives",
  "/guides",
  "/blog",
  "/docs",
  "/resources",
  "/faq",
  "/changelog",
  "/press",
  "/featured-on",
  "/security",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
] as const;

/** Indexable paths that are not covered by the content modules or the static list.
 *
 * Kept explicit so the sitemap never silently misses a public page.
 */
export const SITEMAP_EXTRAS: Array<{
  url: string;
  lastModified?: string;
}> = [];
