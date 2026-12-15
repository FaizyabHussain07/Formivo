# Integration setup

Status of every external service for the rebuild.
Last updated: 11 December 2026.

Do not put secret values in this file. Names only.

---

## 1. Neon (database and auth)

**State: live project created, both branches migrated.**

| Item                     | Value                                            |
| ------------------------ | ------------------------------------------------ |
| Project                  | `formivo` — `dry-unit-89308615`                  |
| Branch `dev`             | `br-blue-river-bi7pod5w`                         |
| Branch `main`            | `br-ancient-mud-bi41iro7`                        |
| Region                   | `aws-ap-southeast-1`                             |
| Auth                     | enabled, provider `better_auth`                  |
| Trusted domains on `dev` | `http://localhost:3000`, `http://127.0.0.1:3100` |
| API key                  | in `.env.local`, never committed                 |

All ten migrations in `db/migrations/` are applied to `dev` and `main`. The
production auth endpoint answers `{"ok":true}`.

The Neon CLI is not installed on this machine. The REST API works with
`NEON_API_KEY`, but it has no trusted-domain route. Trusted domains are a
dashboard step.

Local credential file: `.env.local`, gitignored.

### Env var names the app will need

| Name                                | Use                                     |
| ----------------------------------- | --------------------------------------- |
| `DATABASE_URL`                      | direct endpoint, migrations only        |
| `DATABASE_URL_POOLED`               | pooled endpoint, runtime                |
| `NEON_AUTH_BASE_URL`                | auth base URL of the branch             |
| `NEON_AUTH_COOKIE_SECRET`           | 32+ random characters, production       |
| `NEON_AUTH_WEBHOOK_PUBLIC_KEY`      | Ed25519 public key for the mail webhook |
| `NEON_API_KEY`                      | server only, account deletion           |
| `NEON_PROJECT_ID`, `NEON_BRANCH_ID` | account deletion target                 |

### Production checklist

1. Create the project in `aws-ap-southeast-1`.
2. Enable Neon Auth on the production branch.
3. Set email and password on, Google off (ADR-06).
4. Require email verification with the `otp` method.
5. Turn on revoke-sessions-on-password-reset.
6. Turn off `allow_localhost` in production.
7. Set the application name to `Formivo`.
8. Add trusted domains: the production origin and the preview wildcard.
9. Register the mail webhook and store its public key.

---

## 2. Resend (email)

**State: connected.** Account `resend_matsu-iberic`.

Existing env names: `RESEND_API_KEY`, `RESEND_FROM_EMAIL`.

Needed before launch:

1. Confirm the sending domain is verified in Resend.
2. Set `RESEND_FROM_EMAIL` to an address on that domain.
3. The Neon auth webhook needs a public HTTPS URL. Use the Vercel preview or
   production URL. For local work, a tunnel is required.

Templates to build in this order: verification, password reset, client
invitation, welcome, new submission, lead status, account deleted.

---

## 3. Polar (billing)

**State: connected, two accounts.**

### Account `polar_lure-cornus` — live Formivo organisation, verified

| Field           | Value                                             |
| --------------- | ------------------------------------------------- |
| Organisation    | Formivo (`formivo`)                               |
| Organisation id | `8408dcfa-e3d6-487f-aebd-d75a9e6d1483`            |
| Country         | PK                                                |
| Website         | `https://formivo.faizyab.me/`                     |
| Embed hosts     | `formivo.faizyab.me`, `*.formivo.faizyab.me`      |
| Status          | active, capabilities include payments and payouts |
| Subscriptions   | none                                              |

Products, all public and recurring:

| Plan                  | Interval | Price   | Product id                             |
| --------------------- | -------- | ------- | -------------------------------------- |
| Formivo Lite          | month    | $9.00   | `1a0d2f5e-d8ae-47c0-bed5-4469cf2589fe` |
| Formivo Lite Yearly   | year     | $90.00  | `ea3cc2f0-7416-4dfe-a27f-064e67cd6996` |
| Formivo Pro           | month    | $19.00  | `093aeac1-bcfd-4a91-a84e-c8cd292dadec` |
| Formivo Pro Yearly    | year     | $190.00 | `e1584637-b133-41bd-86ef-ffccdb158cba` |
| Formivo Agency        | month    | $49.00  | `d41c00f5-18c1-41cc-8e30-31008e6eba1f` |
| Formivo Agency Yearly | year     | $490.00 | `b8c6e2fd-4ffc-4d42-9766-72c76f7f25a0` |

One archived duplicate exists: "Formivo Pro Yearly" `dabdbc84-2699-4ed7-95e5-7cc5d957637b`,
monthly interval, price $190. It is already archived. Do not use it.

The prices match the approved pricing table, including two months free on yearly.

### Account `polar_endue-amia` — cannot be used

Its access token is expired or revoked. The API returns `invalid_token`.
Reconnect it if it is needed. Until then, it cannot be inspected.

**Selection is done: `polar_lure-cornus`.** On 11 December 2026 the six product ids
in `.env.local` were checked against this organisation and all six match. A signed
test webhook set a workspace to Pro, rejected a duplicate, rejected a wrong
signature and expired the plan on `subscription.revoked`. No payment was made.

---

## 4. PostHog (analytics)

**State: not connected.**

Env names exist: `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`.
The SDK is enough; no integration is required. Create the project, then verify
the events in the PostHog UI.

---

## 5. Google Analytics

**State: env name present.** `NEXT_PUBLIC_GA_MEASUREMENT_ID`.

---

## 6. Vercel (hosting)

**State: `formivo.faizyab.me` is live on Vercel behind Cloudflare, but it serves
the old Supabase build.** `/auth/callback` answers and `/api/auth` returns 404.

The Neon build is not deployed. The owner deploys. Options, in order:

1. Connect the integration, so deployments and env vars can be managed.
2. Give a scoped token.
3. Run `vercel link` and `vercel env add` by hand from the checklist in
   `docs/deployment-runbook.md`.

---

## 7. GitHub

**State: connected.** Account `FaizyabHussain07`.

The repo is at commit `ebdf490`. Nothing is committed yet from this work.
Pushes and pull requests need approval.
