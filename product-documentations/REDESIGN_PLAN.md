# Formivo Landing Page Redesign Plan

Date: 13 December 2026
Status: Phase 1 (landing page) implemented and checked. Phases 2–4 are proposals and are
not started.

Constraint followed throughout: no change to authentication, API routes, database, Polar
billing, integrations, analytics, pricing or the signup/login flow.

---

## 1. Goal

Make the existing landing page feel like a funded, developer-first SaaS product without
replacing the brand. Keep the honest copy, the working conversion path and the real product
facts. Remove repetition, show the real dashboard, and make the workflow understandable in
one scroll.

## 2. What changed in Phase 1

### Structure: 16 sections → 11

Removed from the homepage (components kept in the repo, not deleted):

| Removed section     | Reason                                                         |
| ------------------- | -------------------------------------------------------------- |
| `SolutionSection`   | Repeated Connect/Manage/Share, now handled by the sticky stack |
| `HowItWorks`        | Same three steps again, with near-identical mockups            |
| `IntegrationLogos`  | Stack list merged into the proof strip                         |
| `AiAgentSection`    | Not part of the core promise; belongs on a feature page        |
| `UseCasesSection`   | Merged into AudienceSecurity                                   |
| `WhyFormivo`        | Repeated claims already covered by proof and problem sections  |
| `SecuritySection`   | Condensed into AudienceSecurity                                |
| `CommunityFeedback` | Unverified social proof risk; not needed for the core story    |

### Order

1. Hero — headline kept, full dashboard preview instead of video.
2. Developer proof — four verifiable claims and eight stack links.
3. Problem and solution — two side-by-side cards: without and with Formivo.
4. Connect, Manage, Share — sticky stacking cards with vector diagrams.
5. Client portal — existing dark section, kept.
6. Integration — existing dark section with code tabs, kept.
7. Who it is for + security — new combined section.
8. Pricing — free banner moved above the paid plans.
9. FAQ — unchanged questions, same accordion.
10. Final CTA — same destination.

### Hero

- Headline preserved: "One form backend for every client site."
- Primary CTA is now "Get Started Free" → `/signup`.
- Secondary CTA is "Explore the Product" → `#product`.
- Walkthrough video removed from the hero.
- The hero now shows the full workspace preview (`DashboardShowcase`): sidebar, KPIs,
  trend chart, recent submissions, forms and activity.
- The separate dashboard section was removed, because the hero now carries that preview.
- Trust row kept: no API keys, no server to deploy, free plan.

### New components

| File                                              | Role                                           |
| ------------------------------------------------- | ---------------------------------------------- |
| `src/components/marketing/proof-strip.tsx`        | Verified claims + stack links                  |
| `src/components/marketing/scroll-stack.tsx`       | CSS sticky stacking cards, no scroll listeners |
| `src/components/marketing/dashboard-showcase.tsx` | Full static dashboard preview                  |
| `src/components/marketing/audience-security.tsx`  | Audiences + security controls                  |

### Visual system

- Tokens only for colour; no new raw hex values in the new components.
- One dark editorial break for the client portal and one for integration.
- Alternating background tones between sections for rhythm.
- Type sizes raised in informative copy; small type remains only inside previews.
- Motion: existing reveal plus CSS sticky stacking. No animation library added.
- `prefers-reduced-motion` respected; cards become a normal list below `lg`.

### Fixes

- Horizontal overflow at 390px from decorative layers (8–16px) removed.
- Mobile dashboard preview uses 1–2 columns instead of squeezing four.

## 3. Files touched in Phase 1

```
src/app/(marketing)/page.tsx
src/app/(marketing)/home-hero.tsx        (rewritten)
src/components/marketing/product-preview.tsx   (glow overflow fix)
src/components/marketing/proof-strip.tsx       (new)
src/components/marketing/scroll-stack.tsx      (new)
src/components/marketing/dashboard-showcase.tsx (new)
src/components/marketing/audience-security.tsx  (new)
docs/screenshots/*.png
DESIGN_SYSTEM.md, UI_UX_AUDIT.md, COMPONENT_INVENTORY.md, PAGE_STRUCTURE.md
```

## 4. Not changed, on purpose

- Pricing plans, prices, yearly discount, Polar checkout and plan limits.
- FAQ questions and answers.
- Authentication, middleware, API handlers, database queries and row-level security.
- Analytics providers and tracking.
- Navigation destinations, footer links and legal pages.
- All authenticated pages and the admin area.

## 5. Checks run

- `npx tsc --noEmit` — pass.
- `npx eslint` on changed files — pass.
- `npm run build` — pass (production build).
- Browser check at 1440×1000 and 390×844: hero, stacking section, dashboard section.
- Console: no application errors. Only the expected Analytics "tracking disabled on
  localhost" warnings.
- No horizontal scroll at 390px after the fix.

Known limit: the sticky stack was reviewed by scrolling and screenshot at one position.
Long-session scroll performance was not measured.

## 6. Proposed next phases (not started)

### Phase 2 — Authenticated surfaces polish

- Contains: dashboard, forms, submissions, analytics, settings, client portal.
- Work: verify each page at 390px with a live account, unify remaining one-off colours,
  raise the smallest informative text, align KPI and table spacing.
- Risk: low. No data or auth changes.

### Phase 3 — Component consolidation

- Replace the legacy landing sections that are now unused (or move them to the pages that
  still use them).
- Decide the fate of `demo-video.tsx`: keep on `/how-it-works` or remove.
- Add one code-panel component instead of three local variants.

### Phase 4 — Content and proof

- Add real testimonials only when they can be verified.
- Revisit the AI agent skill section as a dedicated page, not the homepage.
- Measure scroll depth and CTA clicks for 2 weeks before changing the order again.

## 7. Approval gates

Phase 1 is done and ready for review. Do not start Phase 2 until the landing page is
approved, and do not touch pricing, auth or billing in any phase without a separate brief.
