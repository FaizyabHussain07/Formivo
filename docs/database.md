# Formivo database

Schema, security model and environment assumptions for the Neon PostgreSQL backend
(PRD §9, §19; specs in `product-documentations/04-data-model.md`).

The public submission endpoint is identified by the form UUID alone and requires no
secret. Form IDs are random, non-sequential UUIDs; they are public identifiers, not
credentials. Stored submissions remain private through dashboard authentication and RLS.

## Project

|              |                                                          |
| ------------ | -------------------------------------------------------- |
| Provider     | Neon PostgreSQL with Managed Auth                        |
| Project      | `formivo` (`dry-unit-89308615`)                          |
| Region       | `aws-ap-southeast-1`                                     |
| Branches     | `main` (production data) and `dev`                       |
| Migrations   | `db/migrations/*.sql`, applied by `db/migrate.mjs`       |
| Identity     | Neon Managed Auth. `profiles.user_id` is the JWT `sub`.  |

There is no foreign key into `neon_auth`. The managed schema is not ours, so identity is
matched by value.

Application environment variables (see `.env.example`, set them in `.env.local`, never
commit them):

```env
DATABASE_URL_POOLED=<pooled Neon URL>     # app runtime
DATABASE_URL=<direct Neon URL>            # server-only reads
MIGRATION_DATABASE_URL=<owner URL>        # db/migrate.mjs only
APP_DB_PASSWORD=<formivo_app password>
WORKER_DB_PASSWORD=<formivo_worker password>
NEON_AUTH_BASE_URL=<branch auth endpoint>
NEON_AUTH_COOKIE_SECRET=<32+ byte secret>
```

The repository never contains these values. A missing provider reports an explicit
"not configured" state instead of failing (see `src/lib/env/integrations.ts`).

## Roles

| Role             | Password from        | Use                                                    |
| ---------------- | -------------------- | ------------------------------------------------------ |
| `neondb_owner`   | Neon                 | Migrations and the admin pool. Bypasses RLS.           |
| `formivo_app`    | `APP_DB_PASSWORD`    | The app. Subject to RLS, tenant context required.      |
| `formivo_worker` | `WORKER_DB_PASSWORD` | Scheduled jobs. Subject to RLS.                        |

`neondb_owner` is not a superuser. It can create a role with login attributes, but it
cannot change the superuser attribute afterwards. So `001_roles.sql` sets the attributes
once, at creation.

## Schema

| Table                     | Purpose                                           | RLS                                                         |
| ------------------------- | ------------------------------------------------- | ----------------------------------------------------------- |
| `profiles`                | Display name/avatar, keyed to the auth user id    | own row; others only when shared through a form             |
| `account_roles`           | `developer` / `client` roles                      | own rows only                                               |
| `workspaces`              | Tenant; one per developer                         | members read; owner writes                                  |
| `workspace_members`       | Workspace membership                              | member read; owner writes                                   |
| `forms`                   | Form config + endpoint identity                   | members read/write                                          |
| `submissions`             | Submitted data (`jsonb`)                          | owner and active client read; form manager updates          |
| `client_invitations`      | Token-hashed invitations, status/expiry           | inviter/form manager; writes through SQL functions          |
| `form_client_permissions` | Active client grants                              | self/form manager read; form manager writes                 |
| `subscriptions`           | Normalized Polar state, default `free`            | members read; webhook writes the state                      |
| `usage_periods`           | Concurrency-safe submission counters per window   | members read; counts change through `record_submission`     |
| `webhook_events`          | Webhook replay protection                         | no policies: owner connection only                          |
| `email_log`               | Delivery record for every email                   | members read                                                |
| `audit_logs`              | Security-relevant actions                         | no policies: owner connection only                          |
| `deletion_requests`       | Account deletion progress                         | owner connection only                                       |
| `submission_idempotency`  | Replay protection for public submissions          | writes through SQL functions                                |
| `rate_limit_buckets`      | Fixed-window rate limiting                        | writes through `consume_rate_limit`                         |

Key constraints:

- `form_client_permissions_form_user_live_uniq` — **partial unique index** enforcing
  at most one live grant per form and client.
- `client_invitations_pending_form_email_uniq` — one pending invitation per
  form/email; `token_hash` is unique and never stores the raw token.
- `workspaces_owner_unique_idx` — one workspace per developer.
- `usage_periods (workspace_id, period_start, period_end)` unique — increments
  lock the row, so concurrent requests cannot bypass submission limits.

## Tenant context

The app never sets `app.user_id` from a request argument. `withTenant` (in
`src/lib/db/tenant.ts`) opens a transaction, runs

```sql
select set_config('app.user_id', $1, true)
```

with the id from the session, then runs the query. `app.current_user_id()` reads the
value, and every policy uses it. Without the value, `app.current_user_id()` returns null
and every policy denies the row.

## Transaction-safe functions (schema `app` and `public`)

| Function                                                                                        | Used by                  | Guarantee                                                                                       |
| ----------------------------------------------------------------------------------------------- | ------------------------ | ----------------------------------------------------------------------------------------------- |
| `bootstrap_developer`                                                                           | signup                   | profile + developer role + workspace + free subscription, atomic and idempotent                 |
| `accept_client_invitation`                                                                      | invitation acceptance    | locks the invitation, checks status/expiry/email and limits, grants role + permission           |
| `record_submission`                                                                             | public submission API    | derives workspace from the form, checks paused/limit, counts and inserts atomically             |
| `consume_rate_limit`                                                                            | public submission API    | atomic shared counter; raises `RATE_LIMITED` above the cap                                      |
| `claim_idempotency`, `complete_idempotency`, `release_idempotency`                              | public submission API    | one submission per idempotency key                                                              |
| `issue_verification_code`, `verify_email_code`, `is_email_verified`                             | email verification       | hashed code, 15 minute expiry, five attempts                                                    |
| `apply_subscription_state`, `workspace_entitlements`, `resolve_workspace_for_billing`           | Polar webhook            | plan changes only from stored subscription state                                                |
| `get_form_intake_policy`, `assert_can_activate_form`, `enforce_active_form_limit`               | intake and form actions  | plan limits checked in the database                                                             |
| `bootstrap_client`, `find_invitation_by_token`, `has_pending_invitation`                        | client signup            | one path for client identity                                                                    |
| `delete_account_data`                                                                           | account deletion         | removes every row the user owns                                                                 |
| `current_user_id`, `is_workspace_member`, `has_form_access`, `is_form_manager`, `can_view_profile` | RLS policies           | `SECURITY DEFINER` helpers shared by every policy                                               |

Privileged functions are `SECURITY DEFINER` with `search_path = ''`. EXECUTE is granted
only to the roles that need it, and the grants are asserted by the tests.

## Environment assumptions

1. The `neon_auth` schema and the Managed Auth endpoint are provided by Neon. Our
   migrations never write to `neon_auth`.
2. `001_roles.sql` creates `formivo_app` and `formivo_worker` with `noinherit` and
   `nobypassrls`. `005_grants.sql` and `008_schema_grants.sql` grant table rights and
   `USAGE` on schema `app`. Without the schema grant every policy fails with
   "permission denied for schema app".
3. `neondb_owner` runs migrations and bypasses RLS. That is what lets `SECURITY DEFINER`
   functions insert into RLS tables.
4. The public submission endpoint runs server-side on the owner connection for the
   intake pipeline. The browser never holds a database credential.

## Verification

Two layers run on every `npm test`:

1. **`tests/db/migrations.test.ts`** — boots PGlite, builds a small `neon_auth` shim,
   applies every file in `db/migrations/`, and asserts tables, RLS flags, foreign keys,
   unique indexes and function grants.
2. **`tests/db/rls.test.ts`** — the PRD §22.2 authorization matrix with real role
   switching: cross-workspace isolation, client form scoping, revocation,
   self-promotion attempts, invitation error paths, viewer/submission limits and
   billing visibility.

Applying migrations to a real database:

```bash
MIGRATION_DATABASE_URL=<owner URL> \
APP_DB_PASSWORD=<app password> \
WORKER_DB_PASSWORD=<worker password> \
npm run db:migrate
```

The script applies each file in filename order, records a checksum, and stops if a file
that was already applied changes.

## Seed data

The repository has no seed file. The database tests build their own data and roll it
back, so there is nothing to reset.
