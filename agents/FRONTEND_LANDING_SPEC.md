# Karbon Public Landing Page Spec — Slice 8.1 / ADR-20

Status: implemented and redesigned (2026-12-19). Route: `/` (lazy-loaded).
Source: `src/app/features/landing/`.

This document records the landing architecture, editorial visual direction,
content plan, responsive exception, tokens, motion rules, route wiring and
acceptance criteria. It is the source of truth for the `/` landing page; the
design system and implementation plan cross-reference it.

## 1. Architecture

- **Route:** `{ path: '', pathMatch: 'full', loadComponent: () => import('./features/landing/landing').then(m => m.LandingPage) }`.
  No route `title`: `AppTitleStrategy` yields exactly «کاربن» from
  `APP_IDENTITY.displayName`. The wildcard route stays last.
- **Lazy boundary:** landing TypeScript and CSS are emitted as a lazy chunk and
  never inflate the initial bundle (verified in `ng build` output).
- **Standalone shell, zero leakage:** `/` does not compose `app-shell-frame`.
  All landing styling and `--landing-*` custom properties are scoped inside
  `features/landing/` (tokens on the `LandingPage` host). No rule touches
  `/p/**`, `/customer/**`, `/provider/**`, `/dashboard/**` or `/auth/**`.
- **Component split (one stylesheet each, every file under the 4 kB style
  budget):**
  - `landing` — tokens, frosted header, main composition, reveal/parallax.
  - `landing-hero` — editorial hero copy, CTAs, entrance motion.
  - `landing-device` — realistic iOS device frame (`role="img"`).
  - `landing-experience` — unified demo + customer-experience band.
  - `booking-mockup` — interactive local-signal mockup.
  - `landing-features` — how-it-works strip + capability list.
  - `landing-faq` — FAQ section (sticky intro + accordion).
  - `landing-cta` — dark carbon closing band.
  - `landing-footer` — minimal footer.
  - `landing-data`, `landing.models` — sample data and shared link models.
- **Config:** `APP_SETTINGS.demoProviderSlug = 'karbon-demo'` in
  `core/config/app-settings.ts`. Verified live against the dev database
  (`GET /api/v1/public/service-providers/karbon-demo` → 200). `LandingPage`
  accepts a `demoProviderSlug` input (default from `APP_SETTINGS`) for tests;
  `null`/blank falls back to `#customer-experience`.
- **Brand:** always interpolated from `APP_IDENTITY.displayName`; no hardcoded
  brand string in feature files. Page `<title>` is exactly «کاربن».
- **No backend or schema changes and no new npm dependencies.**
- **Style budget:** `angular.json` is back to the original
  `anyComponentStyle` budget `4 kB` warning / `8 kB` error. Every landing
  stylesheet compiles under it.

## 2. ADR-20 — Controlled responsive exception

The `/` landing page is the **only** full-width desktop+mobile screen in the app:
full-bleed section backgrounds with a centered `max-width: 1200px` container
(16 px inline padding, 12 px at `≤ 360 px`, 32 px at desktop).

Every app screen — `/p/**`, `/customer/**`, `/provider/**`, `/dashboard/**`,
`/auth/**` — stays strictly inside the `480px` mobile column owned by
`app-shell-frame` / `PublicLayout` / `AuthLayout` (design system §7.2). The
exception is route-scoped; it introduces no desktop layout for the app areas.

## 3. Editorial 5-section architecture (header + 5 sections + footer)

The earlier 9-section SaaS layout was replaced by an editorial Apple/Linear
direction: spacious full-bleed surface rhythm (`#FFFFFF` → `#F5F5F7` →
`#FFFFFF` → `#F5F5F7` → white with a `#111113` closing band → white footer),
typography-led hierarchy and `0.5–1px` hairlines instead of boxed cards.

| Part | Surface | Required heading / key copy | Notes |
|---|---|---|---|
| 0 | Header | «کاربن» wordmark; desktop anchors «تجربهٔ رزرو» → `#demo-experience`, «امکانات» → `#features`, «سؤالات متداول» → `#faq`; «ورود» + «شروع کن» for guests, «رفتن به حساب من» → `/customer/bookings` when signed in | 60 px sticky frosted header `rgba(255,255,255,0.80)` + `blur(18px)`, solid white fallback and `prefers-reduced-transparency` fallback. No eager guest probe. |
| 1 | Editorial Hero | `<h1>` «نوبت‌هات رو بسپار به کاربن، با خیال راحت به کارت برس.»; primary CTA «صفحه نوبت‌دهی خودت رو بساز» (provider: «رفتن به پنل ارائه‌دهنده»); ghost CTA «دیدن نمونهٔ زنده» | White canvas, asymmetric 2-column grid (`1.08fr / 0.92fr`), `Estedad 700` 52 px desktop / 31 px mobile, padding-block 80–104 px desktop. Inline-end: realistic iOS device frame showing a provider page (white cards on `#F2F2F7`, Jalali date chip, time chips, carbon «ادامه»). **No eyebrow badge, no floating cards, no glow.** |
| 2 | Unified Demo & Customer Experience (`#demo-experience`) | «کاربن رو از نگاه مشتری ببین»; 3-step walkthrough «خدمت رو انتخاب کن» / «روز رو بردار» / «ساعت خالی رو بزن»; inline CTA «باز کردن صفحهٔ نمونهٔ واقعی» + isolated `dir="ltr"` path pill `/p/karbon-demo` | Full-bleed `#F5F5F7` band, 2 columns desktop: steps inline-start, interactive mockup inline-end (white grouped cards on `#F2F2F7`, iOS blue selection, local Signals only, zero HTTP). Caption «پیش‌نمایش نمونه — رزرو واقعی ثبت نمی‌شه». When the slug is unset the CTA falls back to `#customer-experience` (anchor kept inside this section). |
| 3 | How It Works + Capabilities (`#features`) | «از ثبت‌نام تا اولین نوبت، سه قدم»: «۱. نشانی اختصاصی‌ت رو بساز»، «۲. سرویس‌ها و برنامهٔ کاریت رو بچین»، «۳. لینکت رو با مشتری‌ها به اشتراک بذار»; «امکاناتی که کار روزانه‌ت رو راحت می‌کنه» with six real features | White canvas. Top: 3-column horizontal hairline strip (thin vertical hairlines desktop, thin bottom hairlines mobile; no cards, no giant background numerals). Bottom: asymmetric 2-column editorial rows with hairline separators and understated `app-icon` strokes (no icon circles). |
| 4 | Editorial FAQ (`#faq`) | «سؤالات متداول» + short subtitle | Full-bleed `#F5F5F7` band. Desktop 2-column split: sticky intro (~35%) inline-start, borderless hairline-separated accordion (~65%) inline-end, no outer box. 5 honest Q&As, `grid-template-rows` animation, rotating chevron, `aria-expanded`/`aria-controls`, `inert`, Arrow/Home/End keys. |
| 5 | Dark Carbon Closing Band + Footer | «اولین قدم برای نوبت‌دهی مرتب‌تر رو بردار.» + «تو روی کارت تمرکز کن، کاربن نوبت‌ها رو مرتب می‌کنه.»; Footer: «کاربن», «ورود», «ساخت حساب», «صفحهٔ نمونه», «امکانات», «سؤالات متداول», Jalali copyright | Rounded `28px` `#111113` band inside the 1200 px container, white `Estedad` heading, `#A1A1A6` secondary text, pure white primary CTA + translucent dark secondary («ورود به حساب» / signed in «رفتن به حساب من»). Footer on white with a thin top hairline. No fake contact or social links. |

## 4. Visual system

### 4.1 Palette (tier-2 landing tokens, `:host` scope, aliasing `--app-*`)

| Token | Value | Use |
|---|---|---|
| `--landing-canvas` | `var(--app-neutral-0)` `#FFFFFF` | hero, features, closing section, footer, mockup cards |
| `--landing-band` | `var(--app-neutral-25)` `#F5F5F7` | experience and FAQ full-bleed bands |
| `--landing-sunken` | `var(--app-neutral-50)` `#F2F2F7` | device frame screen and mockup surface |
| `--landing-carbon` / `--landing-ink` | `var(--app-charcoal-900)` `#111113` | headings, primary CTAs, closing band |
| `--landing-ink-muted` | `var(--app-neutral-500)` `#6E6E73` | body copy (AA on white and `#F5F5F7`) |
| `--landing-on-dark` | `var(--app-neutral-0)` `#FFFFFF` | text/CTA on carbon |
| `--landing-on-dark-muted` | `#A1A1A6` | secondary text on carbon |
| `--landing-blue` / `--landing-blue-ink` | `var(--app-blue-600)` `#0071E3` / `var(--app-blue-700)` `#0062C4` | active states, links, selection inside the mockup, focus rings |
| `--landing-blue-soft` | `var(--app-blue-50)` `#E9F2FE` | selected service / date tint |
| `--landing-border` | `rgba(17, 17, 19, 0.08)` | hairline dividers |
| `--landing-header-frost` | `rgba(255, 255, 255, 0.80)` | sticky header + `blur(18px)` |

No yellow, cream, beige, caramel or amber; no radial glows; no floating
decorative cards; no boxed Before/After cards; no 3×2 icon-circle grid; no
eyebrow pill.

### 4.2 Typography, icons and language

- Self-hosted fonts only: **Estedad** (`--app-font-secondary`, 500/700) for
  display, hero, section headings and numerals; **IRAN Yekan**
  (`--app-font-primary`, 400/500/700, `en-num`) for body, buttons and mockup
  controls. No external font or CDN requests.
- 100 % Persian RTL with logical CSS properties only (`margin-inline`,
  `padding-inline`, `inset-inline-*`, `border-inline-*`; zero `left`/`right`/
  `float`). Proper ZWNJ throughout.
- Zero English UI copy, zero Lorem Ipsum, zero emojis as UI graphics; outline
  `app-icon` SVGs only.
- Tone: warm conversational «تو», tight and grounded, never salesy; never
  claims unimplemented features (no SMS/email reminders, no full online
  checkout, no fake stats, testimonials or contact/social links).

### 4.3 Responsive rules

- Mobile (320/360/390/430 px): single-column layout, inline padding 16 px
  (12 px at `≤ 360 px`), ≥ 44×44 px touch targets, full-width primary CTA;
  desktop nav, parallax and extra columns hidden.
- Desktop (1024/1280/1440 px): centered `max-width: 1200px` container, 2-column
  Hero, Experience and FAQ split, 3-column steps strip, 2-column capability
  list. Desktop breakpoint is `960px`.

## 5. Motion and parallax

- **Compositor-only:** animated properties are `transform` and `opacity` only
  (plus `grid-template-rows` for the FAQ and `transform` chevron rotation).
  No layout reads or style writes inside scroll handlers other than the single
  `--landing-parallax` custom property write.
- **Hero entrance:** staggered `translate3d(0, 14px, 0)` + opacity,
  `700ms cubic-bezier(0.22, 1, 0.36, 1)`.
- **Parallax:** one `{ passive: true }` scroll listener throttled with
  `requestAnimationFrame`, active while the Hero intersects the viewport. It
  writes `--landing-parallax` on `.landing-hero` (`0–22px` on desktop); only
  the hero device frame consumes it via `translate3d`. On `< 768px` the shift
  is `0` and the transform is disabled. Listener, pending rAF and observer are
  torn down in `DestroyRef.onDestroy`.
- **Scroll reveal:** one `IntersectionObserver` (`threshold: 0.15`) adds
  `is-visible` and immediately `unobserve`s each revealed target. Reveal is a
  gentle opacity + `10px` lift, never bouncy. If `IntersectionObserver` is
  unavailable, all content is revealed immediately. `scrollIntoView` is
  feature-guarded.
- **Reduced motion:** `prefers-reduced-motion: reduce` skips observers and
  parallax, shows all content at `opacity: 1; transform: none`, and disables
  entrance/reveal/FAQ/mockup/button transitions.
- Anchor scrolling honors `scroll-margin-top: calc(header height + 16px)`
  (60 px header, `#faq`, `#features`, `#demo-experience` and
  `#customer-experience`).

## 6. Route wiring and security

| Control | Guest | Signed-in customer-only | Signed-in provider |
|---|---|---|---|
| Primary CTA | `/auth/register?returnUrl=/provider/onboarding` — «صفحه نوبت‌دهی خودت رو بساز» | `/provider/onboarding` — same label | `/provider/bookings` — «رفتن به پنل ارائه‌دهنده» |
| Header login | «ورود» → `/auth/login` | — | — |
| Header start | «شروع کن» → `/auth/register?returnUrl=/provider/onboarding` | — | — |
| Header account | — | «رفتن به حساب من» → `/customer/bookings` | «رفتن به حساب من» → `/customer/bookings` |
| Closing secondary | «ورود به حساب» → `/auth/login` | «رفتن به حساب من» → `/customer/bookings` | «رفتن به حساب من» → `/customer/bookings` |

- `sanitizeReturnUrl('/provider/onboarding')` is allowlisted (`/provider/` area)
  and covered by `area-entry.guard.spec.ts`.
- Demo CTAs: `/p/karbon-demo` via `APP_SETTINGS.demoProviderSlug`; when the
  slug is `null`/blank the link falls back to `#customer-experience` (smooth
  scroll, respects reduced motion).
- Footer/auth links: «ورود» → `/auth/login`, «ساخت حساب» → `/auth/register`.
- Anchor links: `#demo-experience` (with `#customer-experience` anchor inside),
  `#features`, `#faq`.
- **Session handling:** guests trigger zero API requests (the provider probe
  runs only for a signed-in user whose state is `unknown`). Signed-in state is
  read from `AuthenticateService.currentUser$`; provider state from
  `AreaAccessService.providerProfileState` / `ensureLoaded()`.
- **`/payment/result` decision:** keep the page strictly anonymous. A silent
  session restore is not clean today: `authenticateInterceptor` refreshes a
  `401` and, when refresh fails, calls `authService.logout()` and
  `router.navigate(['/auth/login'])`, so a guest would see 401 console noise
  and could be redirected away from the result page. The trade-off is that
  after a hard reload on `/payment/result` with a valid cookie but no in-memory
  user, «نوبت‌های من» stays hidden until the visitor navigates into a guarded
  area. Revisit only if the interceptor gains a truly silent restore path.

## 7. Acceptance criteria

- [x] `/` is lazy-loaded, standalone, not wrapped in `app-shell-frame`, and
      has no route `title` (document title «کاربن»).
- [x] All landing styles/tokens scoped in `features/landing/`; app screens
      remain in the 480 px mobile column.
- [x] 5 editorial sections + minimal header + footer with the required Persian
      copy and `APP_IDENTITY.displayName`; zero English UI copy, zero emojis,
      zero unimplemented feature claims.
- [x] No yellow/cream/amber/glow/floating-card/eyebrow-badge/icon-circle/
      boxed-comparison tropes remain.
- [x] Every landing component stylesheet compiles under the restored
      `4 kB` warning / `8 kB` error budget.
- [x] Mobile 320/360/390/430 px: zero horizontal overflow, 16/12 px padding,
      ≥ 44 px targets, full-width primary CTA.
- [x] Desktop 1024/1280/1440 px: `1200px` container, real 2/3-column layouts.
- [x] Self-hosted Estedad + IRAN Yekan load with zero 404s; zero console
      errors and zero guest 401s.
- [x] Interactive mockup updates service/date/time summary locally with zero
      HTTP calls; FAQ toggles with accessible attributes and keyboard support.
- [x] Motion is compositor-only; parallax/reveal work and are torn down on
      destroy; `prefers-reduced-motion: reduce` shows all content immediately.
- [x] `tsc` (app + spec, `--noUnusedLocals`) exit 0; all Vitest specs pass;
      `ng build` exit 0 with 0 warnings and a lazy landing chunk.
- [x] `NotFound` primary link is «بازگشت به صفحهٔ اصلی» → `/`.
- [x] `payment/result` trade-off documented above.
- [x] Design system synced (customer bottom nav = 3 tabs + account sheet
      trigger; ADR-20 responsive exception documented).
