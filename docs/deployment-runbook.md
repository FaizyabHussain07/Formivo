# Deployment runbook

Vercel hosting, Neon database and auth, Resend, Polar.
Nothing here is a live action. Follow it when you deploy, with approval.

---

## 1. Environments

| Environment | Database                | Auth               | Purpose     |
| ----------- | ----------------------- | ------------------ | ----------- |
| Local       | Neon branch `dev`       | that branch's auth | development |
| Preview     | Neon branch per preview | its own auth       | review, e2e |
| Production  | Neon `main`             | production auth    | live        |

Each Neon branch has its own auth users. A preview login does not carry to
production. That is correct; do not try to share sessions.

---

## 2. Environment variables

Set these in Vercel for Production and Preview. Names only.

| Name                                      | Secret | Scope                                           |
| ----------------------------------------- | ------ | ----------------------------------------------- |
| `DATABASE_URL`                            | yes    | direct connection, server-only reads            |
| `DATABASE_URL_POOLED`                     | yes    | runtime (required)                              |
| `NEON_AUTH_BASE_URL`                      | no     | runtime (required)                              |
| `NEON_AUTH_COOKIE_SECRET`                 | yes    | runtime (required)                              |
| `NEON_API_KEY`                            | yes    | server action only                              |
| `NEON_PROJECT_ID`                         | no     | server action                                   |
| `NEON_BRANCH_ID`                          | no     | server action                                   |
| `RESEND_API_KEY`                          | yes    | runtime                                         |
| `RESEND_FROM_EMAIL`                       | no     | runtime                                         |
| `POLAR_ACCESS_TOKEN`                      | yes    | runtime                                         |
| `POLAR_WEBHOOK_SECRET`                    | yes    | webhook check                                   |
| `POLAR_PRODUCT_LITE` / `_LITE_YEARLY`     | no     | checkout                                        |
| `POLAR_PRODUCT_PRO` / `_PRO_YEARLY`       | no     | checkout                                        |
| `POLAR_PRODUCT_AGENCY` / `_AGENCY_YEARLY` | no     | checkout                                        |
| `POLAR_SERVER`                            | no     | `sandbox` or `production`                       |
| `NEXT_PUBLIC_APP_URL`                     | no     | links, redirects                                |
| `NEXT_PUBLIC_POSTHOG_KEY` / `_HOST`       | no     | client                                          |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID`           | no     | client                                          |
| `FORM_SECRET_PEPPER`                      | yes    | form tokens                                     |
| `INVITATION_TOKEN_PEPPER`                 | yes    | invitations                                     |
| `CRON_SECRET`                             | yes    | cron routes (Vercel sends it as a bearer token) |
| `NEON_REALTIME_URL`                       | no     | live queries, sent to the browser               |
| `NEON_REALTIME_SECRET`                    | yes    | seals live queries, server only                 |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD`       | yes    | admin dashboard                                 |
| `ADMIN_SESSION_SECRET`                    | yes    | admin session cookie                            |

A ready-made production set is in `.env.production.local` on this machine. It is
ignored by git. Copy its names and values into Vercel, then delete the file if you
do not want it on disk. It points at branch `main`, the production auth URL, the
`formivo_app` database role, and the `main` Realtime secret.

Rules:

- Never log a secret. Never put one in a migration or a doc.
- Rotate `NEON_API_KEY` on a schedule.
- `NEXT_PUBLIC_*` values are public by definition. Nothing secret goes there.

---

## 3. Database migrations

Order matters.

1. Run DDL over the **direct** endpoint as `neondb_owner`.
2. Roles first: `formivo_app`, `formivo_worker`. Attributes at creation only
   (`neondb_owner` cannot alter `SUPERUSER` later).
3. Tables, then indexes, then policies, then grants, then functions.
4. A table with `workspace_id` and no policy is a failed migration. Check it.
5. Run the tenant isolation tests after every migration that touches a policy.
6. Never run DDL through the pooler.
7. Apply with `npm run db:migrate`. It records a checksum per file and stops if an
   applied file changes. There are no `down` files; restore a branch snapshot
   instead.

Backup before a destructive migration:

```bash
pg_dump "$DATABASE_URL" --format=custom --file backup-$(date +%F).dump
```

Restore check: restore into a throwaway branch, not into production.

Rollback: migrations have no `down` file. Restore the branch snapshot instead. If
the rollback needs data, stop and take a snapshot first.

---

## 4. Pre-deploy checklist

- [ ] `npm run lint` clean
- [ ] typecheck clean
- [ ] production build passes
- [ ] unit, integration and e2e tests pass
- [ ] cross-workspace access tests pass
- [ ] every env var present in the target environment
- [ ] migrations applied to the target branch
- [ ] `https://formivo.faizyab.me` is a trusted domain on the `main` branch auth
- [ ] auth settings correct on the target branch (verification, reset, domains)
- [ ] Resend domain verified; webhook reachable
- [ ] Polar webhook points at the target URL; signature verified in a test
- [ ] `allow_localhost` off in production
- [ ] cron secret set; crons listed in `vercel.json`
- [ ] `vercel.json` cron `*/10 * * * *` calls `/api/cron/notifications`; `CRON_SECRET` set
- [ ] notification email tested once with a real mailbox before launch
- [ ] Google redirect URI in Google Cloud Console is the `main` auth callback
- [ ] `https://formivo.faizyab.me` is in the Realtime allowed origins (`neon.ts`)

---

## 5. Deploy

1. Push to the branch. Vercel builds a preview.
2. Run the smoke test on the preview: register, verify, create a form, submit
   through the public endpoint, open the client portal read-only.
3. Promote to production only with explicit approval.
4. Watch for 5 minutes: error rate, function duration, DB connections, auth 4xx.

Do not change DNS or move traffic without approval.

---

## 6. Rollback

1. Revert to the previous Vercel deployment. It is the fastest safe action.
2. Do not roll back the database automatically. A schema rollback can destroy data.
3. If a migration is the cause, restore the branch from the pre-migration snapshot,
   then re-apply only the reviewed migrations.

---

## 7. State on 2026-12-13

- Neon `main` has all 13 migrations applied, including notifications, the
  provider-verified marker and the Realtime table. `main` holds 0 users and 0
  workspaces: production starts empty.
- The `main` passwords for `formivo_app` and `formivo_worker` were rotated on
  2026-12-13 and written only to `.env.production.local`. The dev passwords in
  `.env.local` are different, as they should be.
- Realtime is on for `dev` and `main`; `https://formivo.faizyab.me` is an allowed
  origin. A live insert reached a subscriber on `dev`.
- Google sign-in is built and the `main` provider uses the owner's own client with
  trusted domain `https://formivo.faizyab.me`. The consent screen and account
  linking still need one browser test on production.
- The Polar live key works and the six product ids match the live organization.
  The signed webhook flow was tested on the `dev` branch.
- `https://formivo.faizyab.me` still serves the old Supabase build. It has
  `/auth/callback`, and the Managed Auth proxy `/api/auth` returns 404. A deploy
  replaces it.
- The build passes lint, types, tests and build on this machine.
- Vercel project settings and the production environment values are not in this
  repository. The owner sets them in the Vercel dashboard.
