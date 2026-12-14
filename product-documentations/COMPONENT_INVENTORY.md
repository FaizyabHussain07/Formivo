# Formivo Component Inventory

Snapshot: 13 December 2026. 116 `.tsx` components under `src/components`.

Legend: **Shared** = reusable across areas. **Area** = used by one product area.

---

## 1. UI primitives — `src/components/ui/` (Shared)

| Component                             | Purpose                                  | Notes                                                                            |
| ------------------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------- |
| `button.tsx`                          | `Button`, `ButtonLink`, `buttonVariants` | Variants: primary, secondary, ghost, destructive. Sizes sm/md/lg. Loading state. |
| `badge.tsx`                           | Status and label pill                    | Tones: neutral, accent, success, warning, error.                                 |
| `card.tsx`                            | Surface container                        | Header, body, footer slots.                                                      |
| `stat-card.tsx`                       | KPI tile                                 | Label, value, hint, trend.                                                       |
| `page-header.tsx`                     | Page title block                         | Eyebrow, title, description, actions.                                            |
| `table.tsx`                           | Table shell                              | Header, row, cell, empty state.                                                  |
| `input.tsx`, `label.tsx`, `field.tsx` | Form controls                            | Field wraps label, hint and error.                                               |
| `alert.tsx`                           | Inline message                           | Tone variants, icon.                                                             |
| `empty-state.tsx`                     | No-data view                             | Title, body, action.                                                             |
| `dialog.tsx`                          | Modal                                    | Native dialog, focus handling, tests.                                            |
| `code-block.tsx`, `copy-button.tsx`   | Code display                             | Mono font, copy action.                                                          |
| `skeleton.tsx`, `page-skeletons.tsx`  | Loading placeholders                     | Shared shimmer.                                                                  |
| `spinner.tsx`                         | Inline spinner                           | Used by Button.                                                                  |
| `container.tsx`                       | Page width                               | `max-w-[80rem]` with responsive padding.                                         |

## 2. Layout — `src/components/layout/` (Shared)

| Component                                         | Purpose                                            |
| ------------------------------------------------- | -------------------------------------------------- |
| `site-header.tsx`                                 | Marketing header entry                             |
| `marketing-navbar.tsx`                            | Sticky navbar, three mega panels, mobile sheet     |
| `site-footer.tsx`                                 | Footer columns, legal, social, directory badges    |
| `app-shell.tsx`                                   | Authenticated shell: 240px sidebar + mobile header |
| `nav-link.tsx`, `mobile-nav.tsx`, `nav-icons.tsx` | Navigation rendering                               |
| `user-panel.tsx`                                  | Workspace, name, plan badge in the sidebar         |
| `header-actions.tsx`                              | Session-aware sign in / dashboard actions          |
| `logo.tsx`                                        | Wordmark                                           |
| `auto-refresh.tsx`                                | Background refresh for live data                   |
| `unavailable-notice.tsx`                          | Feature-unavailable banner                         |

## 3. Marketing — `src/components/marketing/` (Area)

Current landing page composition:

| Component                   | Role                                                           |
| --------------------------- | -------------------------------------------------------------- |
| `home-hero.tsx`             | Hero: headline, two CTAs, trust points, full dashboard preview |
| `dashboard-showcase.tsx`    | Full static dashboard preview used in the hero                 |
| `proof-strip.tsx`           | Developer proof claims and supported stacks                    |
| `problem-section.tsx`       | Side-by-side without/with comparison cards                     |
| `scroll-stack.tsx`          | Sticky stacking cards: Connect, Manage, Share                  |
| `product-preview.tsx`       | Smaller framed preview (no longer used on the landing page)    |
| `client-access-section.tsx` | Client portal, permissions table                               |
| `integration-band.tsx`      | Code tabs (HTML, React, Next.js, PHP), endpoint spec           |
| `audience-security.tsx`     | Audiences and verified security controls                       |
| `pricing-preview.tsx`       | Plan cards from `lib/billing/plans`                            |
| `faq.tsx`                   | Native `<details>` accordion + `faqItems` data                 |
| `final-cta.tsx`             | Closing conversion block                                       |

Supporting and legacy components kept for other routes:

`integration-logos.tsx`, `solution-section.tsx`, `how-it-works.tsx`, `use-cases-section.tsx`,
`why-formivo.tsx`, `security-section.tsx`, `community-feedback.tsx`, `ai-agent-section.tsx`,
`demo-video.tsx`, `product-showcase.tsx`, `hero-stage.tsx`, `mockups.tsx`, `previews.tsx`,
`code-tabs.tsx`, `section-heading.tsx`, `reveal.tsx`, `structured-data.tsx`,
`marketing-navbar.tsx`, `faq.tsx`, `founder-section.tsx`, `footer-*` helpers.

Note: `demo-video.tsx` is no longer used by the landing page. The hero no longer opens a
video. The file stays because the video still exists as content and may be reused.

## 4. Developer area

| Component                                                                   | Area                                                         |
| --------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `dashboard/overview-view.tsx`                                               | Overview page (KPIs, chart, quick actions, tables)           |
| `forms/*`                                                                   | Form creation, settings, tabs, endpoint kit, test submission |
| `submissions/submission-table.tsx`, `status-badge.tsx`, `export-button.tsx` | Submissions                                                  |
| `analytics/analytics-view.tsx`                                              | Charts and range filters                                     |
| `clients/invite-form.tsx`, `accept-invitation.tsx`                          | Client access                                                |
| `billing/*`                                                                 | Plans, interval toggle, checkout, limit notice               |
| `settings/account-forms.tsx`                                                | Account settings                                             |
| `notifications/*`                                                           | Notification list and preferences                            |
| `onboarding/welcome-tour.tsx`                                               | First-run tour                                               |
| `realtime/live-activity.tsx`                                                | Live feed                                                    |

## 5. Client portal

| Component                               | Area                                     |
| --------------------------------------- | ---------------------------------------- |
| `client` pages under `src/app/client/*` | Shared forms, leads, settings, analytics |
| `submissions/submission-table.tsx`      | Reused read-only table                   |

## 6. Admin

| Component                    | Area                                                |
| ---------------------------- | --------------------------------------------------- |
| `admin/admin-shell.tsx`      | Admin navigation shell                              |
| `admin/admin-login-form.tsx` | Admin sign in                                       |
| Admin pages                  | Overview, users, forms, submissions, clients, audit |

## 7. Content and docs

`content/blocks.tsx`, `content/breadcrumbs.tsx`, `docs/doc-page.tsx`, `docs/doc-toc.tsx`,
`docs/docs-sidebar.tsx`, `docs/doc-structured-data.tsx`.

## 8. Auth and analytics

`auth/login-form.tsx`, `auth/signup-form.tsx`, `auth/password-forms.tsx`,
`auth/verify-form.tsx`, `auth/google-button.tsx`,
`analytics/*` (provider, GA script, identify, track view, engagement),
`theme/theme-toggle.tsx`.

---

## Duplication to watch

1. **Dashboard previews**: `dashboard-showcase.tsx` is the hero preview. `product-preview.tsx`
   is now unused on the landing page. Do not add a third variant.
2. **Dark code panels**: `scroll-stack.tsx`, `integration-band.tsx` and
   `solution-section.tsx` each style a code panel. Prefer `code-block.tsx` for new work.
3. **Section headings**: use `section-heading.tsx`; new pages should not rebuild the
   eyebrow + title + description block.
4. **Legacy landing sections** still compile and are unused on the homepage. Reuse or
   delete them deliberately, not by copy-paste.
