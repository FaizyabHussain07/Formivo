import { defineCloudflareConfig } from "@opennextjs/cloudflare";

/**
 * OpenNext adapter config for Cloudflare Workers.
 *
 * The app keeps its dynamic data in Neon Postgres, so no incremental cache
 * override is needed. Add an R2 incremental cache later if on-demand
 * revalidation of static content is required.
 */
export default defineCloudflareConfig({});
