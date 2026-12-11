---
name: ios-modern-persian-ui-craft
version: 1.0
description: Visual design craft, Apple HIG / modern iOS aesthetic, surface hierarchy, micro-interactions, and Persian UI polish for mobile-first Angular apps.
---

# Modern iOS-Inspired Persian Mobile UI Craft Skill

## 1. Visual North Star
Design must feel like a flagship native iOS 18+ app (Apple Calendar, Wallet, Health, modern boutique booking apps) adapted natively to Persian RTL—NOT a Bootstrap template, NOT a Material wireframe, and NOT flat gray boxes.

Core visual traits:
- **Airy white & cool-light layering:** Clean `#F5F5F7` / `#F2F2F7` grouped canvas with crisp pure `#FFFFFF` cards and sheets. Separation comes from surface contrast, whisper-soft ambient shadows, and hairline borders (`0.5px`–`1px` `rgba(0, 0, 0, 0.05)`), NEVER heavy gray boxes.
- **High-contrast Carbon ink:** Deep obsidian text (`#111113`), refined Apple secondary gray (`#6E6E73`), tertiary (`#8E8E93`), and crisp Carbon primary buttons (`#111113` fill with pure `#FFFFFF` text and subtle inner highlight) paired with iOS Accent Blue (`#0071E3`) for active navigation, links, and focus accents.
- **Tactile controls (no wireframe inputs):**
  - Text fields, textareas, and selects use a **soft filled surface** (`#F2F2F7` / `#EFEFF4`) with `14px` radius, `50px` height, and **no heavy default border** (only a `1px solid transparent` resting edge that transitions smoothly to pure `#FFFFFF` surface + crisp `#111113` or `#0071E3` focus ring on focus, and soft red tint + crisp danger edge on invalid).
  - Primary buttons use `50px` height (`44px` for `sm`), `14px` radius (or full pill `999px` for compact CTAs), subtle specular depth (`box-shadow: 0 2px 8px rgba(17, 17, 19, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.12)`), and springy `:active` press (`scale(0.97)`).
  - Secondary buttons use soft tinted fills (`#F2F2F7` fill, `#111113` bold text, no ugly gray outline).
  - Toggle switches look authentically iOS: `51×31px` pill track (`#E5E5EA` off, `#34C759` Apple green or `#111113` carbon on), zero dark border around the track, pure `#FFFFFF` `27px` circular thumb with realistic shadow (`0 3px 8px rgba(0, 0, 0, 0.15), 0 1px 1px rgba(0, 0, 0, 0.06)`).
  - Segmented controls look authentically iOS: `#EFEFF4` outer pill/rounded track (`padding: 3px`, `radius: 12px`) with an elevated pure `#FFFFFF` active segment (`box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.04)`).
- **Real frosted glass chrome:** `app-app-bar` and `app-bottom-nav` use `background: rgba(255, 255, 255, 0.78); backdrop-filter: saturate(180%) blur(20px); -webkit-backdrop-filter: saturate(180%) blur(20px);` with a `0.5px` bottom/top hairline (`rgba(0, 0, 0, 0.08)`). Bottom nav uses clean icon+label spacing with a subtle active pill or crisp dark/blue active tint.
- **Elevated sheets & dialogs:** `app-sheet` uses pure `#FFFFFF`, `28px` top corners, realistic `36×5px` `#D1D1D6` grab handle, smooth cubic-bezier spring entrance (`cubic-bezier(0.32, 0.72, 0, 1)`), and soft dimmed backdrop (`rgba(0, 0, 0, 0.36)` + subtle `blur(4px)`).

## 2. Crisp SF-Symbols-Style SVG Icons (Zero External Dependencies)
Do NOT rely on broken or chunky icon fonts (such as Boxicons) for new UI primitives and shells.
- Build a lightweight `app-icon` component (`shared/ui/icon/`) using crisp inline SVGs (`viewBox="0 0 24 24"`, `fill="none"`, `stroke="currentColor"`, `stroke-width="1.75"`, `stroke-linecap="round"`, `stroke-linejoin="round"`).
- Keep icons visually balanced, refined, and uniform in weight, mirroring directional icons cleanly in RTL.

## 3. Persian Typography Rhythm & Proportions
- Self-hosted `IRAN Yekan` (`en-num`, 400/500/700) must ACTUALLY render—never allow legacy unlayered CSS to override `font-family` on new shells or pages.
- **Control vs. Prose line-height:**
  - Inside buttons, badges, chips, tabs, nav items, and single-line titles: use tight `line-height: 1.25`–`1.35` so controls feel crisp and vertically centered, NOT bloated.
  - Inside body paragraphs and descriptions: use `line-height: 1.65`–`1.75`.
- Create clear typographic hierarchy: bold `24px`–`28px` screen titles (`font-weight: 700`, `#111113`), compact `13px` uppercase-free section headers (`#6E6E73`, `font-weight: 500`, indented `16px` above grouped white cards just like iOS Settings), crisp `15px`–`16px` row titles, and `13px` muted subtitles.

## 4. Card, List & Spacing Polish
- Grouped lists sit inside a pure white `#FFFFFF` `16px`–`20px` rounded card on `#F2F2F7` canvas, with `0.5px` inset separators starting after the leading icon/avatar (`margin-inline-start: 56px` when leading icon exists, `16px` otherwise).
- Badges and status pills use soft pastel tints (`rgba` or tuned soft fills) with refined saturated ink text, `999px` pill radius, compact `4px 10px` padding, `12px` medium text, and an optional `6px` status dot or `14px` crisp icon.
- Avoid cramped edges or sterile huge gaps: consistent `16px` screen horizontal padding, `20px`–`24px` between distinct sections, `16px` card internal padding.

## 5. Showcase Must Prove Real-App Polish
The design-system showcase must not look like an unstyled HTML test form. Present:
- Realistic mobile app composition (iOS-style large header + grouped sections + a realistic sample **«کاربن»** booking card with service name, Jalali date/time, provider avatar, status badge, formatted Toman amount, and sticky action button) so real visual quality is immediately verifiable at 390 px.