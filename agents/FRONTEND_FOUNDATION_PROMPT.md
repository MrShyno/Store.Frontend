# Prompt — Restructure Existing Angular App and Establish the Mobile Design System

You are working on an **existing Angular application**, not a new frontend project.

The current application was originally built as an admin panel. Several important capabilities are already implemented and working:

- Login.
- Access-token and refresh-token handling.
- Permission/access management.
- User management.

The application now needs to evolve into the mobile-first frontend for the existing booking platform. The current capabilities must be preserved and integrated into a better feature-oriented structure. Do not rewrite working functionality just to create a cleaner architecture.

The primary target is smartphones. **Do not create or optimize desktop-specific layouts.**

## Mandatory Skill

Read and follow:

`agents/skills/mobile-first-angular-booking-frontend/SKILL.md`

Also read the backend guide:

`agents/BOOKING_BACKEND_GUIDE.md`

Verify important details against the actual backend source and API contracts. The backend implementation is the source of truth.

---

# Overall Goal and Execution Order

Work in sequential phases. Do not skip the audit and foundation phases and do not start implementing all product screens immediately.

The required order is:

1. Audit the current Angular application and understand the backend.
2. Produce a frontend restructuring and migration plan.
3. Design the mobile design system.
4. Implement the design system and shared mobile foundation.
5. Restructure the Angular application incrementally while preserving existing features.
6. Validate the foundation and existing login/admin functionality.
7. Only then continue with product features such as public booking, customer, provider, notifications, and messaging.

Create and maintain these documents:

- `agents/FRONTEND_IMPLEMENTATION_PLAN.md`
- `agents/FRONTEND_DESIGN_SYSTEM.md`

Do not modify backend source code or database schema.

---

# Phase 0 — Safety Baseline and Repository Audit

Before changing code:

1. Inspect `package.json`, Angular and TypeScript versions, scripts, and dependencies.
2. Map the existing routes, modules/standalone components, layouts, services, API clients, interceptors, guards, state management, forms, styles, and tests.
3. Identify the current login flow and prove how access and refresh tokens are handled.
4. Identify permission resolution, permission guards/directives, role handling, and user-management workflows.
5. Identify the existing admin screens and APIs that must remain available.
6. Inspect current design tokens, typography, icon set, UI library, localization, and RTL/LTR support.
7. Read `agents/BOOKING_BACKEND_GUIDE.md` and inspect the actual backend endpoints, DTOs, permissions, and business rules needed by the frontend.
8. Identify the exact current test/build/lint commands.

Before refactoring, run the existing build and relevant tests. If tests for login, refresh, permissions, or user management are missing, add focused characterization/regression tests before altering those areas, using the existing test tools.

Create an audit section in `agents/FRONTEND_IMPLEMENTATION_PLAN.md` containing:

- Current structure.
- Existing capabilities that work and must be preserved.
- Current technical conventions and dependencies.
- Existing design system/UI components, if any.
- Existing backend feature/API map.
- Technical debt and architectural problems found.
- Risks and migration constraints.

Do not assume the current app should be discarded. Do not replace authentication, refresh-token handling, permission management, or user management.

# Phase 1 — Target Frontend Architecture and Migration Plan

Based on the audit, propose a practical target architecture for this specific repository.

The plan should cover:

- Feature-oriented organization.
- Core responsibilities such as auth integration, guards, interceptors, API configuration, and current-user context.
- Shared UI primitives versus feature-specific components.
- Public, customer, provider, and admin application areas, only where supported by the product and backend.
- Lazy-loading and route organization using the existing Angular conventions.
- API client and DTO organization.
- State management approach, reusing the current solution where suitable.
- Form and validation conventions.
- Localization, RTL/LTR, date/time, and currency formatting.
- Testing strategy.
- How current admin/user-management screens will be migrated without losing functionality.

You may use a feature-oriented structure similar to the following, but adapt it to the actual Angular version and repository instead of copying it blindly:

```text
src/app/
  core/
    auth/
    guards/
    interceptors/
    api/
    permissions/
    current-user/
  layouts/
    public-layout/
    customer-layout/
    provider-layout/
    admin-layout/
  shared/
    ui/
    forms/
    utilities/
  features/
    public-booking/
    customer/
    provider/
    admin/
      users/
      permissions/
      platform-fee/
```

The final target structure must be justified by the existing project. Avoid unnecessary layers, generic frameworks, and dumping feature code into `shared` or `core`.

Write the final proposal into `agents/FRONTEND_IMPLEMENTATION_PLAN.md` before implementing structural changes.

# Phase 2 — Plan the Mobile Design System

This phase is a priority. Do not jump to Booking or dashboard screens before defining the visual foundation.

Inspect the existing UI and decide whether to keep, adapt, or replace its visual conventions. Do not introduce a UI library without a clear reason.

Create a clear design-system plan covering:

## A. Visual direction

Define the visual style appropriate for a modern appointment-booking product. Keep it clean, calm, consistent, trustworthy, and easy to use on a phone. Avoid decorative complexity and excessive gradients, shadows, or colors.

Do not invent a brand identity that conflicts with existing logos/assets. If the repository has no established brand system, propose a restrained initial palette and document it.

## B. Design tokens

Define semantic tokens for:

- Primary and secondary brand colors.
- Background and surface colors.
- Primary, secondary, muted, inverse, and disabled text.
- Border and divider colors.
- Success, warning, danger, and information states.
- Typography family, scale, weight, and line height.
- Spacing scale.
- Border radii.
- Shadows/elevation.
- Icon sizes.
- Touch-target sizes.
- Component heights.
- Z-index/layering.
- Motion durations and easing.
- Mobile safe-area handling.

Use semantic tokens rather than scattering raw color/spacing values across components.

If the project supports Persian or another RTL language, preserve the existing direction and typography approach. Do not break localization. Prefer logical CSS properties such as `margin-inline-start` and `padding-inline-end` where relevant.

## C. Component inventory

Plan and implement reusable mobile UI primitives appropriate to the product:

- Button and icon button.
- Text field, textarea, select, and form field wrapper.
- Checkbox, radio, and switch.
- Badge/status chip.
- Card and list item.
- Mobile app bar/top bar.
- Bottom navigation where appropriate.
- Dialog and bottom sheet.
- Snackbar/toast and inline alert.
- Loading spinner and skeleton.
- Empty state and error state.
- Confirmation prompt.
- Tabs/segmented control where useful.
- Pagination or load-more pattern.

For each reusable component, define variants, sizes, disabled/loading/error states, accessibility behavior, and a clear API. Do not create one-off components unnecessarily.

## D. Common mobile patterns

Define reusable patterns for:

- Page headers and content sections.
- Forms and validation feedback.
- Filter panels suitable for phones.
- Status summaries.
- Booking cards and appointment details.
- Empty/loading/error screens.
- Destructive action confirmation.
- Payment status/result presentation.
- List/detail navigation.

Do not implement all feature-specific screens in this phase. Create the reusable foundations first.

## E. Mobile-only behavior

Validate at 320, 360, 390, and 430 CSS pixels. Focus on:

- Single-column layout.
- Thumb-reachable primary actions.
- Minimum approximately 44px touch targets.
- Bottom sheets instead of desktop popovers where appropriate.
- Keyboard-safe forms.
- Safe-area insets.
- No accidental horizontal scrolling.
- No desktop sidebar or wide dashboard layout.

## F. Design-system documentation

Document:

- Design principles.
- Token names and values.
- Typography and spacing scales.
- Component inventory and variants.
- Interaction states.
- Accessibility rules.
- RTL/LTR conventions.
- Mobile layout rules.
- Examples of correct component usage.

Save this to `agents/FRONTEND_DESIGN_SYSTEM.md`.

# Phase 3 — Implement the Design System and Shared Foundation

After writing the plan and design-system specification, implement the foundation in the actual Angular project.

Required work:

1. Add semantic design tokens using the project's existing styling technology.
2. Establish typography, spacing, color, radius, elevation, icon, and layering conventions.
3. Implement the agreed shared UI primitives.
4. Implement shared form-field and validation presentation patterns.
5. Establish mobile page/container conventions and safe-area behavior.
6. Establish loading, empty, error, and confirmation patterns.
7. Establish the appropriate mobile shell/navigation primitives.
8. Create a small internal design-system showcase route/page or component gallery if this can be done without unnecessary dependencies.
9. Ensure components are accessible and keyboard-usable as well as touch-usable.

Do not start all customer/provider/admin feature screens yet. The purpose of this phase is to produce a stable, reusable visual and structural foundation.

# Phase 4 — Restructure the Existing Angular App Safely

Apply the target architecture incrementally.

- Move existing auth-related code into the appropriate core structure only if beneficial and safe.
- Keep login, token refresh, interceptors, guards, and current-user loading working.
- Preserve role/permission behavior.
- Preserve user-management screens and their existing backend integration under the admin area.
- Preserve existing routes or provide safe redirects if route paths need to change.
- Use lazy-loaded feature routes when consistent with the Angular version and project conventions.
- Do not change backend endpoint contracts.
- Avoid a big-bang rewrite.

After each migration step, run the relevant tests and build. If the refactor risks existing behavior, stop and fix the regression before continuing.

# Phase 5 — Foundation Acceptance Gate

Before moving on to product features, verify all of the following:

- Angular build succeeds.
- Existing login still works.
- Refresh-token flow still works.
- Authenticated API requests still include the expected credentials/token.
- Expired-token handling still works as before.
- Permission-based route and UI behavior is preserved.
- User management still works.
- Existing admin functionality remains reachable.
- Mobile design-system showcase is usable at 320, 360, 390, and 430 CSS pixels.
- No unintended horizontal overflow.
- Shared controls have loading, disabled, validation, and error states where appropriate.
- No desktop-specific layout work was introduced.

Add or update regression tests where needed. Report exact test results.

Do not proceed to feature implementation until this acceptance gate passes, unless a specific issue is documented as an existing baseline failure and cannot reasonably be resolved within the foundation task.

# Phase 6 — Product Feature Implementation Order

Only after the foundation is stable, proceed with the product in small, independently testable features.

Recommended order:

1. Public provider profile and service browsing.
2. Public booking flow and backend-driven availability.
3. ZarinPal redirect and authoritative payment-result page.
4. Customer booking list, details, cancellation, and rescheduling.
5. Provider profile and service management.
6. Provider working schedule and exceptions.
7. Provider booking management.
8. Notifications.
9. Conversations and messaging.
10. Attachments.
11. Admin platform-fee management and remaining admin functions.

Adjust this order only when actual backend dependencies require it. Do not fabricate missing APIs or behaviors.

---

# Non-Negotiable Constraints

- Frontend work only. Do not change backend code, database schema, or migrations.
- Preserve the working login and refresh-token implementation.
- Preserve permission/access management.
- Preserve existing user management.
- Do not rewrite functioning features without a demonstrated need and regression coverage.
- Do not upgrade Angular or replace core libraries unnecessarily.
- Do not invent backend endpoints, fields, permission names, or business rules.
- Do not use fabricated success responses as production fallbacks.
- Do not implement desktop-specific layouts or optimize desktop screens.
- Do not duplicate backend business rules.
- Backend availability and payment status are authoritative.
- Do not treat browser callback parameters as proof of payment success.

# Final Deliverables for the Foundation Task

At the end of the foundation work, provide:

1. `agents/FRONTEND_IMPLEMENTATION_PLAN.md` — current-state audit, target architecture, and migration sequence.
2. `agents/FRONTEND_DESIGN_SYSTEM.md` — visual system, tokens, components, states, and mobile usage rules.
3. Implemented design tokens and reusable mobile UI primitives.
4. Updated Angular structure with existing authentication and admin features preserved.
5. A design-system showcase or equivalent validation surface, if appropriate.
6. Build, lint, unit, and relevant integration test results.
7. Explicit list of preserved existing functionality.
8. Any unresolved frontend/backend integration gaps.

Do not claim completion based only on documentation. The design system and foundation must exist in the Angular codebase and be validated.
