# Frontend Design System — «کاربن»

> **Phase:** 2 — Design System **documentation** (phase map §31.3a of `FRONTEND_IMPLEMENTATION_PLAN.md`).
> **Status:** revised draft (visual direction **R5**) awaiting approval. This document gates steps 11–12 (Phase 4) only; it does not gate the structural migration, deployment or product features.
> **Date:** 2026-12-04 (visual revision R5, same day).
> **Visual revision (R5):** §3, §5, §6, §7 and Appendix A now specify a **white-dominant, iOS-inspired** mobile aesthetic — a pure-white page canvas with `#F2F2F7` kept only for grouped lists, Carbon-charcoal primary CTAs, an iOS-blue interactive accent, a frosted app bar/bottom nav, softer radii and a pill segmented control. R5 changes **visual direction and tokens only**: the technical architecture, RTL rules, Persian typography and numeral strategy, localization primitives, page states, accessibility requirements and legacy boundary are unchanged.
> **Product name:** «کاربن» — displayed name only; technical identifiers are untouched (§24.6b, §24.6d of the plan).
> **Documentation-only:** this file is the entire Phase 2 deliverable. It writes no source, no CSS, no component, no token file and no spec, and it modifies nothing under `src/**`, `public/**`, `angular.json` or `package.json`. Every code block below is **specification**, not an existing file, and every token value is a decision to be implemented in Phase 4, not a value currently in the app.

---

## 1. Purpose, scope and how this document is used

### 1.1 What this document is

The single authoritative reference for the mobile visual language of every area of «کاربن»: public booking, customer, provider, admin and authentication. Phase 4 implements it as tokens, base CSS and `shared/ui` primitives; Phase 5 re-skins the admin screens with it; Phase 6 audits against it; Phase 7 builds features with it from their first commit.

It is not a style guide for a marketing site, not a component library proposal, and not a place to invent product behaviour. Where it needs a behaviour rule, it cites the plan (`FRONTEND_IMPLEMENTATION_PLAN.md`) rather than re-deciding it.

### 1.2 Inherited constraints (not up for revision here)

| Constraint | Source |
|---|---|
| Angular 21, standalone components, signals, zoneless, `OnPush` | plan §31.5 |
| Mobile-only: smartphone portrait, 320–430 CSS px; **no desktop layout, no desktop breakpoint fork, admin included** | ADR-11, plan §29 |
| Persian only, RTL only; no language switcher, no `@angular/localize`, no i18n runtime | §24.6b, ADR-18 |
| IRAN Yekan (`primary-font`) + Estedad (`secondary-font`), weights 400/500/700, self-hosted in the **`en-num`** build; Persian digits from the pipeline only | plan §24.6e |
| Money is whole units of the record's own currency; no conversion, no ÷10, no cross-currency totals | plan §24.6e |
| No new UI library, no Storybook, no CSS framework, no icon library besides the already-vendored boxicons | plan §31.5 |
| Legacy template CSS stays loaded until step 16; new code may not use it | ADR-6, plan §27.4 |
| One identity constant; «کاربن» never hardcoded in a feature template | §24.6b, ADR-17 |
| Routes, DTOs, enum values, permission strings and API contracts unchanged | §24.6d |

### 1.3 Traceability to the Phase 1 handoff

| Plan §35 item | Section here |
|---|---|
| 1. Token set | §2, §3, §4, §5, Appendix A |
| 2. Primitive inventory and APIs | §6, Appendix B |
| 3. Shell specs | §7 |
| 4. Page-state specs | §8 |
| 5. Legacy boundary spec | §9 |
| 6. Verification protocol | §20 |
| 7. Area chrome spec | §10 |
| 8. Payment-result states | §11 |
| 9. Admin mobile shell spec | §12 |
| 10. Booking-resume states | §13 |
| 11. Time-zone display spec | §14 |
| 12. Persian typography and RTL spec | §4, §15 |
| 13. Localization primitives spec | §16, §17 (copy deck) |
| 14. Identity spec | §18 |
| 15. Persian-only audit checklist | §19 |

### 1.4 What Phase 4 consumes from this document

In dependency order: token file and base CSS (§2–§5) → `app-bar`, `bottom-nav`, safe-area directive (§7) → button/icon-button, text field + field wrapper, list-item, badge, skeleton/empty/error, bottom sheet, snackbar (§6) → localization helpers and pipes (§16) → identity constant (§18). Nothing else is built before a screen needs it (§29.3 of the plan).

### 1.5 How a reviewer checks a screen against this document

1. §19 checklist, item by item (it is the acceptance list).
2. §20 verification protocol at 320/360/390/430 px.
3. §8 page-state coverage for the screen.
4. §6 primitive usage — no ad-hoc control, no template class, no hardcoded colour.
5. §16 formatting — no inline date/number/money formatting.

---

## 2. Token architecture

### 2.1 Rules

1. **Tokens are the only styling interface.** Components read tokens; they never contain a literal colour, radius, shadow, duration or font size. A component stylesheet may contain layout (grid/flex, logical offsets) and token references, nothing else.
2. **Semantic, not literal.** Tokens are named by role (`--app-color-danger`), never by appearance (`--app-red`) and never by component (`--app-button-background`). Component-level values are composed in the component stylesheet from semantic tokens.
3. **Two tiers only.** Tier 1 is the palette/scale (`--app-charcoal-900`, `--app-blue-600`, `--app-space-4`); tier 2 is the semantic alias (`--app-color-primary: var(--app-charcoal-900)`). Feature code may use tier 2 only. No third tier, no per-screen token overrides.
4. **One prefix: `--app-`.** It matches the component selector prefix rule (§9.2) and keeps tokens greppable against the vendored template's `--bs-*` variables.
5. **No dark theme.** Not requested; adding one would double every semantic decision. A future theme is a token-alias swap, not a component change — the two-tier structure makes that possible without doing it now.
6. **CSS layers.** `@layer app.tokens, app.base, app.components, app.utilities;`. The vendored template CSS loads **outside** the layers until step 16, so app rules win by layer order plus specificity, not by `!important`.
7. **No runtime theming API.** Tokens are static CSS custom properties. No JS sets colours, no user theme setting exists.

### 2.2 Token file layout (Phase 4 target)

```text
src/styles/
  tokens.css          ← all custom properties, :root only
  base.css            ← reset, @font-face (en-num), html/body, focus, typography defaults
  legacy.css          ← boundary notes; template CSS still loaded separately until step 16
src/styles.css        ← replaced by an import list of the three above
```

`tokens.css` is imported first; `base.css` may reference tokens; component styles are `ViewEncapsulation.Emulated` and read the same variables.

### 2.3 The semantic contract (what every component may rely on)

| Group | Tokens | Notes |
|---|---|---|
| Surfaces | `--app-color-bg`, `--app-color-bg-grouped`, `--app-color-surface`, `--app-color-surface-sunken`, `--app-color-surface-raised`, `--app-color-fill-pressed`, `--app-color-frost`, `--app-color-overlay` | white page canvas, grouped-list canvas, white card/sheet, inset well, raised sheet, pressed-row fill, bar translucency (§5.8), backdrop |
| Text | `--app-color-text`, `--app-color-text-muted`, `--app-color-text-inverse`, `--app-color-text-disabled`, `--app-color-text-link` | `text` is the only default body colour; `text-link` is the accent |
| Borders | `--app-color-border`, `--app-color-border-control`, `--app-color-border-focus` | hairline separator (decorative) vs control boundary (WCAG 3:1) vs focus ring |
| Brand | `--app-color-primary`, `--app-color-primary-pressed`, `--app-color-primary-soft`, `--app-color-primary-ink` | Carbon-charcoal CTA fill, pressed fill, neutral tint, readable text on tinted surface |
| Accent | `--app-color-accent`, `--app-color-accent-pressed`, `--app-color-accent-soft`, `--app-color-accent-ink` | iOS-blue links, active tab/segment labels, inline actions, selected states |
| Status | `--app-color-success`, `-soft`, `-ink`; `--app-color-warning`, `-soft`, `-ink`; `--app-color-danger`, `-soft`, `-ink`; `--app-color-info`, `-soft`, `-ink` | `-ink` is the text/icon colour on the `-soft` surface |
| Disabled | `--app-color-disabled-bg`, `--app-color-disabled-text` | never used for anything but disabled |
| Typography | `--app-font-primary`, `--app-font-secondary`, `--app-font-weight-regular/medium/bold`, `--app-font-size-*`, `--app-line-height-*` | §4 |
| Space | `--app-space-0…12` | §5.1 |
| Radius | `--app-radius-sm/md/lg/xl/sheet/pill` | §5.2 |
| Elevation | `--app-elevation-0…3` | §5.3 |
| Layering | `--app-z-sticky/appbar/nav/backdrop/sheet/dialog/snackbar` | §5.4 |
| Motion | `--app-duration-press/enter/exit`, `--app-easing-standard/emphasized`, `--app-press-scale`, `--app-press-opacity` | §5.5 |
| Interaction | `--app-touch-min`, `--app-touch-comfortable`, `--app-focus-ring-width`, `--app-focus-ring-offset` | §5.6 |
| Insets | `--app-safe-top/right/bottom/left` | §5.7 |

### 2.4 What may **not** become a token

- API origins, route paths, permission strings, feature flags — configuration, not design.
- Per-screen spacing one-offs. If a screen seems to need one, the screen is wrong or the scale is missing an entry; the scale is fixed before Phase 5.
- Font sizes below 12 px, tap targets below 44 px, or radii that change per component for decoration.

---

## 3. Colour

### 3.1 Visual direction and decisions

The visual language is **white-dominant and iOS 18-inspired**: pure `#FFFFFF` cards and sheets floating on a cool `#F2F2F7` grouped canvas, hairline separators, whisper-soft shadows and one restrained accent, so content and status carry the colour rather than the chrome.

- **White is the surface; the canvas is cool grey.** The page canvas is **`#F2F2F7`**: cards, rows, sheets and dialogs are **pure `#FFFFFF`**, so white is what "elevated" looks like and a card is separated by surface contrast plus a hairline, never by a grey box or a tinted panel. `#F5F5F7` is the subtle inset tone for skeleton base and empty-state wells; the resting fill of an input, chip or segmented track is `#F2F2F7` (`--app-color-field` / `--app-color-fill-soft`). No other gray is a page or section background.
- **Two brand roles, deliberately split.**
  - `--app-color-primary` is **Carbon `#111113`** (pressed `#000000`): the primary CTA fill and the strongest brand mark, matching the «کاربن» wordmark. White on carbon is 18.9:1, so the main action is unambiguous and never depends on a hue.
  - `--app-color-accent` is **iOS Accent Blue `#0071E3`** (pressed `#0062C4`) for links, active nav item and tab, and inline text actions. It is 4.63:1 on white and 4.26:1 on the grouped canvas; large-text and non-text usages (active nav, focus ring) are comfortably above their thresholds.
  - **Why split them:** carbon fill reproduces the iOS "black pill" CTA and keeps the brand neutral; carbon links would read as body copy, and blue CTAs would compete with the accent. The accent was moved from `#0066D6` to Apple's `#0071E3` so the chrome reads as iOS rather than as a generic corporate blue.
- **No gradients, no decorative glass, no coloured shadows.** The single translucency exception is the fixed app bar and bottom nav (§5.8); everything else is opaque. One accent, neutral chrome, status colour only where status exists.
- **Depth is surface + hairline first, shadow second.** White on `#F2F2F7` does most of the separating; a 1 px hairline (`rgba(0,0,0,0.07)`) closes the edge on light-on-light pairs. Shadows are diffused, never the only boundary (§5.3).
- **Colour is never the only signal.** Every status also carries an icon and/or text; see §8 and §6.6.

### 3.2 Palette

Tier 1 (only aliased below, never used directly in components):

| Step | Hex | Use |
|---|---|---|
| charcoal-1000 | `#000000` | pressed primary fill |
| charcoal-900 | `#111113` | primary fill, body text, brand |
| neutral-0 | `#FFFFFF` | surface, raised surface, frost fallback |
| neutral-25 | `#F5F5F7` | sunken/inset surface, skeleton base |
| neutral-50 | `#F2F2F7` | **page canvas**, field fill, secondary fill |
| neutral-75 | `#EFEFF4` | neutral soft tint, avatar background |
| neutral-100 | `#E5E5EA` | disabled fill, toggle off-track |
| neutral-200 | `#D1D1D6` | opaque separator alternative |
| neutral-300 | `#AEAEB2` | disabled text (exempt), decorative glyph |
| neutral-400 | `#86868B` | control boundary (3.62:1 on white, 3.25:1 on the grouped canvas) |
| neutral-500 | `#6E6E73` | muted text |
| blue-600 | `#0071E3` | accent, focus ring, info |
| blue-700 | `#0062C4` | accent pressed, accent ink, info ink |
| blue-50 | `#E9F2FE` | accent soft, info surface |
| green-500 | `#34C759` | toggle on-track only |
| green-600 | `#248A3D` | success |
| green-700 | `#1C7533` | success ink |
| green-50 | `#E8F8EC` | success surface |
| orange-600 | `#B25000` | warning and warning ink |
| orange-50 | `#FFF4E5` | warning surface |
| red-600 | `#D70015` | danger |
| red-700 | `#A50012` | danger ink |
| red-50 | `#FDECEC` | danger surface |

### 3.3 Semantic aliases and contrast

| Token | Value | Contrast check |
|---|---|---|
| `--app-color-bg` | `#F2F2F7` | page canvas on every screen; text 17.1:1, muted 4.6:1, accent ink 4.8:1 |
| `--app-color-bg-grouped` | `#F2F2F7` | grouped-list canvas (same value as `bg` by design) |
| `--app-color-surface` | `#FFFFFF` | cards, rows, sheets; separators and edges are hairlines, never a tint |
| `--app-color-surface-sunken` | `#F2F2F7` | inset wells/tracks; muted 4.6:1 |
| `--app-color-field` | `rgba(120, 120, 128, 0.10)` | resting fill of text field, textarea, select — a translucent grey so the same fill reads on white and on the `#F2F2F7` canvas, with no resting border |
| `--app-color-fill-soft` | `rgba(120, 120, 128, 0.12)` | soft filled control (secondary button, icon-button tonal); never carries text alone |
| `--app-color-fill-pressed` | `rgba(120, 120, 128, 0.20)` | pressed row/segment fill; never carries text |
| `--app-color-frost` | `rgba(255, 255, 255, 0.78)` | app bar and bottom nav only (§5.8); solid `#FFFFFF` fallback |
| `--app-color-overlay` | `rgba(0, 0, 0, 0.36)` | sheet/dialog backdrop (+ `blur(4px)`) |
| `--app-color-text` | `#111113` | 17.1:1 on the canvas, 18.9:1 on white |
| `--app-color-text-muted` | `#6E6E73` | 4.6:1 on the canvas, 5.1:1 on white |
| `--app-color-text-disabled` | `#AEAEB2` | 2.2:1 — exempt by WCAG (disabled), still recognisably "off" in grayscale |
| `--app-color-text-inverse` | `#FFFFFF` | 18.9:1 on primary |
| `--app-color-border` | `rgba(0, 0, 0, 0.07)` | hairline separator/edge inside a surface only |
| `--app-color-border-strong` | `rgba(0, 0, 0, 0.14)` | unchecked checkbox/radio edge on white |
| `--app-color-border-control` | `#86868B` | 3.62:1 on white, 3.25:1 on the canvas (1.4.11) |
| `--app-color-border-focus` | `#0071E3` | 4.69:1 on white, 4.20:1 on the canvas (non-text) |
| `--app-color-focus-ring` | `rgba(0, 113, 227, 0.22)` | 3 px halo around a focused filled control |
| `--app-color-primary` | `#111113` | 18.9:1 with white text |
| `--app-color-primary-pressed` | `#000000` | 21:1 with white text |
| `--app-color-primary-soft` | `#EFEFF4` | neutral tint; charcoal ink 15.6:1 |
| `--app-color-primary-ink` | `#111113` | 15.6:1 on primary-soft |
| `--app-color-accent` | `#0071E3` | 4.69:1 on white, 4.20:1 on the canvas — icons, active glyphs, focus only |
| `--app-color-accent-pressed` | `#0062C4` | 5.38:1 on white |
| `--app-color-accent-soft` | `#E9F2FE` | accent ink 5.9:1 |
| `--app-color-accent-ink` | `#0062C4` | 5.38:1 on white, 4.82:1 on the canvas — **all small accent text** |
| `--app-color-success` | `#1D7A3D` | 5.38:1 on white; white on it 5.38:1 |
| `--app-color-success-soft` | `#E8F5EC` | success ink 5.9:1 |
| `--app-color-success-ink` | `#146B36` | 5.87:1 on success-soft |
| `--app-color-warning` | `#B25000` | 5.20:1 on white |
| `--app-color-warning-soft` | `#FFF4E5` | warning ink 4.8:1 |
| `--app-color-warning-ink` | `#B25000` | 4.78:1 on warning-soft |
| `--app-color-danger` | `#D70015` | 5.38:1 on white; white on it 5.38:1 |
| `--app-color-danger-soft` | `#FDECEC` | danger ink 7.1:1 |
| `--app-color-danger-ink` | `#A50012` | 7.05:1 on danger-soft |
| `--app-color-info` | `#0066D6` | 5.42:1 on white (same hue as accent, banner use) |
| `--app-color-info-soft` | `#EAF2FE` | info ink 6.3:1 |
| `--app-color-info-ink` | `#0055B3` | 6.31:1 on info-soft |

Every ratio above is the WCAG 2.1 contrast formula on the stated pair; Phase 4 re-measures the built tokens before a screen is accepted (§20.2).

### 3.4 Rules

1. Text on `-soft` surfaces uses the matching `-ink` (or the base status colour where listed), never white.
2. `--app-color-border` is for separators inside a surface; an **interactive control boundary** uses `--app-color-border-control` so it passes 3:1.
3. Amounts are never coloured by magnitude, never red for a price, never green for "cheap".
4. Destructive actions use `--app-color-danger` for the **action**, never for surrounding copy.
5. A status banner is soft surface + ink text + icon. A solid status colour is reserved for ≤ 2 items per screen.
6. Disabled controls use the disabled pair and `cursor: default`; they must still pass a "looks disabled" review in grayscale.
7. **One primary per view; the accent never fills a large surface.** `--app-color-primary` fills the single main action (charcoal). `--app-color-accent` is for icons, active glyphs and the focus ring; **accent text smaller than 18 px uses `--app-color-accent-ink`**, because `#0071E3` is 4.20:1 on the canvas and misses AA for small text. Either way the accent is never a full-width fill behind white text, and never applied to the same element as the primary fill.
8. **Hairlines are decorative, never a control boundary.** `--app-color-border` (a translucent 1 px line at ~12 % charcoal) may separate rows and sections inside a white surface; an input, checkbox, segmented track or other actionable boundary uses `--app-color-border-control` or a filled track that already reaches 3:1.
9. **Translucency is a two-element exception.** Only the fixed app bar and bottom nav may use `--app-color-frost` (§5.8); cards, sheets, dialogs, menus, badges and alerts are opaque white.

---

## 4. Typography and numerals

### 4.1 Families (fixed by plan §24.6e)

| Token | Value | Role |
|---|---|---|
| `--app-font-primary` | `"IRAN Yekan", "Estedad", "Tahoma", sans-serif` | everything user-facing: body, headings, labels, buttons, amounts |
| `--app-font-secondary` | `"Estedad", "IRAN Yekan", "Tahoma", sans-serif` | optional emphasis face for large display text and the brand lockup; never used for body copy |

Phase 4 self-hosts both families in `styles/base.css` from the **`en-num`** assets (`public/assets/vendor/fonts/farsi-fonts-en-num/*.woff2`) at weights 400/500/700, with a licence/attribution file beside them and no CDN. The vendored `fa-num` stylesheets are retired (step 11), because a digit-remapping face would turn a Latin phone number or `IRR` code into Persian shapes.

The self-hosted `@font-face` families are declared under their real names (`"IRAN Yekan"`, `"Estedad"`); the vendored aliases `primary-font`/`secondary-font` are not used by new code, and `--app-font-primary`/`--app-font-secondary` are the only family tokens. Plan §24.6e's `primary-font`/`secondary-font` names refer to this same choice.

`@font-face` requirements: `font-display: swap`, `woff2` preferred with `woff` fallback, one family name per file set, no synthetic bold (700 is a real face), no `unicode-range` restriction.

### 4.2 Type scale

Sizes are fixed for 320–430 px; there is no responsive type ramp and no `clamp()` display type. Line heights are unitless and generous for Persian.

| Token | Size | Line height | Weight | Use |
|---|---|---|---|---|
| `--app-font-size-caption` | 12 px | 1.8 | 400 | timestamps, helper text, counters, legal line |
| `--app-font-size-sm` | 14 px | 1.75 | 400 | secondary list text, captions in cards, hints |
| `--app-font-size-body` | 16 px | 1.75 | 400 | body copy, list primary text, **all inputs** (prevents iOS zoom) |
| `--app-font-size-title-sm` | 18 px | 1.7 | 500 | list-item titles, field labels, section headers |
| `--app-font-size-title` | 20 px | 1.6 | 700 | page title, sheet title, card heading |
| `--app-font-size-headline` | 24 px | 1.5 | 700 | screen headline, success amount |
| `--app-font-size-display` | 28 px | 1.4 | 700 | at most one per screen: amount, hero figure, empty-state glyph text |

Rules:

1. **16 px minimum for input text.** Buttons and list rows also use ≥ 16 px when they contain Persian sentences.
2. **No letter-spacing on Persian, ever** — including uppercase-style labels. Latin technical values may use `letter-spacing: 0.02em` only inside a `dir="ltr"` element.
3. **Line height ≥ 1.7 for body**, ≥ 1.8 for captions (Persian diacritics and descenders need room). Never `line-height: 1` or a pixel line-height.
4. **No fixed heights carried over from the Latin template.** Rows and headings size to content with `min-height` where a tap target is needed.
5. **Headings are semantic and visual.** A page has exactly one `<h1>` equivalent (`title`); section headers are `title-sm`. Visual size never skips more than one step.
6. **No italics, no underline for emphasis, no text-transform.** Emphasis is weight 500/700; links are underlined and coloured `--app-color-text-link` (the accent, `#0066D6`).
7. **Numbers never inherit a different family.** Amounts use the primary family at 700; they are not switched to a Latin numeric font.
8. **Truncation** is allowed only for a value reachable elsewhere: one line with ellipsis for list titles, two lines for descriptions. A phone number, amount, date or code is never truncated.

### 4.3 Numerals (fixed by plan §24.6e)

| Surface | Rule |
|---|---|
| Read-only display of any number | `faNumber` output: Persian digits ۰–۹ and the Arabic thousands separator `٬` (U+066C) |
| Amount | Persian digits + thousands separator + the record's own currency label, e.g. «۱٬۰۰۰ ریال» |
| Dates (Jalali) | Persian digits and Persian month names from `jalaliDate` |
| Times / ranges | Persian digits, `HH:mm`, e.g. «۹:۳۰ تا ۱۰:۰۰» |
| Phone, national code, postal code (read-only) | Persian digits, no `dir` override needed |
| Email, URL, reference code, payment authority, currency **code** | Latin as received, wrapped in `dir="ltr"`; they are technical values, not localised numbers |
| Inputs | Accept Persian, Arabic-Indic and Latin digits; `normalizeDigits` before validation and submit; the control's value is never piped |
| Forbidden | `font-variant-numeric`, `font-feature-settings`, `text-transform`, a second numeric font, hand-written `replace(/[0-9]/g, …)` in a template |

Because the font no longer maps digits, a Latin string and a Persian amount can appear in the same sentence without either changing script. That is the acceptance check in §20.6.

---

## 5. Space, shape, depth, motion and touch

### 5.1 Spacing scale (4 px base)

| Token | Value | Typical use |
|---|---|---|
| `--app-space-0` | 0 | — |
| `--app-space-1` | 4 px | icon-to-label gap in dense badges |
| `--app-space-2` | 8 px | inline gap, chip padding block |
| `--app-space-3` | 12 px | list row inner gap, compact card padding |
| `--app-space-4` | 16 px | **default**: page inline padding, card padding, stack gap |
| `--app-space-5` | 20 px | sheet padding, section gap |
| `--app-space-6` | 24 px | block gap between sections |
| `--app-space-8` | 32 px | page top gap, empty-state spacing |
| `--app-space-10` | 40 px | large vertical separation (auth screens) |
| `--app-space-12` | 48 px | hero spacing, sticky action offset |

Rules: page inline padding is `16 px` (`12 px` at 320 px via `--app-space-3` fallback in the shell only); vertical rhythm uses 8/12/16/24, never 5/7/9 px; a component's internal spacing comes from these tokens, not from a one-off value.

### 5.2 Radius

| Token | Value | Use |
|---|---|---|
| `--app-radius-sm` | 8 px | skeleton bars, small thumbnails, 22–24 px checkbox |
| `--app-radius-md` | 12 px | segmented track, native selects in dense rows |
| `--app-radius-control` | 14 px | **all** buttons, text fields, textareas, selects |
| `--app-radius-lg` | 18 px | cards, grouped list containers, snackbars |
| `--app-radius-xl` | 22 px | dialogs, large cards, image tiles |
| `--app-radius-sheet` | 28 px | bottom-sheet top corners |
| `--app-radius-pill` | 999 px | avatars, badges, chips, segmented thumb, toggles |

Radii follow the iOS 18 ranges: **14 px for controls**, **18–22 px for cards and dialogs**, **28 px for sheets**. No radius on a full-bleed element except the sheet's top corners. Nested radius = outer − padding, and never smaller than 8 px.

### 5.3 Elevation

| Token | Value | Use |
|---|---|---|
| `--app-elevation-0` | none | canvas, flat cards, list rows — the default |
| `--app-elevation-1` | `0 1px 2px rgba(0,0,0,.04), 0 2px 8px rgba(0,0,0,.04)` | raised card, grouped section |
| `--app-elevation-2` | `0 1px 2px rgba(0,0,0,.04), 0 8px 24px rgba(0,0,0,.08)` | sticky action bar, snackbar |
| `--app-elevation-3` | `0 -10px 40px rgba(0,0,0,.16)` | bottom sheet, dialog |
| `--app-shadow-primary` | `0 2px 8px rgba(17,17,19,.14), inset 0 1px 0 rgba(255,255,255,.12)` | primary CTA only |
| `--app-shadow-control` | `0 2px 6px rgba(0,0,0,.08), 0 1px 2px rgba(0,0,0,.04)` | segmented thumb |

Elevation is **whisper-soft and ambient**, neutral black at low alpha; no coloured, inset or "hard" drop shadows (nothing above ~16 % alpha, nothing tighter than a 2 px blur at level 1). A card on the grouped canvas is separated by white-on-`#F2F2F7` plus its hairline; the primary CTA alone carries the specular pair above, and a shadow never replaces a control's 3:1 boundary.

### 5.4 Layering

| Token | Value | Layer |
|---|---|---|
| `--app-z-sticky` | 10 | in-page sticky sub-header |
| `--app-z-appbar` | 100 | app bar |
| `--app-z-nav` | 110 | bottom nav |
| `--app-z-backdrop` | 200 | sheet/dialog backdrop |
| `--app-z-sheet` | 210 | bottom sheet |
| `--app-z-dialog` | 220 | confirm dialog above a sheet |
| `--app-z-snackbar` | 300 | toasts/snackbar above everything |

One overlay at a time; a confirm dialog may sit above a sheet only for destructive confirmation. No arbitrary z-index anywhere else.

### 5.5 Motion

| Token | Value | Use |
|---|---|---|
| `--app-duration-press` | 140 ms | press/ripple-less state change |
| `--app-duration-enter` | 320 ms | element appears, sheet slides up |
| `--app-duration-exit` | 200 ms | dismissal |
| `--app-easing-standard` | `cubic-bezier(.25, .1, .25, 1)` | default |
| `--app-easing-ios` | `cubic-bezier(.32, .72, 0, 1)` | sheet slide-up, toggle and segmented thumb |
| `--app-easing-emphasized` | `cubic-bezier(.32, .72, 0, 1)` | alias of the iOS curve |
| `--app-press-scale` | `0.97` | pressed button/icon-button transform |
| `--app-press-opacity` | `0.9` | pressed label/icon opacity |

Rules: animate `transform`/`opacity` only; no height/width animation; no looping animation except a skeleton shimmer (1.2 s) and a pending spinner; `@media (prefers-reduced-motion: reduce)` sets durations to `0.01ms` and removes transforms. Page transitions are not animated — mobile back must feel instant.

**Tactile press feedback (iOS-like).** Buttons, icon buttons, chips, segmented options and tappable rows respond on `:active` with `transform: scale(var(--app-press-scale))` (optionally `opacity: var(--app-press-opacity)` on the label) for `--app-duration-press`, released on `--app-easing-standard`. There is no ripple, no colour inversion and no bounce on release. Press feedback is disabled under `prefers-reduced-motion: reduce` (scale removed; the fill/opacity change may remain), and never applies to a disabled or `loading` control. Inset list rows use the pressed **fill** (`--app-color-fill-pressed`) instead of scaling, so the row does not shift under the thumb.

### 5.6 Touch and focus

| Token | Value |
|---|---|
| `--app-touch-min` | 44 px (both dimensions, including icon-only buttons) |
| `--app-touch-comfortable` | 48 px (primary actions, list rows, bottom-nav items) |
| `--app-focus-ring-width` | 2 px |
| `--app-focus-ring-offset` | 2 px |

Rules: a 24 px icon inside a 44 px hit area is the norm; adjacent targets keep ≥ 8 px separation; the visible focus ring is `outline: 2px solid var(--app-color-border-focus); outline-offset: 2px` and is **never** removed without a replacement; `:focus-visible` only (pointer presses do not show the ring).

### 5.7 Safe areas and viewport

| Token | Value |
|---|---|
| `--app-safe-top` | `env(safe-area-inset-top, 0px)` |
| `--app-safe-right` | `env(safe-area-inset-right, 0px)` |
| `--app-safe-bottom` | `env(safe-area-inset-bottom, 0px)` |
| `--app-safe-left` | `env(safe-area-inset-left, 0px)` |

`src/index.html` changes once, in step 11: `content="width=device-width, initial-scale=1, viewport-fit=cover"` — **`user-scalable=no` and `maximum-scale=1` must go**, because pinch-zoom is an accessibility requirement and disabling it is a defect. `viewport-fit=cover` is required for the safe-area variables to resolve.

Insets are applied **only** by the shell (app bar top, bottom nav bottom, sheet bottom). A page never re-implements them.

### 5.8 Frosted bars (the only translucency)

| Token | Value |
|---|---|
| `--app-color-frost` | `rgba(255, 255, 255, 0.78)` |
| `--app-blur-bar` | `saturate(180%) blur(20px)` |
| `--app-blur-overlay` | `blur(4px)` |
| `--app-color-frost-fallback` | `#FFFFFF` |

Rules:

1. **Only `app-app-bar` and `app-bottom-nav`.** No card, sheet, dialog, drawer background, menu, badge, alert or content region may be translucent or blurred.
2. The solid fallback is declared first and the frosted pair is applied only inside `@supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))`; the `-webkit-` prefix is mandatory for iOS Safari. Without support (or with `prefers-reduced-transparency: reduce`) the bar is plain `#FFFFFF` with the same hairline.
3. A frosted bar always carries a hairline edge — `border-block-end` on the app bar, `border-block-start` on the bottom nav. The hairline, not the blur, is what separates the bar from content.
4. No scrim gradient and no colour in the frost; the only filter is the `saturate(180%)` of the iOS blur recipe. Because the bar is ≥ 78 % white, carbon text on it stays above 16:1 (§3.3) in the worst case, so contrast does not depend on what scrolls underneath.
5. The shell reserves the bar's height with `padding-block-start`/`padding-block-end`, so content scrolls **under** the frost and is never permanently hidden; the bar is fixed, never `position: sticky` inside content (§7.3).
6. A bar is opaque again whenever a sheet or dialog is open above it, so the backdrop does not show a smeared edge.

---

## 6. Primitives: inventory, APIs and states

### 6.1 Shared component contract

Every primitive in `shared/ui`:

- is standalone, `OnPush`, zoneless-safe, with `changeDetection` implied by signals;
- has selector prefix `app-` (`app-button`, `app-sheet`, …) and lives in `shared/ui/<name>/`;
- exposes **signal inputs and outputs**: `input.required<T>()`, `input<T>(default)`, `output<T>()`; no `@Input()` decorators in new code;
- takes **no** router, HTTP, auth or feature dependency, and performs **no** formatting: dates, digits and money arrive already formatted from §16 helpers;
- has no `ngOnInit` data loading, no `setTimeout` choreography, no global state;
- emits intent (`saved`, `dismissed`, `retry`, `confirmed`) and lets the page decide;
- supports `contentChild`/`ng-content` slots where listed, with named slots for actions;
- is RTL-first: logical properties only, no `left`/`right`, no `float`, no `translateX` sign assumptions (directional transforms use `[dir]`).

Accessibility baseline for all primitives: visible focus (§5.6), correct role, accessible name, `aria-*` state, keyboard operation, 44 px target, no colour-only meaning.

### 6.2 Inventory

| Primitive | Purpose | Variants | Key states |
|---|---|---|---|
| `app-button` | primary action, secondary action, destructive action | `primary`, `secondary`, `ghost`, `danger`; `sm`/`md`; `block` | default, hover, pressed, focus-visible, loading, disabled |
| `app-icon` | one crisp inline-SVG glyph (§6.8) | semantic `name`; `size` | decorative only (`aria-hidden`) |
| `app-icon-button` | single-icon action | `plain`, `tonal`; sizes `md`/`lg` | same + `aria-label` **required** |
| `app-text-field` | text/number/tel/email input | `text`, `tel`, `numeric`, `email`, `password`; `ltr` flag | default, focus, filled, invalid, disabled, readonly |
| `app-textarea` | multi-line message/notes | auto-grow up to 6 rows | same as text field |
| `app-select` | choose one option (native `<select>` on mobile) | — | default, focus, invalid, disabled |
| `app-checkbox` | boolean in a form or filter sheet | — | checked, unchecked, indeterminate, invalid, disabled |
| `app-toggle` | immediate on/off setting | — | on, off, disabled |
| `app-field` | label + hint + error + required marker wrapper | — | default, invalid, disabled |
| `app-list-item` | one row in a mobile list | `navigation`, `static`, `action` | default, pressed, selected, disabled, destructive |
| `app-card` | grouped content block | `flat`, `raised` | default |
| `app-badge` | short status/count | `neutral`, `success`, `warning`, `danger`, `info`, `primary` | — |
| `app-chip` | filter token / removable selection | `filter`, `input` | default, selected, removable |
| `app-segmented` | 2–4 mutually exclusive options (e.g. list tabs) | — | selected, focus, disabled |
| `app-app-bar` | top bar: back, title, one action | `root`, `detail`, `modal` | scrolled, with-action, with-back |
| `app-bottom-nav` | 3–4 destination tabs | — | active, inactive, badge |
| `app-sheet` | bottom sheet for forms, filters, confirmations | `form`, `filter`, `confirm` | opening, open, closing, dragging |
| `app-dialog` | blocking confirmation | — | default, destructive |
| `app-snackbar` | transient feedback | `neutral`, `success`, `error` | queued, visible, dismissed |
| `app-skeleton` | loading placeholder | `text`, `row`, `card`, `chart` | shimmer, reduced-motion static |
| `app-empty-state` | no data / no results | `first-use`, `no-results` | — |
| `app-error-state` | failed load with retry | `inline`, `page` | retrying |
| `app-forbidden-state` | 403 / permission denied | — | — |
| `app-spinner` | indeterminate progress | `sm`, `md` | — |
| `app-avatar` | person/provider identity | `sm`, `md`, `lg` | initials fallback (never Latin `U`) |
| `app-amount` | read-only money display | — | — |

### 6.8 `app-icon` — the only icon mechanism

Every icon in a migrated surface is an `app-icon`, drawn as inline SVG. Icon fonts are gone from new code: `boxicons.css` references font files that do not exist in the repository (404 at runtime) and its glyphs are too heavy for this language.

```ts
name: IconName           // required, semantic: 'plus', 'chevron-start', 'calendar', …
size: number = 20        // host font size in px; the glyph is a 1em box
```

Rules:

1. **Semantic names, never vendor classes.** The exported `IconName` union is the whole inventory, so a typo fails the build instead of rendering nothing.
2. **One drawing recipe.** `viewBox="0 0 24 24"`, `fill="none"`, `stroke="currentColor"`, `stroke-width="1.75"`, round caps and joins. Colour comes from the parent via `currentColor`; no icon sets its own color.
3. **Decorative by contract.** The glyph is always `aria-hidden` with `focusable="false"`. An icon never carries meaning alone: the control or text around it supplies the name (§19.4 #20).
4. **Directional names are RTL-native.** `chevron-start` points to the inline start (right) and `chevron-end` to the inline end (left), so a chevron needs no `scaleX(-1)` and no `[dir]` selector.
5. **Sizes come from the call site, not a variant table.** 20 px inside form fields and buttons, 22–24 px in navigation, 26 px for the app-bar back control, 13 px in a badge, 36 px in a page state.
6. Icon fonts stay loaded only for the unmigrated `/dashboard/**` until step 16.

`app-amount` exists as a component (not only a pipe call) so every money rendering in the app gets the same typography, grouping, currency label and `dir` handling from §16.4. It is presentation-only: it takes `amount` and `currency` and never converts.

### 6.3 `app-button` API

```ts
// SPEC — not an existing file
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md';

// inputs
variant: ButtonVariant = 'primary'
size: ButtonSize = 'md'
block: boolean = false            // full width; default for mobile form submit
type: 'button' | 'submit' = 'button'
loading: boolean = false          // shows spinner, sets aria-busy, blocks clicks
disabled: boolean = false
iconStart / iconEnd: IconName | null // semantic app-icon name (§6.8)
// outputs
pressed: void                      // semantic press; navigation is the page's job
```

Rules: exactly one `primary` per screen region; destructive confirmation is `danger`, and the destructive action in a confirm sheet is **never** the default focus target; loading keeps the label (no width jump) and sets `aria-busy="true"`; `disabled` is used for "not yet valid", while a submit that would fail sends and shows the error; icon-only actions use `app-icon-button` with a mandatory Persian `aria-label`.

Shape and press (R5): `--app-radius-control` (**14 px**) on both sizes; label is `body`/500 at `md` and `sm`/500 at `sm`, with `--app-line-height-control` (1.3) so the label sits centred; the control is **50 px** tall at `md` and **44 px** at `sm`.

| Variant | Fill | Label | Notes |
|---|---|---|---|
| `primary` | `--app-color-primary` (charcoal), pressed `--app-color-primary-pressed` | `--app-color-text-inverse` | the single main action; the iOS "black pill" |
| `secondary` | `--app-color-fill-soft` (`rgba(120,120,128,.12)`), pressed `--app-color-fill-pressed` | `--app-color-text` | soft filled, no border; reads on both white and the canvas |
| `ghost` | transparent | `--app-color-accent` | inline/secondary text action; 16/500, not underlined |
| `danger` | `--app-color-danger` | `#FFFFFF` (5.38:1) | only in a destructive confirmation or a destructive row action |

Press: `:active` applies `transform: scale(.97)` for `--app-duration-press`, released on `--app-easing-standard`, and drops the primary's shadow so the button appears to sink; no ripple and no colour inversion. Under `prefers-reduced-motion: reduce` the scale is removed and only the fill change remains. Disabled and `loading` buttons never scale. A full-width CTA keeps its height while loading, so nothing below it moves.

### 6.4 `app-text-field` + `app-field` API

```ts
// app-field
label: string
hint: string | null
required: boolean = false
errorId: string | null            // id of the error text node
// app-text-field
control: FormControl<string>      // or a signal-based control adapter, decided in Phase 4
inputMode: 'text' | 'tel' | 'numeric' | 'email'
dir: 'auto' | 'ltr' = 'auto'      // 'ltr' only for phone/email/code/enum-free technical values
autocomplete: string | null
maxlength: number | null
// outputs
blurred: void
```

Rules:

1. One field per row; label above the control, hint below, error replacing the hint (same reserved height).
2. `aria-describedby` points at hint and error; `aria-invalid="true"` on error; the error text is announced through a polite live region owned by `app-field`.
3. Errors appear on blur or submit attempt, never on every keystroke.
4. `inputmode` is set per field (`tel` phone, `numeric` amounts/codes) so the mobile keypad is correct; `type="password"` keeps a Persian visibility toggle with `aria-label`.
5. The control's value is **never** formatted: `normalizeDigits` runs on submit (§16.1). A prefilled value is Latin in the model, displayed as typed.
6. Amounts use `inputmode="numeric"` and an explicit currency suffix from the record/form state; the suffix is text, not part of the value.
7. An LTR technical field keeps its label/error RTL but the value `dir="ltr"` and `text-align: start`, so a phone number or email does not reorder.

### 6.5 `app-list-item` API

```ts
// inputs
title: string
subtitle: string | null
meta: string | null               // already formatted (date, amount, status label)
leadingIcon: string | null
avatarUrl / avatarText: string | null
trailing: 'chevron' | 'badge' | 'none' = 'chevron'
variant: 'navigation' | 'static' | 'action' = 'navigation'
destructive: boolean = false
ariaLabel: string | null          // required when no visible title text
```

Rules: minimum height 64 px (72 px with subtitle); whole row is the target; two lines of title maximum; separator is a 1 px inset line that stops at the text start (logical inset); a status badge uses the label map (§16.5) and is never colour-only; chevron mirrors in RTL (§15.3).

**Inset grouped styling (the iOS list look).** Inside a grouped section (`app-card` with the `grouped` variant), the group is a single `#FFFFFF` block with `--app-radius-lg` on the group's outer corners, sitting on the `#F2F2F7` canvas; rows inside it are `#FFFFFF`, edge to edge, with **no** per-row radius, border or shadow. Separators are `--app-color-border` 1 px lines inset to the row's text start — `16 px` (`--app-space-4`) when the row has no leading visual, `56 px` when it has an avatar or icon, plus any trailing inset when the row ends in a chevron. The first and last rows take the group's top/bottom corner radius, and the group's inline padding is `--app-space-4`. Pressed rows paint `--app-color-fill-pressed` across their full width (no scale, §5.5); a selected row shows a trailing check in `--app-color-accent` rather than a colour wash. A standalone `app-list-item` outside a group (e.g. a single navigation row) is a white card with `--app-radius-md` and the same hairline. Squared, bordered "table" rows are not an accepted alternative.

### 6.6 Status primitives

`app-badge` and `app-alert` always combine icon + text. Status vocabulary is fixed to the label maps: `Pending` → «در انتظار تأیید», `Paid` → «پرداخت‌شده», `Failed` → «ناموفق», `Expired` → «منقضی», `RequiresReconciliation` → «در حال بررسی», booking states per §16.5. A raw wire value never reaches a badge.

Badges on the white-dominant canvas are **soft surface + ink text + icon** (`--app-color-success-soft` + `--app-color-success-ink`, etc.), `--app-radius-pill`, caption/sm type, 24 px minimum height; a solid status fill is the exception and never the badge default (§3.4 rule 5).

### 6.7 `app-segmented` — pill control

A pill segmented control, used where 2–4 mutually exclusive options switch content in place (list tabs, active/inactive filter, booking-status filter):

- **Track:** `--app-color-fill-soft` fill, `--app-radius-md` (12 px), 4 px inner padding, full width of its container, height 44 px (the whole option area is the target).
- **Thumb:** pure `#FFFFFF`, 9 px radius, `--app-shadow-control`; no border. It moves between options with `transform` only, `--app-duration-enter` + `--app-easing-ios`, instant under reduced motion.
- **Labels:** 14 px / 500 with `--app-line-height-control`; selected `--app-color-text`; unselected `--app-color-text-muted`. Never an accent fill, never white-on-accent.
- **Behaviour:** exactly one selected; tapping the selected option is a no-op (emits nothing); `role="tablist"`/`role="tab"` with `aria-selected`, or `radiogroup` where it filters rather than switches panels; arrow-key support.
- **Constraints:** 2–4 options, equal widths, one line each, no horizontal scroll, no icon-only options; a 5th option is a different pattern (a filter sheet).

---

## 7. Shells

### 7.1 Shell contract

Every authenticated or funnel area is a layout that composes `app-app-bar` + content + optional `app-bottom-nav`:

```text
layouts/shell/
  app-bar/          ← back button, title, one trailing action slot
  bottom-nav/       ← data-driven from the layout's item array
  safe-area/        ← directive adding safe-area CSS variables (shell only)
```

The shell also **paints the canvas**: `--app-color-bg` (`#F2F2F7`, the grouped canvas) on every route, and it carries the `app-modern-root` scope class that wins the cascade against the vendored template (§9.3). White is only ever a card, row, sheet or control surface on top of it. A page must not override the canvas colour itself.

Pages render **content only**, inside a single scroll container the shell owns. A page may set its title and its one trailing action through the shell's route-level contract (resolved-data or a layout service decided in Phase 4); it may not render its own top bar.

### 7.2 Dimensions

| Element | Value |
|---|---|
| App bar height | 56 px + `--app-safe-top`; never taller than 64 px; content rows ≥ 44 px |
| App bar surface | frosted `--app-color-frost` + `--app-blur-bar`, solid `#FFFFFF` fallback, 1 px hairline at the block end (§5.8) |
| App bar inline padding | 12 px (icons), 16 px (title area) |
| Title | `title-sm` (17/500) with `--app-line-height-control`, single line, ellipsis, centred when no back button, start-aligned when there is one |
| Bottom nav height | 58 px + `--app-safe-bottom` |
| Bottom nav surface | same frosted recipe as the app bar, hairline at the block start |
| Bottom nav items | 3–4; 22 px icon over an 11 px label at `line-height: 1.25`; active = accent glyph in a soft accent pill + accent-ink label at weight 500, inactive = `--app-color-text-muted` |
| Content canvas | `--app-color-bg` `#F2F2F7` on every route; inset wells stay `--app-color-surface-sunken` |
| Mobile column | `100%` on a phone; capped at `--app-layout-max-inline-size` (480 px) and centred on anything wider, identically on `app-shell-frame`, `app-app-bar`, `app-bottom-nav` and the `app-sheet` panel |
| Public landing exception (ADR-20) | `/` is the **only** full-width desktop+mobile screen: full-bleed section backgrounds inside a centred `max-width: 1240px` container, not wrapped in `app-shell-frame`; all app screens (`/p/**`, `/customer/**`, `/provider/**`, `/dashboard/**`, `/auth/**`) stay strictly inside the 480 px mobile column. Source: `features/landing/`, spec `agents/FRONTEND_LANDING_SPEC.md` |
| Content inline padding | 16 px (12 px at ≤ 360 px), applied once by the shell — a page never adds its own horizontal inset |
| Content bottom padding | nav height + safe area + 24 px (or 24 px when no nav) |
| Sticky action bar | 64 px + safe area, `--elevation-2`, sits above the nav; the demo screen composes one with `position: sticky` inside the shell's scroll region |
| Bottom sheet | top corners `--app-radius-sheet` (28 px), `cubic-bezier(.32,.72,0,1)` entrance; grab handle 36 × 5 px, `#D1D1D6`, `--app-radius-pill`, centred, 8 px from the top edge, `aria-hidden`; backdrop `rgba(0,0,0,.36)` + `blur(4px)` |
| Dialog | `--app-radius-xl` (22 px) on all corners, max-width 320 px, blurred backdrop |

### 7.3 Scroll conventions

- One scroll container per screen, owned by the shell; the app bar is fixed, not `position: sticky` inside content.
- Router scroll restoration is on; a route change starts at the top; back restores the previous position.
- An overlay (sheet/dialog) locks body scroll and restores the exact position on close.
- Pull-to-refresh is **not** implemented (no browser-independent primitive, and it conflicts with `overscroll-behavior` on iOS); lists use an explicit refresh action where it matters.
- `.app-content { overscroll-behavior-y: contain; }` prevents scroll chaining into the browser's pull-to-refresh on Android.

### 7.4 Keyboard avoidance

- Use `visualViewport` in the shell to add bottom padding when the on-screen keyboard is open; do not rely on `position: fixed` sheets moving themselves.
- The focused field scrolls into view with the keyboard height subtracted; the sticky submit is hidden while the keyboard is open, so it never covers the field being edited.
- A sheet with a form grows to `max-height: 90dvh` and scrolls internally; its header and submit stay visible.
- `enterkeyhint` is set (`next`, `done`, `send`) per field.

### 7.5 Navigation model per area

| Area | Primary navigation | Secondary | Notes |
|---|---|---|---|
| Public booking | none | sticky bottom action inside the funnel | no authenticated chrome; no nav that implies a session |
| Customer | bottom nav: نوبت‌ها · اعلان‌ها · پیام‌ها | app bar title + back + «حساب من» account sheet trigger; detail pages hide the nav | 3 tabs + app-bar account sheet trigger (§10.1) |
| Provider | bottom nav: نوبت‌ها · سرویس‌ها · برنامه · پیام‌ها | app bar profile/account action | profile is an app-bar destination, not a tab |
| Admin | app bar + drawer (§12) | bottom nav only if the destination set is ≤ 4 | same primitives, no desktop chrome |
| Auth | none | back only (cancel returns to the public page) | one column, no nav |

The bottom nav is rendered from `{ label, icon, route, permission? }[]`; it renders nothing for an empty array, so a layout can opt out without conditionals in the template. Items never wrap, never scroll horizontally, and labels are one Persian word where possible.

---

## 8. Page states

Every screen must define all applicable states. "Loading, then content" is not a state model — the five below are.

### 8.1 Skeleton (loading)

- Structure mirrors the final layout: same row heights, same card count (3–5), same padding; **no layout shift** on load.
- No text, no fake values, no spinner over content; `app-skeleton` bars only.
- Shimmer 1.2 s, disabled by `prefers-reduced-motion`.
- Timeout: a request still loading after ~8 s shows the error state with retry (never an endless skeleton).
- `aria-busy="true"` on the region; a visually hidden «در حال بارگذاری» is announced once.

### 8.2 Empty

Two distinct empty states, never merged:

| Variant | When | Content |
|---|---|---|
| `first-use` | the account genuinely has nothing yet | icon, one-line title, one sentence of guidance, one primary action that creates the first item |
| `no-results` | a search/filter returned nothing | icon, «نتیجه‌ای پیدا نشد», the active filters as removable chips, «حذف فیلتر‌ها» action |

Empty states never show a button that cannot work, never invent sample rows, and never use an English or Lorem string.

### 8.3 Error + retry

- Inline block: icon, «مشکلی در دریافت اطلاعات پیش آمد.», a Persian explanation where it is known (offline vs server), and «تلاش دوباره».
- Page-level error keeps the app bar and back navigation; the user is never trapped.
- A retry button is disabled while retrying and shows `loading`.
- The raw backend `message` is **never** displayed; unmapped errors fall back to the Persian generic text via `core/api/api-error.ts`.
- A technical code, if useful for support, appears as small muted text, Latin and `dir="ltr"` (never as the headline).

### 8.4 Forbidden (403 / permission denied)

- Honest wording: «دسترسی به این بخش برای شما مجاز نیست.»
- No retry button (retrying will not help); one action back to the area index.
- A missing permission is not an error toast: the toast + redirect stays the navigation behaviour (§25.4 of the plan), and this state covers an in-page 403.
- Never imply the data exists behind a paywall or a role the user could obtain.

### 8.5 Conflict

Used for `409` on booking creation, overlapping schedule ranges, concurrent fee edits and duplicate slugs.

- Icon + «این مورد تغییر کرده است.» style headline specific to the case, then what changed, then the safe next action («انتخاب زمان دیگر», «بارگذاری مجدد», «ویرایش دوباره»).
- Never auto-retry a mutation; never merge silently; never discard the user's input.
- The form's entered values stay; only the server-owned part (slot, version) is refreshed.

### 8.6 Offline

- Detected by a failed request (`navigator.onLine` is a hint only, never proof).
- Copy: «اتصال اینترنت برقرار نیست.» + retry; the app never queues mutations offline and never claims a save succeeded.
- Cached presentation is not introduced: no service worker, no offline mode (plan §29.2).

### 8.7 Payment states

Payment has its own state set (§11) because it is status-driven, not a generic page state.

### 8.8 State matrix (mandatory per screen type)

| Screen type | Skeleton | Empty | Error | Forbidden | Conflict | Success feedback |
|---|---|---|---|---|---|---|
| List | ✓ | ✓ (both variants) | ✓ | ✓ | — | snackbar after mutation |
| Detail | ✓ | — | ✓ | ✓ | — | — |
| Form (create/edit) | ✓ (edit) | — | ✓ (field or page) | ✓ | ✓ (409) | snackbar + navigate back |
| Funnel step | ✓ | ✓ (no slots) | ✓ | — | ✓ (409) | inline confirmation |
| Payment result | ✓ | — | ✓ | — | ✓ (under review) | state, not a toast |
| Auth | submit loading | — | ✓ (mapped) | — | — | navigate |

---

## 9. Legacy boundary

### 9.1 What new code may not use

Forbidden in every new file, including migrated admin screens:

| Forbidden | Why |
|---|---|
| Template/Bootstrap classes: `.row`, `.col-*`, `.card`, `.btn`, `.btn-*`, `.table`, `.table-*`, `.form-control`, `.form-select`, `.input-group`, `.badge`, `.alert`, `.modal*`, `.offcanvas*`, `.dropdown*`, `.navbar*`, `.nav*` | they encode a desktop grid and a second visual language |
| Template JS helpers (`assets/js/{config,helpers}.js`), jQuery, any `window.*` plugin | imperative DOM, untested, not zoneless-safe |
| `!important` | a specificity war with the template that Phase 5 will lose |
| Physical properties: `margin-left/right`, `padding-left/right`, `left`, `right`, `float`, `text-align: left/right` | RTL correctness; use logical equivalents |
| Literal colours, `rgb()`/`hsl()`, `#hex`, `box-shadow` values, `px` font sizes, `border-radius` values | bypass the token layer |
| A second icon set, a webfont CDN, Google Fonts | one mechanism (`app-icon` inline SVG, §6.8), self-hosted fonts only |
| `<table>` for data presentation on a phone | lists and cards only (§12.2) |
| `window.confirm`, `alert`, `prompt` | replaced by `app-dialog`/`app-sheet` |

### 9.2 Naming and file conventions

- Components: `app-` selector prefix, folder `shared/ui/<name>/`, files `<name>.ts|.html|.css`.
- Directives: `app<Name>` selector (`appSafeArea`), folder `shared/directives/`.
- Pipes: `app` prefix not required for pipes (`faNumber`, `jalaliDate`), but they live only in `shared/pipes/`.
- CSS classes: BEM-ish block prefix `app-` for shared primitives (`app-button`, `app-button--primary`, `app-button__label`); features use `feature-block` prefixes and never style another feature's classes.
- No inline `style="…"` except a dynamic CSS variable binding (`[style.--app-progress]="…"`).

### 9.3 Coexistence while the admin is unmigrated

- The 11 template `<link>`s stay in `index.html` and stay loaded until step 16.
- **A layer cannot beat them.** Unlayered CSS outranks every `@layer`, whatever the order or specificity, so `app.base`/`app.components` lose to the template's `body`, heading and control rules. Migrated surfaces therefore sit inside `.app-modern-root` (carried by `app-shell-frame`), and `src/styles/modern.css` — deliberately **unlayered** — reintroduces `«IRAN Yekan»`, the grouped canvas and link normalisation for that scope only. `/dashboard/**` never carries the class, so the admin keeps its exact current rendering. The alternative, `!important`, is forbidden (§9.1).
- A migrated screen deletes its own template markup/CSS in the same commit; shared template CSS is removed only in step 16 (plan §26.7).
- No global reset that changes unmigrated screens. `base.css` resets only `html`, `body`, `*::before/after` box-sizing and typography defaults that the template also sets the same way; anything more aggressive waits for step 16.
- The boundary is documented in `styles/legacy.css` as comments (no rules), so the last removal step has one place to read.

### 9.4 Re-skinning the admin later (ADR-6)

The design system is applied to admin by replacing markup per screen, never by overriding template classes with a "dark" or "mobile" stylesheet. The admin shell becomes `app-app-bar` + drawer in step 13; each table becomes a list in steps 14–15; step 16 deletes the template. Until then, admin keeps working and looks like today — that is accepted debt with an explicit removal gate, not an exception to the mobile-only rule.

---

## 10. Area chrome and the customer↔provider switch

### 10.1 The switch control (decided here; closes the placement half of Q-P1-1)

**Placement:** in the **app bar's account action**, opening an **account sheet**. Not a bottom-nav tab, not a floating button, not a segmented control in the app bar (it would consume the only title slot).

**Visibility rule:** the switch entry renders **only** when `AreaAccessService.hasProviderProfile()` is `true`, i.e. the probe returned `200`. Never from a permission test, never from a role, never optimistically.

**Account sheet contents (customer area):**

| Row | Visible when | Action |
|---|---|---|
| نام و شمارهٔ کاربر (identity block) | always | none (read-only) |
| «رفتن به بخش فروشنده» | probe = `provider` | `switchTo('provider')` → `/provider/bookings` |
| «ارائه‌دهنده شوید» | probe = `customer-only` | `/provider/onboarding` |
| «خروج از حساب» | always | logout flow (unchanged semantics) |

Provider area's sheet mirrors this with «رفتن به بخش خریدار» → `/customer/bookings` and the same identity block.

**While the probe is `unknown`:** the sheet shows a single skeleton row in the switch slot and no switch action; it never shows a disabled "provider" row (that reads as an error) and never blocks the rest of the sheet. If the probe failed (network), the row becomes a compact retry line — «وضعیت حساب فروشنده دریافت نشد» + «تلاش دوباره» — and the customer area stays fully usable (§25.4a tri-state).

**Labels:** «بخش خریدار» / «بخش فروشنده» in copy that explains the mode, not the role. Never «پنل مدیریت», never a Latin word, never a role name.

**Behaviour:** switching is a plain navigation; cross-area state is not preserved; the destination re-fetches. The URL is the active area — no stored `currentArea`, no `?area=` parameter.

### 10.2 Provider onboarding screens

1. **`/provider/onboarding` — intro:** title «ارائه‌دهنده شوید», two sentences on what a provider profile enables, one primary «شروع», one ghost «فعلاً نه».
2. **Profile form:** `slug` (Latin technical input, `dir="ltr"`, validated live for allowed characters, no client-side uniqueness claim), `timeZoneId`, optional booking policy fields (`slotIntervalMinutes`, `minimumNoticeMinutes`, `maximumAdvanceBookingDays`, `cancellationCutoffMinutes`, `reschedulingCutoffMinutes`, `requiresProviderConfirmation`). Numeric fields use `app-text-field` with `inputmode="numeric"`; policy fields are grouped in a collapsible «تنظیمات پیشرفته» section so the first submit stays short.
   - **Time-zone field:** Q-P1-11 is unanswered, so Phase 4 ships a **validated text input with a Persian hint** («شناسهٔ منطقهٔ زمانی، همانطور که سرور می‌پذیرد») plus examples, not a picker built on an unverified catalogue. A `400` on that field renders inline. When Q-P1-11 is answered, this becomes a searchable list with no change to the surrounding screen.
3. **Created, inactive:** landing on `/provider/profile` with a persistent activation banner and one primary «فعال‌سازی پروفایل». The public page is not live yet; copy says so.
4. **Failure:** `409`/`400` (slug taken/invalid) render as field errors, never a toast alone; network failure keeps the form values and offers retry.

### 10.3 How a customer-only account discovers onboarding

Exactly one discoverable path: the account sheet row «ارائه‌دهنده شوید» (§10.1). Plus the guard redirect: navigating to `/provider/**` with a `404` probe lands on `/provider/onboarding`, not on a dead end and not on `/customer`. No banner on the customer home, no menu entry in a nav bar, no inference from permissions.

---

## 11. Payment-result states

The page is `/payment/result?reference=…`, anonymous, and renders **only** from `GET /payments/status/{reference}` (plan §28.4). The URL identifies an attempt; it never proves an outcome.

### 11.1 State model

| State | Trigger (from `PaymentResultDTO`) | Icon / tone | Headline | Body | Actions |
|---|---|---|---|---|---|
| Loading | request in flight | skeleton | — | — | — |
| Paid | `isPaid = true` | success | «پرداخت با موفقیت انجام شد» | amount with its own currency, Persian Jalali date/time of `verifiedAt`, reference in small Latin `dir="ltr"` | primary «نوبت‌های من», secondary «بازگشت به صفحهٔ اصلی» |
| Pending | `isPending = true` | info | «در حال بررسی پرداخت…» | «نتیجه هنوز مشخص نیست؛ این صفحه بهطور خودکار بهروز‌رسانی می‌شود.» + spinner | none; polling affordance only |
| Under review | `requiresReconciliation = true` | warning | «پرداخت شما در حال بررسی است» | «اگر مبلغی کسر شده باشد، پس از بررسی توسط پشتیبانی تعیین وضعیت می‌شود.» | «نوبت‌های من» only; **no retry button** |
| Failed | `paymentStatus = Failed` (or a failed attempt) | danger | «پرداخت انجام نشد» | honest reason from the mapped status; reference shown | primary «بازگشت به نوبت‌ها» |
| Expired | `paymentStatus = Expired` | neutral | «مهلت پرداخت به پایان رسید» | «این نوبت منقضی شده است.» | «نوبت‌های من» |
| Cancelled booking | `BookingStatus = Cancelled` | neutral | «این نوبت لغو شده است» | neutral explanation | «نوبت‌ها» |
| Invalid link | `404` or missing/blank `reference` | neutral | «لینک پرداخت معتبر نیست» | «این لینک منقضی شده یا ناقص است.» | «صفحهٔ اصلی» + (if signed in) «نوبت‌های من» |
| `error=invalid` param present | copy hint only | — | — | adds «نتیجهٔ این پرداخت از درگاه دریافت نشد.» | never changes the state above |

### 11.2 Rules

1. **No success from the URL.** Copy, icon and colour come from the DTO only; a query string can never produce the success state.
2. **Amount and currency** use `app-amount` with the record's own currency (§16.4). A null currency renders the number with no unit.
3. **Polling** only in `Pending`: ~3 s interval, ≤ 60 s total, paused when the tab is hidden, resumed on focus, stopped at the first terminal state and on destroy. No spinner after the bound — it becomes the under-review copy with a manual «بررسی دوباره».
4. **No booking deep link.** `PaymentResultDTO` has no booking id; the only navigation is the booking list.
5. **Retry is not offered here** — the retry endpoint needs a booking id this page does not have (plan §28.4 rule 7).
6. **Reference** is displayed in Latin, `dir="ltr"`, selectable, small and muted; never as a headline, never translated.
7. Every state keeps the «کاربن» identity in the app bar and a working back path; the page never traps a user who arrived from an external redirect.

---

## 12. Admin mobile shell

### 12.1 Destination set and navigation choice

Admin has more than four destinations (dashboard, users, sessions, platform fee, plus role/permission gaps that stay hidden), so:

- **App bar + drawer**, not bottom nav. Bottom nav is used only where the destination set is ≤ 4 (customer, provider).
- The drawer lists the same destinations as today's sidebar, same Persian labels, same permission gating, with a footer showing the identity block and «خروج».
- The drawer opens from a menu icon in the app bar (44 px target, `aria-expanded`, `aria-controls`), traps focus, closes on backdrop/Escape/back, and restores focus to the trigger.
- The drawer is a sheet-style overlay at `--app-z-sheet`; it never pushes content.
- The panel belongs to the shell's column, not the window: flush to the screen edge on a phone and aligned to the centred 480 px column (`--app-layout-max-inline-size`) on anything wider, so it never floats against the outer edge of a wide viewport.
- No hamburger on screens that are detail pages of a list (the back button replaces it).

### 12.2 Table → list translation rules

| Desktop today | Mobile rule |
|---|---|
| `<table>` with columns | `app-list-item` per record: title = the identifying field (name), subtitle = the secondary field (phone), meta = status/date, trailing = chevron |
| Column header with sort | `app-segmented` or a sort row in the filter sheet; active sort shown as text («مرتب‌سازی: جدیدترین») |
| Pagination | «باری بیشتر» button with an explicit end state («همهٔ موارد نمایش داده شد») — no infinite scroll where a footer action exists |
| Inline row actions | one visible primary action; the rest inside a row action sheet («مشاهده», «ویرایش», «فعال/غیرفعال», «حذف») |
| Search input | `app-text-field` pinned above the list, debounced, `inputmode="search"`-equivalent |
| Filter controls | chip row summarising active filters + «فیلتر‌ها» opening an `app-sheet` with apply/clear |
| Batch actions | not migrated; no admin screen in scope has them |

Query parameters (`page`, `pageSize`, sort, Gridify filter) stay byte-identical to today — the list primitive changes, the request does not.

### 12.3 Screen-by-screen Phase 5 checklist

| Step | Screen | Shell | Content spec | Specific acceptance |
|---|---|---|---|---|
| 13 | Admin shell | app bar (title, menu, account) + drawer + safe areas | drawer mirrors today's menu minus dead entries; brand «کاربن» from the identity constant | every `/dashboard/**` destination reachable at 320 px; no horizontal overflow; routes unchanged |
| 14 | Users list | admin shell, app bar «کاربران» + create action | search + filter sheet + `app-list-item` rows (name, phone, status badge, date via `jalaliDate`) + load more | query params identical; empty/error/forbidden; 320/360/390/430 |
| 14 | User form (create/edit/view) | detail app bar with back, no drawer | one field per row, section cards (identity, roles/permissions as read-only chips in view mode), sticky submit | payload per mode; `400`/`409` inline; keyboard never covers the last field |
| 15 | Sessions | detail app bar | list rows (device/session meta, date), revoke in `app-sheet` confirm | revoke + refetch; sheet confirm/cancel; never `window.confirm` |
| 15 | Dashboard (health) | root app bar | health rows as `app-card`s, status badge + text, no invented counters | renders from `HealthCheckService` only; error state |
| 15 | Platform fee | root app bar, SuperAdmin-only visibility | current value as `app-amount` (unit from the record, `IRR` today → «۱٬۰۰۰ ریال»), amount field + currency select, save | GET/PUT payload exact; `403` forbidden state; no optimistic value; re-read after save |
| 16 | Legacy CSS removal | — | — | global search proves no consumer; fonts self-hosted (`en-num`); every migrated screen re-checked |

### 12.4 Platform-fee screen detail (the money trap)

- Current value block: label «هزینهٔ رزرو پلتفرم», value `app-amount` from the GET record, and a muted line «آخرین بهروز‌رسانی: …» via `jalaliDate`.
- Edit form: amount (`inputmode="numeric"`, Latin value in the model, Persian digits only in the displayed current value) and a currency `app-select` with `IRT` → «تومان» and `IRR` → «ریال» (raw value submitted).
- **No ÷10 anywhere.** `1000 IRR` is «۱٬۰۰۰ ریال», not «۱۰۰ تومان». If the stored value is wrong, that is a product/data decision, not a formatter.
- After save, re-read the record and re-render; no optimistic update; `409` shows the conflict state with «بارگذاری مجدد».
- SuperAdmin-only: the screen is not linked for others, and a `403` renders `app-forbidden-state`, not a hidden form.

---

## 13. Booking-resume states

After login/registration the flow returns to `/p/:slug/book?serviceId&date&startTime` — a prefill, never a reservation (plan §28.5).

| State | When | Presentation |
|---|---|---|
| Restored, slot still offered | availability includes `startTime` | soft info banner above the slot list: «انتخاب قبلی شما بازیابی شد.» — the slot is pre-selected and the user must confirm «تأیید و پرداخت» |
| Restored, slot gone | `startTime` not in the fresh availability | warning banner: «این نوبت دیگر در دسترس نیست. زمان دیگری انتخاب کنید.» with service and date preserved; no slot selected; submit disabled |
| Restored, service/provider gone | `404`/`409` on the fetch | error state with «بازگشت به صفحهٔ ارائه‌دهنده»; intent discarded |
| Conflict on create | `409` from `POST /customer/bookings` | same "slot gone" state, date/service preserved, no auto-retry |
| Restored but invalid intent | malformed return URL or params | intent discarded silently in favour of the provider page; never a guessed submit |

### 13.1 Login prompt at the submit action

The funnel stays anonymous while browsing. Only the final submit asks for identity:

- The action is a normal primary button labelled «تأیید و پرداخت»; when the visitor is signed out it reads «ورود و ادامهٔ رزرو».
- Tapping it navigates to `/auth/login?returnUrl=…` (or register), not a modal, and the page explains in one line «برای ثبت نوبت باید وارد حساب خود شوید.»
- There is no "guest checkout" implication, no disabled button, no `401`-driven surprise: the requirement is stated before the request.
- If the session expires mid-flow, the same navigation happens with the intent preserved in the URL.

### 13.2 Copy for the resume set

| Key | Copy |
|---|---|
| Restored | «انتخاب قبلی شما بازیابی شد.» |
| Slot gone | «این نوبت دیگر در دسترس نیست.» |
| Slot gone action | «انتخاب زمان دیگر» |
| Login required | «برای ثبت نوبت باید وارد حساب خود شوید.» |
| Signed-out submit | «ورود و ادامهٔ رزرو» |
| Submit | «تأیید و پرداخت» |
| Payment handoff | «در حال انتقال به درگاه پرداخت…» |

No screen in this flow claims the slot is held. The words «رزرو شد» appear only after a successful create.

---

## 14. Time-zone and date-time display

Plan §24.6a defines the rules; this section fixes what each surface shows and how it is labelled.

### 14.1 Value preference per surface

| Surface | Source value | Display | Label |
|---|---|---|---|
| Public provider page | `PublicServiceProviderDTO.TimeZoneId` (profile-level) | zone **name not shown** unless verified; hours shown as provider-local | «به وقت ارائه‌دهنده» |
| Slot list | `AvailableSlotDTO.StartTime`/`EndTime` (provider-local `TimeOnly`) + `StartOffset`/`EndOffset` | the local `HH:mm` values verbatim, Persian digits | «به وقت ارائه‌دهنده» once per list, not per row |
| Slot detail / confirm sheet | same, plus offset if present | local time; offset only as a technical hint if needed | «به وقت ارائه‌دهنده» |
| Customer booking card | `CustomerBookingDTO.StartLocal`/`EndLocal` (`DateTimeOffset`) | formatted from the offset-bearing value | «به وقت ارائه‌دهنده» |
| Booking history | `CreatedAt`/status timestamps (UTC instants) | viewer time, formatted through `datetime` | «به وقت شما» |
| Payment result `verifiedAt` | UTC instant | viewer time | «به وقت شما» |
| Provider schedule editor | `TimeOnly` ranges | verbatim, no conversion | «به وقت شما» (the provider's own zone) |
| Admin dates | `CreatedAt`, `updatedAt` | Jalali, viewer time | none (implicit) |

Rules: the browser zone is never assumed to be the provider's; no literal zone id outside tests; no `Intl` call without an explicit verified `timeZone`; offsets and local values are preferred over conversion; Jalali presentation and zone conversion never mix (§24.6a rule 6).

### 14.2 Unsupported or Windows `TimeZoneId`

- If the id is not a browser-supported IANA id (e.g. `"Iran Standard Time"`), it is **not** passed to `Intl`.
- The UI shows the API's local values and/or offsets, labelled «به وقت ارائه‌دهنده», and **does not name a zone**.
- If a surface must name a zone and no verified mapping exists, it omits the name and shows only the labelled local time — never `Asia/Tehran` as a fallback and never the raw Windows id in the UI.
- The provider profile screen shows the stored `timeZoneId` as a technical, muted, Latin `dir="ltr"` value (it is data the provider entered), clearly separated from any display time. It is never used as a formatting input.
- A conversion `RangeError` degrades to the offset/local value and is not surfaced as a page error.

### 14.3 Date formats (Persian)

| Context | Format | Example |
|---|---|---|
| List meta | `d MMMM yyyy` Jalali | «۱۴ آذر ۱۴۰۵» |
| Detail / booking card | `d MMMM yyyy، HH:mm` | «۱۴ آذر ۱۴۰۵، ۹:۳۰» |
| Form date field | `yyyy/MM/dd` Jalali display, ISO in the model | «۱۴۰۵/۰۹/۱۴» |
| Time only | `HH:mm` | «۹:۳۰» |
| Range | `HH:mm تا HH:mm` | «۹:۳۰ تا ۱۰:۰۰» |
| Relative (≤ 24 h) | «امروز»، «فردا»، «۲ ساعت پیش» | — |

No ordinal suffixes invented, no Latin month names, no `yyyy/MM/dd` Gregorian anywhere in the UI. Request payloads keep the API's ISO values untouched.

---

## 15. RTL, bidi and icons

### 15.1 Direction rules

1. `<html lang="fa" dir="rtl">` is set once in `index.html`; nothing toggles it at runtime.
2. All layout uses logical properties: `margin-inline`, `padding-inline`, `inset-inline-start/end`, `border-inline-start`, `text-align: start/end`.
3. Physical properties are forbidden in new CSS (`left`, `right`, `margin-left`, …). A directional transform uses `[dir="rtl"] & { transform: scaleX(-1) }` on the icon only, never on content.
4. `dir="ltr"` is applied **only** to a technical value's element: phone, email, national code, postal code, URL, reference code, payment authority, slug, `timeZoneId`, currency code. Never to a layout container, a field wrapper or a sentence.
5. Mixed sentences: a technical value inside Persian text is wrapped in `<span dir="ltr">` (or `app-ltr`) with `unicode-bidi: isolate` so adjacent punctuation does not jump.
6. Numbers with units: «۱٬۰۰۰ ریال» stays RTL; the Latin code `IRR` (when shown) is LTR and isolated.
7. Icons that imply direction (back/forward, chevron, send, arrow) mirror in RTL by default. Non-directional icons (bell, user, calendar, clock, search, plus) never mirror.
8. Progress, sliders and steppers fill from the inline start; a range's low value sits at the start.
9. Truncation with ellipsis appears at the inline end. `text-overflow` never applies to numbers, amounts, codes or dates.

### 15.2 Bidi matrix

| Value | Digits | `dir` | Example |
|---|---|---|---|
| Phone (read-only) | Persian | inherit | «۰۹۱۲۰۰۰۰۰۰۰» |
| Phone (input) | as typed, Latin on submit | `ltr` on the control | `09120000000` |
| Email | Latin | `ltr` | `name@example.com` |
| National code | Persian (read-only), Latin (input) | inherit / `ltr` on input | «۰۰۱۲۳۴۵۶۷۸» |
| Postal code | Persian | inherit | «۱۲۳۴۵۶۷۸۹۰» |
| Reference / authority | Latin | `ltr` | `A00000000000000000000000000000abc` |
| Amount | Persian | inherit | «۱٬۰۰۰ ریال» |
| Date / time | Persian | inherit | «۱۴ آذر ۱۴۰۵، ۹:۳۰» |
| Slug / URL | Latin | `ltr`, wrapped (`overflow-wrap: anywhere`) | `/p/dr-ahmadi` |
| Currency code (raw) | Latin | `ltr` | `IRR` |
| Mixed sentence | — | isolate the technical part | «کد پیگیری: <span dir="ltr">A000…</span> ثبت شد.» |

### 15.3 Icon mirroring matrix

| Icon | Mirror | Note |
|---|---|---|
| chevron-left / chevron-right | yes (swap) | list "go" affordance points to the inline end |
| arrow-left / arrow-right | yes | back/next |
| arrow-up-left / reply | yes | send/reply |
| send (paper plane) | yes | chat composer |
| undo / redo | yes | editor actions |
| bell, user, users, calendar, clock, search, plus, minus, settings, logout, eye, trash, edit, check, x, info, warning, lock | **no** | meaning is not directional |
| brand/provider logo, avatar | no | never flip imagery |

Implementation: a mirrored icon gets `transform: scaleX(-1)` in RTL, applied to the icon element only; the icon's `aria-hidden` stays, and the accessible name lives on the button.

### 15.4 Icon sizing and stroke

- Sizes: 16 px inline with `sm` text, 20 px in list rows, 24 px in app bar/nav/buttons.
- Icons are boxicons only; no mixing with Material/FontAwesome/emoji as UI.
- An icon never carries meaning alone: it is paired with text, or its control has an `aria-label` in Persian.
- Decorative icons are `aria-hidden="true"`; icon-only buttons always have `aria-label`.

---

## 16. Localization primitives

Plan §24.6c defines the layer; this section fixes signatures, edge cases and usage. Phase 4 implements exactly these names, and all of them live in `shared/`.

### 16.1 Digits — `shared/i18n/digits.ts`

```ts
// SPEC
toPersianDigits(value: string | number): string
// ۰-۹ (U+06F0–U+06F9), ٠-٩ (U+0660–U+0669) and 0-9 → Persian ۰-۹.
// Idempotent. Preserves separators (٬ , . - / :), letters, whitespace, emoji.

toLatinDigits(value: string | number): string
// all three digit forms → 0-9. Idempotent. Same preservation rule.

normalizeDigits(input: string): string
// the submission boundary: same conversion as toLatinDigits, applied to form
// values before validation and before any numeric payload is built.
```

Edge cases that must be covered by tests (plan §32.3 #15): mixed forms in one string; already-Persian input unchanged by a second call; Arabic-Indic (٠-٩) handled; `null`/`undefined` not accepted at the type level (callers pass `string | number`); a decimal point preserved; a negative sign preserved; a string with no digits returned unchanged.

Rules: `normalizeDigits` is the **only** function called on input values; `toPersianDigits` is never applied to a bound control value; no template does a character replace.

### 16.2 Numbers — `faNumber` pipe

```ts
// SPEC — shared/pipes/fa-number.pipe.ts  (impure: false)
transform(value: number | null | undefined, options?: { maxFractionDigits?: number }): string
```

- `null`/`undefined` → `—` (em dash), never `0`, never empty.
- Groups thousands with the Arabic thousands separator `٬` (U+066C), not `,`.
- Converts to Persian digits as the last step; the output **never** contains Latin digits.
- `maxFractionDigits` defaults to `0` for counts and is set explicitly for any decimal quantity; money is always whole units (§16.4), so it stays `0`.
- Does not accept a pre-formatted string and does not parse one back.
- Never used on an input, a `FormControl` value, an API payload or a technical identifier.
- A value the API sends as a string (e.g. `"12"`) is converted at the component boundary (`Number(value)`), not inside the pipe.

### 16.3 Dates — `jalaliDate` pipe + `shared/utils/calendar.ts`

```ts
// SPEC
type JalaliFormat = 'date' | 'dateTime' | 'time' | 'dateShort';

jalaliDate(value: string | Date | null | undefined, format: JalaliFormat = 'date'): string
// 'date'      → ۱۴ آذر ۱۴۰۵
// 'dateTime'  → ۱۴ آذر ۱۴۰۵، ۹:۳۰
// 'time'      → ۹:۳۰
// 'dateShort' → ۱۴۰۵/۰۹/۱۴
```

- Implemented with `Intl.DateTimeFormat('fa-IR', { calendar: 'persian' })`; no date library.
- **No time-zone conversion**: the pipe formats the calendar date of the value it is given. Zone handling is `datetime.ts`/`timezone.ts` and happens before the pipe (§14).
- Provider-local `DateOnly`/`TimeOnly` strings are formatted as calendar/time values, never passed through `new Date()` in a way that shifts them.
- `null`/invalid → `—`; an invalid ISO string never renders `Invalid Date` and never throws.
- Output contains Persian digits and Persian month names; it is never post-processed by `faNumber`.

### 16.4 Money — `formatAmount` + `app-amount`

```ts
// SPEC — shared/utils/money.ts
formatAmount(amount: number | string, currency: string | null | undefined): string
// whole units of the record's own currency, grouped, Persian digits, currency label appended
```

| Input | Output | Rule |
|---|---|---|
| `1000`, `"IRR"` | «۱٬۰۰۰ ریال» | verbatim, no ÷10 |
| `1000`, `"IRT"` | «۱٬۰۰۰ تومان» | verbatim |
| `1000`, `"irr"` | «۱٬۰۰۰ ریال» | code comparison is case-insensitive, output label is Persian |
| `1000`, `null` | «۱٬۰۰۰» | **no unit**, no assumption |
| `1000`, `"USD"` | «۱٬۰۰۰ USD» | unknown code shown verbatim, Latin, isolated |
| `null`, `"IRR"` | «—» | never «۰ ریال» |

Rules:

1. Every amount-bearing DTO is rendered with its own currency: `BookingDTO.Currency`, `ProviderBookingDTO.Currency`, `ServiceDTO.Currency`, `PaymentRedirectDTO.Currency`, `PaymentResultDTO.Currency`, `PaymentStatusDTO.Currency`, `CustomerBookingDTO.PlatformFeeCurrency`, `PlatformBookingFeeDTO.Currency`.
2. **No conversion, no rescale, no unit switch in display.** A sum exists only when every record shares a currency; mixed currencies render as separate labelled lines and no total.
3. `app-amount` is the only component allowed to render money; it takes `amount` + `currency`, uses `display`/`headline` typography per context, and supports a `size` variant only.
4. Persian sentences name no unit: «هزینهٔ رزرو» + the amount component, never «هزینهٔ رزرو ۱۰۰ تومان».
5. A currency code shown raw is Latin and `dir="ltr"`; the Persian label is the default.
6. Nothing in the app reads a global default currency. `PlatformSettings.DefaultCurrency` is not a display source.

### 16.5 Label maps — `LabelMap<T>` + domain maps

```ts
// SPEC — shared/i18n/labels.ts
type LabelMap<T extends string> = Readonly<Record<T, string>>;

function labelOf<T extends string>(map: LabelMap<T>, value: T | null | undefined): string
// known value → Persian label; null/undefined/unknown → the raw value (or '—' for null)
```

- Maps are keyed by the **raw wire value**; a form submits the raw value, never the label; a Persian string never appears where the API expects an enum.
- Maps live with the feature that owns the value (`features/customer/bookings.labels.ts`), never in `shared` except for genuinely global sets.
- Unknown values are shown as-is with Persian context; they are never guessed or replaced by a default label.
- Required maps for Phase 4–7:

| Domain | Raw values | Persian labels |
|---|---|---|
| Payment status | `Pending`, `Paid`, `Failed`, `Expired`, `RequiresReconciliation` | «در انتظار تأیید», «پرداخت‌شده», «ناموفق», «منقضی», «در حال بررسی» |
| Currency | `IRT`, `IRR` | «تومان», «ریال» |
| Booking status | `Pending`, `Confirmed`, `Completed`, `Cancelled`, `NoShow` (raw names as returned) | mapped with the same rule; unmapped values render raw |
| Role (display only) | `SuperAdmin`, `User` | «مدیر کل», «کاربر» |
| Day names | API day values | Persian week-day names, indexed by the raw value |

### 16.6 Instants and zones — `shared/utils/datetime.ts`, `timezone.ts`

- `datetime.ts`: parse ISO instants and `DateOnly`/`TimeOnly` strings, format through `jalaliDate`, never decide a calendar or a zone.
- `timezone.ts`: format an instant with an **explicit, verified** `timeZone`; format an offset-bearing value without a zone id; degrade on `RangeError`; expose no default zone.
- No module outside tests may contain a literal zone id.

### 16.7 Error mapping — `core/api/api-error.ts`

| Raw backend message/status | Persian |
|---|---|
| `Login successful` | «ورود با موفقیت انجام شد.» |
| `Tokens Expired login again` | «نشست شما منقضی شده است؛ دوباره وارد شوید.» |
| `Service provider profile not found.` | «پروفایل ارائه‌دهنده برای این حساب ثبت نشده است.» |
| `The platform booking fee must be greater than zero.` | «مبلغ هزینهٔ رزرو باید بیشتر از صفر باشد.» |
| `Only IRR (Rial) and IRT (Toman) platform fees can be paid through ZarinPal.` | «فقط مبلغ به ریال یا تومان قابل پرداخت است.» |
| unmapped error | «خطایی رخ داد؛ دوباره تلاش کنید.» |

Rule: a raw English `message` is never rendered in a toast, a banner or an inline error. Mapping is by exact known message plus a status/code fallback; an unmapped error always has a Persian generic message.

---

## 17. Copy deck

Copy is part of the design system because it is the primary UI surface. It is Persian, natural, and consistent across areas. Feature copy extends this deck; it does not contradict it.

### 17.1 Shared states

| Key | Copy |
|---|---|
| Loading | «در حال بارگذاری…» |
| Empty (first use) | «هنوز چیزی ثبت نشده است.» |
| Empty (no results) | «نتیجه‌ای پیدا نشد.» |
| Clear filters | «حذف فیلتر‌ها» |
| Error title | «مشکلی پیش آمد» |
| Error body | «دریافت اطلاعات ناموفق بود. دوباره تلاش کنید.» |
| Retry | «تلاش دوباره» |
| Forbidden | «دسترسی به این بخش برای شما مجاز نیست.» |
| Back to home | «بازگشت به صفحهٔ اصلی» |
| Offline | «اتصال اینترنت برقرار نیست.» |
| Conflict | «این مورد تغییر کرده است.» |
| Saved | «تغییرات ذخیره شد.» |
| Deleted | «حذف شد.» |
| Copy failed | «کپی انجام نشد.» |

### 17.2 Actions

| Key | Copy |
|---|---|
| Save | «ذخیره» |
| Save changes | «ذخیرهٔ تغییرات» |
| Cancel | «انصراف» |
| Confirm | «تأیید» |
| Close | «بستن» |
| Back | «بازگشت» |
| Next | «ادامه» |
| Submit booking | «تأیید و پرداخت» |
| Sign in | «ورود» |
| Sign out | «خروج از حساب» |
| Show more | «بیشتر» |
| Load more | «بارگذاری بیشتر» |
| Delete | «حذف» |
| Edit | «ویرایش» |
| View | «مشاهده» |
| Choose another time | «انتخاب زمان دیگر» |

### 17.3 Validation

| Key | Copy |
|---|---|
| Required | «این فیلد الزامی است.» |
| Invalid phone | «شمارهٔ موبایل معتبر نیست.» |
| Invalid email | «نشانی ایمیل معتبر نیست.» |
| Password length | «رمز عبور باید حداقل ۸ کاراکتر باشد.» |
| Password mismatch | «رمز عبور و تکرار آن یکسان نیستند.» |
| Amount invalid | «مبلغ باید بزرگتر از صفر باشد.» |
| Invalid number | «عدد وارد‌شده معتبر نیست.» |
| Invalid date | «تاریخ وارد‌شده معتبر نیست.» |
| Slug invalid | «نشانی باید فقط شامل حروف لاتین، رقم و خط تیره باشد.» |
| Server field error (unmapped) | «مقدار وارد‌شده قابل ذخیره نیست.» |

### 17.4 Confirmations

| Situation | Title | Body | Confirm |
|---|---|---|---|
| Revoke session | «پایان دادن به این نشست» | «این دستگاه از حساب شما خارج می‌شود.» | «پایان نشست» |
| Disable user | «غیرفعال کردن کاربر» | «این کاربر تا فعال‌سازی دوباره نمیتواند وارد شود.» | «غیرفعال کن» |
| Delete record | «حذف مورد» | «این کار قابل بازگشت نیست.» | «حذف» |
| Cancel booking | «لغو نوبت» | «با لغو، این زمان برای دیگران آزاد می‌شود.» | «لغو نوبت» |

Destructive confirm buttons use `danger`, never the default focus target, and the cancel action is always present.

### 17.5 Copy rules

1. Natural Persian, not translationese; no «لطفاً» in every sentence; no exclamation marks in errors.
2. Second person plural for UI instructions («انتخاب کنید»), consistent across screens.
3. No English words in copy except unavoidable technical values; «پیامک» not "SMS", «ایمیل» accepted as an established loanword.
4. Numbers in copy follow §4.3; a sentence never contains a raw Latin number.
5. No Lorem Ipsum, no placeholder brand, no "TODO" user-visible string, ever.
6. Dates in copy are Jalali; «امروز»/«فردا» only within ±1 day.
7. Buttons are verbs or verb phrases; labels are nouns; helper text is a full sentence with a full stop.

---

## 18. Identity

### 18.1 The constant

```ts
// SPEC — core/config/app-identity.ts
export const APP_IDENTITY = {
  displayName: 'کاربن',
  documentTitleSuffix: 'کاربن',
  supportLabel: 'پشتیبانی کاربن',
} as const;
```

- One source. No feature template contains the literal «کاربن»; tests assert that (§32.3 #16 of the plan).
- Title composition: `«{page} | کاربن»` for inner pages, and exactly «کاربن» for the public landing and the auth screens.
- `index.html`'s `<title>` is a static fallback (set in step 11/12), and the app sets the title from the constant through the router title strategy.
- The technical project names (`Store.Frontend`, `Store`, namespaces, bundle names) never appear in the UI. Logs and devtools are not UI.

### 18.2 Where it appears

| Surface | Wording |
|---|---|
| Browser title | «کاربن» / «{page} \| کاربن» |
| Auth login | heading «ورود به کاربن»; subtitle «برای مشاهدهٔ نوبت‌ها و مدیریت حساب وارد شوید.» |
| Auth register | heading «ساخت حساب در کاربن» |
| Public provider page | brand in app bar: «کاربن» |
| Public landing (`/`) | full-width standalone page (ADR-20) with sticky frosted header; brand «کاربن» in the header; page title exactly «کاربن» |
| Customer shell | app bar brand on root screens only; account sheet «حساب من در کاربن» |
| Provider shell | same brand, no separate product name |
| Admin shell | drawer header «کاربن»; the admin area is not a separate product |
| Payment result | app bar «کاربن»; body copy may say «پرداخت در کاربن» |
| Onboarding | «ارائه‌دهنده شدن در کاربن» |
| Empty/error/forbidden states | optional brand line only in first-use states; never in errors |
| Toasts/snackbars | no brand name (too noisy) |
| Emails/notifications (out of scope) | backend-owned |

### 18.3 Forbidden identity strings

`Store`, `store`, `Store.Frontend`, `Sneat`, any template demo name, any transliteration of «کاربن» in Latin letters as a brand, and any placeholder such as «نام برند». A screen that shows one is not accepted (§19).

---

## 19. Persian-only audit checklist

Use this list for every screen in Phase 5 and again in the Phase 6 gate. A screen is accepted only with every applicable item passing.

### 19.1 Copy and identity

| # | Check | Pass criteria |
|---|---|---|
| 1 | No Latin UI copy | no English label, heading, button, hint, placeholder, tooltip or menu item |
| 2 | No placeholder text | no Lorem Ipsum, `example@example.com`, `TODO`, demo string or template sentence |
| 3 | Brand | «کاربن» from the constant on every surface listed in §18.2; no `Store`/`store`/`Store.Frontend` |
| 4 | Backend messages | known English messages mapped; no raw English `message` visible anywhere |
| 5 | Tone and grammar | natural Persian, consistent second person, no machine-translated phrasing |
| 6 | No language control | no language switcher, no locale menu, no "EN" affordance |
| 7 | Validation copy | every validation and server error has a Persian message (§17.3) |

### 19.2 Numbers, dates and money

| # | Check | Pass criteria |
|---|---|---|
| 8 | Digits | every read-only number uses Persian digits; no Latin digit in display text |
| 9 | Inputs | Persian/Arabic/Latin digits accepted; submit payload contains Latin digits only |
| 10 | Dates | Jalali with Persian month names; no Gregorian `yyyy/MM/dd`; no bare Angular `date` pipe |
| 11 | Times | provider-local times shown verbatim, labelled «به وقت ارائه‌دهنده»; no zone shift |
| 12 | Money | amount + the record's own currency label; no ÷10; no assumed تومان; `null` currency shows no unit; no mixed-currency total (§16.4) |
| 13 | Units in copy | sentences name no currency unit; the unit exists only on the amount |

### 19.3 Layout and RTL

| # | Check | Pass criteria |
|---|---|---|
| 14 | Direction | RTL throughout; no mirrored layout container; `dir="ltr"` only on technical values |
| 15 | Logical properties | no `left`/`right`/`float` in the screen's CSS |
| 16 | Persian typography | IRAN Yekan at the scale's sizes/weights; line-height ≥ 1.7; no letter-spacing; no fixed Latin heights |
| 17 | Icon mirroring | directional icons mirror; non-directional do not (§15.3) |
| 18 | Truncation | no truncated amount, date, phone or code; full value reachable |

### 19.4 Interaction and accessibility

| # | Check | Pass criteria |
|---|---|---|
| 19 | Touch targets | every control ≥ 44×44 px, including icon-only buttons |
| 20 | Persian accessible names | every icon-only control has a Persian `aria-label`; images/icons decorative are hidden from AT |
| 21 | Focus | visible focus ring on every interactive element; no `outline: none` |
| 22 | States | loading (skeleton), empty, error+retry, forbidden where applicable; no blank screen |
| 23 | Errors | field errors tied with `aria-describedby`, announced politely, not colour-only |
| 24 | Overlays | sheet/dialog traps focus, closes on Escape/back, restores focus |
| 25 | Keyboard | every action usable without a pointer (where the device has a keyboard) |

### 19.5 Viewports and behaviour

| # | Check | Pass criteria |
|---|---|---|
| 26 | 320 px | no horizontal scroll, no clipped text/controls, content readable |
| 27 | 360/390/430 px | layout intact, no stretched lines, nav and app bar correct |
| 28 | Safe areas | insets respected on notched devices; sticky actions never overlap the home indicator |
| 29 | Back navigation | device/browser back returns to the previous screen; no dead end; no `location.href` |
| 30 | Contracts | routes, query params, payloads, permission strings and enum values unchanged by the re-skin |

---

## 20. Verification protocol

### 20.1 Per-screen protocol (every migrated or new screen)

1. **Build and tests:** `npx ng build` exit 0 and `npx ng test --watch=false` green before the screen is reviewed.
2. **Viewports:** 320, 360, 390 and 430 CSS px at device pixel ratio 2–3, portrait. Check: no horizontal overflow (`document.documentElement.scrollWidth <= clientWidth`), no clipped or overlapping text, nav/app bar fixed and correct, safe-area padding present.
3. **States:** force each state of §8 (and §11 for payment) with the network panel or a mocked response — skeleton, empty, error, forbidden, conflict, offline.
4. **Interaction:** every control reachable with the thumb; 44 px targets; keyboard opens without covering the edited field; sticky submit not overlapping the last field; sheet opens/closes with focus restored.
5. **Persian-only audit:** §19, all applicable items.
6. **Navigation:** browser back from a detail to its list, back from the area root to the previous area, and a hard refresh on a deep link (guard-restore path unchanged).
7. **RTL spot-check:** a phone number, an email, an amount and a date in one sentence render in the intended scripts and order.
8. **Zoom:** 200 % text zoom does not clip content or hide actions.

### 20.2 Visual checks that cannot be automated here

- Persian glyph shaping for IRAN Yekan/Estedad at 400/500/700 (no synthetic bold, no fallback face in use).
- Digit scripts in the same font: Persian amount next to a Latin reference code.
- Icon mirroring by eye against §15.3.
- Contrast of any new colour combination against §3.3 (4.5:1 text, 3:1 controls).
- Frosted bar fallback: with `backdrop-filter` disabled (or reduced transparency) both bars render solid `#FFFFFF` with the same hairline and no layout shift; with it enabled, text over a scrolled list is still charcoal-on-white.
- Surface depth: on the white page canvas a card is delimited by its hairline (never a tint or a shadow alone), white groups read as raised on the `#F2F2F7` grouped canvas without a visible shadow, hairlines stay inside the surface, and no radius exceeds §5.2 for its element class.
- Press feedback: buttons and rows give the `scale(.98)` / pressed-fill response on touch, and nothing moves when `prefers-reduced-motion: reduce` is on.

### 20.3 Gate for Phase 4 / Phase 6

- Phase 4 is done when tokens, base CSS, the primitives of §6 used by shells and the localization helpers exist, with `ng build` green and the 50-test baseline unbroken plus the new primitive/helper tests (§32.3 #15–#16 of the plan).
- Phase 6 re-runs this protocol across all areas and reports the actual results; a screen not visually checked is reported as not checked, never as passing.

---

## 21. What Phase 4 must not do

1. Change a route, guard, DTO, endpoint, query parameter, permission string or enum value.
2. Add a dependency (UI kit, icon pack, date library, i18n runtime, state library).
3. Add a dark theme, a language switcher, a density switch or a runtime theme API.
4. Restyle an unmigrated admin screen; only new/migrated screens consume the primitives.
5. Introduce a per-screen token, a colour literal or a template class.
6. Implement a booking/customer/provider page; Phase 4 builds only the foundation and the shells.
7. Touch the backend or its database.
8. Remove the template CSS before step 16's five conditions hold (§26.7 of the plan).

---

## Appendix A — Token reference

```css
/* SPEC — src/styles/tokens.css (Phase 4 target, not created by Phase 2) */
:root {
  /* palette — tier 1 */
  --app-charcoal-1000: #000000; --app-charcoal-900: #1C1C1E;
  --app-neutral-0: #FFFFFF; --app-neutral-25: #F5F5F7; --app-neutral-50: #F2F2F7;
  --app-neutral-100: #E5E5EA; --app-neutral-200: #D1D1D6; --app-neutral-300: #AEAEB2;
  --app-neutral-400: #86868B; --app-neutral-500: #6E6E73;
  --app-blue-600: #0066D6; --app-blue-700: #0055B3; --app-blue-50: #EAF2FE;
  --app-green-600: #1D7A3D; --app-green-700: #146B36; --app-green-50: #E8F5EC;
  --app-orange-600: #B25000; --app-orange-50: #FFF4E5;
  --app-red-600: #D70015; --app-red-700: #A50012; --app-red-50: #FDECEC;

  /* surfaces */
  --app-color-bg: var(--app-neutral-0);             /* pure-white page canvas #FFFFFF */
  --app-color-bg-grouped: var(--app-neutral-50);    /* grouped list/settings canvas #F2F2F7 only */
  --app-color-surface: var(--app-neutral-0);        /* white cards, rows, sheets */
  --app-color-surface-sunken: var(--app-neutral-25);/* inset wells, tracks, skeleton base */
  --app-color-surface-raised: var(--app-neutral-0);
  --app-color-fill-pressed: rgba(60, 60, 67, 0.08);
  --app-color-frost: rgba(255, 255, 255, 0.85);     /* app bar / bottom nav only (§5.8) */
  --app-color-frost-fallback: var(--app-neutral-0);
  --app-color-overlay: rgba(0, 0, 0, 0.32);

  /* text */
  --app-color-text: var(--app-charcoal-900);
  --app-color-text-muted: var(--app-neutral-500);
  --app-color-text-disabled: var(--app-neutral-300);
  --app-color-text-inverse: #FFFFFF;
  --app-color-text-link: var(--app-blue-600);

  /* borders */
  --app-color-border: rgba(60, 60, 67, 0.12);       /* decorative hairline */
  --app-color-border-control: var(--app-neutral-400); /* 3.62:1 on white, 3.25:1 on grouped canvas */
  --app-color-border-focus: var(--app-blue-600);

  /* brand */
  --app-color-primary: var(--app-charcoal-900);
  --app-color-primary-pressed: var(--app-charcoal-1000);
  --app-color-primary-soft: #EFEFF4;
  --app-color-primary-ink: var(--app-charcoal-900);

  /* accent */
  --app-color-accent: var(--app-blue-600);
  --app-color-accent-pressed: var(--app-blue-700);
  --app-color-accent-soft: var(--app-blue-50);
  --app-color-accent-ink: var(--app-blue-700);

  /* status */
  --app-color-success: var(--app-green-600);
  --app-color-success-soft: var(--app-green-50);
  --app-color-success-ink: var(--app-green-700);
  --app-color-warning: var(--app-orange-600);
  --app-color-warning-soft: var(--app-orange-50);
  --app-color-warning-ink: var(--app-orange-600);
  --app-color-danger: var(--app-red-600);
  --app-color-danger-soft: var(--app-red-50);
  --app-color-danger-ink: var(--app-red-700);
  --app-color-info: var(--app-blue-600);
  --app-color-info-soft: var(--app-blue-50);
  --app-color-info-ink: var(--app-blue-700);

  /* disabled */
  --app-color-disabled-bg: var(--app-neutral-100);
  --app-color-disabled-text: var(--app-neutral-300);

  /* typography */
  --app-font-primary: "IRAN Yekan", "Estedad", "Tahoma", sans-serif;
  --app-font-secondary: "Estedad", "IRAN Yekan", "Tahoma", sans-serif;
  --app-font-weight-regular: 400; --app-font-weight-medium: 500; --app-font-weight-bold: 700;
  --app-font-size-caption: 12px;  --app-line-height-caption: 1.8;
  --app-font-size-sm: 14px;       --app-line-height-sm: 1.75;
  --app-font-size-body: 16px;     --app-line-height-body: 1.75;
  --app-font-size-title-sm: 18px; --app-line-height-title-sm: 1.7;
  --app-font-size-title: 20px;    --app-line-height-title: 1.6;
  --app-font-size-headline: 24px; --app-line-height-headline: 1.5;
  --app-font-size-display: 28px;  --app-line-height-display: 1.4;

  /* space */
  --app-space-0: 0; --app-space-1: 4px; --app-space-2: 8px; --app-space-3: 12px;
  --app-space-4: 16px; --app-space-5: 20px; --app-space-6: 24px; --app-space-8: 32px;
  --app-space-10: 40px; --app-space-12: 48px;

  /* radius — controls 12–14, cards 16–20, sheets/dialogs 24 */
  --app-radius-sm: 8px; --app-radius-md: 12px; --app-radius-lg: 16px;
  --app-radius-xl: 20px; --app-radius-sheet: 24px; --app-radius-pill: 999px;

  /* elevation — light and diffused, neutral only */
  --app-elevation-0: none;
  --app-elevation-1: 0 1px 2px rgba(0,0,0,.05);
  --app-elevation-2: 0 6px 20px rgba(0,0,0,.07);
  --app-elevation-3: 0 -12px 36px rgba(0,0,0,.12);

  /* frosted bars (§5.8) — app bar and bottom nav only */
  --app-blur-bar: blur(18px);

  /* layering */
  --app-z-sticky: 10; --app-z-appbar: 100; --app-z-nav: 110; --app-z-backdrop: 200;
  --app-z-sheet: 210; --app-z-dialog: 220; --app-z-snackbar: 300;

  /* motion */
  --app-duration-press: 120ms; --app-duration-enter: 180ms; --app-duration-exit: 160ms;
  --app-easing-standard: cubic-bezier(.2, 0, 0, 1);
  --app-easing-emphasized: cubic-bezier(.2, 0, 0, 1.2);
  --app-press-scale: 0.98; --app-press-opacity: 0.9;

  /* interaction */
  --app-touch-min: 44px; --app-touch-comfortable: 48px;
  --app-focus-ring-width: 2px; --app-focus-ring-offset: 2px;

  /* insets */
  --app-safe-top: env(safe-area-inset-top, 0px);
  --app-safe-right: env(safe-area-inset-right, 0px);
  --app-safe-bottom: env(safe-area-inset-bottom, 0px);
  --app-safe-left: env(safe-area-inset-left, 0px);
}
```

All values above are checked against the contrast table in §3.3 before Phase 4 writes the file; a value that fails is corrected here first, never patched in a component.

## Appendix B — Primitive state matrix

| Primitive | default | hover | pressed | focus-visible | loading | disabled | invalid | empty |
|---|---|---|---|---|---|---|---|---|
| button | ✓ | desktop only | ✓ | ✓ | ✓ | ✓ | — | — |
| icon-button | ✓ | desktop only | ✓ | ✓ | ✓ | ✓ | — | — |
| text-field | ✓ | ✓ | — | ✓ | — | ✓ | ✓ | ✓ (placeholder is a Persian hint, never an example) |
| textarea | ✓ | — | — | ✓ | — | ✓ | ✓ | — |
| select | ✓ | ✓ | — | ✓ | — | ✓ | ✓ | ✓ |
| checkbox / toggle | ✓ | ✓ | ✓ | ✓ | — | ✓ | ✓ | — |
| list-item | ✓ | desktop only | ✓ | ✓ | skeleton row | ✓ | — | — |
| card | ✓ | — | — | — | skeleton card | — | — | — |
| badge | ✓ | — | — | — | — | — | — | — |
| chip | ✓ | — | ✓ | ✓ | — | ✓ | — | — |
| segmented | ✓ | — | ✓ | ✓ | — | ✓ | — | — |
| app-bar | ✓ | — | — | ✓ | — | — | — | — |
| bottom-nav | ✓ | — | ✓ | ✓ | — | — | — | hidden when no items |
| sheet | opening | — | — | trap | — | — | — | — |
| dialog | ✓ | — | — | trap | — | — | — | — |
| snackbar | ✓ | — | — | — | — | — | — | — |
| skeleton | shimmer | — | — | — | — | — | — | static under reduced motion |
| empty-state | first-use | — | — | ✓ | — | — | — | no-results |
| error-state | ✓ | — | — | ✓ | retrying | — | — | — |
| forbidden-state | ✓ | — | — | ✓ | — | — | — | — |

## Appendix C — Cross-references

| Topic | Source of truth |
|---|---|
| Money, numerals, fonts | plan §24.6e (resolved), §24.6c |
| Identity, Persian-only, RTL rules | plan §24.6b, §24.6d |
| Time-zone rules | plan §24.6a, §24.6 |
| Page-state behaviour per screen | plan §8 (this document), §26.7, §28.4 |
| Payment contract | plan §28.4 |
| Booking handoff | plan §28.5 |
| Provider probe and onboarding | plan §25.4a |
| Admin migration order and gates | plan §26.7 |
| Phase order and gates | plan §31.3a, §31.6 |
| Test obligations | plan §32.3, §32.4 |

**End of Phase 2 document. No source file, style, spec or configuration was created or modified by this phase.**
