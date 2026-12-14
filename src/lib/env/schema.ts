import { z } from "zod";

/** Treats blank values (e.g. copied from `.env.example`) as unset. */
const optionalString = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().trim().min(1).optional(),
);

const optionalUrl = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.url().optional(),
);

function isLocalhost(url: string): boolean {
  const { hostname } = new URL(url);
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

export const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z
      .url()
      .default("http://localhost:3000")
      .refine((url) => url.startsWith("https://") || isLocalhost(url), {
        message: "must use https:// unless it points at localhost",
      })
      .transform((url) => url.replace(/\/+$/, "")),
  ),
  NEXT_PUBLIC_ENVIRONMENT: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.enum(["development", "preview", "production"]).default("development"),
  ),
  // Analytics are optional: a deployment without either id stays fully functional.
  NEXT_PUBLIC_GA_MEASUREMENT_ID: optionalString,
  NEXT_PUBLIC_POSTHOG_KEY: optionalString,
  NEXT_PUBLIC_POSTHOG_HOST: optionalUrl,
});

const optionalSecret = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().min(32, "must be at least 32 characters").optional(),
);

export const serverEnvSchema = publicEnvSchema.extend({
  // Neon PostgreSQL. Pooled for runtime, direct for migrations only.
  DATABASE_URL: optionalString,
  DATABASE_URL_POOLED: optionalString,

  // Neon Managed Auth.
  NEON_AUTH_BASE_URL: optionalUrl,
  NEON_AUTH_COOKIE_SECRET: optionalSecret,
  // Server-only, project-scoped key. Used only by the account deletion action.
  NEON_API_KEY: optionalString,
  NEON_PROJECT_ID: optionalString,
  NEON_BRANCH_ID: optionalString,

  // Neon Realtime. The URL reaches the browser as a page prop, never through a
  // NEXT_PUBLIC_ variable. The secret stays on the server and seals queries.
  NEON_REALTIME_URL: optionalString,
  NEON_REALTIME_SECRET: optionalSecret,

  RESEND_API_KEY: optionalString,
  RESEND_FROM_EMAIL: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.email().default("team@formivo.faizyab.me"),
  ),

  // Polar billing. Sandbox and live credentials are never mixed.
  POLAR_SERVER: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.enum(["sandbox", "production"]).optional(),
  ),
  POLAR_ACCESS_TOKEN: optionalString,
  POLAR_WEBHOOK_SECRET: optionalString,
  POLAR_PRODUCT_LITE: optionalString,
  POLAR_PRODUCT_PRO: optionalString,
  POLAR_PRODUCT_AGENCY: optionalString,
  POLAR_PRODUCT_LITE_YEARLY: optionalString,
  POLAR_PRODUCT_PRO_YEARLY: optionalString,
  POLAR_PRODUCT_AGENCY_YEARLY: optionalString,

  // Admin dashboard credentials. Server-only: never referenced from client code.
  ADMIN_USERNAME: optionalString,
  ADMIN_PASSWORD: optionalString,
  ADMIN_SESSION_SECRET: optionalSecret,
  CRON_SECRET: optionalSecret,
  INVITATION_TOKEN_PEPPER: optionalSecret,
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

export class EnvValidationError extends Error {
  readonly issues: string[];

  constructor(scope: string, issues: string[]) {
    super(`Invalid ${scope} environment variables:\n${issues.map((i) => `  - ${i}`).join("\n")}`);
    this.name = "EnvValidationError";
    this.issues = issues;
  }
}

/** Formats issues by variable name only, so secret values never reach logs. */
function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`);
}

export function parsePublicEnv(source: Record<string, string | undefined>): PublicEnv {
  const result = publicEnvSchema.safeParse(source);
  if (!result.success) throw new EnvValidationError("public", formatIssues(result.error));
  return result.data;
}

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const result = serverEnvSchema.safeParse(source);
  if (!result.success) throw new EnvValidationError("server", formatIssues(result.error));
  return result.data;
}
