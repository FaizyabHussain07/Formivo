# Formivo V2 — Phase 1 audit and migration plan

Date: 2026-12-11
Scope: the repository at `Formivo/` (Next.js app, Supabase schema, tests, docs).
Mode: read-only. No application code, dependency, schema or configuration was changed.

Status of the local checkout:

- `node_modules/` is not installed, so the app was not built or run in this audit.
- There is no `.env`, `.env.local` or `.env.production`. There are no production
  credentials in this checkout, so no live database was read.
- `git status` is clean at commit `ebdf490`.

Anything that could not be inspected is listed as **Not verified** instead of guessed.

---

## 1. Current architecture

### 1.1 Stack as declared in the repository

| Item       | Value                                                          | Source                                        |
| ---------- | -------------------------------------------------------------- | --------------------------------------------- |
| Framework  | Next.js `16.4.6`, App Router                                   | `package.json`                                |
| React      | `19.3.0`                                                       | `package.json`                                |
| Language   | TypeScript `5`, `strict`, `noUncheckedIndexedAccess`           | `tsconfig.json`                               |
| Styling    | Tailwind CSS `4` through `@tailwindcss/turbopack`              | `package.json`, `next.config.ts`              |
| Data       | Supabase Postgres + Supabase Auth + RLS                        | `src/lib/supabase/*`, `supabase/migrations/*` |
| Billing    | Polar SDK `@polar-sh/sdk/2026-10`                              | `src/lib/billing/polar.ts`                    |
| Email      | Resend REST API (no SDK)                                       | `src/lib/email/resend.ts`                     |
| Cache      | `cacheComponents: true`, `partialPrefetching: true`            | `next.config.ts`                              |
| Deployment | Vercel (no `vercel.json`, no `Dockerfile`, no `wrangler.toml`) | repository root                               |
| Runtime    | Node `>=20.9.0`, `.nvmrc` = `24`                               | `package.json`, `.nvmrc`                      |

### 1.2 Rendering and routing

- App Router with route groups:
  - `src/app/(marketing)` — public site, docs, blog, legal pages.
  - `src/app/(auth)` — `login`, `signup`, `verify`, `forgot-password`, `reset-password`.
  - `src/app/(developer)` — dashboard, forms, submissions, analytics, clients, billing, settings.
  - `src/app/client` — read-only client portal.
  - `src/app/admin` — internal console with its own cookie session.
  - `src/app/invite/[token]` — invitation acceptance.
- Data access happens only on the server. Every read and write goes through
  `requireAdminClient()` (service role) in `src/lib/supabase/admin.ts`, except the
  session lookup.
- The session-scoped Supabase client (`src/lib/supabase/server.ts`) is used only for
  authentication calls (`auth.getUser`, `signUp`, `signInWithPassword`, `signOut`,
  `resetPasswordForEmail`, `updateUser`, `exchangeCodeForSession`, `verifyOtp`).
  It is never used for `.from()` queries. See the 22 files returned by the
  `createSupabaseServerClient` search; every one imports the admin client for data.
- Route protection has two layers:
  - `src/proxy.ts` (Next.js 16 Proxy, the successor of `middleware.ts`) refreshes the
    Supabase cookie and performs optimistic redirects for `/dashboard`, `/forms`,
    `/submissions`, `/leads`, `/analytics`, `/clients`, `/billing`, `/settings`,
    `/client`, `/invite`.
  - `requireDeveloper()`, `requireClient()`, `requireSessionUser()` in
    `src/lib/auth/viewer.ts` perform the real check and redirect.
- Private areas are marked `no-store` and `noindex` (`next.config.ts`,
  `src/app/(developer)/layout.tsx`, `src/app/client/layout.tsx`).

### 1.3 Build, tests, CI

- Scripts: `dev`, `build`, `start`, `lint`, `typecheck`, `format`, `test` (Vitest),
  `test:e2e` (Playwright), and `check` (lint + format + types + tests + build).
- `tests/db/harness.ts` boots PGlite, creates a Supabase shim (`auth.users`,
  `auth.uid()`, `anon`, `authenticated`, `service_role`, grants) and applies every
  migration. `tests/db/migrations.test.ts` and `tests/db/rls.test.ts` assert the
  schema and the authorization matrix.
- CI (`.github/workflows/ci.yml`) runs lint, format check, typecheck, tests, build and
  Playwright on every push and PR.
- No scheduled jobs, cron route or queue exists. `CRON_SECRET` is declared in
  `src/lib/env/schema.ts` and `.env.example` but nothing reads it.

### 1.4 Architecture problems found

1. **RLS is not used by the application at runtime.** All business queries use the
   service role, which bypasses RLS. The RLS policies are real and tested, but they are
   not a second line of defence for the running app. Tenant safety depends entirely on
   the TypeScript checks in `src/lib/authorization/ownership.ts` and the services.
2. **Service-role dependency is total.** Every feature fails without
   `SUPABASE_SERVICE_ROLE_KEY`. Migrating the database must migrate this access path,
   not just the connection string.
3. **Dead configuration.** `CRON_SECRET` is validated but unused. `variant_id` and
   `provider = 'lemonsqueezy'` remain in the schema default and docs even though Polar
   is the provider. `docs/database.md` still states a single active client per form,
   which was removed by `20261105000100_multi_client_access.sql`.
4. **Duplicated PostgREST-shaped code.** Filtering, pagination and search in
   `src/lib/submissions/queries.ts` are written in Supabase query-builder style. Moving
   to `@neondatabase/serverless` or to the Data API keeps this shape; moving to a plain
   SQL client requires rewriting it.
5. **No OAuth in code.** `src/content/changelog.ts` says Google sign-in exists through
   Supabase OAuth, but there is no `signInWithOAuth` call, no provider button and no
   callback branch for OAuth. Google login is **not implemented**.
6. **Test coverage of the live provider.** Tests target PGlite with a Supabase shim,
   never a real Supabase project. Provider-specific behavior (GoTrue, PostgREST
   errors, RPC overloads) is therefore not covered.
7. **Local reproducibility.** `node_modules` is absent and no lockfile change was
   reviewed; a clean `npm ci` was not run in this phase.

---

## 2. Complete Supabase dependency inventory

### 2.1 Packages

| Package                 | Version    | Where                                                                                          |
| ----------------------- | ---------- | ---------------------------------------------------------------------------------------------- |
| `@supabase/ssr`         | `^0.12.7`  | `src/lib/supabase/server.ts`, `src/proxy.ts`                                                   |
| `@supabase/supabase-js` | `^2.118.0` | `src/lib/supabase/admin.ts`, types in `src/lib/auth/viewer.ts`, `src/lib/auth/verification.ts` |

### 2.2 Code files

| File                                                                         | Supabase surface                                                                                                         |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `src/lib/supabase/server.ts`                                                 | `createServerClient` with cookies; session-bound client                                                                  |
| `src/lib/supabase/admin.ts`                                                  | `createClient` with service role; cached singleton                                                                       |
| `src/lib/supabase/database.types.ts`                                         | Hand-written `Database` type for all 13 tables and 5 RPCs                                                                |
| `src/proxy.ts`                                                               | `createServerClient`, `auth.getUser()` for cookie refresh                                                                |
| `src/lib/auth/viewer.ts`                                                     | `auth.getUser()`, `User` type, `rpc("api_initialize_developer_account")`, service-role `.from()`                         |
| `src/lib/auth/verification.ts`                                               | `auth.admin.updateUserById`, raw `fetch` to `/auth/v1/admin/users`, `auth.admin.updateUserById({ email_confirm: true })` |
| `src/lib/auth/roles.ts`                                                      | service-role reads of `account_roles`                                                                                    |
| `src/lib/authorization/ownership.ts`                                         | service-role reads of `workspaces`, `subscriptions`, `forms`, `form_client_permissions`                                  |
| `src/lib/billing/entitlements.ts`, `form-limit.ts`, `polar.ts`               | service-role reads/writes                                                                                                |
| `src/lib/forms/service.ts`, `origins.ts`                                     | service-role reads/writes, `Json` type                                                                                   |
| `src/lib/submissions/service.ts`, `queries.ts`, `export.ts`, `validation.ts` | service-role reads/writes, RPC `api_record_submission`, `consume_rate_limit`, `Json` type                                |
| `src/lib/invitations/service.ts`                                             | service-role CRUD, RPC `api_accept_client_invitation`, `auth.admin.getUserById`                                          |
| `src/lib/admin/metrics.ts`                                                   | service-role reads, `isSupabaseAdminConfigured()`                                                                        |
| `src/lib/analytics.ts`                                                       | service-role read for server analytics                                                                                   |
| `src/app/(auth)/actions.ts`                                                  | `signUp`, `signInWithPassword`, `resetPasswordForEmail`, `getUser`, `updateUser`, `signOut`                              |
| `src/app/(auth)/verify/actions.ts`                                           | `admin.auth.admin.generateLink({ type: "magiclink" })`, `verifyOtp`                                                      |
| `src/app/auth/callback/route.ts`                                             | `exchangeCodeForSession`                                                                                                 |
| `src/app/account-actions.ts`                                                 | `signInWithPassword` (re-auth), `updateUser`                                                                             |
| `src/app/(developer)/settings/actions.ts`, `dashboard/actions.ts`            | service-role writes                                                                                                      |
| `src/lib/env/schema.ts`, `server.ts`, `public.ts`, `integrations.ts`         | Environment validation for Supabase and `IntegrationName` union                                                          |

### 2.3 Database objects

- 13 tables in `public`: `profiles`, `account_roles`, `workspaces`, `forms`,
  `submissions`, `client_invitations`, `form_client_permissions`, `subscriptions`,
  `usage_periods`, `webhook_events`, `audit_logs`, `submission_idempotency`,
  `rate_limit_buckets`.
- 2 schemas: `public`, `app_private` (`supabase/config.toml` also lists
  `graphql_public`, which is unused).
- 5 RPCs exposed by name from the app: `api_initialize_developer_account`,
  `api_accept_client_invitation`, `api_record_submission`, `consume_rate_limit`, plus
  `app_private` helpers used only inside SQL.
- Triggers: `set_updated_at` on most tables, `create_default_subscription` on
  `workspaces`.
- Extensions used in migrations: `gen_random_uuid()` (pgcrypto, provided by Supabase),
  `md5`, `regexp_replace`, `jsonb_*`. No exotic extension.
- Storage: **not used**. No bucket, upload or `storage.*` reference in `src/`.
- Realtime: **not used**. No `channel()` or subscription in `src/`. The CSP allows
  `wss://*.supabase.co` (`next.config.ts`) but nothing connects.
- Edge Functions: **none**. `supabase/functions` does not exist.
- Auth configuration: `supabase/config.toml` (local only). Hosted Auth settings are
  not in the repository: redirect allow-list, provider configuration, SMTP and
  templates live in the Supabase dashboard. **Not verified.**

### 2.4 Environment variables

`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY` (`.env.example`, `src/lib/env/schema.ts`).
`NEXT_PUBLIC_SUPABASE_*` are also inlined into the client bundle path
(`src/lib/env/public.ts`), although no browser code imports Supabase: the package is
only reached through server modules and `src/proxy.ts`.

---

## 3. Database schema and relationship map

Source: `supabase/migrations/*.sql`; types in `src/lib/supabase/database.types.ts`.

```text
auth.users (Supabase)
  ├─1:1─ profiles.id
  ├─1:N─ account_roles.user_id              (developer | client, unique per pair)
  ├─1:1─ workspaces.owner_user_id           (unique: one workspace per developer)
  ├─1:N─ client_invitations.invited_by_user_id
  ├─1:N─ client_invitations.accepted_by_user_id
  ├─1:N─ form_client_permissions.client_user_id
  ├─1:N─ audit_logs.actor_user_id
  └─1:N─ subscriptions.user_id              (added for Polar external id)

workspaces
  ├─1:1─ subscriptions.workspace_id         (unique, created by trigger, default 'free')
  ├─1:N─ forms.workspace_id
  └─1:N─ usage_periods.workspace_id         (unique per window)

forms
  ├─1:N─ submissions.form_id
  ├─1:N─ client_invitations.form_id
  ├─1:N─ form_client_permissions.form_id
  └─1:N─ submission_idempotency.form_id

submissions
  └─0:1─ submission_idempotency.submission_id
```

Important constraints:

- `workspaces_owner_unique_idx` — one workspace per owner.
- `form_client_permissions_form_user_uniq` — one row per form/client; re-grant
  reactivates the row.
- `client_invitations_pending_form_email_uniq` — one pending invitation per form/email.
- `usage_periods (workspace_id, period_start, period_end)` unique — the counter row is
  the serialization point for submission quota.
- `webhook_events (provider, provider_event_id)` unique — replay protection.
- `forms.status` is `active | paused`; `submissions.status` is
  `new | read | contacted | qualified | converted | archived`.
- `subscriptions.plan_key` check allows `free | pro | agency`. The app also uses
  `light` (`src/lib/billing/plans.ts`). **Mismatch:** writing `light` into
  `subscriptions.plan_key` would fail the check constraint. It is only reachable if a
  Polar webhook maps a Lite product to `light` and upserts — i.e. Lite checkout would
  fail on the webhook write. This needs confirmation against the live constraint
  (`20261028000500_billing_usage.sql` was not altered to add `light`).

Functions and privileges:

- Helpers `has_role`, `is_workspace_owner`, `owns_form`, `can_view_form` are
  `SECURITY DEFINER` and depend on `auth.uid()`.
- Privileged functions are `SECURITY DEFINER`, `search_path = ''`, and EXECUTE is
  revoked from `anon`/`authenticated`; only `service_role` may run them.
- The whole privilege model depends on Supabase roles `anon`, `authenticated`,
  `service_role` and on `auth.users` existing.

---

## 4. Authentication flow map

All entry points are in `src/app/(auth)/actions.ts`, `src/app/(auth)/verify/actions.ts`,
`src/app/auth/callback/route.ts`, `src/app/account-actions.ts`, `src/proxy.ts` and
`src/lib/auth/*`.

| Step                         | Current implementation                                                                                                                                                                                                                                                                       | Supabase surface                       |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| 1. Registration              | `signUpAction` validates email/password (8–72 chars), checks display name, rejects a missing session, then `auth.signUp` with `display_name` and attribution in user metadata                                                                                                                | `signUp`                               |
| 2. Email verification        | Formivo's own six-digit code. `issueVerificationCode` hashes `userId:code` with SHA-256, sends it with Resend, stores hash/TTL/attempts in `app_metadata.formivo_verification`. `verifyEmailCode` compares in constant time, caps attempts at 5, TTL 15 min, then sets `email_confirm: true` | `auth.admin.updateUserById`            |
| 3. Post-verification session | If no session exists, `admin.auth.admin.generateLink({ type: "magiclink" })` + `verifyOtp({ token_hash })` creates cookies                                                                                                                                                                   | `admin.generateLink`, `verifyOtp`      |
| 4. Password login            | `signInAction` → `signInWithPassword`. An unconfirmed account is sent to `/verify` with a new code instead of a dead end                                                                                                                                                                     | `signInWithPassword`                   |
| 5. Google login              | **Not implemented.** No OAuth call, button or provider                                                                                                                                                                                                                                       | —                                      |
| 6. Password reset            | `requestPasswordResetAction` → `resetPasswordForEmail` with redirect to `/auth/callback?next=/reset-password`. The link is delivered by Supabase's mailer, not Resend                                                                                                                        | `resetPasswordForEmail`                |
| 7. Reset completion          | `/auth/callback` → `exchangeCodeForSession`, then `updatePasswordAction` → `auth.updateUser({ password })`                                                                                                                                                                                   | `exchangeCodeForSession`, `updateUser` |
| 8. Session creation          | Supabase SSR cookies, `httpOnly`, `sameSite=lax`, `secure` in production                                                                                                                                                                                                                     | `@supabase/ssr`                        |
| 9. Session validation        | `getSessionUser()` → `auth.getUser()` (JWT verified by Supabase), cached per request with React `cache`                                                                                                                                                                                      | `getUser`                              |
| 10. Route protection         | `src/proxy.ts` refresh + redirects; `requireDeveloper` / `requireClient` / `requireSessionUser` in `viewer.ts`                                                                                                                                                                               | `getUser`                              |
| 11. Account bootstrap        | `ensureAccountForSession` reads `account_roles`, then `api_initialize_developer_account` or a client profile/role insert. It detects pending invitations by email                                                                                                                            | RPC + service-role tables              |
| 12. Email verification gate  | `isAccountVerified` = `email_confirmed_at` OR `app_metadata.formivo_verification.verified_at`. Unverified sessions redirect to `/verify`                                                                                                                                                     | `User` fields, `app_metadata`          |
| 13. Logout                   | `signOutAction` → `auth.signOut()`, redirect `/login`                                                                                                                                                                                                                                        | `signOut`                              |
| 14. Profile update           | `updateProfileAction` upserts `profiles.display_name`, then `auth.updateUser({ data: { display_name } })`                                                                                                                                                                                    | `updateUser`                           |
| 15. Password change          | `changePasswordAction` reverifies with `signInWithPassword`, then `auth.updateUser({ password })`                                                                                                                                                                                            | two calls                              |
| 16. Account deletion         | **Not implemented.** No `deleteUser`, no settings action                                                                                                                                                                                                                                     | —                                      |
| 17. Admin console            | Separate `formivo_admin` HMAC cookie, env credentials, in-memory throttle (`src/lib/admin/auth.ts`)                                                                                                                                                                                          | None                                   |

Files and components that depend on Supabase Auth:

- `src/lib/auth/viewer.ts`, `verification.ts`, `roles.ts`, `landing.ts` (indirectly).
- `src/app/(auth)/actions.ts`, `verify/actions.ts`, `src/app/auth/callback/route.ts`.
- `src/app/account-actions.ts`, `src/app/invite/[token]/actions.ts`.
- `src/lib/invitations/service.ts` (`auth.admin.getUserById` to show client email).
- `src/proxy.ts`, `src/lib/supabase/server.ts`.
- UI forms: `src/components/auth/{login,signup,password-forms,verify}-form.tsx`.
- Account settings: `src/components/settings/account-forms.tsx`.

Consequences for migration: the account bootstrap, the whole verification code
mechanism, magic-link session start and client-email lookup are Supabase-specific and
must be redesigned, not just re-pointed.

---

## 5. API endpoint inventory

| Route                                                                 | Methods                        | Auth             | Purpose                                                                                                                                                   |
| --------------------------------------------------------------------- | ------------------------------ | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/api/f/[formId]/route.ts`                                     | `POST`, `OPTIONS`, `GET` (405) | Public           | Submission intake. 256 KB cap, JSON/form/multipart (text only), honeypot, idempotency key, origin allow-list and CORS, HTML or JSON response, `_redirect` |
| `src/app/api/health/route.ts`                                         | `GET`                          | Public           | `{ status: "ok" }`, no database check                                                                                                                     |
| `src/app/api/session/route.ts`                                        | `GET`                          | Session          | `{ authenticated: boolean }` only                                                                                                                         |
| `src/app/api/submissions/export/route.ts`                             | `GET`                          | Session          | CSV export, developer or client, server-side entitlement check                                                                                            |
| `src/app/api/webhooks/polar/route.ts`                                 | `POST`                         | Signature        | Raw body, Standard Webhooks signature, 403 on invalid, 200 on handled/duplicate                                                                           |
| `src/app/auth/callback/route.ts`                                      | `GET`                          | —                | Supabase code exchange, account bootstrap, role-aware redirect                                                                                            |
| `src/app/checkout/[plan]/route.ts`                                    | `GET`                          | Optional session | Carries a chosen plan into signup or billing; never grants a plan                                                                                         |
| `src/app/(marketing)/blog/rss.xml/route.ts`                           | `GET`                          | Public           | RSS                                                                                                                                                       |
| `src/app/llms.txt/route.ts`, `llms-full.txt/route.ts`, `og/route.tsx` | `GET`                          | Public           | SEO/LLM artifacts                                                                                                                                         |

Server actions (all `"use server"`):

| File                                         | Actions                                                                                               |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `src/app/(auth)/actions.ts`                  | `signUpAction`, `signInAction`, `requestPasswordResetAction`, `updatePasswordAction`, `signOutAction` |
| `src/app/(auth)/verify/actions.ts`           | `verifyEmailOtpAction`, `resendVerificationAction`                                                    |
| `src/app/account-actions.ts`                 | `updateProfileAction`, `changePasswordAction`                                                         |
| `src/app/(developer)/forms/actions.ts`       | create/update/pause/origins/test submission                                                           |
| `src/app/(developer)/submissions/actions.ts` | `updateLeadStatusAction`, `updateLeadStatusWithFeedbackAction`                                        |
| `src/app/(developer)/clients/actions.ts`     | invite, revoke invitation, revoke access                                                              |
| `src/app/(developer)/billing/actions.ts`     | `startCheckoutAction`, `openBillingPortalAction`                                                      |
| `src/app/(developer)/settings/actions.ts`    | `updateWorkspaceAction`                                                                               |
| `src/app/(developer)/dashboard/actions.ts`   | tour complete/restart                                                                                 |
| `src/app/invite/[token]/actions.ts`          | `acceptInvitationAction`                                                                              |
| `src/app/admin/actions.ts`                   | admin login/logout                                                                                    |

---

## 6. Third-party integration inventory

| Provider          | Use                                                                                         | Files                                                             | Credentials                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Supabase          | Postgres, Auth, RLS, RPC, admin user API                                                    | §2                                                                | URL, anon key, service-role key                                               |
| Resend            | Verification code email, client invitation email. REST `POST https://api.resend.com/emails` | `src/lib/email/resend.ts`                                         | `RESEND_API_KEY`, `RESEND_FROM_EMAIL`                                         |
| Polar             | Checkout, subscription plan change, customer portal, signed webhooks                        | `src/lib/billing/polar.ts`, `src/app/api/webhooks/polar/route.ts` | `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET`, six product ids, `POLAR_SERVER` |
| GA4               | Browser analytics, Consent Mode v2                                                          | `src/components/analytics/ga-script.tsx`, `src/lib/analytics/*`   | `NEXT_PUBLIC_GA_MEASUREMENT_ID`                                               |
| PostHog           | Product analytics, optional replay                                                          | `src/lib/analytics/client.ts`                                     | `NEXT_PUBLIC_POSTHOG_KEY`, host, replay flag                                  |
| Microsoft Clarity | Heatmaps                                                                                    | CSP only; loaded elsewhere in analytics client                    | none in env                                                                   |
| datafa.st         | Cookieless page analytics                                                                   | `src/app/layout.tsx` (hard-coded site id)                         | none                                                                          |
| Google/Bing       | Site ownership meta tags                                                                    | `src/app/layout.tsx`                                              | `NEXT_PUBLIC_*_SITE_VERIFICATION`                                             |

Not present: storage, uploads, queues, cron, webhooks other than Polar, Slack,
Zapier, Sheets, CAPTCHA, SMS.

Email workflows that exist today:

1. Verification code on signup and resend (`src/lib/auth/verification.ts`).
2. Client invitation and invitation resend (`src/lib/invitations/service.ts`).
3. Password reset — **provider is Supabase Auth's mailer, not Resend**
   (`src/app/(auth)/actions.ts`).

Email workflows that do **not** exist, although the schema or marketing may imply them:

- Lead/submission notification to `forms.notification_email`. The column is stored and
  edited in `src/lib/forms/service.ts`, but nothing sends on a submission.
- Welcome email, subscription receipts (Polar handles these), account deletion notice.
- No marketing email system, no unsubscribe, no Resend audience.

---

## 7. Existing feature dependency map

| Feature                | Entry point                                                                        | Tables                                                                                  | Auth                                                | Third party          |
| ---------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------- | -------------------- |
| Registration           | `signUpAction`                                                                     | `profiles`, `account_roles`, `workspaces`, `subscriptions` via RPC                      | `auth.signUp`, admin `updateUserById`               | Resend               |
| Email verification     | `verifyEmailOtpAction`                                                             | none (state in `app_metadata`)                                                          | admin `updateUserById`, `generateLink`, `verifyOtp` | Resend               |
| Login / logout         | `signInAction`, `signOutAction`                                                    | `account_roles`                                                                         | `signInWithPassword`, `signOut`                     | —                    |
| Password reset         | `requestPasswordResetAction`, `updatePasswordAction`                               | none                                                                                    | `resetPasswordForEmail`, `updateUser`               | Supabase mailer      |
| Onboarding             | `ensureAccountForSession`                                                          | `profiles`, `account_roles`, `workspaces`, `forms` (starter), `subscriptions`           | admin API                                           | —                    |
| Dashboard              | `(developer)/dashboard`                                                            | `workspaces`, `forms`, `submissions`, `subscriptions`, `usage_periods`                  | `requireDeveloper`                                  | —                    |
| Form create/edit/pause | `(developer)/forms/actions.ts`                                                     | `forms`, `audit_logs`, `usage_periods`                                                  | `requireDeveloper`                                  | —                    |
| Endpoint generation    | `src/lib/forms/service.ts`                                                         | none                                                                                    | —                                                   | —                    |
| Public submission      | `api/f/[formId]`                                                                   | `forms`, `submissions`, `usage_periods`, `submission_idempotency`, `rate_limit_buckets` | none                                                | —                    |
| Lead management        | `(developer)/submissions`                                                          | `submissions`, `forms`, `audit_logs`                                                    | `requireDeveloper`                                  | —                    |
| Client portal          | `src/app/client`, `requireClientForm`                                              | `form_client_permissions`, `forms`, `submissions`, `profiles`                           | `requireClient`                                     | —                    |
| Invitations            | `inviteClientAction`, `acceptInvitationAction`                                     | `client_invitations`, `form_client_permissions`, `account_roles`, `audit_logs`          | session + admin user lookup                         | Resend               |
| Billing                | `(developer)/billing`, `startCheckoutAction`                                       | `subscriptions`, `audit_logs`, `webhook_events`                                         | `requireDeveloper`                                  | Polar                |
| Analytics              | `(developer)/analytics`, `(developer)/forms/[id]/analytics`                        | `submissions`, `forms`                                                                  | `requireDeveloper`                                  | GA/PostHog (browser) |
| CSV export             | `api/submissions/export`                                                           | `submissions`, `forms`, `subscriptions`, `usage_periods`, `audit_logs`                  | session                                             | —                    |
| Settings               | `settings/actions.ts`, `account-actions.ts`                                        | `profiles`, `workspaces`                                                                | session                                             | —                    |
| Admin console          | `src/app/admin`                                                                    | all tables, read-only + audit insert                                                    | own cookie                                          | —                    |
| Team/agency            | Not implemented. `teamSeats: 1` in `src/lib/billing/plans.ts`; no membership table | —                                                                                       | —                                                   | —                    |
| Account deletion       | Not implemented                                                                    | —                                                                                       | —                                                   | —                    |
| Data export            | CSV of submissions only. No account/profile/JSON export                            | —                                                                                       | —                                                   | —                    |

---

## 8. Security findings

Severity is for the migration window, not a claim about production exploitation.

### High

1. **RLS is bypassed by every business query.** The service role is used in 22 files.
   If one `workspace_id` filter is missed, cross-tenant data is exposed. RLS will not
   catch it. Fix during migration by either (a) keeping and re-pointing RLS and moving
   dashboard reads to a session-scoped client, or (b) accepting service-role-only
   access and adding integration tests per route. The current design is option (b).
2. **Password hashes cannot move to Neon Managed Auth.** Neon's official guide states
   existing password users cannot migrate because Better Auth uses a different hash.
   Forcing a password reset is a security win but a support and churn risk. Do not copy
   `auth.users` and assume login works.
3. **Schema constraint blocks the Lite plan.** `subscriptions.plan_key` allows
   `free | pro | agency`, but the app sells `light`. A Lite webhook upsert can fail.
   Confirm against the live database before migration; fix with a migration.
4. **Foreign keys to `auth.users`.** Eight columns reference `auth.users` and two
   functions read `auth.uid()`. A `pg_restore` into Neon will fail on these FKs unless
   they are stripped and re-added. `ON DELETE CASCADE` semantics must be reproduced
   against the new auth table or user deletion behaviour changes silently.

### Medium

5. **Custom verification code depends on `app_metadata`.** It is writable only by the
   admin key, which is good, but there is no equivalent field in Neon Auth. The whole
   mechanism (hash, attempts, TTL, cooldown, magic-link session start) must be rebuilt
   as a `verifications` table, and the session-start step has no managed equivalent.
6. **Magic-link session start after verification.** `generateLink` + `verifyOtp` is a
   Supabase admin privilege. Neon Managed Auth does not document an equivalent
   server-side token mint. The flow needs a different design (for example a one-time
   signed link issued by Formivo, or require a password sign-in).
7. **Admin console protection is weak by modern standards.** One shared
   username/password from env, HMAC cookie, in-memory throttle
   (`src/lib/admin/auth.ts`). The throttle resets per process and is useless on
   multi-instance or serverless deployments. No 2FA, no audit of failed logins with
   lockout. It is not in scope for Supabase, but it is in scope for the security audit.
8. **Password reset email bypasses Resend.** Supabase's mailer is used
   (`resetPasswordForEmail`). After the auth migration, reset delivery must be built
   on Neon Auth's email hooks → Resend, or reset will silently stop working.
9. **CSP needs `'unsafe-inline'` for scripts and styles** (`next.config.ts`). Known and
   documented in `docs/security-audit.md`. Unchanged by this migration; a nonce
   pipeline is the fix.
10. **CORS policy is an allow-list, not authentication.** Empty allow-list means any
    origin. Non-browser clients are always allowed. This is documented and mitigated by
    rate limits; keep the same posture on Cloudflare.
11. **Rate limiting is Postgres-backed and per-process independent** — good — but it
    relies on a client IP derived from headers (`src/lib/api/response.ts`). On
    Cloudflare Workers the header semantics differ (`cf-connecting-ip`), so the
    `clientIp()` logic must be re-validated, or limits can be bypassed.
12. **Secrets in one place.** One service-role key grants complete database access.
    Neon will need an equivalent role. Prefer a dedicated least-privilege SQL role for
    the app if the driver allows it, instead of `neondb_owner`.
13. **No account deletion path.** Privacy pages describe data handling but users cannot
    delete an account. This is a compliance gap independent of the migration, and it
    becomes harder once auth lives in `neon_auth` (deleting a `neon_auth.user` must
    cascade to `public.profiles`).

### Low / informational

14. Verification codes are hashed with plain SHA-256 of `userId:code`, not HMAC. The
    code space is 10^6, so a database leak allows offline enumeration of a live code.
    An HMAC with the existing `INVITATION_TOKEN_PEPPER` would close this.
15. `X-Forwarded-For` handling in `src/app/admin/actions.ts` uses the leftmost entry,
    which a caller controls. The public endpoint was fixed; the admin throttle was not.
16. Admin audit writes silently swallow errors (`recordAdminAction`). Acceptable for
    availability, but failed audit writes are invisible.
17. `docs/database.md` is out of date about one active client per form.
18. `dashboard/actions.ts` allows a client role to be redirected, but the tour actions
    call `requireDeveloper`, so a client cannot call them. Fine.

---

## 9. Migration risks

| #   | Risk                                                           | Impact                                                                                           | Mitigation                                                                                                                      |
| --- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Restoring `public` alone loses Auth data                       | Users cannot log in, profiles orphaned                                                           | Never restore `public` as the whole migration; plan auth separately                                                             |
| 2   | `auth.users` FKs break `pg_restore`                            | Restore fails or FKs silently dropped                                                            | Dump schema, strip those FK statements, re-add against `neon_auth."user"`                                                       |
| 3   | Password hash incompatibility                                  | Every email/password user is locked out                                                          | Forced reset or magic link, or self-hosted Better Auth with bcrypt verify; decide first                                         |
| 4   | User ID format/type change                                     | Every `owner_user_id`, `client_user_id`, `actor_user_id` and Polar `external_customer_id` breaks | Verify Neon user id type; if it differs, keep a `legacy_supabase_id` mapping column and translate at the boundary               |
| 5   | Polar `external_customer_id` is the Supabase user id           | Existing subscriptions no longer resolve to a workspace; webhooks return `unknown_workspace`     | Keep a mapping table `user_id_map(legacy_id, new_id)` and resolve in `resolveWorkspace()`                                       |
| 6   | Neon Managed Auth cannot verify existing bcrypt hashes         | Same as 3                                                                                        | Same as 3                                                                                                                       |
| 7   | Managed Auth email customization is webhook-only               | No branded verification/reset without a handler                                                  | Implement `send.otp` / `send.magic_link` webhook → Resend                                                                       |
| 8   | Neon Auth + Cloudflare Workers is not documented               | A later target may need self-hosted Better Auth or a separate auth origin                        | Treat Workers as a separate phase; do not promise it now                                                                        |
| 9   | Schema constraint blocks Lite                                  | Paid Lite customers cannot be stored                                                             | Add `light` to `plan_key` check in a forward migration before any checkout                                                      |
| 10  | RLS policies reference `auth.uid()` and `anon`/`authenticated` | Policies fail to create or never match on Neon                                                   | Decide: keep RLS for the Data API (map `anon`→`anonymous`, add `auth.uid()`), or drop RLS and document service-role-only access |
| 11  | Neon connection limits under serverless                        | Connection storms from route handlers                                                            | Use pooled `-pooler` string for runtime, direct for migrations; or `@neondatabase/serverless` HTTP                              |
| 12  | Dual-running Supabase and Neon auth                            | Two session systems, split-brain accounts                                                        | Cut over auth in one release behind a flag; never write both                                                                    |
| 13  | `@supabase/ssr` cookie format and Neon cookie collide          | Users signed out or sessions confused                                                            | Use distinct cookie names/prefix and delete Supabase cookies on cutover                                                         |
| 14  | Data drift during dump/restore                                 | Submissions lost between dump and cutover                                                        | Maintenance window, or logical replication with write freeze at cutover                                                         |
| 15  | Cron/background work                                           | None exists, so no queue to migrate                                                              | No action; keep it that way until explicitly designed                                                                           |
| 16  | Missing verification for email change                          | Supabase handles email change confirmation; Better Auth may not                                  | Add explicit confirm-email flow if email change is offered                                                                      |
| 17  | Test harness is Supabase-shaped                                | DB tests will not prove Neon behavior                                                            | Add a Neon-branch test target in Phase 2                                                                                        |

---

## 10. Neon target architecture

Verified against the current official docs (December 2026):

- Overview: <https://neon.com/docs/auth/overview>
- About / limitations: <https://neon.com/docs/auth/about>
- Next.js quick start: <https://neon.com/docs/auth/quick-start/nextjs-api-only>
- OAuth setup: <https://neon.com/docs/auth/guides/setup-oauth>
- Custom email: <https://neon.com/docs/auth/guides/customize-emails>
- Authentication flow and tables: <https://neon.com/docs/auth/authentication-flow>
- Supabase auth migration: <https://neon.com/docs/auth/migrate/from-supabase>
- Supabase data migration: <https://neon.com/docs/import/migrate-from-supabase>
- Better Auth Supabase guide: <https://better-auth.com/docs/guides/supabase-migration-guide>

### 10.1 What Neon provides

- **Neon Postgres** for all application tables. Connection: pooled `-pooler`
  hostname for runtime, direct hostname for migrations. `@neondatabase/serverless`
  supports HTTP (single queries, non-interactive transactions) and WebSocket `Pool`
  (interactive transactions).
- **Neon Auth / Managed Better Auth** — managed Better Auth operated by Neon. Enable
  with `neon neon-auth enable`, or declaratively with `neon.ts` (`auth: true`) and
  `neon deploy`. Next.js SDK: `@neon/auth`, `createNeonAuth` from
  `@neon/auth/next/server`, plus an `app/api/auth/[...path]/route.ts` handler.
  - Env: `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` (32+ chars).
  - Schema: `neon_auth."user"`, `neon_auth.session`, `neon_auth.account`,
    `neon_auth.verification`.
  - Methods: email/password, social OAuth (Google, GitHub, Vercel, Microsoft, Apple,
    Discord), email OTP, magic link. MFA is "coming soon"; passkeys are not documented.
  - Google: authorized redirect URI is `{NEON_AUTH_BASE_URL}/callback/google`; add the
    app origin as a trusted domain. Shared Google credentials are for development
    only; production needs your own client id/secret.
  - Limits: AWS regions only; unsupported with IP Allow or Private Networking;
    separate frontend/backend domains are not supported because the session cookie
    cannot be shared; not all Better Auth plugins are available.
  - Status: the roadmap says generally available; other pages have shown a Beta
    label. Treat the docs as inconsistent and confirm in the console.

### 10.2 What Neon does not provide for this app

- No import of Supabase bcrypt password hashes into Managed Better Auth.
- No documented server-side "mint a magic link for an existing user" admin API that
  replaces `admin.generateLink`.
- No dashboard-managed custom email templates. Customization is through webhooks
  (`send.otp`, `send.magic_link`) or custom SMTP with default templates.
- No documented Cloudflare Workers support for the auth SDK.
- No `auth.users`, `auth.uid()`, `anon` or `service_role` unless you add them or use
  the Data API.

### 10.3 Recommended topology

```text
Vercel (current)                        Neon
  Next.js app  ── pooled SQL ────────▶  Postgres (public schema)
       │                                 neon_auth schema (Managed Better Auth)
       ├── @neon/auth server SDK ─────▶  Neon Auth endpoint
       ├── Resend REST ───────────────▶  verification / invitation / reset email
       └── Polar webhooks ────────────▶  subscriptions + entitlements
```

Rules:

1. One auth system. Do not install both Managed Auth and a self-hosted Better Auth
   instance on the same database. Neon's managed service is built on Better Auth; a
   second copy would create two `user` tables and two session systems.
2. Keep Vercel as the deployment until the migration is verified. Cloudflare Workers
   is a later phase and may require self-hosted Better Auth or a separate auth origin.
3. Keep Polar unchanged. The only change is the value stored as
   `external_customer_id`.

---

## 11. Better Auth implementation strategy (Neon Managed Auth)

### 11.1 Access model decision (required before code)

Current reality: all data access uses the service role, so RLS does not protect
runtime queries. Two viable target models:

**Option A — keep service-role-only access (lowest code churn).**

- Replace `requireAdminClient()` with a server-side SQL client using a dedicated
  database role.
- Keep all `src/lib/*` services and their explicit authorization checks.
- Keep RLS tables/policies only if they are re-pointed and tested; otherwise drop the
  policies and document that the server is the only gate. Dropping policies is a
  security regression on paper, because there is no second layer today anyway.
- Recommended for the Vercel phase.

**Option B — use Neon Data API + RLS for reads.**

- Add `auth.uid()` via the Data API (`pg_session_jwt`) or the `auth.user_id()` text
  variant.
- Rename `anon` to `anonymous`; map `authenticated`.
- Rewrite dashboard reads to a session-scoped client.
- More work, gives real defence in depth. Recommended as a follow-up, not as part of
  the first cutover.

### 11.2 Auth changes required

| Current                                       | Target                                                                                                                                                               |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/supabase/server.ts`                  | `src/lib/auth/server.ts` using `createNeonAuth` + `@neon/auth/next/server`                                                                                           |
| `src/proxy.ts` Supabase refresh               | Neon Auth session read; keep the same protected prefixes and redirects                                                                                               |
| `auth.signUp`                                 | Neon Auth sign-up; keep display name and attribution in the user's name/metadata field that the SDK supports (verify exact field)                                    |
| `auth.signInWithPassword`                     | Neon Auth email/password sign-in                                                                                                                                     |
| `auth.getUser`                                | Neon Auth `getSession`/server session helper                                                                                                                         |
| `auth.signOut`                                | Neon Auth sign-out                                                                                                                                                   |
| `auth.updateUser({ password })`               | Neon Auth password update (confirm the exact method; the Supabase migration guide notes `updateUser()` does not accept password/email)                               |
| `resetPasswordForEmail`                       | Neon Auth reset flow; email delivered through the Resend webhook                                                                                                     |
| `exchangeCodeForSession`                      | Neon Auth callback handler at `app/api/auth/[...path]`                                                                                                               |
| `app_metadata.formivo_verification`           | New `public.email_verifications` table (user_id, code_hash, expires_at, attempts, sent_at, verified_at)                                                              |
| `email_confirmed_at` gate                     | Neon Auth email verification status, or the new table                                                                                                                |
| `admin.generateLink` + `verifyOtp`            | Replace with: after code verification, require password sign-in; or issue a Formivo one-time signed link that creates a Neon Auth session through a supported method |
| `admin.auth.admin.getUserById` (client email) | Read `neon_auth."user".email` by id from the server                                                                                                                  |
| `auth.users` FKs                              | `neon_auth."user"(id)` FKs, or no FK plus an application invariant                                                                                                   |

### 11.3 Google OAuth

Nothing to preserve today. When added:

- Create a Google OAuth client, add `{NEON_AUTH_BASE_URL}/callback/google` as the
  authorized redirect URI, register the client in Neon for the branch, and add the
  app origin as a trusted domain.
- Do **not** reuse the Supabase callback URL.
- Account linking for existing email users must be tested. If Neon Auth links by
  verified email, existing users get Google login without a new account; verify this
  on a branch with a real test user before promising it.

---

## 12. Existing user migration strategy

### 12.1 What was determined

| Question                                                  | Answer                                                                                                                                                                                                                                                                                                  |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| How many users exist?                                     | **Not verified.** No credentials or `.env.local` in this checkout, no live query run. Read the count from Supabase before planning the window.                                                                                                                                                          |
| How are Supabase user IDs referenced?                     | Eight columns: `profiles.id`, `account_roles.user_id`, `workspaces.owner_user_id`, `client_invitations.invited_by_user_id`, `client_invitations.accepted_by_user_id`, `form_client_permissions.client_user_id`, `audit_logs.actor_user_id`, `subscriptions.user_id`. Plus Polar `external_customer_id`. |
| Can password hashes move?                                 | **No, not into Neon Managed Auth.** Neon's guide: "Existing password-based users cannot migrate due to different hashing algorithms." Supabase stores bcrypt; Better Auth defaults to scrypt; self-hosted Better Auth can be configured with a bcrypt `verify`, but the managed service cannot.         |
| Can Google linking be preserved?                          | **There is no Google login to preserve.** No OAuth identity exists in the app.                                                                                                                                                                                                                          |
| Must sessions be invalidated?                             | **Yes.** Supabase session cookies are not valid for Neon Auth. All users sign in again.                                                                                                                                                                                                                 |
| Can verification status be preserved?                     | Only by reading `auth.users.email_confirmed_at` / `raw_app_meta_data.formivo_verification` and writing it into the new verification table or the new user's verified flag. Better Auth does not auto-verify like Supabase, per Neon's guide.                                                            |
| Will users need password resets?                          | **Yes, unless** you choose self-hosted Better Auth with bcrypt verification. This is the single biggest decision.                                                                                                                                                                                       |
| How to preserve submissions, leads, forms, subscriptions? | Copy `public` with `pg_dump`/`pg_restore` (`--no-owner --no-acl`), keeping every UUID and every row. Do not regenerate IDs.                                                                                                                                                                             |

### 12.2 Decision required (blocking)

**Choice 1 — Neon Managed Auth, forced credential reset.** Simple, managed, matches
the stated target. Every email/password user must set a new password through a Resend
email, or use Google/magic link. Expect support load and churn.

**Choice 2 — self-hosted Better Auth on Neon with bcrypt verify.** Keeps existing
password hashes working, per Better Auth's Supabase guide. More code and operational
ownership, and it is **not** Neon Managed Auth. Do not install both.

Recommendation: choose based on user count and revenue at risk. If there are few
users, Choice 1 is safer and simpler. If there are many paying customers, evaluate
Choice 2 in a Phase 2 spike before committing.

### 12.3 Safe migration sequence (both choices)

1. **Freeze and inventory.** Record counts for `auth.users`, `profiles`,
   `workspaces`, `forms`, `submissions`, `client_invitations`,
   `form_client_permissions`, `subscriptions`, `usage_periods`. Record the
   `subscriptions.plan_key` values and confirm the check constraint.
2. **Export.** `pg_dump -Fc --schema=public` against the **direct** Supabase host.
   Store the dump encrypted, off-repository. Also export `auth.users` id, email,
   `email_confirmed_at`, `raw_user_meta_data`, `raw_app_meta_data`, `created_at` to a
   separate secure file. Do not dump password hashes unless Choice 2 is approved.
3. **Create the Neon branch.** Same Postgres major version as Supabase. Do not enable
   IP Allow or Private Networking if Managed Auth will be used.
4. **Prepare schema.** Strip `references auth.users` from the dump before restore, or
   restore with FKs deferred. Create `public` first, then add the FK targets after the
   auth users exist.
5. **Restore data.** `pg_restore --no-owner --no-acl` into Neon. Verify row counts and
   checksums per table.
6. **Create auth users** in Neon in a deterministic order, writing every new id to
   `user_id_map(legacy_supabase_id uuid primary key, neon_user_id text not null, email text)`.
7. **Rewrite references** in one transaction from the mapping. Never remap by email
   alone; emails can change.
8. **Polar.** Update `subscriptions.user_id` and the customer mapping. Existing Polar
   customers keep `external_customer_id = old Supabase uuid`; either keep the old id in
   the mapping and resolve it in `resolveWorkspace()`, or update the customer external
   id in Polar. Resolve-first is safer; changing Polar customers is a production write.
9. **Verification.** Recreate `email_verifications` rows for users who were verified,
   so nobody is asked to verify twice.
10. **Sessions.** Delete Supabase cookies on the new deployment (different cookie
    prefix). Users sign in again. Communicate this in advance.
11. **Passwords.** If Choice 1: send a reset email to every email/password user, with a
    clear message. If Choice 2: import bcrypt `encrypted_password` into
    `account(providerId = 'credential')` and configure a bcrypt verify.
12. **Keep Supabase read-only** for a defined rollback window (at least 14 days), then
    archive and decommission.

### 12.4 Data-loss traps

- Copying only `public` and assuming auth moves with it.
- Restoring with `--no-owner` and never re-granting privileges: the app role gets
  permission errors on every table.
- Remapping users by email: duplicate or changed emails merge two people.
- Not migrating `subscriptions.user_id` / Polar `external_customer_id`: paid customers
  silently become Free on the next webhook.
- Forgetting `submission_idempotency`, `webhook_events`, `rate_limit_buckets` (safe to
  clear the last one, but clear it deliberately).
- Running `supabase/seed.sql` anywhere near production. It inserts demo users.

---

## 13. Resend integration strategy

Current state:

- One provider function, `sendEmail` in `src/lib/email/resend.ts`, with HTML and text
  bodies. It never logs the provider response body.
- Two callers: `src/lib/auth/verification.ts` (six-digit code) and
  `src/lib/invitations/service.ts` (invitation).
- Password reset is **not** Resend today.

Target state:

1. **Keep `sendEmail` and both templates.** They are provider-agnostic HTTP calls and
   need no change when Supabase is removed.
2. **Route Neon Auth email through Resend.** Neon documents `send.otp` and
   `send.magic_link` webhook events. Add a verified webhook route
   (`/api/webhooks/neon-auth` suggested) that:
   - verifies the Neon webhook signature,
   - maps the event to the existing Formivo template style,
   - sends with `sendEmail`,
   - returns 2xx quickly and never logs the OTP or link.
     Password reset arrives through `send.magic_link` per the docs; confirm on a branch
     before relying on it.
3. **Decide the verification ownership.** Two options:
   - Use Neon Auth's built-in verification/OTP and deliver its code through Resend.
     Delete `src/lib/auth/verification.ts` and the `app_metadata` state.
   - Keep Formivo's own code, stored in a new `email_verifications` table, and never
     enable Neon Auth's verification email. This preserves the current UX, but the
     "verified" flag must be mirrored into whatever Neon Auth checks, or the app must
     gate on its own table.
     Recommended: use Neon Auth verification, delivered by Resend, and keep the existing
     branded template. Less duplicated security logic.
4. **Invitations stay as they are.** They use Formivo tokens, not auth emails.
5. **Do not add marketing email** in this migration. It is not implemented and is not
   required.
6. **Sender domain.** `team@formivo.faizyab.me` must stay verified in Resend and be
   allowed by Neon Auth custom SMTP if SMTP is used. Prefer the webhook path so the
   Resend domain stays the single sender.

---

## 14. Required environment variables

### 14.1 New (Neon)

| Variable                                           | Scope                   | Purpose                                           |
| -------------------------------------------------- | ----------------------- | ------------------------------------------------- |
| `DATABASE_URL`                                     | Server                  | Pooled Neon connection string for runtime queries |
| `DATABASE_URL_UNPOOLED`                            | Server, migrations only | Direct connection for `pg_dump`/`pg_restore`/DDL  |
| `NEON_AUTH_BASE_URL`                               | Server                  | Branch auth endpoint, from the Neon console       |
| `NEON_AUTH_COOKIE_SECRET`                          | Server secret           | 32+ chars, `openssl rand -base64 32`              |
| Google client id / secret (names per Neon console) | Server secret           | Only when Google OAuth is added                   |

Exact Neon variable names for the Google credentials are **not** documented in the
pages reviewed; confirm in the Neon console before writing `.env.example`.

### 14.2 Removed after cutover

`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY`. Remove them only after the rollback window. `next.config.ts`
CSP `connect-src` entries for `*.supabase.co` must be removed at the same time, or the
policy keeps allowing an unused origin.

### 14.3 Unchanged

`NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_ENVIRONMENT`, `RESEND_API_KEY`,
`RESEND_FROM_EMAIL`, `POLAR_SERVER`, `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET`,
`POLAR_PRODUCT_*` (six), `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`,
`INVITATION_TOKEN_PEPPER`, `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `NEXT_PUBLIC_POSTHOG_*`,
`NEXT_PUBLIC_*_SITE_VERIFICATION`.

### 14.4 Unused but declared

`CRON_SECRET` — nothing reads it. Keep or remove deliberately.

---

## 15. Ordered implementation plan

Phase 1 (this document): audit only. No code change. **Stop for approval.**

Phase 2 — decisions and proof (no production writes):

1. Confirm the live user count, subscription count and `plan_key` values read-only.
2. Confirm Neon Managed Auth status in the console for the target region.
3. Decide Choice 1 vs Choice 2 for password migration (§12.2).
4. Decide RLS Option A vs Option B (§11.1).
5. Spike on a Neon branch: enable Managed Auth, create one user, sign in, read
   `neon_auth."user"`, run one RLS-free query, test Google redirect URI.
6. Fix the `light` plan constraint in a forward migration (safe, independent).

Phase 3 — schema preparation:

7. Add `user_id_map`, `email_verifications` (if kept) and the `light` constraint fix.
8. Replace `auth.users` FKs with the chosen target. Keep `ON DELETE CASCADE` semantics.
9. Re-point functions: replace `auth.uid()` usage or document that it is unused.
10. Re-grant privileges to the new application role.

Phase 4 — data copy (staging first):

11. Dump, restore, count-verify, run the existing test suite against the branch.
12. Create auth users, build the mapping, rewrite references in one transaction.
13. Resolve Polar customer mapping. Do not mutate Polar production customers.

Phase 5 — code migration behind a flag:

14. Add `src/lib/db/*` and `src/lib/auth/server.ts` (Neon).
15. Replace `src/lib/supabase/{server,admin}.ts` and `src/proxy.ts`.
16. Port auth actions and the verification flow.
17. Replace `auth.admin.getUserById` in invitations.
18. Add the Neon Auth → Resend webhook.
19. Update `src/lib/env/schema.ts`, `.env.example`, `next.config.ts` CSP, and
    `docs/configuration.md`.
20. Keep the old Supabase code path until the flag flips, in a separate git branch.

Phase 6 — cutover:

21. Maintenance window, freeze writes.
22. Final delta copy or logical replication catch-up.
23. Flip the flag, deploy, smoke-test: signup, verify, login, reset, Google, form
    create, public submission, lead status, invite, accept, export, checkout, webhook,
    portal.
24. Keep Supabase read-only for 14 days.

Phase 7 — cleanup:

25. Remove Supabase packages, env vars, CSP origins, shim tests and docs.
26. Update `docs/database.md`, `README.md`, `product-documentations/*`.
27. Only then evaluate Cloudflare Workers.

---

## 16. Testing and rollback strategy

### 16.1 Tests to keep

- `tests/db/migrations.test.ts` and `tests/db/rls.test.ts` — re-point the harness from
  the Supabase shim to the Neon roles and `neon_auth` schema. Do not delete them; they
  encode the authorization matrix.
- `tests/api/*` — endpoint shapes, IP handling, validation limits.
- Unit tests for plans, entitlements windows, analytics.
- Playwright e2e: private-route redirects, security headers, theme, 404s.

### 16.2 Tests to add

- Auth lifecycle on a Neon branch: signup → verify → session → logout → login →
  reset → change password.
- Google OAuth on a staging origin, including linking to an existing email.
- User mapping: every `public` row still resolves to the same person.
- Polar: a signed webhook for an existing customer still resolves the workspace after
  the id mapping.
- RLS (if kept): cross-workspace and cross-client reads as `authenticated`.
- Rate limiting with Cloudflare/Vercel IP headers.
- Regression: a Free workspace cannot export; quota still enforced atomically.
- Data parity: row counts and per-table checksums between Supabase and Neon before
  flipping the flag.

### 16.3 Rollback

- Keep the Supabase project, its keys and its data until the rollback window closes.
- Deploy by version, not by mutation: the previous Vercel deployment must still work
  against Supabase. That means Phase 5 must not delete Supabase code before cutover.
- Rollback trigger examples: login failure rate above 2%, any cross-tenant read,
  Polar webhook `unknown_workspace`, missing submissions.
- Rollback steps: flip the flag/deployment back, restore the Supabase env vars, delete
  Neon-only cookies, and stop writes to Neon. Reconcile any rows written to Neon during
  the failed window before re-enabling (otherwise those submissions are lost).
- Do **not** roll back by dumping Neon over Supabase. That would overwrite production
  data with a partial copy.

---

## 17. Readiness summary

### Ready for migration

- `public` schema, constraints, indexes, triggers and RPCs: standard PostgreSQL, no
  exotic extension.
- Business logic (`src/lib/forms`, `submissions`, `invitations`, `billing`) is
  provider-agnostic apart from the client object and Supabase-style query builders.
- Polar integration: independent of Supabase except for the `external_customer_id`
  value.
- Resend integration: plain HTTP, two call sites, no Supabase coupling.
- Deployment: Vercel, no Vercel-specific configuration to unwind.
- No storage, realtime, edge functions or cron to migrate.

### Must fix first

1. Decide password strategy (managed reset vs bcrypt self-host) — blocking.
2. Confirm the `subscriptions.plan_key` constraint blocks `light` — likely bug.
3. Replace `auth.users` foreign keys and `auth.uid()` dependencies.
4. Rebuild the verification code storage and the post-verification session start.
5. Move password-reset delivery to Resend through Neon Auth hooks.
6. Decide RLS Option A or B and document it; the current RLS does not protect runtime.
7. Fix the admin throttle's leftmost `x-forwarded-for` and its per-process state.

### Needs your credentials or approval

- Read-only access to the Supabase database to count users, subscriptions and plan
  values (or you run the queries and share counts).
- Neon account, project, region and branch. Enabling Managed Auth.
- Google Cloud OAuth client id/secret and the production redirect URI.
- Confirmation that Vercel remains the cutover target.
- Approval of the password strategy, because it affects every existing customer.
- Approval to create a staging Neon branch and to copy production data into it.
- Approval to send password reset emails to all users, if Choice 1 is selected.

### Risks that could cause data loss

1. Restoring `public` without a user mapping, then deleting or remapping rows.
2. Remapping users by email instead of by id.
3. Losing Polar `external_customer_id` linkage, which downgrades paying customers.
4. Writing to Neon during a failed cutover and rolling back without reconciliation.
5. Dropping `auth.users` FKs and never re-adding the integrity checks.
6. Importing `supabase/seed.sql` into a real database.
7. Running `pg_dump` over the pooled connection (use the direct host).
8. Deleting the Supabase project before the rollback window closes.

### Exact next steps for Phase 2

1. You approve this audit and choose the two decisions: password migration path and
   RLS model.
2. You provide read-only database access, or run these queries and share only counts:
   `select count(*) from auth.users;`
   `select count(*) from public.workspaces;`
   `select count(*) from public.submissions;`
   `select plan_key, status, count(*) from public.subscriptions group by 1,2;`
   `select conname, pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.subscriptions'::regclass;`
3. I prepare a Neon branch plan (region, Postgres version, auth enablement, Google
   redirect URI) for your approval. No production resources are created in Phase 2
   without that approval.
4. I produce the schema patch (user mapping table, `light` constraint, FK plan) as a
   reviewable diff, not applied.
5. I run the Managed Auth spike on a throwaway Neon branch and report what actually
   works, including whether managed auth can reproduce the current verification and
   reset UX.

**Waiting for your approval before any implementation.**
