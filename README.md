# Formivo

**Form backend for developers and agencies.**

One form backend for every client site. Connect the forms you already have to a secure
backend, manage every submission in one dashboard, and share exactly the right access with
each client.

[![Live product](https://img.shields.io/badge/Live-product-0f766e?logo=vercel&logoColor=white)](https://formivo.faizyab.me)
[![Documentation](https://img.shields.io/badge/Docs-documentation-0f766e)](https://formivo.faizyab.me/docs)
[![API reference](https://img.shields.io/badge/API-reference-0f766e)](https://formivo.faizyab.me/docs/api)
[![Pricing](https://img.shields.io/badge/Pricing-pricing-0f766e)](https://formivo.faizyab.me/pricing)
[![Changelog](https://img.shields.io/badge/Changelog-changelog-0f766e)](https://formivo.faizyab.me/changelog)

<div align="center">

[![Formivo OG](public/og-product.jpg)](https://formivo.faizyab.me)

</div>

> Formivo is a developer-first form backend — **not** a form builder, survey platform, email
> service or full CRM. You keep your own markup and styling; Formivo handles intake, storage,
> lead management, analytics and client access.

---

## Table of contents

1. [Why Formivo](#why-formivo)
2. [What it does](#what-it-does)
3. [What it does not do](#what-it-does-not-do)
4. [How a submission flows](#how-a-submission-flows)
5. [Plans and pricing](#plans-and-pricing)
6. [API at a glance](#api-at-a-glance)
7. [Architecture](#architecture)
8. [Tech stack and providers](#tech-stack-and-providers)
9. [Getting started locally](#getting-started-locally)
10. [Environment variables](#environment-variables)
11. [SEO, AEO, GEO and social previews](#seo-aeo-geo-and-social-previews)
12. [Scripts](#scripts)
13. [Testing and CI](#testing-and-ci)
14. [Security model](#security-model)
15. [Deployment checklist](#deployment-checklist)
16. [Documentation](#documentation)
17. [Project structure](#project-structure)
18. [License](#license)

---

## Why Formivo

Every client website needs somewhere for form submissions to go. Building that backend means
auth, validation, spam controls, quotas, email, exports, dashboards and permissions — before the
first lead arrives.

Formivo gives that stack to developers in one product.

- **No backend to build or maintain.** Point any HTML form, fetch call or HTTP client at one
  public endpoint per form.
- **No secret in client markup.** The submission endpoint is public by design and protected with
  validation, rate limits, origin allow-lists and plan quotas instead of a key you cannot hide.
- **Client-ready from day one.** Invite a client to exactly one form. They get a read-only view
  without a workspace, billing access or visibility into your other projects.
- **Limits enforced at the source.** Plans are checked in the database transaction that stores the
  submission, not by hiding a button in the UI.
- **Built for how developers actually work.** Searchable docs, copy-ready snippets and prompts
  for the AI coding tools already in your editor.

---

## What it does

- One public `POST /api/f/{formId}` endpoint per form.
- Accepts `application/json`, `application/x-www-form-urlencoded` and `multipart/form-data`
  (text fields only — file uploads are rejected).
- Hard limits: 256 KB body, 100 fields per object, 5 levels of nesting, 10,000 characters per
  string value.
- Structured error codes that never leak database or schema internals.
- Idempotent retries through the `Idempotency-Key` header or `_idempotency_key` helper field.
- Honeypot fields (`_gotcha`, `_honey`) that acknowledge bots without storing anything.
- Fixed-window rate limits stored in Postgres and applied per form, per IP and per form + IP.
- A per-form pause switch and atomic monthly quota enforcement.
- Optional origin allow-lists for browser CORS, documented honestly as a browser control rather
  than authentication.
- One dashboard for every form and submission, with lead statuses, search, filters and CSV export
  on paid plans.
- Per-form read-only client access with hashed, single-use, expiring invitation tokens.
- Workspace-wide and per-form analytics with plan-clamped history windows.
- Copy-ready HTML, `fetch` and `curl` snippets, plus prompts for Claude Code, Cursor, GitHub
  Copilot, Codex, OpenCode, Antigravity, Windsurf and v0.
- An installable AI-agent skill: `npx skills add FormivoDev/skills`.
- Searchable in-app documentation with an API reference, integration guides, spam protection and
  troubleshooting.
- A health endpoint at `GET /api/health` for deployment checks.

---

## What it does not do

Be explicit about this before you integrate. Formivo is deliberately small.

- No form builder. Your form markup and styling stay yours.
- No email notifications for new submissions yet.
- No native CRM sync, webhooks, automation builder or file uploads.
- No custom domains or white-label branding.
- No team seats. One owner per workspace.

---

## How a submission flows

1. **Connect** — create a form in the dashboard and copy its public endpoint. Keep your existing
   markup; add the endpoint as the form action or call it with `fetch`.
2. **Capture** — submissions are validated, rate-limited, checked against plan limits and stored
   in Postgres. No keys, no client SDK and no JavaScript required for a native HTML form.
3. **Manage** — every submission becomes a lead with a status, source origin, metadata and its raw
   fields. Filter, search and update statuses in the dashboard.
4. **Share** — invite the client who owns the site. Their read-only portal shows only the form you
   selected, and access can be revoked at any time.

---

## Plans and pricing

Every limit and price is defined once in [`src/lib/billing/plans.ts`](src/lib/billing/plans.ts).
The pricing page, billing dashboard, JSON-LD offers and server-side entitlement checks all read
from that file.

| Plan       | Monthly | Yearly | Active forms | Submissions / month | Client views | Analytics history | CSV export |
| ---------- | ------: | -----: | -----------: | ------------------: | -----------: | ----------------: | :--------: |
| **Free**   |      $0 |      — |            1 |                 100 |            1 |           30 days |     —      |
| **Lite**   |      $9 |    $90 |            5 |               1,000 |            3 |           90 days |    Yes     |
| **Pro**    |     $19 |   $190 |           25 |               5,000 |           10 |            1 year |    Yes     |
| **Agency** |     $49 |   $490 |          100 |              20,000 |           50 |           2 years |    Yes     |

- Yearly billing is charged once for twelve months and includes two months free (16.67%).
- Yearly plans still reset their submission allowance **monthly**; the yearly product is a billing
  interval, not a yearly quota.
- All paid plans renew automatically until cancelled. Cancelling keeps access until the end of the
  paid period, then the workspace returns to Free limits while data is retained.
- Polar is the merchant of record and handles payment methods, invoices and tax. Plan changes on an
  existing subscription are prorated; entitlements only change when the signed webhook confirms.
- One owner per workspace. Team seats are not implemented, so no plan advertises them.

---

## API at a glance

```http
POST https://formivo.faizyab.me/api/f/{formId}
```

### HTML form

```html
<form action="https://formivo.faizyab.me/api/f/YOUR_FORM_ID" method="POST">
  <input type="text" name="name" required />
  <input type="email" name="email" required />
  <textarea name="message"></textarea>
  <input type="text" name="_gotcha" tabindex="-1" autocomplete="off" hidden />
  <button type="submit">Send</button>
</form>
```

### JavaScript

```js
const response = await fetch("https://formivo.faizyab.me/api/f/YOUR_FORM_ID", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Idempotency-Key": crypto.randomUUID(),
  },
  body: JSON.stringify({ name, email, message }),
});

if (!response.ok) {
  const { error } = await response.json();
  throw new Error(error.message);
}
```

### Success response

```json
{
  "success": true,
  "leadId": "0f3c2b1a-...",
  "message": "Submission received."
}
```

### Request contract

| Property       | Value                                                                             |
| -------------- | --------------------------------------------------------------------------------- |
| Authentication | None for submissions; reading data requires a session                             |
| Methods        | `POST`, plus `OPTIONS` for CORS preflight; `GET` returns `405`                    |
| Content types  | `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`    |
| Body limit     | 256 KB                                                                            |
| Field limit    | 100 fields per object, 5 levels of nesting, 10,000 characters per string          |
| Retry key      | `Idempotency-Key` header (preferred) or `_idempotency_key` field                  |
| Redirect       | `_redirect` with an absolute `http`/`https` URL; HTML submissions receive a `303` |
| Metadata       | Optional `metadata` object for context such as the page path                      |

Reserved helper fields: `_redirect`, `_idempotency_key`, `_gotcha`, `_honey` and `_subject`.
Reserved fields are stripped from the stored submission data.

### Status codes

| Status | Meaning                                                               |
| -----: | --------------------------------------------------------------------- |
|  `200` | HTML submission accepted, or an idempotent JSON replay                |
|  `201` | JSON submission stored — returns `{ success, leadId }`                |
|  `303` | HTML submission with a valid `_redirect` target                       |
|  `400` | Malformed request: invalid JSON or an unusable idempotency key        |
|  `402` | Monthly submission quota exhausted                                    |
|  `403` | The request origin is not on the form's allow-list                    |
|  `404` | Unknown form                                                          |
|  `405` | A read was attempted on the write-only endpoint                       |
|  `409` | Form is paused, or the idempotency key was reused with another body   |
|  `413` | Body larger than 256 KB                                               |
|  `415` | Unsupported content type                                              |
|  `422` | Invalid payload: missing fields or a value outside the allowed limits |
|  `429` | Rate limited — retry after the period given in the response           |

The full contract, CORS behaviour and examples live in the
[API reference](https://formivo.faizyab.me/docs/api).

---

## Architecture

```text
Client websites, apps and HTTP clients
                │  POST /api/f/{formId}
                ▼
      Next.js route handler
      validate → rate limit → plan quota (atomic SQL function) → insert
                │
                ▼
      Neon Postgres with Row Level Security
                ▲
                │  session-scoped reads and writes
      Developer dashboard · Client portal · Admin console

      Polar ── signed webhooks ──▶ /api/webhooks/polar ──▶ subscription state
                                                              │
                                                              ▼
                                                   server-side entitlements
```

- **The database is the boundary.** Row Level Security enforces the same workspace and form
  permissions on reads and writes that the server checks on every request.
- **The public endpoint is the only unauthenticated write path.** It can insert one validated
  submission; it cannot read anything back.
- **The database owner role never leaves the server.** The app connects with a limited role and
  tenant context. The owner connection is used only by the intake pipeline and the admin client.
- **Billing state comes from signed webhooks.** A checkout redirect refreshes the page but never
  grants a plan; entitlements are derived only from the stored Polar subscription.
- **Quotas and rate limits are atomic.** Postgres RPCs serialize concurrent requests before the
  limit is evaluated, so spikes cannot slip past a read-then-write race.
- **Plans have one source of truth.** `src/lib/billing/plans.ts` drives marketing copy, pricing
  cards, billing pages, JSON-LD and entitlement checks.

---

## Tech stack and providers

| Layer             | Choice                                                                        |
| ----------------- | ----------------------------------------------------------------------------- |
| Framework         | Next.js 16.4 App Router with Cache Components and partial prerendering        |
| UI                | React 19, Tailwind CSS 4, Lucide icons, semantic design tokens                |
| Language          | TypeScript in strict mode                                                     |
| Data and auth     | Neon Postgres and Neon Managed Auth (Better Auth), with Row Level Security    |
| Billing           | Polar SDK as merchant of record; prorated changes; webhook-only entitlements  |
| Email             | Resend for verification and client invitations                                |
| Validation        | Zod at every environment and request boundary                                 |
| Analytics         | GA4 with Consent Mode v2, PostHog and Microsoft Clarity, loaded automatically |
| Unit and DB tests | Vitest, Testing Library and PGlite applying the real migrations               |
| End-to-end        | Playwright against a production build                                         |
| CI                | GitHub Actions: lint, format, types, tests, build and e2e                     |

Providers are optional except Neon. The app boots without the others and shows an explicit
"not configured" state where a provider is missing.

---

## Getting started locally

### Prerequisites

- Node.js **20.9+** (the repository pins **24** in [`.nvmrc`](.nvmrc))
- A Neon project with Managed Auth turned on
- Optional: Resend for email and Polar for paid plans

### Install

```bash
git clone <repository-url> formivo
cd formivo
npm ci
cp .env.example .env.local
```

Fill in the variables you need in `.env.local`. The app boots without optional providers and shows
an explicit "not configured" state where a provider is missing.

### Configure Neon

1. Turn on Managed Auth for the database branch.
2. Add `http://localhost:3000` and `http://127.0.0.1:3000` to the trusted domains.
3. Apply every migration in order: `npm run db:migrate`. The script reads
   `MIGRATION_DATABASE_URL`, `APP_DB_PASSWORD` and `WORKER_DB_PASSWORD`.
4. Create the app roles, then set `DATABASE_URL_POOLED`, `NEON_AUTH_BASE_URL` and
   `NEON_AUTH_COOKIE_SECRET`.

See [docs/database.md](docs/database.md) for the schema, roles and RLS model.

### Configure Resend (optional)

Verify your sender domain, then set `RESEND_API_KEY` and `RESEND_FROM_EMAIL`. Invitation emails use
this provider. If delivery fails or the provider is unset, the dashboard exposes the invitation link
so it can be shared manually.

### Configure Google OAuth (optional)

Neon Managed Auth handles the OAuth flow itself. To enable Google sign-in:

1. Add an OAuth client in the provider you use for Managed Auth.
2. Set the authorized redirect URI to your app's auth callback path.
3. Store the client id and client secret in the Managed Auth configuration, not in this
   repository.
4. Keep both `http://localhost:3000` and `http://127.0.0.1:3000` in the OAuth allow-list for
   local development.

The callback route is already wired at [`src/app/auth/google/route.ts`](src/app/auth/google/route.ts).
It reads the session from Managed Auth, bootstraps the account and redirects to the correct
dashboard for the user's role.

### Configure Polar (optional)

1. Create the monthly and yearly products for Lite, Pro and Agency in Polar.
2. Set the six product ids: `POLAR_PRODUCT_LITE`, `POLAR_PRODUCT_PRO`, `POLAR_PRODUCT_AGENCY` and the
   matching `*_YEARLY` variables.
3. Set `POLAR_ACCESS_TOKEN` and `POLAR_WEBHOOK_SECRET` (server-only).
4. Create a webhook at `<app>/api/webhooks/polar` and subscribe to the subscription and order events
   listed in [`docs/payments.md`](docs/payments.md).
5. Keep `POLAR_SERVER=production` for live payments; use `sandbox` only for tests. Never mix
   credentials from the two environments.

Without Polar configuration, paid buttons remain disabled and the rest of the product works.

### Run

```bash
npm run dev          # http://localhost:3000
```

Health check: `GET /api/health`.

Before shipping, run the full gate:

```bash
npm run check
```

New in this version: the main product social card is a static asset generated from
[`scripts/generate-og-product.ts`](scripts/generate-og-product.ts). Run
`npm run generate:og` whenever the logo or the card copy changes.

---

## Environment variables

Every value is validated with Zod at startup. Missing optional providers degrade to an explicit
"not configured" state instead of failing silently.

### Core

| Variable                                                                                 | Purpose                                        |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `NEXT_PUBLIC_APP_URL`                                                                    | Public origin for endpoints, emails and canons |
| `NEXT_PUBLIC_ENVIRONMENT`                                                                | `development`, `preview` or `production`       |
| `DATABASE_URL_POOLED`, `DATABASE_URL`, `MIGRATION_DATABASE_URL`                          | App, direct and migration database connections |
| `APP_DB_PASSWORD`, `WORKER_DB_PASSWORD`                                                  | App role and worker role passwords             |
| `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`                                          | Managed Auth endpoint and session cookie key   |
| `NEON_API_KEY`, `NEON_PROJECT_ID`, `NEON_BRANCH_ID`                                      | Project key for account deletion               |
| `INVITATION_TOKEN_PEPPER`                                                                | HMAC pepper for invitation tokens              |
| `CRON_SECRET`                                                                            | Shared secret for scheduled jobs               |

### Email and billing

| Variable                                                                               | Purpose                                   |
| -------------------------------------------------------------------------------------- | ----------------------------------------- |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL`                                                  | Verification and invitation email         |
| `POLAR_SERVER`, `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET`                           | Polar environment, API access and webhook |
| `POLAR_PRODUCT_LITE`, `POLAR_PRODUCT_PRO`, `POLAR_PRODUCT_AGENCY`                      | Monthly product ids                       |
| `POLAR_PRODUCT_LITE_YEARLY`, `POLAR_PRODUCT_PRO_YEARLY`, `POLAR_PRODUCT_AGENCY_YEARLY` | Yearly product ids                        |

### Analytics, verification and internal tools

| Variable                                                                            | Purpose                                  |
| ----------------------------------------------------------------------------------- | ---------------------------------------- |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID`                                                     | Override the built-in GA4 measurement id |
| `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`, `NEXT_PUBLIC_POSTHOG_REPLAY` | PostHog ingestion and opt-in replay      |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`, `NEXT_PUBLIC_BING_SITE_VERIFICATION`        | Search engine ownership meta tags        |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`                          | Internal admin console                   |

See [`.env.example`](.env.example) for the full template. Never commit real values; `.env.local` is
ignored by git.

---

## SEO, AEO, GEO and social previews

The site is built so that both search engines and answer engines can read it without guessing.

- Unique titles, descriptions, canonical URLs and OG/Twitter data for the homepage, features,
  pricing, about, contact, security, privacy, terms, guides index, guide detail, alternatives index,
  alternative detail, blog index, blog categories, blog articles and docs pages.
- The homepage uses the specified absolute title:

  `Form Backend for Developers & Agencies | Formivo`

  and the specified description:

  `Connect HTML, React and Next.js forms to Formivo. Collect submissions, manage leads and give
  clients their own private portal. Start free.`
- The homepage and brand-level shares use a static product card
  (`public/og-product.jpg`, 1200×630). Content pages use the dynamic `/og` route with a
  page-specific title, subtitle and kind.
- `og:type`, `og:title`, `og:description`, `og:url`, `og:site_name`, `og:image`, dimensions, alt
  text and `twitter:card=summary_large_image` are set on every indexable page.
- Structured data on the homepage: `Organization`, `WebSite` with a `SearchAction`, and
  `SoftwareApplication` with offers generated from `src/lib/billing/plans.ts`.
- `FAQPage` markup is generated from the same 17 answers rendered on the homepage.
- Articles, guides and comparison pages each carry visible content, metadata and their own
  `BlogPosting`, `TechArticle`, `HowTo`, `FAQPage` or `WebPage` structured data where appropriate.
- `llms.txt` and `llms-full.txt` summarize only the public content a crawler can already read.
- Explicit crawler rules for GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, PerplexityBot,
  Google-Extended, Bingbot and Applebot-Extended.
- Consistent entity facts: product name, category, audience, functionality and origin.
- No invented citations, reviews, customer logos or usage statistics.

Entity sentence used consistently: Formivo is a developer-first form backend and lead management
platform for freelancers and web development agencies. It connects existing website forms to one public
endpoint, stores submissions, organizes leads, and gives each client a read-only portal for the form
shared with them.

Manual validation still needed: LinkedIn Post Inspector, X card preview and Facebook Sharing
Debugger. Caches can take time to refresh even after the tags are correct.

---

## Scripts

| Command             | Description                                              |
| ------------------- | -------------------------------------------------------- |
| `npm run dev`       | Development server                                       |
| `npm run build`     | Production build                                         |
| `npm run start`     | Serve the production build                               |
| `npm run lint`      | ESLint with zero warnings allowed                        |
| `npm run format`    | Prettier write (`format:check` to verify)                |
| `npm run typecheck` | Generate route types, then `tsc --noEmit`                |
| `npm run test`      | Vitest unit, component, API-shape and database/RLS tests |
| `npm run test:e2e`  | Playwright specs against a production build              |
| `npm run check`     | Lint, format, types, tests and production build          |
| `npm run generate:og` | Regenerate `public/og-product.jpg` from the logo      |

---

## Testing and CI

```bash
npm run check
npm run build && npx playwright install chromium && npm run test:e2e
```

- **Unit and component tests** cover plan math, entitlement windows, analytics ranges, navigation,
  UI primitives, the welcome tour and the connect kit.
- **Database tests** apply every migration to an embedded PGlite database and exercise the
  cross-user and cross-role authorization matrix, RLS policies, endpoint invariants and onboarding.
- **End-to-end tests** run against a production build: theme switching, skip link, analytics boot,
  private-route redirects, security headers, 404 handling and internal link resolution.
- **CI** runs lint, format check, typecheck, tests, build and Playwright on every push and pull
  request; the Playwright report is uploaded when a run fails.

The same gate runs in CI, so a green local run mirrors what a pull request will execute.

---

## Security model

- **Public endpoint** — write-only, validated, rate-limited, quota-enforced and origin-checked. It
  has no credentials and no read path.
- **Dashboard** — session-authenticated, authorized on every server read and write, and scoped to
  the signed-in workspace.
- **Client portal** — per-form permission, read-only, revocable, and separate from any workspace.
- **Database** — Row Level Security backs the same rules in Postgres, so a compromised or crafted
  request cannot cross a tenant boundary.
- **Secrets** — imported through `server-only` modules, validated at startup, never logged and never
  serialized into client bundles or structured data.
- **Invitations** — generated from a server key, stored only as an HMAC hash, single-use and
  expiring; the invited email must match at acceptance.
- **Billing** — webhook signatures are verified with the official Polar helper; a replayed delivery
  is recorded once and cannot change a plan twice; a browser redirect never grants access.
- **CSV exports** — re-checked on the server for plan entitlement and form permission; cells are
  escaped and formula injection is neutralized.
- **HTTP** — strict CSP, HSTS, `nosniff`, `frame-ancestors 'none'`, a restrictive permissions
  policy and `no-store` on every private route.
- **Private pages** — `noindex` as a hint only; robots rules are never treated as access control.

The current audit notes live in [`docs/security-audit.md`](docs/security-audit.md).

---

## Deployment checklist

1. Set every required environment variable on the host; keep secrets server-side.
2. Apply all migrations in order with `npm run db:migrate`.
3. Add the final public origin to the Managed Auth trusted domains.
4. If you use Google sign-in, add the callback URI to the OAuth client and keep localhost in the
   allow-list during development.
5. Create the Polar monthly and yearly products, set all six product ids, and register the signed
   webhook at `<app>/api/webhooks/polar`.
6. Verify the Resend sender domain for verification and invitation email.
7. Set `NEXT_PUBLIC_APP_URL` to the final public origin.
8. Regenerate the static product social card with `npm run generate:og` and commit
   `public/og-product.jpg`.
9. Build and start the production server, then check `GET /api/health`.
10. Smoke-test sign-up and email verification, a public submission, a client invitation, checkout,
    the webhook and the customer portal.

---

## Documentation

- [Configuration](docs/configuration.md) — environment variables and provider setup
- [Database](docs/database.md) — schema, RLS model and RPCs
- [Payments](docs/payments.md) — Polar checkout, webhooks and entitlement rules
- [Security audit](docs/security-audit.md) — threat model and audit notes
- [SEO strategy](docs/seo-strategy.md) — metadata, structured data and discoverability
- [In-app documentation](https://formivo.faizyab.me/docs) — endpoint reference, integrations,
  spam protection, troubleshooting and the security model
- [Product documentation](product-documentations/) — requirements and specifications

---

## Project structure

```text
src/
  app/
    (marketing)/       public site: landing, features, pricing, docs, blog, legal
    (auth)/            sign in, sign up, verification, password reset
    (developer)/       dashboard, forms, submissions, analytics, clients, billing, settings
    client/            read-only portal for invited clients
    admin/             internal admin console
    invite/[token]/    invitation acceptance
    api/f/[formId]/    public submission endpoint
    api/webhooks/      signed Polar webhook
    api/health/        deployment health check
    api/auth/          Managed Auth proxy: sign in, sign up, reset, session
  components/          UI primitives, layout, marketing, analytics, billing, onboarding
  content/             blog, guides, comparisons and alternative pages
  lib/
    analytics/         attribution, events, client tracking and server reporting
    auth/              session, roles, verification and role-aware contexts
    billing/           plans, entitlements, availability, checkout and webhook state
    forms/             form service, origin policy and AI prompts
    submissions/       intake pipeline, validation, queries, export and analytics
    invitations/       hashed single-use invitations and access revocation
    email/             Resend delivery and templates
    security/          token generation and HMAC hashing
    db/                connection pools, tenant context and admin client
  config/              site metadata and navigation
db/migrations/         schema, roles, RLS policies and transaction-safe SQL functions
tests/                 unit, API-shape and database/RLS suites
e2e/                   Playwright specs
docs/                  database, configuration, payments, security and SEO notes
scripts/               generate-og-product.ts: static product social card generator
```

---

## License

Proprietary. © Formivo. All rights reserved.
