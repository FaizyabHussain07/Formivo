# Implementation progress

Updated: 11 December 2026.

Rule: a phase is complete only when its checks ran and passed. Nothing is marked
complete on the strength of code that was written but not run.

| Phase                          | State       | Notes                                      |
| ------------------------------ | ----------- | ------------------------------------------ |
| 0. Spike                       | **done**    | 25 of 25 checks pass on a free Neon branch |
| 1. Infrastructure and database | not started | needs your go-ahead                        |
| 2. Authentication              | not started |                                            |
| 3. Product                     | not started |                                            |
| 4. Email                       | not started |                                            |
| 5. Billing                     | not started | waits on the Polar account choice          |
| 6. Analytics                   | not started |                                            |
| 7. UI/UX                       | not started |                                            |
| 8. Security and QA             | not started |                                            |
| 9. Deployment                  | not started |                                            |

---

## Phase 0 — spike, done

**Deliverables.**

- `docs/formivo-spike-results.md` — every check, with the evidence it produced.
- The `spike/` harness and the `formivo-spike` project were only for this phase.
  The folder was deleted on 11 December 2026. The project is left for the owner
  to delete in the Neon dashboard.

**What was proven, not assumed.**

- `neon_auth.user.id` is `uuid`; the real table is `user`, not `users_sync`.
- Register, sign in, session, sign out, change password work over HTTP.
- Reset request and verification code request are accepted.
- Google sign-in starts once a trusted domain exists.
- Account deletion through the Neon API returns 204, removes the auth row, and
  leaves app rows in place.
- RLS blocks cross-tenant reads; a no-context query returns zero rows.
- One pooled connection with `max: 1` shows no tenant crossover.
- A plain `SET` leaks, on purpose, to prove the rule matters.
- The app role is denied on `neon_auth`, on `audit_logs` and on `rate_limit_buckets`.
- Public intake and the plan cap work through `record_submission` only.

**Not proven, carried into Phase 2.**

- Real email delivery and the branded template.
- A completed password reset.
- Google consent and account linking, both directions.
- Session revoke through the Admin plugin.
- Preview branch isolation and the `__Secure-` cookie on localhost.

**Rules learned the hard way.**

- Every auth request needs an `Origin` header.
- `POST /sign-out` needs `{}` as its body.
- Add a trusted domain before testing Google.
- `neondb_owner` sets role attributes at creation only.

---

## Next: Phase 1

1. Create the production Neon project and the `dev` branch.
2. Write versioned migrations for the corrected schema (uuid ids, `deletion_requests`,
   `email_log.dedupe_key`, the partial unique index on live client permissions,
   audit FKs on `set null`).
3. Create `formivo_app` and `formivo_worker` with least privilege.
4. Port the spike policies and functions into migrations, unchanged in behaviour.
5. Add the schema test that fails when a tenant table has no policy.
6. Add migration rollback files and a backup procedure.
7. Verify with the spike's isolation tests against the real schema.

No app code is written until Phase 1 verifies.

---

## Phase 8: rebuild done, verified locally (2026-12-11)

The app no longer uses Supabase. It runs on Neon Postgres and Neon Managed Auth.

**What changed in this phase**

- `src/lib/invitations/service.ts` was the last Supabase file. It now uses
  `withTenant` and the database functions. All Supabase packages, the `supabase/`
  folder and the old auth callback are gone.
- The CSP no longer lists `*.supabase.co`.
- Three migrations were added after the first test run:
  - `008_schema_grants.sql` gives the app role USAGE on the `app` schema. Without
    it every RLS policy fails with "permission denied for schema app".
  - `009_client_form_read.sql` lets an invited client read the form row.
  - `010_form_manager_policies.sql` keeps writes to the workspace owner. A client
    can read a shared form but cannot write submissions, permissions or invitations.
- The database test harness now boots PGlite, applies `db/migrations/` and runs as
  `formivo_app` with a real tenant context. The four old suites were rewritten for
  the Neon schema.

**Checks that passed**

- `npx tsc --noEmit`: no errors.
- `npm run lint`: no errors, no warnings.
- `npm run build`: compiled and built.
- `vitest run`: 20 files, 123 tests, all pass.
- Migrations applied to branch `dev` (`br-blue-river-bi7pod5w`) and branch
  `main` of project `formivo` (`dry-unit-89308615`).

**Manual smoke test on `next start`, 127.0.0.1:3101, dev branch**

- Sign up over `/api/auth/sign-up/email` returns a user and a session cookie.
- `bootstrap_developer` creates the profile, role, workspace, membership and free
  subscription. `/dashboard` shows the workspace name.
- The dashboard shows submissions. An unverified user is redirected to `/verify`;
  an anonymous visitor is redirected to `/login`.
- Public JSON intake returns 201. A replay with the same idempotency key returns
  200 and the same lead id. A GET returns 405.
- HTML form posts return the thank-you page with 200.
- `accept_client_invitation` grants read access. `/client` lists the shared form
  and `/client/forms/{id}/leads` shows the leads. `/invite/{token}` shows the
  invitation state for a used link.
- Password reset request returns 200 and sends through Resend. The reset page
  loads. The full link round trip is not proven, because there is no mailbox to
  open the mail in this environment.

**Not verified**

- Real email delivery to a public mailbox. Resend sandbox rules apply.
- Google sign-in. It stays deferred (ADR-06).
- Polar checkout and webhook against a real subscription. No paid resource was
  created.
- A browser click-through of every page. The checks above used HTTP, not screens.
- Production deploy, DNS and Vercel. None was changed.

**Text cleanup after the migration**

- `.env.example`, `README.md`, `docs/configuration.md`, `docs/database.md` and
  `docs/payments.md` now describe Neon only. The old Supabase setup steps are gone.
- User-facing text no longer names Supabase: privacy, security, about,
  account-verification docs and the marketing mockup.
- `docs/formivo-rebuild-blueprint.md`, `docs/phase-1-migration-audit.md` and
  `product-documentations/` are old records. They still mention Supabase on purpose.

**Billing check (2026-12-11)**

- The six product ids in `.env.local` match the live Polar organization
  (`8408dcfa…`): Lite $9/mo, Pro $19/mo, Agency $49/mo and $90/$190/$490 per year.
- A signed test webhook ran against a local server and the `dev` database:
  `subscription.created` set the workspace to Pro (active, monthly, period end
  +30 days), a second copy was rejected as a duplicate, a wrong signature got
  403, and `subscription.revoked` set the plan to expired. The workspace was set
  back to Free afterwards and the test rows were deleted.
- Sandbox was not tested: the current token answers only on the live API (401 on
  the sandbox host), and there is no sandbox organization to test against.
- No real payment was made. No live subscription was created or changed.
- The live site `https://formivo.faizyab.me` still serves the old build: it has
  `/auth/callback` and no `/api/auth` proxy. The Neon build is not deployed yet.

## Phase 9D: Neon Realtime live feed, done (2026-12-13)

- Realtime turned on for `dev` and `main` with `neon deploy`. `neon.ts` declares it
  and allows `http://localhost:3000` and `http://127.0.0.1:3105` as browser origins.
  Add `https://formivo.faizyab.me` as an allowed origin before the production browser
  test.
- `db/migrations/013_live_activity.sql`: `public.live_activity` with a primary key
  and no row level security, because Realtime rejects those tables. Applied to `dev`
  and `main`.
- `src/lib/realtime/activity.ts` seals `SELECT … WHERE workspace_id = $1` for the
  workspace in the session. `src/app/api/live/activity/route.ts` renews it.
- `src/app/(developer)/live/page.tsx` and
  `src/components/realtime/live-activity.tsx`: server renders the first rows, the
  browser subscribes with `@neon/realtime-react`, and a form adds a note through a
  server action.
- Proven: a Node subscriber on `dev` received the inserted row (`rows: 5, newest:
live proof …`). Test rows were deleted afterwards. The page itself was not opened
  in a browser.

## Phase 9B: Google sign-in, built, consent screen not tested (2026-12-11)

**Configuration checked through the Neon API**

- `main`: Google provider type `standard` with your own client id, trusted domain
  `https://formivo.faizyab.me`, Resend SMTP with sender `team@formivo.faizyab.me`.
- `dev`: Google provider type `shared` (Neon development client), trusted domains
  `http://localhost:3000` and `http://127.0.0.1:3100`, Neon shared mailer.
- A probe of `POST {auth}/sign-in/social` on `main` returned a Google URL with your
  client id and `redirect_uri = {main auth}/callback/google`.
- The Google Cloud Console cannot be read from here, so the matching authorized
  redirect URI is the one step you must confirm. See `docs/google-auth.md`.

**Built**

- `src/app/auth/google/route.ts`: reads the session, marks a provider-verified email
  with `public.mark_email_verified`, bootstraps the account, redirects by role.
- `db/migrations/012_provider_verified.sql`: that function. Applied to `dev` and
  `main`.
- `Continue with Google` on login and signup, with loading and error states.
- The button posts to our own `/api/auth/sign-in/social`; no secret is in the app.

**Tested**

- The proxy returned the Managed Auth URL on port 3105 with origin
  `http://127.0.0.1:3100` (200).
- `/auth/google` without a session redirects to `/login?error=google_failed` (307).
- `npx tsc --noEmit`, `npm run lint`, `npx vitest run` and `npm run build` pass.

**Not tested, needs your browser**

- The Google consent screen, Google signup, Google login, and both account-linking
  directions. I have no Google account and cannot click through consent.
- Repeat them on `main` after the production deploy; `dev` uses the shared client.

## Phase 9A and 9C: notifications, done (2026-12-11)

**Schema**

- `db/migrations/011_notifications.sql`: preferences, per-form settings, in-app
  notifications, suppressions, campaigns, campaign sends, onboarding enrollments
  and the durable job queue. RLS on every user table; the sender ledgers have RLS
  and no policy, so only functions and the owner connection reach them.
- Applied to `dev` and `main`.

**Behaviour**

- A saved submission creates one in-app notification and one email job for the
  owner, for workspace members and for clients with a live grant. Dedupe keys mean
  a retry adds nothing.
- `claim_email_jobs` uses `SKIP LOCKED`, so two workers never send the same email.
  A failed job is retried up to five times, 15 minutes apart.
- Notification center at `/notifications` and `/client/notifications`: unread
  count, mark one, mark all.
- Settings on both sides: email on/off, per-form on/off, marketing consent.
- `/api/cron/notifications` sends due email with `CRON_SECRET`.

**Checks**

- `npx tsc --noEmit`, `npm run lint`, `npx vitest run` (131 tests) and
  `npm run build` pass.
- A real intake call on the built server produced two notifications with the
  correct owner and client links, and two queued jobs.

**Not verified**

- The email itself: no Resend message was sent, by your instruction.
- Real-time updates, push, Google sign-in and marketing automation: not built yet.

**Test data left on the `dev` branch**

- `smoke+1@formivo.test` (developer) and `client+1@formivo.test` (client).
- One form named "Smoke form" with a few submissions.
  Delete these rows before a demo, or keep them as a seed.
