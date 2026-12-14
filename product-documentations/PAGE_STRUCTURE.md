# Formivo Page Structure

Snapshot: 13 December 2026. Next.js App Router, 83 page routes and 14 API route handlers.

Stack facts:

- Next.js 16.4.6 (App Router, Turbopack, Cache Components enabled)
- React 19.3
- Tailwind CSS v4 (CSS-first config in `src/app/globals.css`, no `tailwind.config`)
- TypeScript 5, strict, `noUncheckedIndexedAccess`
- npm with `package-lock.json`
- Neon Postgres + Neon Auth, Polar billing, Resend email
- Vitest + Testing Library, Playwright for end-to-end

---

## 1. Route groups

```
src/app/
├─ layout.tsx                 Root layout: fonts, theme script, analytics, skip link
├─ globals.css                Design tokens, marketing surfaces, motion
├─ (marketing)/               Public site + docs + legal
├─ (auth)/                    Sign in, sign up, verify, password reset
├─ (developer)/               Authenticated developer workspace
├─ client/                    Authenticated client portal (scoped, read-only)
├─ admin/                     Internal admin area
├─ invite/                    Client invitation acceptance
├─ checkout/                  Checkout redirect / return
├─ api/                       Route handlers (forms, auth, billing webhooks, health)
└─ og, robots, sitemap, manifest, llms.txt
```

## 2. Marketing routes (`(marketing)`)

Layout: `site-header` + `main` + `site-footer`.

| Route                                                              | Purpose                                            |
| ------------------------------------------------------------------ | -------------------------------------------------- |
| `/`                                                                | Landing page (see section 3)                       |
| `/features`                                                        | Capability detail                                  |
| `/how-it-works`                                                    | Long-form workflow page                            |
| `/client-portal`                                                   | Client access detail                               |
| `/security`                                                        | Security model                                     |
| `/integrations`, `/integrations/[slug]`                            | Stack integrations                                 |
| `/guides`, `/guides/[slug]`                                        | Setup guides                                       |
| `/solutions`, `/solutions/[slug]`                                  | Freelancers, developers, agencies, client projects |
| `/pricing`                                                         | Plans and comparison                               |
| `/compare`, `/compare/[slug]`                                      | Alternatives                                       |
| `/alternatives`, `/alternatives/[slug]`                            | Competitor pages                                   |
| `/docs` + 17 doc pages                                             | Endpoint contract, limits, setup, security, FAQ    |
| `/blog`, `/blog/[slug]`, `/blog/category/[category]`               | Content                                            |
| `/faq`, `/contact`, `/about`, `/changelog`, `/press`, `/resources` | Secondary pages                                    |
| `/privacy`, `/terms`                                               | Legal                                              |
| `/featured-on`                                                     | Directory badges                                   |

## 3. Landing page anatomy (current)

```
Home
├─ HomeHero              headline, Get Started Free, Explore the Product, full dashboard preview
├─ ProblemSection        side-by-side cards: without Formivo × with Formivo
├─ ScrollStack           sticky cards: Connect, Manage, Share
├─ ClientAccessSection   dark band, permission matrix
├─ IntegrationLogos      supported stacks, one endpoint
├─ IntegrationBand       dark band, code tabs, endpoint spec
├─ AiAgentSection        Formivo agent skill
├─ WhyFormivo            product reasons
├─ AudienceSecurity      4 audiences + 4 security controls
├─ PricingPreview        free banner, then 3 paid plans
├─ CommunityFeedback     community conversation block
├─ FAQ                   native accordion
└─ FinalCta              Start free + pricing
```

Section IDs used by navigation: `#product` (ScrollStack), `#client-portal`, `#connect`,
`#who-it-is-for`, `#pricing`, `#faq`.

## 4. Authentication routes (`(auth)`)

| Route                                 | Purpose                                 |
| ------------------------------------- | --------------------------------------- |
| `/login`                              | Email + password sign in, Google button |
| `/signup`                             | Create account                          |
| `/verify`                             | Six-digit email code                    |
| `/forgot-password`, `/reset-password` | Password recovery                       |

All auth traffic goes through `/api/auth`; the browser never calls the auth host.

## 5. Developer workspace (`(developer)`)

Layout: `AppShell` (sidebar nav, workspace/user panel) + `AutoRefresh`.

| Route                         | Purpose                                                                                 |
| ----------------------------- | --------------------------------------------------------------------------------------- |
| `/dashboard`                  | Overview: KPIs, 14-day activity, quick actions, plan use, top forms, recent submissions |
| `/forms`                      | Form list                                                                               |
| `/forms/new`                  | Create form                                                                             |
| `/forms/[formId]`             | Form detail                                                                             |
| `/forms/[formId]/leads`       | Leads for one form                                                                      |
| `/forms/[formId]/clients`     | Client access for one form                                                              |
| `/forms/[formId]/analytics`   | Per-form analytics                                                                      |
| `/forms/[formId]/integration` | Endpoint and snippets                                                                   |
| `/connect/[formId]`           | Connection kit                                                                          |
| `/submissions`                | All submissions, filters, CSV                                                           |
| `/submissions/[submissionId]` | Submission detail                                                                       |
| `/analytics`                  | Workspace analytics                                                                     |
| `/clients`                    | Client invitations                                                                      |
| `/notifications`              | Activity and preferences                                                                |
| `/billing`                    | Plans, interval, Polar checkout                                                         |
| `/settings`                   | Account and workspace settings                                                          |
| `/live`                       | Live activity                                                                           |

## 6. Client portal (`/client`)

| Route                                         | Purpose               |
| --------------------------------------------- | --------------------- |
| `/client`                                     | Shared forms          |
| `/client/forms/[formId]`                      | Form overview         |
| `/client/forms/[formId]/leads`                | Read-only submissions |
| `/client/forms/[formId]/leads/[submissionId]` | Read-only detail      |
| `/client/forms/[formId]/analytics`            | Scoped analytics      |
| `/client/notifications`                       | Notifications         |
| `/client/settings`                            | Account settings      |

Access is enforced per form on the server; the portal never exposes workspace, billing or
other clients' data.

## 7. Admin (`/admin`)

`/admin` overview, `/admin/users`, `/admin/forms`, `/admin/submissions`, `/admin/clients`,
`/admin/audit`, `/admin/login`. Separate shell and login.

## 8. API surface

14 route handlers under `src/app/api/`, including the public form endpoint
(`/api/f/[formId]`), session, auth, billing webhook and health. Public submission endpoints
are write-only; reads require a session or a scoped client invitation.

## 9. Data and state

- Reads happen in server components through typed query modules in `src/lib/*/queries.ts`.
- Mutations use server actions in `src/app/**/actions.ts`.
- Authorization is checked server-side in `src/lib/authorization`.
- Billing state comes from Polar webhooks; limits are enforced server-side.
