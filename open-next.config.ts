import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

/**
 * OpenNext adapter config for Cloudflare Workers.
 *
 * The site has no ISR or on-demand revalidation. Prerendered pages are stored in the
 * Workers static assets and served from there, so the Worker does not re-render them
 * on every request. This keeps request CPU low on the Workers Free plan, where the
 * CPU limit is 10 ms per request (Cloudflare error 1102).
 */
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
