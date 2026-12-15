# Formivo rebuild blueprint

Date: 2026-12-11
Status: proposal for approval. No code, infrastructure or data was changed.
Scope: rebuild Formivo on Neon PostgreSQL, Neon Managed Auth (Better Auth), Resend, Polar, PostHog, GA4 and Vercel.
Related document: `docs/phase-1-migration-audit.md` (read-only audit of the current codebase).

## 0. How to read this document

This document has three jobs.

1. Record what exists today, so nothing useful is lost.
2. Define the target product and technical design.
3. Give an ordered plan with checks, so the rebuild is safe.

Simple rule that applies to every section: the database is the source of truth. The server is the only writer. The browser never decides a plan, a role, a workspace or a quota.

### 0.1 What was verified

- The whole repository was read. Key files: `src/app/**`, `src/lib/**`, `supabase/migrations/*.sql`, `tests/**`, `docs/**`, `README.md`, `FORMIVO_PRD_v3.md`.
- Neon and Better Auth behaviour was checked against current official documentation (December 2026). Sources are listed in section 18.
- No build, typecheck or test ran, because `node_modules/` is not installed.
- No live database was read. The repository has no `.env`, `.env.local` or `.env.production`. User and subscription counts come from you (30–35 users, no paying customers), not from a query.

### 0.2 What is uncertain

These points are marked **Uncertain** through the document and must be checked in a spike before code depends on them.

- The exact package name of the Neon Auth Next.js SDK. Docs show both `@neon/auth` and `@neondatabase/auth`.
- The exact auth user id format. Better Auth uses a string id by default. Confirm before the schema is frozen.
- Whether Managed Auth exposes in-app account deletion. The Admin plugin, the Neon CLI and the Neon API can delete a user. The in-app `deleteUser` setting is not documented for the managed service.
- Whether password reset works from a fully custom form. Docs recommend the Better Auth UI components and state that `resetPasswordForEmail` is not fully supported.
- The Neon plan's point-in-time restore window.

## 1. Current state, in brief

### 1.1 Stack

Next.js 16.4.6 (App Router), React 19, TypeScript strict, Tailwind 4, Supabase (Postgres + Auth + RLS), Polar billing, Resend email, GA4 and PostHog analytics, Vercel deployment.

### 1.2 What the app does today

| Area               | Current behaviour                                                                                                                 |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Registration       | Email + password, then a six-digit code sent by Resend. The code state lives in Supabase `app_metadata`.                          |
| Login              | Email + password only. No Google login, even though the changelog says it exists.                                                 |
| Sessions           | Supabase SSR cookies, refreshed in `src/proxy.ts`. Protected prefixes redirect to `/login`.                                       |
| Dashboard          | One workspace per developer. Starter form and welcome tour on first sign-in.                                                      |
| Forms              | Create, rename, describe, pause/resume, notification email, origin allow-list.                                                    |
| Public intake      | `POST /api/f/{formId}`. JSON, form-urlencoded and multipart text. 256 KB cap, 100 fields, depth 5, 10,000 chars per value.        |
| Spam controls      | Honeypot `_gotcha` / `_honey`, origin allow-list, Postgres-backed fixed-window rate limits per form, per IP and per form+IP.      |
| Quota              | Atomic increment in `usage_periods` inside `record_submission`. Calendar month for Free, billing cycle for paid.                  |
| Idempotency        | `Idempotency-Key` header or `_idempotency_key` field, with a request hash.                                                        |
| Leads              | Statuses `new`, `read`, `contacted`, `qualified`, `converted`, `archived`. Search, filter, detail view, CSV export on paid plans. |
| Client portal      | Read-only per-form access. Invitations by email, hashed single-use tokens, 7-day expiry, revoke.                                  |
| Billing            | Polar checkout, prorated plan change, customer portal, signed webhooks, replay protection, stale-event protection.                |
| Analytics          | Workspace and per-form submission analytics. Plan-capped history windows. GA4 Consent Mode v2 and PostHog.                        |
| Admin console      | Separate cookie login from env credentials. Read-only views plus an audit page.                                                   |
| Docs and marketing | Full public site, docs, blog, comparisons, RSS, `llms.txt`, sitemap, OG images.                                                   |

### 1.3 Known defects and debt

1. **RLS is never used at runtime.** All business queries use the service role. Tenant safety depends only on TypeScript filters. One missed `workspace_id` filter leaks data.
2. **`subscriptions.plan_key` rejects `light`.** The check allows `free | pro | agency`, but the app sells Lite. A Lite checkout webhook can fail on write.
3. **Verification codes are stored in Supabase `app_metadata`.** There is no equivalent field in Neon Auth. This mechanism must be rebuilt or replaced.
4. **Password reset uses the Supabase mailer**, not Resend.
5. **Post-verification session start uses `admin.generateLink` + `verifyOtp`.** Neon Auth has no documented equivalent.
6. **No lead notification email**, although `forms.notification_email` is stored and edited.
7. **No account deletion path**, although the privacy pages imply one.
8. **No team or agency support.** `teamSeats` is 1 everywhere and no membership table exists.
9. **`CRON_SECRET` is validated but unused.** Rate-limit buckets are never cleaned up.
10. **`docs/database.md` is out of date** about "one active client per form".
11. **Admin console security is weak for multi-instance.** In-memory throttle, one shared password, no 2FA.
12. **CSP needs `'unsafe-inline'`** for scripts and styles.

### 1.4 Files that touch Supabase (22)

`src/lib/supabase/{server,admin,database.types}.ts`, `src/proxy.ts`, `src/lib/auth/{viewer,verification,roles,landing}.ts`, `src/lib/authorization/ownership.ts`, `src/lib/billing/{entitlements,form-limit,polar}.ts`, `src/lib/forms/{service,origins}.ts`, `src/lib/submissions/{service,queries,export,validation}.ts`, `src/lib/invitations/service.ts`, `src/lib/admin/metrics.ts`, `src/lib/analytics.ts`, `src/app/(auth)/actions.ts`, `src/app/(auth)/verify/actions.ts`, `src/app/auth/callback/route.ts`, `src/app/account-actions.ts`, `src/app/(developer)/settings/actions.ts`, `src/app/(developer)/dashboard/actions.ts`, `src/lib/env/*`.

This is the full removal surface. Nothing else calls Supabase.

## 2. Product concept, kept and sharpened

Formivo is a developer-first form backend.

The developer connects an existing HTML, React, Next.js or PHP form to one URL. Formivo stores the submission, shows it as a lead, and gives the developer and their client a private place to read it.

Three promises shape every decision:

1. **One URL, no SDK.** The endpoint works from any language that can send HTTP.
2. **The client sees only what was shared.** Read-only, per form, revocable.
3. **The developer owns the data.** Export and delete are always possible.

### 2.1 Feature disposition

| Feature                                                       | Decision                         | Reason                                                                                                          |
| ------------------------------------------------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Public submission endpoint                                    | **Keep**                         | Core product. Contract stays stable.                                                                            |
| Payload limits and error codes                                | **Keep**                         | Already good. Move to shared validators.                                                                        |
| Honeypot and origin allow-list                                | **Keep**                         | Cheap, effective, honest about limits.                                                                          |
| Postgres rate limiting                                        | **Improve**                      | Keep the design. Add cleanup and a trusted IP source per platform.                                              |
| Idempotency                                                   | **Keep**                         | Rewrite as one SQL transaction.                                                                                 |
| Atomic quota                                                  | **Keep**                         | Keep `record_submission` as a database function.                                                                |
| Forms CRUD and pause                                          | **Keep**                         | Move to typed SQL queries.                                                                                      |
| Lead statuses and search                                      | **Improve**                      | Add a generated `search_text` column and a trigram index.                                                       |
| CSV export                                                    | **Keep**                         | Add a streaming writer and a stable column order.                                                               |
| Client invitations and portal                                 | **Keep**                         | Keep hashed tokens. Move acceptance into a transaction.                                                         |
| One workspace per developer                                   | **Keep, schema-ready for teams** | Add `workspace_members`. Ship no team UI in Phase 1.                                                            |
| Plans and entitlements                                        | **Keep**                         | Fix the `light` constraint. Keep one plan source file.                                                          |
| Polar billing                                                 | **Keep**                         | Change only the customer id value.                                                                              |
| Admin console                                                 | **Improve**                      | Move to a staff role on real auth, or keep the separate login with a database throttle. Decision in section 16. |
| Email verification code                                       | **Replace**                      | Use Neon Auth verification, delivered by Resend.                                                                |
| Password reset                                                | **Replace**                      | Neon Auth reset link, delivered by Resend.                                                                      |
| Google login                                                  | **Add**                          | It was promised but never built.                                                                                |
| Account deletion                                              | **Add**                          | Compliance gap. Must cascade and revoke sessions.                                                               |
| Welcome and lead notification email                           | **Add**                          | Notification column exists but sends nothing.                                                                   |
| `CRON_SECRET`                                                 | **Now used**                     | Cleanup job for rate-limit rows and expired invitations.                                                        |
| `settings` jsonb for origins                                  | **Replace**                      | Use `text[] allowed_origins`. Less nesting, easier validation.                                                  |
| Drag-and-drop builder, storage, realtime, SMS, custom domains | **Do not build**                 | Out of scope. Do not imply them in the UI.                                                                      |
| Team seats on plans                                           | **Do not sell**                  | No membership UI in Phase 1. State this on pricing.                                                             |

## 3. Target product architecture

### 3.1 System view

```
Browser (React Server Components + small client islands)
   │  HTTPS, same origin
   ▼
Next.js on Vercel
   ├── Server actions and route handlers  ── SQL ──▶ Neon Postgres (pooled, app role)
   ├── @neon/auth server SDK              ── HTTPS ─▶ Managed Better Auth (same Neon project)
   ├── Resend REST                        ── HTTPS ─▶ Resend
   ├── Polar SDK + webhook route          ── HTTPS ─▶ Polar
   └── PostHog / GA4 (browser, consent)   ── HTTPS ─▶ analytics providers

Neon webhook (send.otp, send.magic_link) ── HTTPS ─▶ /api/webhooks/neon-auth ──▶ Resend
Polar webhook                              ── HTTPS ─▶ /api/webhooks/polar
Vercel Cron                                ── HTTPS ─▶ /api/cron/maintenance
```

One origin, one cookie jar. This matters: Neon Auth does not support a separate frontend and backend domain, because the session cookie cannot be shared.

### 3.2 Folder structure

```
src/
  app/
    (marketing)/            public site, docs, blog, legal
    (auth)/                 login, signup, verify, forgot-password, reset-password
    (developer)/            dashboard, forms, submissions, leads, analytics, clients, billing, settings
    client/                 read-only client portal
    admin/                  internal console (staff only)
    invite/[token]/         invitation acceptance
    api/
      f/[formId]/route.ts   public intake
      auth/[...path]/       Neon Auth handler (GET, POST, PUT, PATCH, DELETE)
      health/               liveness + database check
      session/              { authenticated }
      submissions/export/   CSV
      webhooks/polar/       Polar
      webhooks/neon-auth/   Neon Auth email events
      cron/maintenance/     cleanup, guarded by CRON_SECRET
  lib/
    db/
      client.ts             pooled query client, one export
      types.ts              row types generated from the schema
      errors.ts             constraint and error mapping
    auth/
      server.ts             createNeonAuth instance
      session.ts            getSession, requireUser, requireDeveloper, requireClient
      bootstrap.ts          profile, role, workspace, starter form
    authorization/
      workspace.ts          membership and ownership checks
      form.ts               own or view
    billing/                plans, entitlements, polar, form-limit
    submissions/            service, queries, validation, export
    forms/                  service, origins
    invitations/            service
    email/                  resend client, templates
    analytics/              client, server capture, event catalog
    security/               tokens, hashing, headings
    env/                    schema, server, public, integrations
  components/               ui, auth, forms, submissions, clients, marketing, docs
  content/  config/         marketing content
supabase/                   removed after the rollback window
```

### 3.3 Rendering and data flow rules

1. Data is read on the server only. No browser code imports the database client.
2. Every developer page starts with `requireDeveloper()`; every client page starts with `requireClient()`.
3. Every database query takes a `workspaceId` from the session context, never from a form field or query string.
4. Mutations use server actions. Public intake, webhooks and export use route handlers.
5. Private routes stay `no-store` and `noindex`.
6. `cacheComponents` and `partialPrefetching` stay on. Session reads call `connection()` first, as today.

### 3.4 Connection strategy

- Runtime: pooled `DATABASE_URL` (`-pooler` host) with `@neondatabase/serverless` over HTTP for single statements. Use the WebSocket `Pool` only where an interactive transaction is needed.
- Migrations and dumps: direct `DATABASE_URL_UNPOOLED`. Never run DDL through the pooler.
- The app connects as a dedicated role `formivo_app`: `LOGIN`, no `BYPASSRLS`, no schema ownership. It gets explicit `GRANT`s and only the privileges it needs. `neondb_owner` stays for migrations.

## 4. Database design

One schema: `public`. Auth tables stay in the managed `neon_auth` schema and are treated as read-only. The app never writes to `neon_auth.*` and never creates a foreign key into it. Reason: the managed schema can change, and a FK would block user deletion or break a branch restore.

The link between auth and app data is `profiles.user_id text`. It is a plain column with a unique constraint, not a foreign key. A database function deletes app rows when an account is deleted (section 6.8).

### 4.1 Identity and tenancy

```sql
create extension if not exists pg_trgm;

create table public.profiles (
  user_id      text primary key,
  display_name text not null check (char_length(display_name) between 1 and 100),
  avatar_url   text check (avatar_url is null or char_length(avatar_url) <= 2048),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.account_roles (
  user_id    text not null,
  role       text not null check (role in ('developer', 'client')),
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.workspaces (
  id                uuid primary key default gen_random_uuid(),
  owner_user_id     text not null,
  name              text not null check (char_length(btrim(name)) between 1 and 80),
  slug              text unique check (slug is null or char_length(slug) between 1 and 80),
  tour_completed_at timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- One workspace per owner in Phase 1. Drop this index to allow several later.
create unique index workspaces_owner_unique_idx on public.workspaces (owner_user_id);

-- Schema-ready for teams and agencies. Phase 1 writes exactly one owner row.
create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id      text not null,
  role         text not null check (role in ('owner', 'admin', 'member')),
  created_at   timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create index workspace_members_user_idx on public.workspace_members (user_id);
```

Rules:

- `account_roles` is the routing signal (developer or client). `workspace_members` is the future permission source. Phase 1 code checks the owner column, and a trigger keeps the owner row in `workspace_members` in sync.
- A user may hold both roles. Accepting a client invitation never removes a developer role.

### 4.2 Forms and submissions

```sql
create table public.forms (
  id                 uuid primary key default gen_random_uuid(),
  workspace_id       uuid not null references public.workspaces (id) on delete cascade,
  name               text not null check (char_length(btrim(name)) between 1 and 120),
  description        text check (description is null or char_length(description) <= 2000),
  status             text not null default 'active' check (status in ('active', 'paused')),
  notification_email text check (
                       notification_email is null
                       or notification_email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
                     ),
  allowed_origins    text[] not null default '{}',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint forms_allowed_origins_max check (cardinality(allowed_origins) <= 20)
);

create index forms_workspace_created_idx on public.forms (workspace_id, created_at desc);
create index forms_workspace_status_idx  on public.forms (workspace_id, status);

create table public.submissions (
  id            uuid primary key default gen_random_uuid(),
  form_id       uuid not null references public.forms (id) on delete cascade,
  data          jsonb not null check (jsonb_typeof(data) = 'object'),
  metadata      jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  status        text not null default 'new'
                check (status in ('new','read','contacted','qualified','converted','archived')),
  source_origin text check (source_origin is null or char_length(source_origin) <= 512),
  -- Lowercased text of the submitted values, filled by the server. Never sent back.
  search_text   text not null default '',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index submissions_form_created_idx        on public.submissions (form_id, created_at desc);
create index submissions_form_status_created_idx on public.submissions (form_id, status, created_at desc);
create index submissions_created_idx             on public.submissions (created_at desc);
create index submissions_search_trgm_idx         on public.submissions using gin (search_text gin_trgm_ops);
```

Why `search_text`: today search runs `ilike` over several jsonb paths. A trigram index on one maintained column is faster and simpler. The server writes it on insert from the same validated payload. It contains submitted values only, so it is covered by the same retention rules.

### 4.3 Client access

```sql
create table public.client_invitations (
  id                  uuid primary key default gen_random_uuid(),
  form_id             uuid not null references public.forms (id) on delete cascade,
  invited_email       text not null check (
                        invited_email = lower(btrim(invited_email))
                        and char_length(invited_email) between 3 and 254
                      ),
  token_hash          text not null unique check (char_length(token_hash) = 64),
  status              text not null default 'pending'
                      check (status in ('pending','accepted','revoked','expired')),
  invited_by_user_id  text not null,
  expires_at          timestamptz not null,
  accepted_by_user_id text,
  accepted_at         timestamptz,
  revoked_at          timestamptz,
  created_at          timestamptz not null default now(),
  constraint client_invitations_expiry check (expires_at > created_at),
  constraint client_invitations_accepted_invariant check (
    (status = 'accepted' and accepted_by_user_id is not null and accepted_at is not null)
    or status <> 'accepted'
  )
);

create unique index client_invitations_pending_form_email_uniq
  on public.client_invitations (form_id, invited_email) where status = 'pending';
create index client_invitations_form_idx  on public.client_invitations (form_id);
create index client_invitations_email_idx on public.client_invitations (invited_email);
create index client_invitations_expiry_idx on public.client_invitations (expires_at);

create table public.form_client_permissions (
  id             uuid primary key default gen_random_uuid(),
  form_id        uuid not null references public.forms (id) on delete cascade,
  client_user_id text not null,
  invitation_id  uuid references public.client_invitations (id),
  granted_at     timestamptz not null default now(),
  revoked_at     timestamptz,
  created_at     timestamptz not null default now()
);

create unique index form_client_permissions_form_user_uniq
  on public.form_client_permissions (form_id, client_user_id);
create index form_client_permissions_user_idx on public.form_client_permissions (client_user_id);
create index form_client_permissions_form_idx on public.form_client_permissions (form_id);
```

### 4.4 Billing and usage

```sql
create table public.subscriptions (
  id                     uuid primary key default gen_random_uuid(),
  workspace_id           uuid not null unique references public.workspaces (id) on delete cascade,
  user_id                text,
  plan_key               text not null default 'free'
                         check (plan_key in ('free','light','pro','agency')),
  status                 text not null default 'active'
                         check (status in ('active','on_trial','paused','past_due','cancelled','expired')),
  provider               text not null default 'polar' check (provider in ('polar')),
  provider_customer_id   text,
  provider_subscription_id text unique,
  provider_product_id    text,
  price_id               text,
  billing_interval       text check (billing_interval is null or billing_interval in ('month','year')),
  current_period_start   timestamptz,
  current_period_end     timestamptz,
  cancel_at_period_end   boolean not null default false,
  canceled_at            timestamptz,
  ended_at               timestamptz,
  provider_updated_at    timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create index subscriptions_user_idx on public.subscriptions (user_id) where user_id is not null;
create index subscriptions_provider_idx
  on public.subscriptions (provider, provider_subscription_id)
  where provider_subscription_id is not null;

create table public.usage_periods (
  id               uuid primary key default gen_random_uuid(),
  workspace_id     uuid not null references public.workspaces (id) on delete cascade,
  period_start     timestamptz not null,
  period_end       timestamptz not null,
  submission_count integer not null default 0 check (submission_count >= 0),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint usage_periods_window check (period_end > period_start),
  constraint usage_periods_unique unique (workspace_id, period_start, period_end)
);
```

The `light` value is in the constraint. This fixes defect 2. There is no `variant_id`, no `lemonsqueezy` default and no `scheduled_change_action` in the base table. If Polar needs a scheduled-change field, add it with a named migration.

### 4.5 Operations tables

```sql
create table public.webhook_events (
  id                uuid primary key default gen_random_uuid(),
  provider          text not null check (provider in ('polar','neon_auth','resend')),
  provider_event_id text not null,
  event_type        text,
  payload_hash      text,
  processed_at      timestamptz,
  created_at        timestamptz not null default now(),
  constraint webhook_events_unique unique (provider, provider_event_id)
);

create table public.audit_logs (
  id             uuid primary key default gen_random_uuid(),
  actor_user_id  text,
  workspace_id   uuid references public.workspaces (id) on delete cascade,
  action         text not null check (char_length(action) between 1 and 100),
  target_type    text check (target_type is null or char_length(target_type) <= 50),
  target_id      text check (target_id is null or char_length(target_id) <= 100),
  metadata       jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at     timestamptz not null default now()
);

create index audit_logs_workspace_created_idx on public.audit_logs (workspace_id, created_at desc);
create index audit_logs_actor_created_idx     on public.audit_logs (actor_user_id, created_at desc);

create table public.submission_idempotency (
  id              uuid primary key default gen_random_uuid(),
  form_id         uuid not null references public.forms (id) on delete cascade,
  idempotency_key text not null check (char_length(idempotency_key) between 1 and 255),
  request_hash    text not null,
  submission_id   uuid references public.submissions (id) on delete set null,
  created_at      timestamptz not null default now(),
  constraint submission_idempotency_unique unique (form_id, idempotency_key)
);

create index submission_idempotency_created_idx on public.submission_idempotency (created_at);

create table public.rate_limit_buckets (
  bucket        text not null,
  window_start  timestamptz not null,
  request_count integer not null default 0 check (request_count >= 0),
  primary key (bucket, window_start)
);

create index rate_limit_buckets_window_idx on public.rate_limit_buckets (window_start);

create table public.email_log (
  id           uuid primary key default gen_random_uuid(),
  kind         text not null check (kind in (
                 'verification','password_reset','invitation','welcome','lead_notification',
                 'account_deleted','announcement')),
  recipient    text not null,
  provider_id  text,
  status       text not null default 'queued'
               check (status in ('queued','sent','failed','bounced','complained')),
  error_code   text,
  workspace_id uuid references public.workspaces (id) on delete set null,
  created_at   timestamptz not null default now()
);

create index email_log_created_idx on public.email_log (created_at desc);
```

`email_log` stores the recipient, not the body. It never stores a code, a link or a token. It exists so a failed lead notification is visible and can be retried.

### 4.6 Database functions to keep

Keep these as SQL functions. They are race-safe and remove round trips.

1. `public.record_submission(form_id, period_start, period_end, max_submissions, data, source_origin, metadata, search_text)` returns `jsonb`.
   Checks the form is active, upserts the usage row, increments only while under the cap, inserts the submission, returns `submission_id` and the new count.
2. `public.consume_rate_limit(bucket, window_start, limit)` returns `integer`.
   Atomic upsert. Raises `RATE_LIMITED` when the count passes the limit.
3. `public.accept_client_invitation(token_hash, user_id, user_email, max_viewers)` returns `jsonb`.
   Locks the invitation row, checks email match and expiry, enforces the workspace viewer cap, upserts the permission, adds the client role, writes an audit row.
4. `public.delete_account_data(user_id)` returns `void`.
   Deletes profile, roles, permissions, invitations created by the user, solo-workspace data cascade, and sets `audit_logs.actor_user_id` to null. Runs in one transaction.

Onboarding no longer needs a function. A TypeScript transaction creates the profile, role, workspace, owner membership and starter form. Simpler to read, same atomicity.

## 5. Authentication and authorization

### 5.1 Provider decision

Use **Neon Managed Auth (Better Auth)**. It is the stated target and it covers every required flow, with the limits listed below.

| Requirement             | Managed Auth support | Notes                                                                                                      |
| ----------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------- |
| Email + password        | Yes                  | `signUp.email`, `signIn.email`.                                                                            |
| Email verification      | Yes                  | Six-digit code or link. 15-minute expiry. Configurable per branch.                                         |
| Google OAuth            | Yes                  | Google, GitHub, Vercel, Microsoft, Apple, Discord only.                                                    |
| Password reset          | Yes, with a caveat   | Link flow. Docs recommend the Better Auth UI components; `resetPasswordForEmail` is "not fully supported". |
| Change password         | Yes                  | `changePassword` with the current password.                                                                |
| Sessions                | Yes                  | Cookie session, server helpers, list and revoke.                                                           |
| Account deletion        | Partial              | Admin plugin and Neon API can delete. In-app setting is **Uncertain**.                                     |
| Custom email            | Yes, via webhook     | `send.otp` and `send.magic_link`, signed with Ed25519 JWS. No dashboard templates.                         |
| MFA / passkeys          | No                   | Not documented. Do not promise them.                                                                       |
| Teams / organizations   | Partial, beta        | Organization plugin exists. Teams are not enabled.                                                         |
| Self-hosted alternative | Exists               | Needed only if a required plugin is missing. Do not run both.                                              |

Two verified limits shape the design:

1. **Neon Auth does not migrate Supabase bcrypt passwords.** This is fine, because this rebuild does not migrate accounts.
2. **The session cookie needs one site.** Vercel with one production domain satisfies this.

### 5.2 Setup

```
src/lib/auth/server.ts
  createNeonAuth({ baseUrl: NEON_AUTH_BASE_URL, cookies: { secret: NEON_AUTH_COOKIE_SECRET } })

src/app/api/auth/[...path]/route.ts
  export const { GET, POST, PUT, PATCH, DELETE } = auth.handler();
```

Environment: `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` (32+ chars).

Per branch, in the Neon console:

- Enable email sign-up and verify at sign-up, method: code.
- Enable Google. Production needs your own Google client id and secret. Authorized redirect URI is `{NEON_AUTH_BASE_URL}/callback/google`. Add the app origin to trusted domains.
- Add the Resend webhook for `send.otp` and `send.magic_link`.
- Turn off "Allow localhost" in production.
- Enable "revoke sessions on password reset".

### 5.3 Flows

Each flow lists the success path and the error states the UI must show.

**A. Registration (email + password)**

1. User submits name, email, password. Validate on the client and again on the server with zod. Password 8–72 characters.
2. Server calls Neon Auth sign-up with `name`.
3. Neon Auth creates `neon_auth.user`, hashes the password, sends `send.otp` to the webhook.
4. The webhook route verifies the Ed25519 signature, builds the Formivo email, sends it with Resend, returns 2xx fast. It never logs the code.
5. The UI moves to `/verify`, with the email in the state, not in a URL that leaks it.
6. After the code is accepted, bootstrap runs: `profiles`, `account_roles` (`developer`), `workspaces`, `workspace_members`, `subscriptions` (free), starter form, audit row.
7. Redirect to `/dashboard`.

Error states: email already used (generic message, no account enumeration), weak password, invalid email, rate limited, code expired, code wrong, resend cooldown, provider unavailable.

**B. Login and logout**

1. `signIn.email` with email and password.
2. If the email is not verified, the session is limited: redirect to `/verify`.
3. Otherwise load the session context and redirect by role.
4. Logout calls `signOut` and clears the cookie.

Error states: wrong credentials (one generic message), unverified email, disabled or banned account, rate limited, network failure.

**C. Google OAuth**

1. `signIn.social({ provider: 'google', callbackURL: '/auth/continue' })`.
2. Neon Auth redirects back to `/auth/continue` with a session.
3. `/auth/continue` runs bootstrap, then role-based redirect.
4. If a verified email already has an account, confirm in the spike that Neon Auth links the identity instead of creating a second account. If it does not, show a clear message and ask the user to sign in with the password once.

**D. Email verification**

- Code: 6 digits, 15-minute expiry, resend with a 60-second cooldown, attempt cap enforced by Neon Auth.
- After success, `emailVerified` is true in the user record. The app gates on that field, not on a custom table.
- Wrong or expired code shows a short message and keeps the email in the form.
- The old `app_metadata.formivo_verification` mechanism is deleted. Do not recreate it.

**E. Forgot password**

1. `/forgot-password` calls `requestPasswordReset({ email, redirectTo: '/reset-password' })`.
2. Neon Auth sends `send.magic_link` to the webhook; Resend delivers a branded link.
3. `/reset-password` reads the token from the URL, collects the new password, calls `resetPassword`.
4. Sessions are revoked on reset. Redirect to login with a success message.

Always answer with the same message, whether or not the address exists.

**Uncertain:** the exact method name and whether a fully custom form works. Spike before building. Fallback: mount the Better Auth UI reset views at one route.

**F. Change password (signed in)**

`changePassword({ currentPassword, newPassword, revokeOtherSessions: true })`. Show success and keep the current session.

**G. Sessions**

- Cookie sessions, `httpOnly`, `secure` in production, `sameSite=lax`.
- Server helper `getSession()` on every protected render; `requireUser()` redirects.
- "Sign out other devices" uses `revokeOtherSessions`.
- Session lifetime is set in the Neon console per branch. Record the chosen values in `docs/configuration.md`.

**H. Account deletion**

1. `/settings/account` explains exactly what is deleted and what is kept (aggregated analytics only, if any).
2. Re-authenticate: current password, or a fresh Google session. Do not allow deletion from a stale session.
3. In one transaction: call `delete_account_data(user_id)` (app rows), then delete the auth user through the Admin plugin or the Neon API.
4. Revoke all sessions, clear the cookie, send an `account_deleted` email, redirect to the marketing site.
5. If the user owns a workspace with active client viewers, warn first. Deleting the workspace removes their access.

Order matters: delete app data first, auth user second. If the auth delete fails, the account is still usable and the user can retry. If the app delete fails, nothing is lost.

**I. Invitation acceptance**

1. `/invite/[token]` looks up the hash. Unknown, expired, revoked and accepted tokens each get their own page.
2. Signed out: show the form name, workspace name and invited email. Sign up or sign in with that email.
3. Signed in with a different email: explain the mismatch and offer to sign out.
4. Accept calls `accept_client_invitation`. It is idempotent for the same user.
5. Redirect to `/client`.

### 5.4 Authorization model

Three checks, always in this order:

1. **Session.** Is there a valid session? Is the email verified?
2. **Role.** `developer` or `client`.
3. **Ownership.** Derived from the database relation chain, never from a request value.

```
workspace ownership: workspaces.owner_user_id = session.userId
                      or workspace_members(workspace_id, user_id)
form ownership:       forms.workspace_id = owned workspace
client access:        form_client_permissions(form_id, client_user_id, revoked_at is null)
```

Rules:

- A client never gets a workspace and never reaches a developer route.
- A developer never sees a client's portal as a client.
- A 404 and a 403 look the same to the client. Do not reveal that a form exists.
- Every mutation re-checks ownership. Do not trust an id from the page.

### 5.5 RLS decision

**Recommendation: do not use RLS as the Phase 1 gate. Use grants plus server checks.**

Reasons:

- The app is server-rendered. RLS only helps if queries run as a non-owner role with a per-request identity. A direct Postgres connection does not carry a JWT, so policies would need `SET LOCAL` plumbing that is easy to get wrong.
- The audit found that today's RLS is real but unused. Keeping dead policies gives false comfort.
- Neon's `auth.user_id()` comes from `pg_session_jwt`, which the Data API configures. Without the Data API it is not available.

Instead:

1. App role `formivo_app` has no `BYPASSRLS`, no ownership and only the grants it needs: `SELECT/INSERT/UPDATE` on app tables, no `DELETE` on `submissions` or `audit_logs` (soft delete via status), `EXECUTE` on the four functions.
2. Every query is scoped by `workspace_id` from the session.
3. Tenant isolation is proven by tests (section 14), not assumed.
4. If the Data API is enabled later, add RLS then, with `auth.user_id()` policies and the `authenticated` role. That is an additive change to a working system.

**Alternative, if you want database-level enforcement now:** enable RLS on all app tables, add policies for `formivo_app` using `current_setting('app.user_id', true)`, and set it at the start of every transaction. Cost: every query must run inside that transaction, and one missed `SET LOCAL` fails closed (good) or opens everything (bad, if the policy is written loosely). I do not recommend it for Phase 1.

## 6. API architecture

### 6.1 Conventions

- JSON envelope: `{ success: true, data }` or `{ success: false, error: { code, message, fields? } }`.
- HTTP status matches the code. No raw database text reaches the client.
- Every response sets `Cache-Control: no-store` except public marketing routes.
- Public intake returns HTML for browser form posts and JSON otherwise, as today.
- A `request_id` goes in the response header and the log line.

### 6.2 Public endpoints

| Route                     | Method    | Auth          | Purpose                                                                 |
| ------------------------- | --------- | ------------- | ----------------------------------------------------------------------- |
| `/api/f/[formId]`         | `POST`    | None          | Intake.                                                                 |
| `/api/f/[formId]`         | `OPTIONS` | None          | CORS preflight.                                                         |
| `/api/f/[formId]`         | `GET`     | None          | 405 with `Allow`.                                                       |
| `/api/health`             | `GET`     | None          | `{ status, database, version }`. Checks the DB with a 1-second timeout. |
| `/api/session`            | `GET`     | Session       | `{ authenticated, role? }`.                                             |
| `/api/auth/[...path]`     | *         | —             | Neon Auth proxy.                                                        |
| `/api/webhooks/polar`     | `POST`    | Signature     | Billing.                                                                |
| `/api/webhooks/neon-auth` | `POST`    | Signature     | Auth email events.                                                      |
| `/api/cron/maintenance`   | `GET`     | `CRON_SECRET` | Cleanup.                                                                |
| `/api/submissions/export` | `GET`     | Session       | CSV, entitlement-checked.                                               |

### 6.3 Intake contract (unchanged for clients)

Request:

```
POST https://formivo.app/api/f/8f14e45f-ceea-4670-a1f2-...
Content-Type: application/json
Idempotency-Key: optional

{ "name": "Ada", "email": "ada@example.com", "message": "Hello" }
```

Response `201`:

```json
{ "success": true, "data": { "leadId": "…", "message": "Submission received." } }
```

Helper fields: `_redirect`, `_idempotency_key`, `_gotcha`, `_honey`, `_subject`. They are never stored as form data.

Limits: 256 KB, 100 fields, depth 5, 10,000 chars per value. File parts are rejected with `VALIDATION_ERROR`.

Error codes: `FORM_NOT_FOUND`, `FORM_INACTIVE`, `VALIDATION_ERROR`, `PAYLOAD_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`, `RATE_LIMITED`, `QUOTA_EXCEEDED`, `IDEMPOTENCY_CONFLICT`, `FORBIDDEN`, `INTERNAL_ERROR`.

### 6.4 Intake pipeline

1. Parse the body with a byte cap.
2. Read the form policy (status, origins) in one query.
3. Honeypot: return success, store nothing.
4. Origin check for browser requests. Non-browser clients pass, as documented.
5. Rate limits: per form 120/min, per IP 60/min, per form+IP 30/min, plus a per-form daily cap (proposed: 5,000) to stop a slow flood.
6. Validate the payload into `data` and `metadata`.
7. Build `search_text`.
8. Claim the idempotency row, if a key was sent.
9. Call `record_submission` (single statement, atomic quota).
10. Update the idempotency row with the submission id.
11. Fire the lead notification email without blocking the response (`after()` on Vercel), and log the result in `email_log`.
12. Respond with HTML or JSON.

### 6.5 Server actions

| File                                 | Actions                                                                                                 |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `(auth)/actions.ts`                  | `signUpAction`, `signInAction`, `signInWithGoogleAction`, `requestPasswordResetAction`, `signOutAction` |
| `(auth)/verify/actions.ts`           | `verifyEmailCodeAction`, `resendVerificationAction`                                                     |
| `account-actions.ts`                 | `updateProfileAction`, `changePasswordAction`, `deleteAccountAction`                                    |
| `(developer)/forms/actions.ts`       | create, update, pause/resume, origins, test submission                                                  |
| `(developer)/submissions/actions.ts` | lead status changes with optimistic feedback                                                            |
| `(developer)/clients/actions.ts`     | invite, resend, revoke invitation, revoke access                                                        |
| `(developer)/billing/actions.ts`     | checkout, plan change, customer portal                                                                  |
| `(developer)/settings/actions.ts`    | workspace name                                                                                          |
| `invite/[token]/actions.ts`          | accept invitation                                                                                       |
| `admin/actions.ts`                   | staff login and logout                                                                                  |

Every action: parse input, check session, check ownership, run one transaction, revalidate the affected path, return a typed result. No action returns a stack trace.

## 7. Subscription and billing architecture

Keep Polar as merchant of record. Keep the current trust model, which is correct:

- The browser picks a plan key, never a price or a product.
- The server maps the key to a product id from env.
- Checkout is created for the signed-in user, with `external_customer_id = user.id`.
- Entitlements change only after a signed webhook is applied.
- A checkout redirect grants nothing.

Changes from today:

1. `external_customer_id` is now the Neon auth user id (a string). Store it in `subscriptions.user_id`.
2. Fix the `plan_key` constraint to include `light`.
3. Keep replay protection (`webhook_events`) and stale-event protection (`provider_updated_at`).
4. Keep the status map and the "cancelled but paid until period end" rule.
5. Add `order.paid` audit rows, as today.
6. Add a reconciliation task: once a day, compare active Polar subscriptions with `subscriptions` rows and log mismatches. Read-only. No automatic writes.

Plan source stays `src/lib/billing/plans.ts`. One file, one set of limits:

| Plan   | Monthly | Yearly | Active forms | Submissions/month | Client views | Analytics |
| ------ | ------: | -----: | -----------: | ----------------: | -----------: | --------- |
| Free   |      $0 |      — |            1 |               100 |            1 | 30 days   |
| Lite   |      $9 |    $90 |            5 |             1,000 |            3 | 90 days   |
| Pro    |     $19 |   $190 |           25 |             5,000 |           10 | 1 year    |
| Agency |     $49 |   $490 |          100 |            20,000 |           50 | 2 years   |

Rules:

- Yearly is a billing interval, not a yearly quota.
- Limits are enforced on the server. The UI only explains them.
- A downgrade pauses surplus forms; it never deletes data.
- Retention is never shortened by a plan change.

## 8. Email infrastructure

One sender, one provider: Resend, from `team@formivo.faizyab.me` (verify the domain and DKIM first).

### 8.1 Templates

| Email                | Trigger                                       | Contains                                                             |
| -------------------- | --------------------------------------------- | -------------------------------------------------------------------- |
| Verify your email    | Neon `send.otp` webhook                       | 6-digit code, 15-minute note, no link                                |
| Reset your password  | Neon `send.magic_link` webhook                | Reset link, 1-hour note                                              |
| You were invited     | `createInvitation`                            | Form name, workspace, accept link, expiry                            |
| Welcome to Formivo   | After first verification                      | Endpoint explainer, docs link                                        |
| New lead             | On submission, if `notification_email` is set | Form name, field summary, dashboard link, no full payload by default |
| Account deleted      | After deletion                                | Confirmation, date, support address                                  |
| Service announcement | Manual, one-off                               | The migration notice (section 15)                                    |

All emails have HTML and plain text. All user values are escaped. No email contains a password, a session token or another user's data.

### 8.2 Auth email webhook

`POST /api/webhooks/neon-auth`:

1. Read the raw body.
2. Verify the Ed25519 detached JWS signature with the key from the Neon console.
3. Reject replays by event id in `webhook_events`.
4. Map `event.type` to a template.
5. Send with Resend.
6. Write `email_log` (recipient, kind, provider id, status). Never the code or link.
7. Return 2xx in under 5 seconds. Neon retries blocking events on failure.

If the webhook is down, auth email stops. That is a real risk. Mitigation: alert on 5xx, keep the handler dependency-free, and test it in the spike.

### 8.3 Deliverability

- SPF, DKIM and DMARC on the sending domain.
- Separate the transactional subdomain from any future marketing subdomain.
- Bounce and complaint handling: log the Resend event, suppress the address for non-critical email, keep critical account email with a visible support path.
- Never send marketing email from the app. The migration announcement is a one-off campaign, sent deliberately (section 15).

## 9. Analytics and event tracking

Two tools, one catalog, one rule: no personal data in event properties.

### 9.1 Event catalog

Keep the current catalog and add the rebuild's missing events:

`page_view`, `sign_up`, `login`, `email_verified`, `form_created`, `form_published`, `form_submission_received`, `client_invited`, `client_joined`, `pricing_viewed`, `select_plan`, `begin_checkout`, `checkout_started`, `purchase`, `subscription_activated`, `upgrade`, `cancel_subscription`, `export_submissions`, `docs_viewed`, `prompt_copied`, `feedback_submitted`.

Add: `onboarding_completed`, `form_endpoint_copied`, `lead_status_changed`, `account_deleted`, `auth_error` (with a code only).

Allowed properties: plan key, form id, submission id, status, count, source enum, duration bucket. Never: email, name, message text, IP, user agent, token, full URL with query.

### 9.2 Client side

- PostHog for product analytics, with session replay off by default and masked inputs when on.
- GA4 with Consent Mode v2. No analytics cookies before consent.
- Identify a user by id only after sign-in. Reset on logout.
- Deduplicate completed actions per session, as today.

### 9.3 Server side

Fire the events that must not be lost from the server: `sign_up`, `email_verified`, `form_submission_received`, `purchase`, `subscription_activated`, `account_deleted`. Use PostHog's capture API with the same `distinct_id` as the browser, inside a `waitUntil`-safe call. A failed capture never fails the request.

### 9.4 Measurement notes

- One event name means one thing. Do not reuse `purchase` for a plan change.
- Keep a small internal dashboard: signups, verified rate, first form, first submission, invites, upgrades.
- With 30–35 users, trends are noise. Use analytics to find broken steps, not to judge growth.

## 10. User journeys

Each journey lists the steps and the one thing that must not break.

### 10.1 New user registration

Landing page → pricing or "Start free" → signup → verify code → dashboard with starter form → welcome tour.

Must not break: the verification email arrives, and the account bootstrap is idempotent.

### 10.2 First-time onboarding

Dashboard shows: endpoint to copy, one example snippet, one test submission button, docs link. Tour has 3 steps and can be skipped. `tour_completed_at` records it.

Must not break: a new account never lands on an empty page.

### 10.3 Create the first form

Forms → New form → name, optional description, optional notification email → created → Integration tab.

Validation: 1–120 chars name, valid email, plan allows one more active form.

### 10.4 Connect a website

Integration tab shows: endpoint URL, copy button, HTML form, `fetch`, `curl`, React, Next.js and PHP snippets, plus an AI prompt. Fields: `_redirect`, `_gotcha`, `_idempotency_key`.

Must not break: the copied snippet works without edits, except the form id.

### 10.5 Receive and manage submissions

Public post → stored → lead notification email → dashboard list → open lead → status change → audit row.

Must not break: quota is atomic, and a duplicate retry returns the same `leadId`.

### 10.6 Manage leads

Filter by form and status, search across values, sort by date, change status inline, export CSV on paid plans.

Must not break: a client cannot change a status, and search never returns another workspace's rows.

### 10.7 Share access with a client

Form → Clients → invite email → invite email delivered → client accepts → client portal shows only that form → developer can revoke.

Must not break: the invited email must match the signed-in email, and revocation takes effect on the next request.

### 10.8 Workspace settings

Rename workspace, view plan and usage, manage account, delete account.

Must not break: a rename does not change the slug used anywhere public.

### 10.9 Upgrade

Pricing → plan → server checkout → Polar → webhook → plan applied → billing page shows the new plan.

Must not break: no plan is granted without a verified webhook.

### 10.10 Recover an account

Forgot password → email → reset link → new password → signed out everywhere → login.

Must not break: the reset link works once, and the old password stops working.

## 11. Security design

### 11.1 Access control

- Server checks on every request. No client-side gate is trusted.
- Ownership derived from the relation chain.
- App database role with least privilege (section 5.5).
- Separate role for migrations, never used at runtime.

### 11.2 Input validation

- zod at every boundary: server actions, route handlers, webhooks, env.
- Length caps on every string. Object depth cap on `data`.
- Reject unknown content types.
- Normalize emails to lowercase and trim.
- Normalize origins: scheme + host + optional port, https only except localhost.

### 11.3 Public endpoint protection

| Control                 | Value               |
| ----------------------- | ------------------- |
| Body size               | 256 KB              |
| Fields                  | 100                 |
| Depth                   | 5                   |
| String length           | 10,000              |
| Rate limit, per form    | 120/min             |
| Rate limit, per IP      | 60/min              |
| Rate limit, per form+IP | 30/min              |
| Daily cap, per form     | 5,000 (proposed)    |
| Honeypot                | `_gotcha`, `_honey` |
| Origin allow-list       | Optional, max 20    |

IP source: use the platform header (`x-vercel-forwarded-for` on Vercel) and the rightmost trusted proxy entry. Never trust the leftmost `x-forwarded-for`. Re-check this on Cloudflare (`cf-connecting-ip`).

**Proposed improvement, not built:** Cloudflare Turnstile as an optional per-form challenge. It is a new dependency and a new failure mode. Decide later.

### 11.4 Webhooks

- Polar: Standard Webhooks signature over the raw body. Reject before parsing.
- Neon Auth: Ed25519 JWS. Reject before parsing.
- Resend events (optional): signature check, then update `email_log`.
- All webhooks: deduplicate by provider event id, then apply, then mark processed. A recorded but unprocessed event is retried, not dropped.

### 11.5 Secrets

- One env file per environment. Never committed.
- `DATABASE_URL` (pooled), `DATABASE_URL_UNPOOLED` (migrations only), `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, `RESEND_API_KEY`, `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET`, `POLAR_PRODUCT_*`, `INVITATION_TOKEN_PEPPER`, `CRON_SECRET`, `ADMIN_*`.
- Rotation plan: cookie secret rotation signs everyone out. Write the steps before you need them.
- Never log a secret, a code, a token or a full webhook body.

### 11.6 Error handling and audit

- `AppError` with a code, a safe message and an optional field map.
- Unknown errors become `INTERNAL_ERROR` with a request id. The real error goes to the log.
- Audit rows for: form create/update/pause, origins change, submission status change, invitation create/resend/revoke/accept, access revoke, plan change, webhook applied, account deletion, staff login.
- Audit rows never contain submitted content, tokens or email bodies.

### 11.7 Headers and CSP

- HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`.
- CSP: remove every Supabase origin. Add the Neon Auth origin to `connect-src` only if the browser calls it directly. Prefer the proxy route so the browser stays on one origin.
- Replace `'unsafe-inline'` with a nonce for scripts. Keep style inline only if required by the tooling, and document it.

### 11.8 Backup and recovery

- Neon point-in-time restore for the production branch. Check the plan's window and record it.
- Nightly logical dump (`pg_dump -Fc`) to encrypted off-site storage, kept 30 days.
- Weekly dump kept 12 weeks.
- Restore drill every quarter: restore to a branch, run the test suite, record the time.
- Branch strategy: `production`, `staging`, `preview-*` per PR (optional), `dev`.
- Every branch gets its own auth users and config. Never point a preview at the production auth URL.

### 11.9 Retention and deletion

- Submissions are kept until the workspace deletes them or the account is deleted.
- Deleted forms cascade to submissions. Warn before the action, and require typing the form name.
- Account deletion removes personal data within 30 days, with a 7-day grace period (proposed) in which the account is disabled.
- Backups age out on a fixed schedule. Document it on the privacy page.

## 12. Testing and quality

### 12.1 Layers

| Layer       | Tool                                                               | What it proves                                                                         |
| ----------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| Unit        | Vitest                                                             | Plans, entitlements windows, origin parsing, validation, CSV escaping, email templates |
| Database    | Vitest + a Neon test branch (`@electric-sql/pglite` is not enough) | Schema constraints, quotas, rate limits, invitation transaction, cascade rules         |
| Integration | Vitest against a branch                                            | Auth bootstrap, session helpers, ownership checks                                      |
| API         | Vitest route handlers                                              | Status codes, envelope, limits, idempotency, CORS                                      |
| End-to-end  | Playwright                                                         | Real journeys on staging                                                               |
| Security    | Vitest + manual                                                    | Tenant isolation matrix, webhook signature rejection, rate limits                      |

### 12.2 Required tests

**Authentication**

1. Sign up with a new email → verification email queued → verify → session.
2. Sign up with a used email → generic error, no enumeration.
3. Weak password → field error.
4. Sign in unverified → verify page.
5. Sign in wrong password → generic error.
6. Google sign-in creates a session and bootstraps once.
7. Forgot password for an unknown email → same message.
8. Reset link works once, then fails.
9. Reset revokes other sessions.
10. Logout clears the cookie.
11. Deleted account cannot sign in.

**Authorization and tenant isolation**

1. Developer A cannot read, update, pause or export developer B's form, by id.
2. Client C sees only permitted forms, in list and detail.
3. Revoked permission takes effect immediately.
4. A client cannot reach any developer action.
5. A client cannot accept another email's invitation.
6. A developer without a workspace cannot reach the dashboard.
7. Deleting a user removes their profile, roles and permissions.

**API**

1. Each error code maps to the right status.
2. 257 KB body is rejected.
3. 101 fields rejected; depth 6 rejected; 10,001 chars rejected.
4. File part rejected.
5. Missing or malformed form id → `FORM_NOT_FOUND`.
6. Paused form → `FORM_INACTIVE`.
7. Duplicate idempotency key with the same body → same lead id.
8. Duplicate key with a different body → conflict.
9. Preflight reflects only allowed origins.

**Submissions and quota**

1. 100 submissions on Free succeed; the 101st fails with `QUOTA_EXCEEDED`.
2. Parallel submissions never exceed the cap.
3. Usage window follows the billing cycle for paid and the calendar month for free.
4. A yearly plan still resets monthly.
5. `search_text` is built and searchable.

**Email**

1. Webhook with a bad signature → 401, no email.
2. Valid webhook → one Resend call, `email_log` row, no code in logs.
3. Invitation email contains the right form and workspace.
4. Lead notification is sent only when the column is set.
5. Resend 429 → a logged failure, not a crash.

**Billing**

1. Bad signature → 403.
2. Duplicate event → 200, no double apply.
3. Out-of-order event → ignored.
4. `subscription.created` for Lite writes `plan_key = 'light'` without a constraint error.
5. Cancelled-but-paid keeps access until `current_period_end`.
6. Revoked → free immediately.
7. Unknown workspace → recorded, no crash, no grant.

**Security**

1. Every private route redirects when signed out.
2. Private responses carry `no-store` and `noindex`.
3. Security headers and CSP present; no Supabase origin.
4. Webhook bodies are not logged.
5. Error responses contain no SQL or stack.

**End-to-end**

1. Signup → verify → first form → endpoint copy → test submission → lead visible.
2. Invite → accept in a second browser context → client sees one form, read-only.
3. Upgrade in Polar sandbox → plan appears.
4. Account deletion → login fails, data gone from app tables.

### 12.3 Quality gates

- `npm run check` (lint, format, typecheck, unit tests, build) on every PR.
- Database tests against a Neon branch on every PR that changes SQL.
- One Playwright smoke suite on staging after deploy.
- No merge with a skipped test. Fix the cause.

## 13. Legacy data, backup and cleanup plan

This is the part with legal risk. Read it as a proposal, not legal advice. Check your obligations in the countries where your users live.

### 13.1 Facts

- About 30–35 registered users. Most are inactive.
- No paid subscriptions, so no billing records must be preserved for tax.
- The database holds user accounts and, very likely, submissions that contain **personal data of third parties** (people who filled in a client's form). Those people never agreed to a Formivo account.

### 13.2 Data classes and proposed action

| Data                                            | Contains personal data     | Proposed action                                                                                                |
| ----------------------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `auth.users` (email, hash, metadata)            | Yes                        | Export email list. Announce. Delete after the notice period. Do not migrate.                                   |
| `profiles`, `account_roles`                     | Yes                        | Delete with the account.                                                                                       |
| `workspaces`, `subscriptions`                   | Minimal                    | Delete. Export a summary for records.                                                                          |
| `forms`                                         | Minimal                    | Delete. Keep a count per user for the record.                                                                  |
| `submissions` (data, metadata, source origin)   | **Yes, often third-party** | Back up first. Do not copy into the new app. Delete after the notice period, unless a user asks for an export. |
| `client_invitations`, `form_client_permissions` | Yes (emails)               | Delete.                                                                                                        |
| `audit_logs`, `webhook_events`                  | Internal, minimal          | Keep 90 days in the archive, then delete.                                                                      |
| `submission_idempotency`, `rate_limit_buckets`  | No                         | Delete.                                                                                                        |

### 13.3 Backup plan

1. Take a full dump **before** any change:
   `pg_dump -Fc --schema=public --no-owner --no-acl` over the direct Supabase host.
2. Take a separate auth export: id, email, `email_confirmed_at`, `created_at`, `raw_user_meta_data` (no password hashes, no tokens). CSV, encrypted.
3. Encrypt both files (age or GPG). Store off-repository, in two places, with access limited to you.
4. Record SHA-256 checksums and the row count per table.
5. Verify the backup by restoring into a throwaway Postgres and counting rows. A backup you did not restore is not a backup.
6. Keep the archive for 12 months, then delete it, unless a legal hold applies. Write the date down.

### 13.4 Announcement email

Send to the exported list, in small batches, from the verified domain.

Content rules:

- Plain and honest. No marketing tone.
- State what changes, when, and what the user must do.
- State what happens to their forms and submissions.
- Give a deadline and a support address.
- One reminder, 7 days before deletion.
- No tracking pixels.

Draft:

> Subject: Formivo is being rebuilt — you will need to register again
>
> Hello {name},
>
> We are rebuilding Formivo on a new infrastructure. The product stays the same. The accounts do not carry over.
>
> What this means for you:
>
> - Your current Formivo account will close on {date}.
> - Your forms stop accepting submissions on {date}.
> - Your stored submissions will be deleted on {date}, after we keep a secure backup.
> - You will need to create a new account at {url} after {date}.
>
> If you need a copy of your submissions before then, reply to this email by {export deadline} and we will send you a CSV.
>
> We are sorry for the extra step. This change lets us fix real problems in the current setup, including account security and data isolation.
>
> {name}, Formivo
>
> You received this email because you have a Formivo account. If you do not want the export, you do not need to do anything.

Do not send this email from this repository or from the new app. Send it as a one-off campaign with a manual review of the recipient list.

### 13.5 Deletion sequence

1. Backup verified (section 13.3).
2. Announcement sent. Date recorded.
3. Export window closes. Exports delivered and logged.
4. Write freeze: pause all forms. Public intake returns `FORM_INACTIVE`.
5. Reminder sent.
6. Deletion day: delete submissions and forms, then invitations and permissions, then profiles, roles, workspaces and subscriptions, then auth users.
7. Record counts per table before and after. Store the record, not the data.
8. Revoke Supabase keys. Keep the project read-only for 14 days.
9. Delete the Supabase project after the rollback window and after the archive retention period ends.

Order: delete child rows before parents, or rely on `ON DELETE CASCADE` and verify with counts. Delete auth users last, so you can still match rows to people if something goes wrong.

### 13.6 Rules

- Never run `supabase/seed.sql` near this data. It creates demo users.
- Do not copy submissions into the new database "to be safe". That keeps third-party data longer than needed.
- If a user asks for their data, export only their workspace. Verify the request against the account email.
- Keep a deletion log: date, table, row count, operator. No personal data in it.

## 14. Environment variables

### 14.1 New

| Variable                       | Scope              | Purpose                                                          |
| ------------------------------ | ------------------ | ---------------------------------------------------------------- |
| `DATABASE_URL`                 | Server             | Pooled connection for runtime queries                            |
| `DATABASE_URL_UNPOOLED`        | Server, migrations | Direct connection for DDL and dumps                              |
| `NEON_AUTH_BASE_URL`           | Server             | Branch auth endpoint                                             |
| `NEON_AUTH_COOKIE_SECRET`      | Server secret      | 32+ chars                                                        |
| `NEON_AUTH_WEBHOOK_PUBLIC_KEY` | Server             | Ed25519 key for webhook signatures (exact name from the console) |
| Google client id / secret      | Neon console       | Stored in Neon, not in Vercel, if the managed service holds them |

### 14.2 Removed after cutover

`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. Also remove every `*.supabase.co` entry from the CSP.

### 14.3 Kept

`NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_ENVIRONMENT`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `POLAR_SERVER`, `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET`, `POLAR_PRODUCT_*` (six), `INVITATION_TOKEN_PEPPER`, `CRON_SECRET` (now used), `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`, site verification tags.

### 14.4 Staff console

`ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET` stay only if the separate console stays. Recommended: move staff access to a real account with a `staff` flag in `account_roles`, and delete these variables. Decision in section 16.

## 15. Ordered roadmap

Each phase ends with a checkpoint. Do not start the next phase until the checkpoint passes.

### Phase 0 — Decisions and legal (no code)

1. Confirm Neon plan, region (AWS only for Managed Auth) and branch names.
2. Confirm retention: notice period (proposed 30 days), grace (7 days), archive (12 months).
3. Confirm who sends the announcement and from which address.
4. Confirm the staff console decision.
5. Confirm whether the Lite plan is sold at launch.
6. Write the deletion policy and update the privacy page text (later phase, text only).

Checkpoint: a signed-off decision list in `docs/rebuild-decisions.md`.

### Phase 1 — Neon spike (throwaway branch)

1. Create a Neon project. Enable Managed Auth on a non-production branch.
2. Create `src/lib/auth/server.ts` and the auth route in a scratch app, or a branch of this repo.
3. Create one user. Verify the user id format. Read `neon_auth."user"`.
4. Test: sign-up, OTP email via webhook to Resend, verify, sign in, Google, reset, change password, sign out, revoke sessions.
5. Test account deletion through the Admin plugin and the API.
6. Test a direct SQL connect with the app role and the pooled string.
7. Record every result.

Checkpoint: every flow either works or is documented as blocked, with a fallback. **This checkpoint can cancel the Managed Auth choice.** If reset or deletion cannot work, choose self-hosted Better Auth on Neon before writing app code.

### Phase 2 — Repository reset

1. Create a `rebuild` branch. Do not delete `main` or the Supabase code yet.
2. Add `@neondatabase/serverless`, `@neon/auth`, `drizzle` only if you want an ORM (not required).
3. Add `src/lib/db/client.ts`, `src/lib/db/errors.ts`, `src/lib/auth/server.ts`.
4. Add the env schema, `.env.example` and integration status for Neon.
5. Add `neon.ts` or the console setup notes.

Checkpoint: typecheck and build pass with no Supabase import in the new modules.

### Phase 3 — Schema

1. Write the SQL from section 4 as numbered migrations.
2. Add the four functions.
3. Add the app role and grants (a separate migration, run by the owner).
4. Seed a demo workspace for local and preview use, behind an explicit command.
5. Add database tests against a Neon branch.

Checkpoint: migrations apply from empty to current in one run, and the tests pass.

### Phase 4 — Auth and accounts

1. Signup, login, logout, Google, verify, forgot and reset.
2. Bootstrap: profile, role, workspace, membership, free subscription, starter form.
3. Session helpers and route protection. Replace `src/proxy.ts` internals; keep the same protected prefixes.
4. Profile update, change password, account deletion.
5. Resend webhook for auth email.

Checkpoint: the Playwright auth suite passes on staging. No Supabase call remains in auth.

### Phase 5 — Core product on Neon

1. Forms: list, create, update, pause, origins, endpoint.
2. Public intake: parse, limits, origin, rate limit, idempotency, `record_submission`.
3. Submissions: list, search, filter, detail, status, export.
4. Analytics.
5. Client invitations, acceptance, portal, revocation.
6. Dashboard, onboarding tour, settings.

Checkpoint: the submission and client-access suites pass, including the tenant isolation matrix.

### Phase 6 — Billing and email

1. Port Polar unchanged, with the new user id.
2. Webhook suite against sandbox.
3. Lead notification email and `email_log`.
4. Welcome email.
5. Maintenance cron: rate-limit rows, expired invitations, old idempotency keys, email retries.

Checkpoint: sandbox upgrade, downgrade, cancel and revoke all apply correctly. A real email arrives in a mailbox.

### Phase 7 — Launch

1. Staging dress rehearsal: full journey on a production-like branch.
2. Restore drill from the nightly dump.
3. Announcement and export window (section 13).
4. Point DNS at the new deployment. Keep the same domain.
5. Smoke test with a real account and a real form.
6. Monitor errors, auth failures and email failures for 48 hours.

Checkpoint: a new signup completes every journey without help.

### Phase 8 — Cleanup

1. Remove Supabase packages, files, env vars, CSP origins and the PGlite shim.
2. Delete the old data per section 13.
3. Update `README.md`, `docs/database.md`, `docs/configuration.md`, `docs/payments.md`, `docs/security-audit.md`.
4. Archive the old branch and the old repository state with a tag.

Checkpoint: `grep -r supabase src` returns nothing. The app builds and the tests pass.

### Phase 9 — Cloudflare evaluation (later, separate)

Do not promise this. Facts:

- The Postgres driver works on Workers.
- The Neon Auth Next.js SDK on Workers is **not documented**.
- Cookie and IP semantics differ.

Evaluate only after Phase 8 is stable. Possible path: keep the auth origin on a Node runtime, or self-host Better Auth. This is a decision for then, not now.

## 16. Open decisions

| #   | Decision                                 | Options                                             | Recommendation                                                                                                         |
| --- | ---------------------------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 1   | Auth provider mode                       | Managed Auth / self-hosted Better Auth              | Managed, if the Phase 1 spike passes. Revisit only if a required flow is missing.                                      |
| 2   | Password reset UI                        | Custom form / Better Auth UI views                  | Spike the custom form. If it is unsupported, mount the UI views at one route and keep the Formivo styling around them. |
| 3   | Account deletion                         | Admin plugin / Neon API / in-app setting            | Server route that deletes app data, then the auth user. Never delete from the browser.                                 |
| 4   | RLS                                      | Grants only / RLS with `SET LOCAL` / Data API       | Grants only in Phase 1. Add Data API + RLS later if the app moves more reads to the browser.                           |
| 5   | Staff console                            | Separate env login / real account with `staff` role | Real account. Delete `ADMIN_*` variables.                                                                              |
| 6   | Teams                                    | No UI / membership UI                               | Schema only. Do not sell seats.                                                                                        |
| 7   | Submissions retention in the new product | Until deleted / automatic 12-month delete           | Until deleted by the owner, with an explicit "delete form" flow. Simpler to explain.                                   |
| 8   | Announcement                             | One email / email plus reminder                     | One email plus one reminder.                                                                                           |

## 17. Risks

| #   | Risk                                         | Impact                          | Mitigation                                                                       |
| --- | -------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------- |
| 1   | Managed Auth cannot do custom password reset | Broken recovery flow            | Spike first. Fallback: UI components or self-hosted Better Auth.                 |
| 2   | Managed Auth cannot delete users in-app      | Compliance gap                  | Use the Admin plugin or Neon API from a server route. Test it.                   |
| 3   | Auth email depends on our webhook            | Nobody can verify or reset      | Keep the handler simple, monitor 5xx, add a fallback SMTP sender in the console. |
| 4   | Auth user id is text, not uuid               | Every FK and Polar id changes   | Decide in the spike. Use `text` columns. Do not cast.                            |
| 5   | Neon is AWS-only for Managed Auth            | Latency for some users          | Pick the closest region to the main user base. Accept it.                        |
| 6   | No RLS                                       | One missed filter leaks data    | Mandatory tenant tests, one query module, app role with limited grants.          |
| 7   | Third-party data in old submissions          | Legal and privacy exposure      | Backup, short retention, delete, do not migrate.                                 |
| 8   | Announcement email lands in spam             | Users lose data without warning | Warm the domain, send in batches, use a plain message, monitor bounces.          |
| 9   | Two auth systems during the transition       | Split accounts and confusion    | Cut over in one release. Do not run both for real users.                         |
| 10  | Rate limits reset per instance               | Abuse                           | Keep Postgres-backed limits, which are already distributed.                      |
| 11  | Cron cleanup deletes live rows               | Broken quotas                   | Delete only rows older than a safe window. Log counts.                           |
| 12  | Vercel function limits                       | Slow intake under load          | Keep intake to a few queries plus one function call. Measure in Phase 5.         |

## 18. Verified facts and sources

Checked in December 2026:

- Managed Better Auth supports email/password, social OAuth (Google, GitHub, Vercel, Microsoft, Apple, Discord), email OTP, magic link, admin and JWT. Organization is partial and beta. Teams are not enabled. <https://neon.com/docs/auth/roadmap> <https://neon.com/docs/auth/guides/plugins>
- Email verification supports a numeric code or a link, expires in 15 minutes, and is off by default. <https://neon.com/docs/auth/guides/email-verification> <https://neon.com/docs/auth/production-checklist>
- Password reset uses a link, expires in 1 hour. The docs say SDK `resetPasswordForEmail` is not fully supported and recommend the UI components. `requestPasswordReset` is documented in the JS SDK. <https://neon.com/docs/auth/guides/password-reset> <https://neon.com/docs/reference/javascript-sdk>
- Custom email is webhook-only for content: `send.otp` and `send.magic_link`, signed with Ed25519 detached JWS. Dashboard templates are not available. Custom SMTP changes the sender but keeps Neon's templates. <https://neon.com/docs/auth/guides/customize-emails> <https://neon.com/docs/auth/guides/webhooks>
- Google redirect URI is `{NEON_AUTH_BASE_URL}/callback/{provider}`. OAuth credentials are per branch. <https://neon.com/docs/auth/guides/setup-oauth>
- Next.js setup: `createNeonAuth` from the Next server SDK, handler at `app/api/auth/[...path]/route.ts`, env `NEON_AUTH_BASE_URL` and `NEON_AUTH_COOKIE_SECRET`. <https://neon.com/docs/auth/quick-start/nextjs-api-only> <https://neon.com/docs/auth/reference/nextjs-server>
- Managed Auth runs Better Auth 1.7.12. Use `@neon/auth` 0.8.1 or later (some pages say `@neondatabase/auth`). <https://neon.com/docs/auth/about>
- Self-hosted Better Auth can do custom plugins and hooks. Do not run both on one database. <https://neon.com/docs/auth/about>
- Better Auth supports account deletion, session listing and revocation, and email verification. <https://better-auth.com/docs/concepts/users-accounts> <https://better-auth.com/docs/concepts/session-management>
- RLS on Neon uses `auth.user_id()` from `pg_session_jwt`, which the Data API configures. Owner connections bypass RLS. The `authenticated` and `anonymous` roles cannot log in directly. <https://neon.com/docs/guides/row-level-security> <https://neon.com/docs/extensions/pg_session_jwt> <https://neon.com/docs/guides/rls-query-execution>
- Managed Auth is available in AWS regions, without IP Allow or Private Networking. <https://neon.com/docs/auth/about>

## 19. What happens next

This document stops here, as requested.

On your approval, the next action is Phase 1 of the roadmap: a throwaway Neon branch, a Managed Auth spike, and a written result for each flow. No production data, no DNS change and no deletion happen before Phase 7.

Two decisions block the spike's meaning, so answer them first:

1. Keep Managed Auth if the password reset and account deletion flows pass, or move to self-hosted Better Auth now?
2. Grants-only access, or RLS from day one?
