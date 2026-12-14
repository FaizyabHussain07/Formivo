# Formivo Design System

Version: 1.0 · December 2026
Scope: marketing site, authentication, developer dashboard, client portal and admin.

This document records the design tokens and UI rules the code already uses. Components
reference semantic tokens, not raw hex values. One source of truth: `src/app/globals.css`.

---

## 1. Brand direction

Premium, developer-first B2B SaaS. Dark-first, calm, and precise.

- Clean and professional, not playful.
- Strong typographic hierarchy before decoration.
- Subtle borders, restrained shadows, almost no gradients.
- No glassmorphism as a default surface, no 3D objects, no floating decoration.
- Dark navy is the product look. Light mode stays available and readable.

## 2. Colour tokens

Dark palette (default theme, `[data-theme="dark"]`):

| Token                    | Value                    | Use                         |
| ------------------------ | ------------------------ | --------------------------- |
| `--background`           | `#0B1220`                | Page background             |
| `--surface`              | `#111827`                | Cards, panels, sidebar      |
| `--surface-muted`        | `#182235`                | Table headers, insets       |
| `--surface-inverse`      | `#060B14`                | Inverted blocks             |
| `--foreground`           | `#F8FAFC`                | Primary text                |
| `--foreground-secondary` | `#CBD5E1`                | Body text                   |
| `--foreground-muted`     | `#94A3B8`                | Labels, meta                |
| `--border`               | `#1F2937`                | Default border              |
| `--border-strong`        | `#334155`                | Emphasised border           |
| `--accent`               | `#0F766E`                | Primary actions, links      |
| `--accent-strong`        | `#115E59`                | Primary action hover        |
| `--accent-hover`         | `#5EEAD4`                | Accent text on dark         |
| `--brand-mint`           | `#2DD4BF`                | Accent highlights, live dot |
| `--accent-subtle`        | `rgb(45 212 191 / 0.12)` | Selected rows, icon chips   |
| `--success`              | `#2DD4BF`                | Success                     |
| `--warning`              | `#FBBF24`                | Warning                     |
| `--error`                | `#F87171`                | Error                       |
| `--focus-ring`           | `#2DD4BF`                | Keyboard focus              |

Light palette (`:root`) keeps the same token names with `#F8FAFC` background and
`#0B1220` text, so every component works in both themes.

Rules:

- Never write a raw hex value in a component. Use a token or a token-based utility.
- Cyan/mint is an accent, not a background wash. Keep it under roughly 10% of a screen.
- Fixed dark presentation bands may use `stage-dark` for product photography effect.

## 3. Typography

| Role                         | Font             | Notes                                   |
| ---------------------------- | ---------------- | --------------------------------------- |
| Body and headings            | Inter            | `--font-inter`, loaded with `next/font` |
| Code, endpoints, meta labels | Geist Mono       | `--font-geist-mono`                     |
| Mono fallback                | system monospace | `--font-mono` utility                   |

Scale in use:

- Hero: `clamp(2.35rem, 6.4vw, 4.6rem)`, `leading-[1.02]`, `tracking-[-0.045em]`.
- Section title: `text-3xl` → `lg:text-[2.65rem]`, `tracking-[-0.022em]`.
- Card title: `text-[13px]` → `text-2xl` depending on surface.
- Body: `15px/28px` on hero, `13.5px/28px` in sections, `12.5px/20px` in dense UI.
- Eyebrow: 11px mono, uppercase, `tracking-[0.16em]` (`.eyebrow`).
- Mockup micro-type: 9–11px only inside product previews, never for real page copy.

## 4. Spacing and layout

- Container: `max-w-[80rem]`, `px-4 sm:px-6 lg:px-8 xl:px-10`.
- Section rhythm: `py-20 sm:py-24`; compact strips `py-12 sm:py-14`.
- Vertical gap between blocks: 24, 32, 40, 48px (`gap-6` … `gap-12`).
- Dashboard shell: 240px sidebar, 56px header, `max-w-7xl` content.
- Grid rule: one dominant column plus a supporting column. Avoid equal card grids on
  every section.

## 5. Radius, border, elevation

| Token          | Value |
| -------------- | ----- |
| `--radius-sm`  | 6px   |
| `--radius-md`  | 8px   |
| `--radius-lg`  | 12px  |
| `--radius-xl`  | 16px  |
| `--radius-2xl` | 20px  |

- Buttons and inputs: 6–8px. Cards: 12–16px. Frames and previews: 16–20px.
- Borders carry the structure. Shadows are soft and low-contrast
  (`0 1px 2px`, `0 18px 40px -28px`).
- `preview-frame` is the single frame style for product previews.

## 6. Components

Shared primitives in `src/components/ui/`:

`button`, `badge`, `card`, `stat-card`, `page-header`, `table`, `input`, `label`,
`field`, `alert`, `empty-state`, `dialog`, `skeleton`, `code-block`, `container`,
`copy-button`, `spinner`.

Rules:

- One primary action per view. Secondary actions use `variant="secondary"`.
- Focus is always visible: 2px outline in `--focus-ring`.
- Disabled and loading states use the same component props; do not hand-roll.
- Tables hide low-value columns on mobile (`hidden sm:table-cell`), never shrink all
  text below 12px.
- Status is shown with a `Badge`, not a colour-only dot.

## 7. Motion

- Reveal on scroll: opacity plus 18px rise, 700ms, cubic-bezier(0.22, 1, 0.36, 1).
- Sticky stack: CSS `position: sticky` with per-card offsets (5.5rem + 1.75rem steps),
  no scroll listeners. Falls back to a normal list below `lg`.
- Hover: colour and 1–3px lift only. No scale on text.
- `prefers-reduced-motion` removes reveals, floats and marquee animations.

## 8. Iconography

- Lucide React, one stroke weight, 14–16px in dense UI and 16–20px in sections.
- Icons never replace a label. Icons are `aria-hidden` when the text is present.
- Brand marks for integrations come from Simple Icons.

## 9. Accessibility

- Colour contrast: body text on `--background` meets WCAG AA.
- Keyboard: skip link, visible focus, tab patterns for product tabs, Escape closes menus.
- Accordions use native `<details>` / `<summary>`.
- Product previews are marked `aria-hidden` and described once with `figcaption`.
- Motion respects the user preference.

## 10. How to extend

1. Pick the semantic token, not a new colour.
2. Reuse a primitive from `src/components/ui/` before writing a new one.
3. If a new pattern is needed, add it here first, then build it.
4. Run `npm run lint`, `npm run typecheck` and `npm run build` before shipping.
