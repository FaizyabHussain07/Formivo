# Formivo UI/UX Audit

Date: 13 December 2026
Scope: public marketing site, authentication, developer dashboard, client portal, admin.

The audit was done on the running app and the source, not from a template. The product
already had a clear identity: dark navy, mint accent, technical copy and a working
conversion path. The problems were mostly hierarchy, repetition and consistency, not the
brand.

---

## What already worked

- Positioning is specific: form backend for developers and agencies, not a generic form builder.
- Copy is honest. It states limits, missing features and security boundaries.
- The pricing section reads from the real plan configuration, so it cannot drift.
- The FAQ answers describe shipped behaviour and are rendered from one array with JSON-LD.
- The dashboard, client portal and admin already share a shell and a token file.
- The codebase has typed queries, server-side authorization and tests for authorization.

## Problems found

### 1. The landing page was too long

Sixteen sections ran in one scroll: hero, problem, solution, client access, integration
logos, how it works, integration band, AI agent, use cases, why Formivo, security, pricing,
community feedback, FAQ, final CTA. Three of them explained the same connect/manage/share
story with different mockups.

Effect: the visitor reads the same promise three times and the strongest proof arrives late.

### 2. The hero led with a video, not the product

The walkthrough video sat above the fold in the hero. It asked for a click before showing
anything, and it competed with the product itself. A dashboard preview communicates faster.

### 3. Two conflicting "dark" treatments

The theme used `--surface` (`#111827`) for cards, while several sections used fixed hex
values such as `#071b22`, `#0a1f26`, `#0a1a17` and `#0b2128`. These look similar but do not
follow the theme, the light mode or the tokens. Result: subtle colour drift between
sections and duplicate code.

### 4. Mockup typography was too small

Product previews used 8–10.5px text. That is acceptable for a photograph of an interface,
but it was also used for copy that carried information. On a laptop it reads as texture, not
as content.

### 5. Repeated card layouts

Most sections used the same pattern: bordered card, small icon chip, 13px title, 12px body,
in a 2×2 or 3-column grid. The page had no rhythm change between sections.

### 6. Weak section identity

Every section had a light border and a similar background, so sections did not separate.
The page lacked the alternating surface tone and the one dark editorial break that makes a
long page scannable.

### 7. Mobile table behaviour

Submission tables kept every column on small screens, squeezing names and statuses. Some
decorative layers also overflowed by 8–16px, which produced a horizontal scrollbar at 390px.

### 8. Navigation density

The navbar carried five primary items plus three mega panels and nine extra mobile links.
The panels are useful, but the same destinations appeared twice (Docs and Resources, Pricing
and Product/Pricing), which added decision cost.

### 9. No scroll storytelling

All motion was a simple fade-up. There was no section that explained a sequence with the
scroll itself, so the "how it works" story felt like three static cards.

### 10. Documentation gaps

There was no design token reference, no component inventory and no page map. New work had to
reverse-engineer conventions from components.

## Severity summary

| Area              | Issue                              | Severity |
| ----------------- | ---------------------------------- | -------- |
| Landing structure | Repetitive sections, 16 in total   | High     |
| Hero              | Video instead of product           | High     |
| Consistency       | Hardcoded dark hex values          | Medium   |
| Typography        | 8–10px text in informative mockups | Medium   |
| Layout variety    | Same card grid in most sections    | Medium   |
| Mobile            | Table columns and 8–16px overflow  | Medium   |
| Navigation        | Duplicate destinations             | Low      |
| Motion            | No scroll narrative                | Low      |
| Docs              | Missing design references          | Low      |

## Direction chosen

- Keep the brand, the honest copy, the pricing, the FAQ and the conversion path.
- Cut repeated sections; keep one strong proof of the workflow.
- Show a realistic dashboard instead of a video.
- Use one dark editorial break for the client portal and one for integration.
- Move to tokens only; no new hex values in components.

## Verification limits

The audit reviewed the rendered marketing page at 1440px and 390px in Chromium and the
source for authenticated areas. The signed-in dashboard was not re-tested with a live
account during this pass; its pages were verified earlier by typecheck, build and preview
routes.
