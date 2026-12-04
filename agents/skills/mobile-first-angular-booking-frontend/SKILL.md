---
name: mobile-first-angular-booking-frontend
version: 2.0
description: Inspect, restructure, and extend an existing Angular application into a smartphone-first booking platform while preserving working authentication, token refresh, authorization, and user management.
---

# Mobile-First Angular Booking Frontend Skill

## 1. Mission

Turn the existing Angular application into the frontend for a service-provider booking platform. The repository is **not a blank project**: it already contains a working login flow, refresh-token handling, access/permission management, and user-management functionality. These are valuable existing capabilities and must be preserved.

The product is designed primarily for smartphone users. Build one coherent mobile experience. Desktop-specific layouts, desktop dashboards, wide-screen optimization, and desktop-only navigation are out of scope.

Work in this order:

1. Inspect the existing Angular application and verify the backend contracts.
2. Document the current frontend and backend understanding.
3. Design the target frontend architecture and migration plan.
4. Establish the mobile design system and shared application foundation.
5. Validate that existing authentication, permissions, and user management still work.
6. Implement product features incrementally, one feature at a time.

Do not skip the foundation and jump directly into feature screens.

## 2. Preserve Existing Working Functionality

Before refactoring, identify and understand:

- Login and logout.
- Access-token storage and attachment to requests.
- Refresh-token flow, rotation, expiry, and concurrent refresh behavior if implemented.
- HTTP interceptors.
- Authentication state and current-user loading.
- Route guards.
- Permission/role resolution and permission-based UI behavior.
- User-management screens and their API integration.
- Existing admin routes and navigation.

Treat working functionality as a compatibility requirement.

Rules:

- Do not replace authentication with a new implementation.
- Do not change token storage, refresh behavior, or interceptor ordering without a demonstrated bug and a regression test.
- Do not remove existing permission or user-management capabilities.
- Do not assume the old admin area is obsolete. Preserve it under an appropriate admin area unless the user explicitly says otherwise.
- Prefer moving/reorganizing existing components incrementally over deleting and rewriting them.
- Add or retain tests for login, refresh, authenticated requests, authorization, and user management before making structural changes.
- Keep existing API contracts intact unless the verified backend contract has changed.

If existing behavior is undocumented, inspect the code and tests before changing it.

## 3. Inspect Before Coding

Inspect and record:

- `package.json`, Angular version, TypeScript version, and scripts.
- Standalone components or NgModules and current Angular conventions.
- Routing, lazy loading, layouts, and route guards.
- Services, interceptors, state management, and API clients.
- Existing styles, CSS/SCSS strategy, UI libraries, typography, icons, and reusable components.
- Forms, validation, localization, directionality, and date/number formatting.
- Existing unit, integration, and end-to-end test setup.
- Current admin screens and user-management workflows.

Inspect backend documentation, especially `agents/BOOKING_BACKEND_GUIDE.md`, and verify critical details against actual backend API contracts, Swagger/OpenAPI, controllers, handlers, DTOs, and permission definitions.

Backend source and actual API contracts are authoritative. Never invent routes, DTO fields, status transitions, permissions, or behavior.

## 4. Mobile-Only Product Principles

Target smartphone portrait widths around 320–430 CSS pixels. Validate at 320, 360, 390, and 430 CSS pixels.

- Single-column content flow.
- Touch targets approximately 44 × 44 CSS pixels or larger.
- Thumb-friendly primary actions.
- Bottom navigation only where it benefits the authenticated area.
- Mobile top bars, cards, compact lists, drawers, and bottom sheets where appropriate.
- No desktop sidebars, dense desktop tables, hover-only interactions, or desktop-specific dashboards.
- Account for safe areas, browser chrome, and the virtual keyboard.
- Sticky controls must not cover fields or content.
- Prevent unintended horizontal scrolling.
- Ensure forms work at narrow widths and with validation messages visible.

A desktop browser may display the same narrow mobile-oriented application, but do not build a separate desktop experience.

## 5. Design System First

Before implementing product features, create a small, coherent design system based on an explicit plan.

First inspect existing styles and visual assets. Reuse sound existing choices where practical; do not introduce a new UI library solely for preference.

Define semantic design tokens for:

- Brand and semantic colors (primary, secondary, success, warning, danger, info, surface, background, border, text, muted, disabled).
- Typography (font family, scale, weights, line heights, and readable mobile sizes).
- Spacing scale.
- Border radius.
- Elevation/shadows.
- Icon sizing and usage.
- Component dimensions and touch targets.
- Layering/z-index.
- Motion and transition durations.
- Mobile viewport and safe-area conventions.

Build only the theme(s) required by the existing product. Do not invent a dark theme unless it is already required or clearly part of the current design direction.

Create reusable primitives and patterns appropriate to the actual Angular version and UI stack, for example:

- Buttons and icon buttons.
- Text input, textarea, select, and form field wrapper.
- Checkbox, radio, and switch.
- Status badge/chip.
- Card and list item.
- Mobile top bar and bottom navigation.
- Dialog and bottom sheet.
- Toast/snackbar/inline alert.
- Loading indicator and skeleton.
- Empty state and error state.
- Confirmation pattern.
- Pagination/load-more pattern.

Do not create components for every one-off visual. Components should be reusable and have clear responsibilities.

Document token names, component APIs, variants, states, accessibility behavior, and usage examples in `agents/FRONTEND_DESIGN_SYSTEM.md`.

A lightweight internal showcase or component gallery may be added if useful and consistent with the existing project. Do not add Storybook or another dependency unless it materially helps and is justified.

## 6. Frontend Architecture

Choose the architecture after inspecting the current repository. Do not force a new folder structure if the existing Angular conventions can be adapted cleanly.

A possible feature-oriented direction is:

- `core`: authentication integration, interceptors, guards, app-wide services, API configuration.
- `shared`: reusable UI primitives, pipes, directives, and genuinely cross-feature utilities.
- `features/public-booking`: public provider page and booking flow.
- `features/customer`: customer bookings, notifications, conversations.
- `features/provider`: profile, services, schedule, bookings, conversations.
- `features/admin`: existing user management, permissions, and platform-fee administration.
- `layouts`: public, customer, provider, and admin mobile shells, only where distinct layouts are needed.

This is a suggestion, not a mandatory folder template. Avoid dumping all code into `shared` or `core`. Keep feature-specific models and services inside their feature unless there is a real shared contract.

Use the Angular version, standalone/NgModule approach, RxJS/signals, and state-management conventions already present. Do not upgrade Angular or replace state management without a clear requirement.

## 7. Roles and App Areas

Verify roles and permission claims from the backend. Do not assume that a user has only one role or that role names match frontend labels.

The frontend may need distinct areas:

- Public booking access through a provider's unique link.
- Customer authenticated area.
- Provider authenticated area.
- Admin authenticated area, including existing user management and permission management.

Route protection is for user experience; backend authorization remains authoritative.

Preserve the existing login, refresh-token, permission, and user-management implementation and integrate the new feature areas with it.

## 8. API Integration

- Use typed request/response contracts based on verified backend DTOs.
- Keep HTTP calls in the existing API/service layer.
- Reuse common error handling and response-envelope conventions.
- Never treat client-side validation as a replacement for backend validation.
- Do not fabricate successful responses for missing endpoints.
- If a frontend requirement is unsupported by the backend, document it as a backend gap.
- Do not modify backend code or database schema during frontend work.

## 9. Booking and Payment Rules

- Availability is calculated by the backend. Never generate bookable time slots independently in the browser.
- Provider timezone and offset information from the backend are authoritative.
- Do not assume the phone's timezone is the provider's timezone.
- Preserve offset-aware timestamps; avoid parsing ambiguous local timestamps as UTC.
- The platform booking fee is a fixed amount paid through ZarinPal during booking.
- The provider determines and collects the final service price directly after performing the service.
- Do not present the platform fee as the final service price or as a percentage unless the backend explicitly says so.
- Payment success must come from the backend's verified payment status, not from redirect query parameters.
- A pending/uncertain payment must not be displayed as successful or failed without authoritative status.

## 10. Required Screen States

For every important screen, consider:

- Initial loading.
- Empty result.
- Success.
- Validation error.
- Authentication/authorization error.
- Not found.
- Conflict (for example, an availability slot taken by another customer).
- Payment pending, paid, failed, cancelled, or reconciliation-required when supported.
- Network failure and retry.
- Disabled/expired actions.

Do not show fabricated success messages. Refresh authoritative state after operations that can be affected by concurrency or payment verification.

## 11. Messaging and Attachments

When supported by the backend:

- Only conversation participants can access a conversation or attachment.
- Use the actual pagination and read/unread contracts.
- Do not assume real-time delivery unless implemented by the backend.
- Follow actual attachment upload limits and accepted file types.
- Treat attachments as protected resources; never expose raw storage paths.
- Show upload progress and recoverable errors where supported.

## 12. Testing and Quality

- Preserve tests for existing authentication and admin functionality.
- Add regression tests when refactoring guards, interceptors, refresh flow, permission checks, or route structure.
- Test at 320, 360, 390, and 430 CSS pixels.
- Check no horizontal overflow, touch target size, keyboard behavior, safe areas, loading/error/empty states, and back navigation.
- Verify API contracts and authorization behavior.
- Run actual build, lint, and relevant tests. Report only tests actually executed.

## 13. Required Working Discipline

For every major step:

1. Inspect existing implementation.
2. Write down current behavior and relevant dependencies.
3. Define the target change and what must remain unchanged.
4. Implement incrementally.
5. Run build and relevant tests.
6. Verify the mobile experience.
7. Report changed files, behavior, tests, and remaining gaps.

Do not do a big-bang rewrite. Preserve working functionality, favor incremental migration, and keep the frontend mobile-focused.
