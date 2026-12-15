import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";

/**
 * Content-Security-Policy.
 *
 * Next.js streams inline bootstrap scripts and Tailwind emits inline styles, so
 * `'unsafe-inline'` is required for those two directives until a nonce pipeline is
 * added. Everything that can be locked down is: no eval in production, no framing,
 * no plugins, no arbitrary third-party origins. Only the analytics providers this app
 * actually loads are allowed.
 */
const analyticsScriptOrigins = [
  "https://datafa.st",
  "https://www.googletagmanager.com",
  "https://*.clarity.ms",
  "https://*.i.posthog.com",
].join(" ");

const analyticsConnectOrigins = [
  "https://datafa.st",
  "https://www.google-analytics.com",
  "https://*.google-analytics.com",
  "https://*.analytics.google.com",
  "https://www.googletagmanager.com",
  "https://*.clarity.ms",
  "https://*.i.posthog.com",
].join(" ");

const contentSecurityPolicy = [
  "default-src 'self'",
  isProduction
    ? `script-src 'self' 'unsafe-inline' ${analyticsScriptOrigins}`
    : `script-src 'self' 'unsafe-inline' 'unsafe-eval' ${analyticsScriptOrigins}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://www.google-analytics.com https://www.googletagmanager.com https://*.clarity.ms https://c.bing.com https://api.producthunt.com https://www.uneed.best https://peerpush.com https://img.turbo0.com https://twelve.tools https://startupfa.me https://fazier.com https://www.sideprojectors.com https://awesomeindie.com https://productsboost.com https://www.betterlaunch.co https://marketingdb.live https://statics.startupbase.io https://nicklaunches.com https://i.ytimg.com",
  "font-src 'self' data:",
  // The demo player uses YouTube's privacy-enhanced embed and only loads after a
  // click; Polar checkout is a full-page redirect.
  "frame-src https://www.youtube-nocookie.com",
  // Auth traffic goes through our own /api/auth handler, so the browser never
  // calls the Managed Auth host directly.
  `connect-src 'self' ${analyticsConnectOrigins}`,
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(isProduction ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  ...(isProduction
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]
    : []),
];

/** Authenticated application areas: never cacheable by a shared cache or browser. */
const PRIVATE_PREFIXES = [
  "/dashboard",
  "/forms",
  "/submissions",
  "/analytics",
  "/clients",
  "/billing",
  "/settings",
  "/client",
  "/invite",
  "/admin",
  "/login",
  "/signup",
  "/verify",
  "/checkout",
  "/forgot-password",
  "/reset-password",
  "/auth",
  "/api/session",
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Cache Components and Partial Prefetching are not fully supported on
  // Cloudflare Workers yet. OpenNext warns about them, and the Worker hangs on
  // page requests (Cloudflare error 1101). Keep them off until support lands.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    // Stable aliases for documentation URLs that appear in guides, articles and
    // external links. They point at pages that exist rather than a 404.
    return [
      { source: "/docs/getting-started", destination: "/docs/quickstart", permanent: true },
      { source: "/docs/create-a-form", destination: "/docs/quickstart", permanent: true },
      { source: "/docs/connect-a-form", destination: "/docs/html", permanent: true },
      { source: "/docs/manage-submissions", destination: "/docs/submissions", permanent: true },
      { source: "/docs/client-access", destination: "/docs/client-portal", permanent: true },
      { source: "/docs/submission-limits", destination: "/docs/submissions", permanent: true },
      { source: "/docs/export-data", destination: "/docs/submissions", permanent: true },
      { source: "/integrations/php", destination: "/guides/php", permanent: true },
      { source: "/integrations/laravel", destination: "/guides/laravel", permanent: true },
      { source: "/integrations/vue", destination: "/guides/vue", permanent: true },
      { source: "/integrations/python", destination: "/guides/python", permanent: true },
      { source: "/insights", destination: "/blog", permanent: true },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      ...PRIVATE_PREFIXES.map((prefix) => ({
        source: `${prefix}/:path*`,
        headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }],
      })),
      ...PRIVATE_PREFIXES.filter((prefix) => !prefix.startsWith("/api/")).map((prefix) => ({
        source: prefix,
        headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }],
      })),
    ];
  },
};

export default nextConfig;

// Gives `next dev` access to Cloudflare bindings when they are configured locally.
// Build and typegen do not start a local Workers runtime.
if (process.env.NODE_ENV === "development") {
  initOpenNextCloudflareForDev();
}
