# Frontend Implementation Plan

> **Status:** Phase 0 complete (audit, §1–§20), Phase 1 complete (target architecture and migration plan, §21–§36) including review revisions R1 (§36.1), R2 (§36.2), R3 (§36.3 — product identity «کاربن» and the Persian-only requirement) and R4 (§36.4 — Q-P1-13 and Q-P1-14 resolved: money semantics, numeral strategy and font choice, §24.6e), and **Phase 2 complete** — the design system is specified in [`FRONTEND_DESIGN_SYSTEM.md`](./FRONTEND_DESIGN_SYSTEM.md) (§35), documentation-only, and gates steps 11–12.
> **Dates:** Phase 0 — 2026-11-18; Phase 1 — 2026-11-20; revision R2 — 2026-11-20; revision R3 — 2026-11-21; revision R4 — 2026-12-04; Phase 2 — 2026-12-04.
> **Repository:** `Store.Frontend` (Angular 21 SPA, Persian/RTL admin panel).
> **Product name:** «کاربن» (Karbon). This is the **displayed** product name only; the solution, repository, Angular project, .NET projects, namespaces, routes, DTOs, enums, permission strings and every other technical identifier keep their current names (§24.6b, §24.6d).
> **Phase rule:** Phase 2's output is documentation only. **Phase 3 (structural migration, steps 2–10) is now implemented** — files moved, auth hardening applied, routing hygiene fixed — with `ng build` exit 0 and **17 test files / 66 tests green** (§36.5). No design token, `shared/ui` primitive, admin re-skin or product feature exists yet; `src/styles/**`, `src/index.html` and the legacy CSS are untouched.
>
> **How to read this document:** Part I (§1–§20) is the Phase 0 audit of the app **as it exists**. Part II (§21–§36) is the Phase 1 target architecture, migration plan and handoff. Where Part II contradicts a Phase 0 recommendation, §21.4 lists which Phase 0 §15 proposals were adopted, revised or rejected.

**Legend used throughout:** `[verified]` = read directly in this repository's source, config, build output, or test run. `[assumed]` = inferred from the backend guide or naming without being confirmed against backend source/build in this session.

---

## 1. What was inspected and how

| Area | Source inspected |
|---|---|
| Tooling / versions | `package.json`, `package-lock.json` (presence), `angular.json`, `tsconfig*.json`, `.prettierrc` |
| App shell & routing | `src/main.ts`, `src/app/app.ts`, `src/app/app.config.ts`, `src/app/app.routes.ts`, `src/index.html`, `src/app/app.html` |
| Authentication | `src/app/core/services/authenticate.ts`, `src/app/core/services/TokenStorage/token-storage.ts`, `src/app/core/services/http.ts`, `src/app/core/interceptors/authenticate-interceptor.ts` |
| Authorization | `src/app/core/guards/authenticate-guard.ts`, `src/app/core/guards/hasPermission/has-permission-guard.ts`, `src/app/shared/components/permission/permission.ts`, `src/app/shared/components/sidebar/sidebar.ts`, `src/app/config/sidebar-menu.ts` |
| User management | `src/app/core/services/Users/user-service.ts`, `features/dashboard/users/{list,form}`, `features/dashboard/UserSessions/list/*`, `models/Users/user.ts`, `models/UserSession/UserSession.ts` |
| Shared UI | `src/app/shared/components/data-list/*`, `header/*`, `sidebar/*`, `permission/*`, `layouts/*` |
| Styling | `src/styles.css`, `src/index.html`, `public/assets/**` (988 files) |
| Tests | every `*.spec.ts`; `npx ng build`; `npx ng test --watch=false` |
| Backend contract | `agents/BOOKING_BACKEND_GUIDE.md` (full), `agents/swagger.json` (auth/user/session paths + security schemes), `agents/skills/mobile-first-angular-booking-frontend/SKILL.md` |
| Runtime check | backend reachability at `https://localhost:7071` — port closed during Phase 0; the API host answered (`404`) on 2026-11-21 but the supplied refresh token had expired. In R4 (2026-12-04) dev login succeeded with the seed (`POST admin/Authentication/LoginWithPassword` → `200` + cookies) and `GET admin/platform-booking-fee` was read live (§17, §34.2a); the remaining manual flows are still unverified |

---

## 2. Executive summary

1. The application is a **small, coherent Angular 21 standalone SPA** (51 TypeScript files, 27 templates/styles) built as a Persian/RTL admin panel on top of a vendored Sneat-style template CSS, plus `ngx-toastr` and SignalR.
2. Login, cookie-based bearer authentication, a 401→refresh→retry interceptor, permission guards and user management all **exist and are structurally sound**; they must be preserved.
3. The frontend has **no state-management library and no design-system layer**: styling is Bootstrap-class markup + a single 6-line global stylesheet. There are **no design tokens**.
4. The **test suite did not compile** before this phase (4 TypeScript errors in generated specs). It is now green: **14 files / 50 tests, exit 0** (§8).
5. There are real, documented defects that must be respected as baseline behaviour (not silently "fixed" during restructuring): logout never reaches the server from the UI, refresh has no single-flight, permissions ignore direct user grants, several links navigate to non-existent routes, and production builds still point at `localhost`.
6. The mobile product (public booking, customer, provider) does not exist in the frontend at all. The backend contract for it does exist and is documented (§10).
7. The app is already Persian/RTL, but its **product identity is a placeholder** (`<title>Store</title>`, sidebar logo `store`, admin-only wording on the login screen) and its presentation is inconsistent: Gregorian `| date:` output, an English email placeholder, an English avatar fallback, and no digit/Jalali/money layer. Revision R3 makes «کاربن» and Persian-only presentation mandatory end to end (§24.6b–§24.6d, §26.8).

---

## 3. Current architecture and folder structure

```text
src/
  index.html                     ← RTL shell; loads 11 template <link> stylesheets + 2 <script> helpers
  main.ts                        ← bootstrapApplication(App, appConfig)
  styles.css                     ← 6 lines (only .logo-style)
  environments/environment.ts    ← { production: false, apiUrl: 'https://localhost:7071/api/v1' }
  app/
    app.ts / app.html            ← shell: single <router-outlet>
    app.config.ts                ← provideRouter, provideHttpClient(withFetch, withInterceptors),
                                    provideToastr, importProvidersFrom(ReactiveFormsModule)
    app.routes.ts                ← auth/* and dashboard/* trees
    config/
      api.config.ts              ← API_CONFIG { baseUrl, apiUrl, version, timeout }
      sidebar-menu.ts            ← static menu with permission strings
    core/
      guards/authenticate-guard.ts
      guards/hasPermission/has-permission-guard.ts
      interceptors/authenticate-interceptor.ts
      interceptors/toast/toast-interceptor.ts
      services/authenticate.ts                     ← AuthenticateService (login/refresh/logout/permissions)
      services/TokenStorage/token-storage.ts       ← in-memory token holder
      services/http.ts                             ← HttpService wrapper (get/post/put/delete, withCredentials)
      services/Users/user-service.ts               ← UserService (all admin/Users + UserSessions calls)
      services/HealthCheck/health-check.ts         ← health UI API client
      services/SignalR/notification-signalr.ts     ← ForceLogout hub client
      services/toast/toast.ts                      ← ToastService over ngx-toastr
    features/
      Authenticate/login/{login.ts,.html,.css}     ← captcha + password login
      Authenticate/register/{register.ts,...}      ← self-registration
      dashboard/index/index.ts                     ← health-check dashboard
      dashboard/users/list/user-list.ts            ← paged user list
      dashboard/users/form/form.ts                 ← create/edit/view in one component
      dashboard/UserSessions/list/user-session-list.ts
    layout/
      auth-layout/{auth-layout.ts,.html}           ← <router-outlet> only
      admin-layout/{admin-layout.ts,.html}         ← sidebar + header + <router-outlet>
    models/                                      ← api-response, Users, UserSession, Lists, pagination,
                                                    Sidebar, Captcha
    shared/components/
      data-list/{base-list.ts,data-list.ts,.html}  ← abstract list controller + desktop table shell
      header/ sidebar/ permission/
```

**Conventions that must be kept** `[verified]`

- **Standalone components only.** No `NgModule` is declared anywhere; the only module-style usage is `importProvidersFrom(ReactiveFormsModule)` in `app.config.ts`.
- **NgModules are absent, but `CommonModule`/`ReactiveFormsModule` are imported per feature component** (sometimes redundantly with the global provider).
- Angular 21 **signals** (`signal`, `computed`, `input`, `model`, `output`) are already used in `DataList`, `UserList`, `Index`, `Login`, `Register`, `UserSessionList`.
- `inject()` in newer files, constructor DI in older ones (`AuthenticateService`, `Login`) — mixed, both accepted.
- **Strict TypeScript** (`strict`, `strictTemplates`, `noImplicitReturns`, `noPropertyAccessFromIndexSignature`).
- `changeDetection: OnPush` only in `DataList`, `Sidebar`, `UserSessionList`.
- All UI copy is **Persian**, layout is **RTL** (`<html lang="fa" dir="rtl">`).
- File naming is inconsistent: `authenticate.ts`, `user-service.ts`, `user-list.ts` vs. the Angular CLI default `app.ts`. No `.component.ts` suffixes.
- Path style: deep relative imports (`../../../../core/services/...`), no path aliases.

---

## 4. Angular and dependency versions

| Item | Value | Evidence |
|---|---|---|
| Angular | `^21.2.0` (core/common/forms/router/compiler); CLI & build `^21.2.20` | `package.json` |
| TypeScript | `~5.9.2` | `package.json` |
| RxJS | `~7.8.0` | `package.json` |
| Zone.js | **not a dependency** — application is zoneless | `package.json` |
| Build system | `@angular/build:application` (esbuild/vite), `@angular/build:dev-server`, `@angular/build:unit-test` | `angular.json` |
| Test runner | `vitest ^4.0.8` + `jsdom ^28` | `package.json`, `tsconfig.spec.json` (`vitest/globals`) |
| UI library | **none** (no Material/Bootstrap/PrimeNG package). Visuals come from vendored template CSS in `public/assets` | `package.json`, `src/index.html` |
| Toasts | `ngx-toastr ^20.0.5` (+ its CSS bundled via `angular.json.styles`) | `package.json`, `angular.json` |
| Realtime | `@microsoft/signalr ^10.0.11` | `package.json` |
| Formatting | `prettier ^3.8.1`, config `.prettierrc` (printWidth 100, singleQuote, angular HTML parser) | `.prettierrc` |
| Lint | **no ESLint/Angular-ESLint config and no `lint` script** | repo scan |
| Node / npm used | Node `v26.13.0`, npm `11.19.0` (package.json declares `packageManager: npm@10.9.3`) | `node -v`, `npm -v` |
| Scripts | `ng`, `start`, `build`, `watch`, `test` only | `package.json` |
| Build budgets | initial warning 500 kB / error 1 MB; component style warning 4 kB / error 8 kB | `angular.json` |

`[verified]` **No environment file replacement is configured.** `angular.json` has no `fileReplacements`, and `src/environments/environment.ts` always has `production: false`. Combined with `API_CONFIG.apiUrl` (`environment.production ? 'https://server.com/api/v1' : 'https://localhost:7071/api/v1'`), a production build still calls `https://localhost:7071/api/v1`.

---

## 5. Authentication and refresh-token flow

### 5.1 Request authentication is **cookie-based**, not header-based `[verified]`

- `HttpService` (`core/services/http.ts`) sets `withCredentials: true` on every `get/post/put/delete`. **No `Authorization` header is ever set anywhere in the app.**
- `01 BOOKING_BACKEND_GUIDE.md` §2.6 states JWT bearer is read from the **`access_token` cookie**, and `BookingApiFactory` in the backend tests "writes the `access_token` cookie".
- `TokenStorageService` keeps `accessToken`/`refreshToken` in **private in-memory fields** and `getAccessToken()` / `getRefreshToken()` have **no callers** (verified by repository-wide search). Tokens are held but never attached to a request, and never persisted.
- Consequence: **all authentication depends on the backend setting `Set-Cookie` on login/refresh and on browser cookie policy (same-site/secure) for cross-origin `localhost:4200 → localhost:7071`.** This is the single most important runtime dependency to verify manually (§12).

### 5.2 Login `[verified]`

`Login.onSubmit()` (`features/Authenticate/login/login.ts`):

1. `ngOnInit()` → `generateCaptcha()` → `AuthenticateService.generateCaptcha()` → `POST admin/Authentication/GenerateCaptcha` (null body); stores `data.captchaId` and `data.image` (a data-URL image) into signals and patches the form.
2. Form (`FormBuilder`): `phone` required, `password` required + `minLength(8)`, `rememberMe` (default `true`), `captchaAnswer` required + `maxLength(6)`, `captchaId` required. Submit is disabled while invalid/loading.
3. `AuthenticateService.login(phone, password, rememberMe, captchaId, captchaAnswer)` → `POST admin/Authentication/LoginWithPassword` with exactly `{ phone, password, rememberMe, captchaId, captchaAnswer }` `[verified]` — matches backend `LoginBody` `[verified in swagger.json for the route; body fields from source]`.
4. On `isSuccess`: `tokenStorage.setTokens(data.accessToken, data.refreshToken)` then `switchMap` → `GET admin/Users/GetUserWithRolePermissions`.
5. On `isSuccess === false` the service throws `Error('Login failed')` (RxJS error channel).
6. On success `Login` shows a toast and navigates to `/dashboard/index`.

`fetchUserWithRolePermissions()` (`AuthenticateService`) `[verified]`:

- `currentUserSubject.next(userData)` (a `BehaviorSubject<UserFullData|null>`),
- `currentUser` signal = `{ userId, firstName, lastName }`,
- `userName` signal = `"first last"`,
- `userPermissions` signal = `roles.flatMap(r => r.permissions)`,
- `sessionStorage.setItem('user_info', JSON.stringify(userInfo))` — **identity only, no tokens** (asserted by test).

### 5.3 State after a page reload `[verified]`

`AuthenticateService` constructor → `loadUserFromStorage()` restores `currentUser` + `userName` from `sessionStorage.user_info` but **does not** populate `currentUserSubject`. Therefore `isLoggedIn()` (which reads `currentUserSubject.value`) is `false` after every reload, even with a valid cookie. The protected-route guard then re-fetches the user, which repopulates the subject before the layout renders.

### 5.4 Refresh flow `[verified]`

`authenticateInterceptor` (`core/interceptors/authenticate-interceptor.ts`):

1. If `req.url` contains `Authentication/RefreshToken` → pass through untouched.
2. Otherwise, on a **401 only**: `HttpService.post('admin/Authentication/RefreshToken', {})` (no body; cookies carry the refresh token `[assumed from backend guide §2.6]`).
3. On refresh success → `next(req)` retries the **same** request object once.
4. On refresh failure → `authService.logout()` **and** `router.navigate(['/auth/login'])`, then rethrows the refresh error.
5. Non-401 errors pass through unchanged to `toastInterceptor`.

Observed properties of the current implementation (baseline, not to be changed without tests):

- **No single-flight refresh.** `AuthenticateService.isRefreshing`, `refreshTokenSubject`, `getRefreshTokenSubject()`, `getIsRefreshing()`, `setIsRefreshing()` and `refreshToken()` all exist but **have no callers** (verified). N concurrent 401s produce N refresh POSTs.
- **`authService.logout()` is called without `subscribe()`** in the interceptor. `logout()` clears local state synchronously, but its `POST admin/Authentication/Logout` is a cold observable that is never subscribed → **no server call**.
- The `Logout` request itself is not excluded from the interceptor (only `RefreshToken` is), so if it were subscribed and returned 401 it would trigger a refresh attempt first.

### 5.5 Logout `[verified]`

`AdminLayout.onLogout()` (`layout/admin-layout/admin-layout.ts`):

```ts
this.authService.logout();            // no subscribe
this.router.navigate(['/auth/login']);
```

`AuthenticateService.logout()` clears `sessionStorage.user_info`, the subject, `currentUser`, `userName`, `userPermissions`, then `tokenStorage.clearTokens()`, and returns `POST admin/Authentication/Logout`.

**Consequence:** from the normal UI path the refresh token is **not revoked server-side**; the browser keeps its cookies, so a reload immediately re-authenticates through the guard. Only the SignalR `ForceLogout` path actually subscribes (`firstValueFrom(...logout())`).

### 5.6 Force logout (SignalR) `[verified]`

`NotificationSignalRService.start()` connects to `${API_CONFIG.baseUrl}/hubs/notifications` with `withCredentials: true` + `withAutomaticReconnect()`, registers exactly one handler (`ForceLogout`), and on receipt calls `logout()` (subscribed), `stop()`, and navigates to `auth/login`. It is started **only** in `AdminLayout.ngOnInit()` when `isLoggedIn()` is true; it is never stopped on normal logout. No booking/message notification is consumed here — matches guide §1.3 (SignalR is only for force-logout).

### 5.7 What is verified automatically vs. not

| Behaviour | Status |
|---|---|
| Login posts the exact payload to `LoginWithPassword` | ✅ characterization test |
| Tokens stored after login; user fetched afterwards | ✅ test |
| `isSuccess:false` surfaces as an error, no tokens stored | ✅ test |
| Permission derivation from roles | ✅ test |
| `sessionStorage` holds identity only (no tokens) | ✅ test |
| Logout clears all local auth state | ✅ test |
| Refresh endpoint receives `POST` + `{}` | ✅ test |
| 401 → refresh → retry returns the retried response | ✅ test (mocked HTTP) |
| Refresh failure → tokens cleared + redirect to `/auth/login` | ✅ test (mocked HTTP) |
| Refresh request is never intercepted | ✅ test |
| Guard allows when user loaded / restores via API / redirects on failure | ✅ test |
| Permission guard allows, or warns + redirects to `/dashboard/index` | ✅ test |
| **Real cookie round-trip with the backend** (login, rotation, expiry) | ❌ **not verifiable here — backend not running** (§12) |

---

## 6. Authorization and permission flow

### 6.1 Route table `[verified — app.routes.ts]`

| Path | Component | Guards |
|---|---|---|
| `auth` | `AuthLayout` (lazy `loadComponent`) | — |
| `auth/login` | `Login` (lazy) | — |
| `auth/register` | `Register` (lazy) | — |
| `auth` (empty) | redirect → `login` | — |
| `dashboard` | `AdminLayout` (**eager** import) | `authenticateGuard` |
| `dashboard/index` | `Index` (lazy) | (inherits authenticate) |
| `dashboard/users/list` | `UserList` (lazy) | `hasPermissionGuard('usersGetAllUsers')` |
| `dashboard/users/create` | `UserForm` (lazy) | `hasPermissionGuard('usersCreateUser')` |
| `dashboard/users/edit/:id` | `UserForm` (lazy) | `hasPermissionGuard('usersUpdateUser')` |
| `dashboard/users/view/:id` | `UserForm` (lazy) | `hasPermissionGuard('usersGetUserById')` |
| `dashboard/user/sessions` | `UserSessionList` (lazy) | `hasPermissionGuard('userSessionGetUserSessionsByUserId')` |
| `dashboard` (empty) | redirect → `index` | — |
| `''` | redirect → `/dashboard/index` | — |
| `**` | redirect → `/dashboard/index` | — |

Notes:
- Child permission guards run after the parent `authenticateGuard` resolves, so the current user is always loaded before a permission check. `[verified by Angular semantics + code]`
- `AdminLayout` is imported eagerly in `app.routes.ts`, so the admin shell is always in the initial bundle.
- **Every unknown URL silently redirects to `/dashboard/index`.** `[verified]`

### 6.2 Guards `[verified]`

`authenticateGuard`: `isLoggedIn()` → `true`; otherwise `fetchUserWithRolePermissions()` → `true` on success, `catchError` → `router.navigate(['/auth/login'])` + `false`.

`hasPermissionGuard(permission)` is a **factory** returning a `CanActivateFn`: `hasPermission()` true → allow; false → `ToastService.warning('شما دسترسی لازم را ندارید', 'دسترسی محدود')`, `router.navigate(['/dashboard/index'])`, return `false`.

Both are functions with `inject()`; there are **no role-based guards** and **no directive** — only the component wrapper below.

### 6.3 Permission resolution `[verified]`

- Permissions are **flat strings** from `roles[].permissions`; there is **no role check in the frontend** and **roles are otherwise unused** (only `Role` typing and the `roles` array).
- `UserFullData.permissions` (top-level) is declared in `models/Users/user.ts` and **ignored** by `fetchUserWithRolePermissions()`. A user granted a permission directly (`UserPermission` join table per guide §3.1) therefore **fails every frontend check**. Marked as a documented gap, pinned by a test.
- Permission strings are magic strings scattered across `app.routes.ts`, `sidebar-menu.ts`, `user-list.html`, `header.html` — no central registry/const.
- `Permission` component (`shared/components/permission/permission.ts`) exposes `permission` as a `signal input` and renders `<ng-content>` when granted.
- **Bug:** `header.html` binds `<app-permission hasPermission="userSessionGetUserSessionsByUserId">` while the declared input is `permission`. The filter is therefore not applied and the session link is always shown. `[verified in source]` (runtime console warning not observed — no browser run).

### 6.4 Backend authorization contract `[verified via guide §11]`

- Policies are `perm:{permissionName}` / `role:{roleName}`, resolved dynamically by `RolePolicyProvider`; a valid JWT alone is not enough — a permission policy also requires the `ActiveSessions:UserSession:{refreshToken}` cache marker.
- Identity is always `ICurrentUserService.UserId`; client-supplied user/provider ids are rejected.
- Route protection in the SPA is UX only; the backend remains authoritative — the frontend must not duplicate authorization logic.

---

## 7. Existing admin and user-management features

### 7.1 Screens

| Screen | Component | Behaviour |
|---|---|---|
| Dashboard home | `features/dashboard/index/index.ts` | Calls `HealthCheckService.getHealthChecks()` against `${baseUrl}/health-ui-api`; `overallStatus` computed; `fa-IR` date formatting; loading/error/empty states |
| User list | `features/dashboard/users/list/user-list.ts` + `user-list.html` | Server-side paging/sorting/search through `BaseList`; delete / disable / enable actions; per-row permission-gated actions |
| User form | `features/dashboard/users/form/form.ts` + `form.html` | One component for **create / edit / view**, mode inferred from URL segments (`create`/`edit`/`view`); view mode disables the form |
| Sessions | `features/dashboard/UserSessions/list/user-session-list.ts` | Loads sessions for the **current** user, revoke via `window.confirm` + refresh-token revoke |

### 7.2 User-management API surface `[verified — user-service.ts]`

| Method | Call |
|---|---|
| `getAllUsers({filter,orderBy,page,pageSize})` | `GET admin/Users/GetAllUsers` (Gridify-style params; list builds `firstName=*value`) |
| `getUserById(id)` | `GET admin/Users/GetUserById/{id}` |
| `createUser(request)` | `POST admin/Users/CreateUser` |
| `updateUser(request)` | `PUT admin/Users/UpdateUser` |
| `removeUser(id)` | `DELETE admin/Users/RemoveUser/{id}` (soft delete) |
| `revokeUser(id)` | `GET admin/Users/RevokeUser/{id}` (restore) — **`GET` mutating a resource** |
| `disableUser(userId)` / `enableUser(userId)` | `POST admin/Users/DisableUserById` / `.../EnableUserById` with body `{ userId }` |
| `getUserWithRolePermissions()` | `GET admin/Users/GetUserWithRolePermissions` |
| `getUserByIdWithRolePermissions(id)` | `GET admin/Users/GetUserByIdWithRolePermissions/{id}` |
| `getUserSessionsByUserId(userId)` | `GET admin/UserSessions/GetUserSessionsByUserId/{userId}` |
| `revokeSession(refreshToken)` | `POST admin/UserSessions/RevokeSessionByRefreshToken` body `{ refreshToken }` |

All of the above are pinned by `user-service.spec.ts` (8 tests).

### 7.3 Payload conventions `[verified]`

- Create/Update send `meliCode` for the national code field (`UserForm.createUser/updateUser`), while `GetUserById` returns `nationalCode`. The DTO interface `UpdateUserRequest` declares `meliCode?`.
- `CreateUserRequest` requires `password` (min 8 client-side in create mode only).
- User list never loads roles; there is **no role/permission assignment UI**, although the sidebar advertises `roles/list` and `permissions/list` (routes do not exist).

---

## 8. Reusable components and services inventory

| Item | Path | Reusable? | Notes |
|---|---|---|---|
| `HttpService` | `core/services/http.ts` | ✅ | Base-URL + `withCredentials` wrapper; no error mapping, no typing of envelopes |
| `AuthenticateService` | `core/services/authenticate.ts` | ✅ (core) | Mixes auth, current user, permissions, refresh coordination |
| `TokenStorageService` | `core/services/TokenStorage/token-storage.ts` | ⚠️ | In-memory only; getters unused |
| `UserService` | `core/services/Users/user-service.ts` | ✅ | Admin user + session endpoints |
| `ToastService` | `core/services/toast/toast.ts` | ✅ | Persian default titles; `showHttpError` helper unused |
| `ToastInterceptor` | `core/interceptors/toast/toast-interceptor.ts` | ✅ | Maps 400/403/404/500 to Persian toasts, passthrough for 401 |
| `authenticateInterceptor` | `core/interceptors/authenticate-interceptor.ts` | ✅ | 401 refresh-retry (§5.4) |
| `BaseList<T>` | `shared/components/data-list/base-list.ts` | ✅ | Abstract controller: signals for items/loading/error/paging/search/order + `loadItems/search/clearSearch/changePage/changePageSize` |
| `DataList` | `shared/components/data-list/data-list.ts` | ⚠️ desktop | Table-shell with filter bar, page size, numeric pagination, loading/empty states; `col-md-*` grid, no mobile layout |
| `Permission` | `shared/components/permission/permission.ts` | ✅ | Content projection gate |
| `Sidebar` | `shared/components/sidebar/sidebar.ts` | ❌ desktop | `menu-vertical` template sidebar, permission-filtered static menu |
| `Header` | `shared/components/header/header.ts` | ❌ desktop | Navbar with notification + user dropdowns; notification list is hard-coded empty |
| `AuthLayout` / `AdminLayout` | `layout/*` | ✅ | The two existing shells |

**Missing primitives** (needed later, none exist today): button, icon button, text field/textarea/select wrapper, checkbox/radio/switch, badge/chip, card/list-item, app bar, bottom navigation, dialog/bottom sheet, snackbar/inline alert, skeleton, empty/error state component, confirmation dialog, tabs/segmented control, load-more. Markup currently uses raw Bootstrap classes from the vendored template.

---

## 9. API integration architecture

`[verified]`

```text
Component → UserService / AuthenticateService / HealthCheckService / BaseList
          → HttpService (prefixes API_CONFIG.apiUrl, withCredentials)
          → HttpClient
          → authenticateInterceptor → toastInterceptor → network
```

- **Base URL** lives in `src/app/config/api.config.ts` (`API_CONFIG.apiUrl`). `src/environments/environment.ts` also has `apiUrl` but **nothing reads it** — duplicate, drift-prone config. `API_CONFIG.baseUrl` (no `/api/v1`) is used only by SignalR and HealthCheck.
- **Response envelope** is `{ data, isSuccess, status, message, errors }` (`models/api-response.ts`). Nothing unwraps it centrally; every caller inspects `isSuccess` and `data` manually.
- **Paged payload** is `{ items, page, pageSize, rowCount, totalPages }` (`models/paginations/pagination.ts`).
- **Typing is weak:** `UserService` and `BaseList` return `Observable<any>` / `ApiResponse<PaginatedResponse<T>>`; `LoginResponse`, `RefreshTokenResponse`, `UserFullDataResponse` are **non-exported local interfaces** in `authenticate.ts`; `UserSession` is declared twice (model + local interface in `user-session-list.ts`).
- **Error handling** is centralised only for presentation (toast); business/field errors are not surfaced per-field.
- **No request cancellation strategy** (`switchMap`/`takeUntilDestroyed`) — components subscribe manually; only `Index` unsubscribes in `ngOnDestroy`.
- No retry/timeout despite `API_CONFIG.timeout` existing (unused).

---

## 10. Backend feature map (frontend-relevant contract)

`[verified from agents/BOOKING_BACKEND_GUIDE.md §11 and agents/swagger.json]`

**Already consumed by the frontend:** `admin/Authentication/{GenerateCaptcha,LoginWithPassword,Register,Logout,RefreshToken}`, `admin/Users/*`, `admin/UserSessions/*`, `${baseUrl}/health-ui-api`, `${baseUrl}/hubs/notifications`.

**Available but not consumed (future feature areas):**

| Area | Endpoints (v1) | Policy |
|---|---|---|
| Public provider | `GET /public/service-providers/{slug}`, `/{slug}/services`, `/{slug}/availability?serviceId&date` | anonymous |
| Payment result | `GET /payments/status/{reference}`, `GET /payments/zarinpal/callback?authority&status` | anonymous |
| Provider profile | `admin/ServiceProvider/{CreateProfile,GetMyProfile,UpdateProfile,ActivateProfile,DeactivateProfile,ChangeSlug}` | `perm:serviceProviders*` |
| Services | `admin/Service/{CreateService,UpdateService/{id},ActivateServiceById,DeactivateServiceById,GetAllServices,GetServiceById/{id}}` | `perm:services*` |
| Schedule | `admin/WorkingSchedule/{GetMySchedule,AddWorkingTimeRange,UpdateWorkingTimeRange/{id},Enable…,Disable…,GetExceptions,SetException,RemoveException/{id}}` | `perm:schedules*` |
| Customer bookings | `customer/bookings` (`POST /`, `GET /`) + `/{id}/{confirm,cancel,reschedule,complete,mark-no-show}`, `/{id}/history` | `perm:bookings*` |
| Provider bookings | `admin/ProviderBooking/GetProviderBookings` | `perm:bookingsGetProviderBookings` |
| Booking payment | `customer/bookings/{id}/payment`, `/payment/retry` | `perm:payments*` |
| Admin platform fee | `admin/platform-booking-fee` GET/PUT | `perm:platformBookingFeeGet/Update` (SuperAdmin only — **not** in the seeded `User` role) |
| Notifications | `customer/notifications` list, `unread-count`, `{id}/read`, `read-all` | `perm:notifications*` |
| Conversations | `customer/conversations` create/list, `{id}`, `{id}/messages` (GET/POST), `{id}/messages/attachments`, `{id}/read`, `{id}/unread-count`, `attachments/{attachmentId}` | `perm:conversations*` / `perm:messages*` |
| Identity/admin (legacy) | `admin/Role/*`, `admin/Permission/*`, `admin/Users/*`, `admin/UserSessions/*`, `admin/Reports/*` | `perm:roles*`, `perm:permissions*` |

**Cross-cutting backend facts the frontend must respect** `[verified from guide]`:

- Booking creation returns `AwaitingPayment` + a ZarinPal redirect; **payment success is only authoritative via `GET /payments/status/{reference}`**, never via callback query params.
- Availability is computed server-side; provider time zone and UTC offsets come from the backend; `date` is `DateOnly`, times are provider-local.
- Provider-local wall clock + UTC instants; DST-gap times are rejected.
- All list endpoints are paged (`page`, `pageSize`, plus `filter`/`orderBy` for admin/Users).
- Unknown/foreign resources return `NotFound` (not 403) to avoid leaking existence.

**Known backend gaps that will surface in the admin UI** `[verified from guide §11.11]`: `rolesRemoveRole` and `permissionsAssignPermissionToRole` are required by controllers but never seeded/granted → those routes are unusable by anyone; build admin role/permission screens only after the backend is fixed.

---

## 11. Build and test baseline

### 11.1 Commands `[verified]`

```bash
npm run build        # == npx ng build  (default configuration: production)
npm run test         # == npx ng test   (vitest, jsdom)
npx ng test --watch=false    # non-interactive run
```

There is **no lint command** and no ESLint configuration.

### 11.2 Build `[verified]`

`npx ng build` → **exit 0**, output in `dist/Store.Frontend`. 11 warnings, all of the same class:

```text
▲ [WARNING] Unable to locate stylesheet: D:\assets\vendor\fonts\boxicons.css
... (fontawesome, flag-icons, css/rtl/core.css, css/rtl/theme-default.css, css/demo.css,
     css/rtl/rtl.css, libs/perfect-scrollbar, libs/typeahead-js, libs/toastr, libs/animate-css)
```

- Cause: `src/index.html` declares template stylesheets with `assets/...` hrefs that the bundler resolves outside `src/` (to the drive root).
- Effect: those `<link>` tags are **left verbatim** in `dist/Store.Frontend/browser/index.html`, and `public/assets` (988 files) **is** copied to `dist/Store.Frontend/browser/assets`, so the styles load at runtime when the app is served from its root. Consequence: the template CSS is not processed, hashed, or covered by budgets. `[verified by inspecting dist output; not verified in a browser]`

### 11.3 Tests — before this phase `[verified]`

`npx ng test --watch=false` → **exit 1, compilation failure**, 4 TypeScript errors in generated placeholder specs:

| File | Error |
|---|---|
| `core/guards/hasPermission/has-permission-guard.spec.ts:7-8` | `CanActivateFn` vs. factory `(permission) => CanActivateFn`; "Expected 1 arguments, but got 2" |
| `core/services/HealthCheck/health-check.spec.ts:10` | `'HealthCheck' only refers to a type, but is being used as a value here` (interface, not the service) |
| `core/services/toast/toast.spec.ts:3` | `Module './toast' has no exported member 'Toast'` (class is `ToastService`) |
| `app/app.spec.ts` | asserted an `<h1>Hello, Store.Frontend</h1>` that no longer exists (would fail at runtime) |

**So the project had no working regression net for authentication, permissions, or user management.**

### 11.4 Tests — after this phase `[verified]`

```text
Test Files  14 passed (14)
     Tests  50 passed (50)
  Duration  15.03s
TEST_EXIT=0
```

Test-only changes (production code untouched):

| File | Change |
|---|---|
| `app/app.spec.ts` | Replaced stale starter assertion with router-outlet shell assertions |
| `core/services/TokenStorage/token-storage.spec.ts` | **new** — memory-only storage, set/replace/clear |
| `core/services/authenticate.spec.ts` | **new** — login payload, token storage, failure path, permission derivation, any/all checks, direct-permission gap, sessionStorage contents, `isLoggedIn`, logout, refresh endpoint |
| `core/interceptors/authenticate-interceptor.spec.ts` | rewritten — passthrough, non-401 passthrough, 401→refresh→retry, refresh failure → tokens cleared + redirect, refresh URL excluded |
| `core/guards/authenticate-guard.spec.ts` | rewritten — logged-in pass, API session restore, redirect on failure |
| `core/guards/hasPermission/has-permission-guard.spec.ts` | rewritten — grant, denial (toast + redirect), per-permission factory |
| `core/services/Users/user-service.spec.ts` | **new** — every user-management/session endpoint, method, body and query param |
| `core/services/toast/toast.spec.ts` | fixed broken import; Persian default titles + API error mapping |
| `core/services/HealthCheck/health-check.spec.ts` | fixed broken import; asserts `{baseUrl}/health-ui-api` |
| `features/Authenticate/login/login.spec.ts` | added HTTP/router/toast providers; validation characterization |
| `features/Authenticate/register/register.spec.ts` | added providers; password-mismatch characterization |
| `layout/admin-layout/admin-layout.spec.ts` | added providers; shell renders sidebar + header |
| `layout/auth-layout/auth-layout.spec.ts` | added router provider; renders outlet |

Note: Vitest has no Jasmine `toBeTrue`/`toBeFalse`/`toBeResolvedTo` matchers; assertions use `toBe(true|false)`.

---

## 12. Critical dependencies between auth, permissions, routing and user management

`[verified]`

```text
Login (cookie set by API)
  └─ AuthenticateService.login
       ├─ TokenStorageService (in-memory tokens; unused for requests)
       └─ fetchUserWithRolePermissions  ──► currentUserSubject ──► isLoggedIn()
                                        ──► userPermissions signal ──► hasPermission()
                                        └─ sessionStorage.user_info (display only)

authenticateGuard ──► isLoggedIn() / fetchUserWithRolePermissions()
       └─ getCurrentUser() ──► Header (user dropdown)
hasPermissionGuard ──► hasPermission() ──► Sidebar / Permission / UserList actions
authenticateInterceptor ──► 401 ──► RefreshToken ──► retry ──► logout()+navigate on failure
AdminLayout ──► SignalR start (force-logout) ──► logout()+navigate
UserSessionList ──► getCurrentUser().id ──► UserSessions API
```

Consequences for migration:

- **`AuthenticateService` is a single point of failure.** It is imported by the guards, both interceptors, the layouts, `UserList` (indirectly via permission checks), `Header`, `Sidebar`, `Permission`, `UserSessionList` and `NotificationSignalRService`. Moving/renaming it requires simultaneous updates (or a temporary re-export barrel).
- The **interceptor is order-sensitive** (`authenticateInterceptor` then `toastInterceptor` in `app.config.ts`): refresh must run before the toast layer so a recovered 401 never shows an error toast. Any change here needs the interceptor tests.
- **`hasPermission` must remain available synchronously** — guards, sidebar and the `Permission` component all call it during rendering; making it async would change all three call sites.
- **Changing route paths breaks deep links.** Several links already point to non-existent routes (§13.1, item 8); the `**` wildcard masks them at runtime.

---

## 13. Architectural problems found

Ordered by impact on the requested work. Each is *existing behaviour*; none were changed in Phase 0.

1. **Logout does not reach the backend from the UI** `[verified]` — `AdminLayout.onLogout()` (and `Header`'s emitter handler) call `authService.logout()` without subscribing, and the interceptor's refresh-failure branch does the same. Cookies survive; a reload re-authenticates. *High — security/session correctness.*
2. **No single-flight refresh** `[verified]` — parallel 401s each POST `RefreshToken`; `isRefreshing`/`refreshTokenSubject` are dead code. *High — behaviour under load / token rotation.*
3. **Permissions ignore direct user grants** `[verified]` — only `roles[].permissions` are flattened; `UserFullData.permissions` is unused. *High — authorization UX can deny valid users.*
4. **Broken permission gate in the header** `[verified]` — `hasPermission="..."` is not a declared input of `Permission` (it is `permission`). *Medium.*
5. **Navigation to non-existent routes, hidden by the wildcard** `[verified]`:
   - `UserForm.goBack()` and `updateUser()` success → `'/users'`
   - `Header` → `routerLink="/profile"`
   - `sidebar-menu.ts` → `'settings'`, `'roles/list'`, `'permissions/list'`
   All silently land on `/dashboard/index`. *Medium — confusing UX, dead menu entries.*
6. **Production configuration is non-functional** `[verified]` — no `fileReplacements`, `environment.production` always `false`, `API_CONFIG` hardcodes `https://localhost:7071` and `https://server.com`. *High for any deployment.*
7. **Auth state is duplicated in three places** `[verified]` — `currentUserSubject` (BehaviorSubject), `currentUser` signal, `sessionStorage.user_info`; only two are kept consistent on reload. Readers disagree (`Header` uses `getCurrentUser()`, templates use `userName()`). *Medium — future feature code will read the wrong source.*
8. **Desktop-only visual foundation** `[verified]` — vendored template CSS, fixed vertical sidebar, `table-responsive` grids with `col-md-*`, navbar dropdowns, `toast-top-right`, `window.confirm`, and `<meta viewport ... user-scalable=no, maximum-scale=1.0>` (blocks pinch-zoom). No tokens, no touch-target rules, no safe-area handling, no bottom navigation. *High for the product goal.*
9. **Weak typing at the API boundary** `[verified]` — `any` returns, non-exported local interfaces, duplicated `UserSession` shapes, unused `ApiResponse` in several services, `API_CONFIG.timeout` unused. *Medium.*
10. **No lint pipeline** `[verified]` — only Prettier config, no `lint` script; nothing enforces the code style the repo already uses. *Low–medium.*
11. **Duplicated/dead code** `[verified]` — `ReactiveFormsModule` provided globally *and* imported per component; unused imports in `app.ts` (`NotificationSignalRService`, `AuthenticateService`); `ToastService.showHttpError` unused; `AuthenticateService.refreshToken()`/`getIsRefreshing()`/`setIsRefreshing()` unused; `BaseList.pages` unused by `UserList` (it uses `DataList.pages`).
12. **Unprocessed template stylesheets** `[verified]` — 11 build warnings; CSS not hashed/budgeted (§11.2).
13. **List filter encoding is an implicit contract** `[verified]` — `UserList.buildFilter()` produces Gridify syntax (`${field}=*${value}`) inline; other future lists would copy it. *Low — future consistency.*
14. **`window.confirm` for destructive actions** `[verified]` — `UserSessionList.revokeSession`; blocks the thread, unstyled, non-mobile-friendly. *Low — replaced by the design-system confirm pattern later.*
15. **No route titles / no scroll restoration / no `canMatch`** `[verified]` — minor, but relevant to mobile back-navigation behaviour.

---

## 14. Existing functionality that must be preserved

1. `POST admin/Authentication/LoginWithPassword` payload shape and the captcha-first login UX (`GenerateCaptcha` on `ngOnInit`, refresh button, image binding).
2. Cookie-based request authentication: `withCredentials: true` on every request from `HttpService`, and **no** `Authorization` header.
3. In-memory `TokenStorageService` semantics (tokens set on login, cleared on logout; never persisted).
4. 401 → `RefreshToken` → single retry of the original request, and the refresh endpoint exclusion.
5. Refresh failure → clear auth state → navigate to `/auth/login`.
6. `authenticateGuard` session-restore behaviour (reload with cookie only).
7. `hasPermissionGuard` denial behaviour: toast + redirect to `/dashboard/index`.
8. `AuthenticateService` public API used by templates/guards: `isLoggedIn`, `hasPermission`, `hasAnyPermission`, `hasAllPermissions`, `getCurrentUser`, `currentUser$`, `currentUser`, `userName`, `restoreSession`, `logout`, `fetchUserWithRolePermissions`, `generateCaptcha`, `login`, `register`.
9. `Permission` component content projection.
10. Sidebar permission filtering and the existing menu labels/icons.
11. All existing routes under `/auth/*` and `/dashboard/*`, including the `**` redirect, unless replaced with explicit redirects.
12. User management: list paging/sorting/search encoding, create/edit/view modes, `meliCode` mapping, delete/revoke/disable/enable actions, per-action permission gating.
13. User sessions: current-user session list + revoke by refresh token.
14. Health dashboard behaviour (`fa-IR` dates, status computation, loading/error/empty).
15. `ToastInterceptor` status→Persian-message mapping and interceptor ordering.
16. SignalR force-logout on the `notifications` hub.
17. RTL Persian UI, `lang="fa" dir="rtl"`, and the Persian webfont + boxicons setup (the loaded families are IRAN Yekan/Estedad, not IRANSans; R4 fixes the choice at weights 400/500/700 in the `en-num` build with pipeline-rendered digits — §24.6, §24.6e).
18. Existing API contracts exactly as listed in §7.2/§10 — no endpoint, field or permission renamed.

---

## 15. Recommended restructuring approach (Phase 1 direction — **not implemented**)

Adapt the feature-oriented layout to what this repository actually is: Angular 21 standalone + signals, zoneless, two shells, no UI library.

```text
src/app/
  core/
    auth/            AuthenticateService (kept behaviour), session/current-user facade, token storage
    api/             HttpService, API base config (single source), envelope typing, error mapping
    permissions/     permission constants registry, hasPermission helpers
    guards/          authenticateGuard, hasPermissionGuard (same signatures)
    interceptors/    authenticateInterceptor, toastInterceptor (unchanged order)
  layouts/
    auth-layout/     (existing, mobile-adjusted later)
    admin-layout/    (existing shell; mobile navigation primitive added in Phase 4)
  shared/
    ui/              design-system primitives (Phase 4)
    forms/           field wrapper + validation presentation
    components/      existing Permission, DataList (kept for admin until replaced)
  features/
    auth/login, auth/register
    admin/users/{list,form}, admin/sessions
    admin/index      (health dashboard)
    # public-booking/, customer/, provider/ added only in Phase 7
```

Rules:

1. **Move, don't rewrite.** `AuthenticateService`, the interceptor, both guards and `UserService` keep their logic and public API; only their location/import paths change. During the move, keep one temporary re-export barrel per moved module so imports in features stay valid, and delete the barrel once all imports are updated.
2. **Consolidate configuration once, deliberately:** one `environment`-driven API base URL (`API_CONFIG` and `environment.apiUrl` are duplicates), plus `fileReplacements` for production. This is a behaviour fix and must be tested.
3. **Auth state:** keep the BehaviorSubject for compatibility, but make `sessionStorage` a display cache only and expose a single "current user" source. No new store library.
4. **Permission names:** extract the 6 strings currently used into one constants file (routes, sidebar, templates) without changing the strings.
5. **Design system replaces only what it owns:** new primitives live in `shared/ui`; the vendored template CSS stays until admin screens are migrated, otherwise the existing admin UI breaks.
6. **Routes:** keep `/dashboard/**` paths in the migration; introduce the mobile/feature areas as new top-level routes. Replace the catch-all with explicit redirects for the dead links in §13.5.
7. **Every step** gets `ng build` + `ng test`, and any guard/interceptor/route move must keep the Phase 0 characterization tests green without weakening assertions.

Suggested migration sequence (small, individually verifiable):

1. Test baseline (done in Phase 0).
2. Config consolidation (`api.config` + `environment` + `fileReplacements`) with a unit test for the resolved base URL.
3. Create `core/api`, `core/auth`, `core/permissions`, `core/guards`, `core/interceptors`; move files with re-export barrels; run build + tests after each move.
4. Move `features/dashboard/**` → `features/admin/**`; update routes with redirects from the old paths; keep lazy `loadComponent`.
5. Split `AuthenticateService` into auth (login/logout/refresh) + current-user/permissions **only after** the moves are green and the tests cover both halves.
6. Only then start the design system (spec in Phase 2, implementation in Phase 4).

---

## 16. Migration risks

| Risk | Why | Mitigation |
|---|---|---|
| `AuthenticateService` fan-out | Imported by guards, interceptors, layouts, header, sidebar, permission, session list, SignalR | Re-export barrel during moves; move in one commit; tests already pin behaviour |
| Cookie contract regression | Auth depends entirely on `withCredentials` + backend `Set-Cookie`; a stripped option or an added `Authorization` header could silently break login | Never remove `withCredentials`; add an assertion that all verbs keep it (partially covered) |
| Refresh behaviour changes | 401 storm, retry semantics, and interceptor ordering are load-bearing | Keep `authenticateInterceptor` before `toastInterceptor`; extend the 5 interceptor tests if behaviour changes |
| Permission check becomes async | Three synchronous call sites (`guard`, `sidebar`, `Permission`, templates) | Keep `hasPermission(string): boolean` synchronous; derive from a signal |
| Route renaming breaks bookmarks | `**` wildcard hides mistakes now; real users may have bookmarks | Add explicit `redirectTo` for every old path in the same change as the move |
| Replacing template CSS regresses admin screens | Admin UI is built directly on vendored Bootstrap-like classes | Design system first for new/mobile surfaces; migrate admin screens last, screen by screen |
| RTL/localization regressions | Persian + `dir="rtl"` + template `rtl.css` | Prefer logical properties (`margin-inline-start`), never hardcode `left/right` |
| Production config fix changes deploy behaviour | `fileReplacements` + real API origin are currently missing | Introduce with an explicit environment value and verify a production build's emitted API URL |
| Backend unavailable in this workspace | No live login/refresh verification possible | Manual checklist in §17 before any auth-touching change ships |
| Backend seed gaps for roles/permissions | `rolesRemoveRole`, `permissionsAssignPermissionToRole` ungranted | Do not build admin role/permission screens until the backend seeder is corrected |

---

## 17. Manual verification still required (no automated coverage possible here)

The backend (`https://localhost:7071`) was **not running** during Phase 0 (`curl` → `000`, no listener on 7071). On 2026-11-21 the host answered (`https://localhost:7071/` → `404`), but the refresh token supplied for testing returned `401 "Tokens Expired login again"`. In R4 (2026-12-04) the dev environment accepted any captcha placeholder, so login succeeded with the seed account and one authenticated read (`GET admin/platform-booking-fee`) was performed (§34.2a). That did **not** verify the flows below. The Phase 6 gate on 2026-12-08 ran most of them against the live API and a real session (§36.13); the per-item result is recorded after the list. With the API running and a valid session:

1. **Login**: captcha image renders; wrong captcha/password shows backend errors; correct credentials set `access_token` (+ refresh) cookies; redirect to `/dashboard/index`.
2. **Cross-origin cookies**: `localhost:4200 → localhost:7071` cookies actually stored/sent (SameSite/Secure/`credentials` behaviour of the app host).
3. **Protected route on reload**: hard refresh on `/dashboard/users/list` stays logged in (guard restore path) instead of bouncing to login.
4. **Access-token expiry**: set a very short token lifetime; a normal API call returns 401 → one refresh → request succeeds; verify the browser sends the refreshed cookie.
5. **Invalid/revoked refresh token**: delete/revoke the session server-side → next 401 → redirect to `/auth/login` with local state cleared.
6. **Concurrent 401s**: open two data-heavy screens; confirm whether multiple `RefreshToken` calls occur (expected baseline: yes) and that no request is lost.
7. **Logout**: click logout → verify whether the server session still exists afterwards (expected baseline: it does, because the request is never sent).
8. **Permission enforcement in UI**: log in as a user **without** `usersGetAllUsers` → sidebar hides the menu; typing `/dashboard/users/list` shows the warning toast and redirects to `/dashboard/index`.
9. **Direct permission grant**: grant a single permission to a user without changing roles → confirm the UI still denies it (documents §13.3).
10. **User management**: create → edit → disable → enable → delete → revoke against the real API; verify `meliCode` mapping and the Gridify filter string.
11. **Sessions**: session list loads for the current user; revoke works.
12. **SignalR**: force-logout from another session logs this client out and navigates to login.
13. **Visual**: template CSS actually loads from `dist`/dev server (build warnings are non-fatal), and rendering at 320–430 px widths (expected: desktop sidebar/table layout, no mobile design yet).
14. **Persian-only copy audit** against §26.8: every screen at 320/360/390/430 px shows Persian only — no English template text, no Lorem Ipsum, no English placeholder, no language switcher, no raw English backend `message`.
15. **Identity**: browser tab, auth screens and the admin shell show «کاربن», never `Store`, `store`, `Store.Frontend` or a template name; `<html lang="fa" dir="rtl">` is unchanged at runtime.
16. **Digits, dates and money**: Persian digits in read-only display, Jalali dates in lists and forms, and the currency label taken from the record's own `currency` (`IRT` → تومان, `IRR` → ریال, §24.6c) — including the platform-fee screen, whose seeded value is `IRR` while the domain default is `IRT`.

**Phase 6 gate status (2026-12-08).** Run in this browser against the live API on
`http://localhost:4200` after the step-16 CSS removal, with the dev session
(§36.13).

| Item | Result |
|---|---|
| 1 Login | **verified** — captcha image → correct answer → `OPTIONS 204` → `POST LoginWithPassword 200` → `/dashboard/index` (twice: §36.12 and again after the legacy CSS was deleted) |
| 2 Cross-origin cookies | **verified** — `Secure; SameSite=None; HttpOnly` pair stored and replayed on reload; `document.cookie` is empty |
| 3 Protected route on reload | **verified** — repeated hard reloads stayed on the protected route |
| 4 Access-token expiry | **not verified live** (needs a short token lifetime); covered only by the mocked single-flight/refresh specs |
| 5 Invalid/revoked refresh token | **not verified live** — revoking a session server-side was out of scope for a read-only pass |
| 6 Concurrent 401s | **not verified live**; spec-level only |
| 7 Logout | **verified** — the drawer's «خروج از حساب» issues `OPTIONS 204` + `POST admin/Authentication/Logout 200`, SignalR logs `Connection disconnected.`, the app lands on `/auth/login`, and a reload stays logged out |
| 8 Permission enforcement in UI | **not verified live** — only the SuperAdmin seed account is available; the header/drawer gate is covered by `admin-layout.spec.ts` |
| 9 Direct permission grant | **not verified live** — needs a second account with a direct grant |
| 10 User management | **read-only half verified** — list (real users, Persian digits, Jalali dates), sort/filter sheet, row action sheet, view screen and the create form's inline Persian validation; create/edit/delete/disable were **not** exercised because they write rows |
| 11 Sessions | **verified** — the real session list renders device, origin and Jalali sign-in times; revoke not clicked |
| 12 SignalR force-logout | **not verified live** — needs a second session driven server-side |
| 13 Visual | **verified** — the template CSS is gone and every screen renders on the design system at 320/360/390/430 px with no horizontal overflow |
| 14 Persian-only copy | **verified** on dashboard, users list, user view, user create, sessions, platform fee, login and the admin drawer; the one Latin leak (the backend check name `Endpoint`) now maps to «نقطهٔ پایانی» |
| 15 Identity | **verified** — tab titles «کاربن» / «داشبورد \| کاربن», drawer brand «کاربن», no `Store`/`store`/`Store.Frontend` in any template; `lang="fa" dir="rtl"` intact |
| 16 Digits, dates, money | **verified** — Persian digits, Jalali dates (`۱۲ مهر ۱۴۰۵، ۱۶:۱۲`), and the platform fee rendered as «۱٬۰۰۰ ریال» from its own `IRR` record with no ÷10 |


---

## 18. Backend understanding (summary of what the frontend must assume)

`[verified from agents/BOOKING_BACKEND_GUIDE.md]`

- **Stack:** ASP.NET Core, CQRS/MediatR, FluentValidation, EF Core (SQL Server), transactional outbox, ZarinPal v4, SignalR (force-logout only), Quartz jobs (hold expiry, outbox retry).
- **Result mapping:** success = `200` with `ResultDTO<T>`; 400 validation, 401, 403, 404, 409 conflict, 500 — matches `ToastInterceptor`.
- **Auth:** JWT in `access_token` cookie; permission policies require a live session marker in cache; refresh token rotates through `Authentication/RefreshToken`.
- **Roles:** `SuperAdmin` (all permissions) and `User` (provider/service/schedule/booking/payment/notification/conversation/message subset). Admin platform-fee permissions are SuperAdmin-only.
- **Booking lifecycle:** `AwaitingPayment` (holds the slot for `Payment:HoldMinutes`) → `Pending`/`Confirmed` after verified payment → `Completed`/`Cancelled`/`NoShow`; reschedule keeps status. Payment attempts: `Pending → Initiated → Paid | Failed | Expired | RequiresReconciliation`.
- **Money:** platform fee is a fixed admin-configured amount, snapshotted on booking+payment, paid via ZarinPal; the provider collects the service price directly — the advertised `MinPrice`/`MaxPrice` is not a charge.
- **Time:** provider-local wall clock for schedules; UTC instants for bookings; offsets returned by the API; DST gaps rejected; availability is authoritative and preview-only.
- **Ownership:** identity comes from the token only; foreign resources are `NotFound`; conversations/attachments are participant-scoped.
- **Provider vs. customer:** one user can be both; `ServiceProviderProfile` is one-per-user with a unique `Slug`.

---

## 19. Open questions / unresolved items

1. **Is the frontend expected to keep using the Sneat-style template CSS**, or should the mobile design system progressively replace it (including the admin screens)? Recommendation: keep it for admin, adopt tokens/primitives for all new mobile surfaces.
2. **Should the SPA move to header-based bearer tokens**, or remain cookie-based? Recommendation: remain cookie-based (backend authoritative, no XSS token exposure); document the cookie requirements.
3. **Are individually-granted user permissions (`UserPermission`) meant to work in the UI?** Today they don't. This needs a product decision before Phase 3 touches permissions.
4. **What is the correct production API origin?** `https://server.com` is a placeholder; a real value is needed for `fileReplacements`.
5. **Is `admin/Reports/*` (PDF report) still in scope?** It exists in the API and is unused by the frontend.
6. **Does the backend return `UserFullData.permissions` populated?** `swagger.json` types the response only as `200 OK` (no schema), so this must be confirmed in backend source before relying on it.
7. **Are the `roles/list` / `permissions/list` menus intended features?** They are advertised in the sidebar but have no routes. The backend seed gaps (§10) suggest they are not ready.
8. **Which roles should see the admin area?** Today any authenticated user with the specific permission can enter; no `role:` guard exists in the frontend.

---

## 20. Phase 0 conclusion

- The existing app is **buildable and now testable**; its authentication, refresh, permission and user-management contracts are pinned by 50 passing tests.
- **No production code was modified**; only spec files were repaired and extended.
- The foundation for Phase 1 is documented above; the **target architecture, design tokens and product screens remain untouched**, as required.

**Phase 1 supersedes §15's sketch.** The direction below was accepted and expanded in Part II: the three-level split (`core` / `shared` / `features`) is kept, but `layouts` becomes a first-class sibling of `features` (§23), the `admin` feature keeps the `/dashboard/**` URLs during migration (§26.2), and the "split `AuthenticateService` into two services" step from §15 item 5 was **rejected** for the near term (ADR-3, §33).

---

# Part II — Phase 1: Target Frontend Architecture & Migration Plan

> Everything in this part is a **plan**. No file below has been created, moved or renamed, no dependency was added, and no authentication, interceptor, guard or route was modified. Paths in the "current" columns were verified against the working tree on 2026-11-20; paths in the "target" columns do not exist yet.
>
> Labels: `[verified]` = read in this repository's source or config in this session. `[guide]` = stated by `agents/BOOKING_BACKEND_GUIDE.md`. `[assumed]` = inferred, not confirmed. `[blocked]` = needs backend source or a product decision that is not available.

## 21. Target architecture at a glance

### 21.1 Application areas

The existing app has two shells and one feature cluster. The target keeps both shells and adds three product areas, without ever rewriting a working piece.

| Area | URL space (target) | Audience | Auth | Status today |
|---|---|---|---|---|
| Authentication | `/auth/login`, `/auth/register`, `/auth/*` | everyone | anonymous | exists, preserved |
| Public booking | `/`, `/p/:slug`, `/p/:slug/availability`, `/p/:slug/book`, `/payment/result?reference={opaqueReference}` | anonymous | anonymous for browsing; **booking submission requires a session** (§28.5) | does not exist |
| Customer area | `/customer/**` | signed-in user acting as a customer | authenticated + customer permission (`bookingsGetCustomerBookings`) | does not exist |
| Service-provider area | `/provider/**` | signed-in user **that owns a `ServiceProviderProfile`** — proved by a profile probe, never by role or permission | authenticated + provider-profile guard + `serviceProviders*` / `services*` / `schedules*` permissions | does not exist |
| Admin area | `/dashboard/**` (kept), `/admin/**` later | administrative users | authenticated + admin permissions | exists, preserved; **mobile re-skin in Phase 5** |

Role note `[guide §11.11]`: the backend seeds exactly two roles, `SuperAdmin` and `User`. `User` covers **both** the customer-facing and the provider-facing permission sets. Therefore the frontend must **not** model "customer vs provider" as roles; it must model them as **permission sets plus provider-profile existence** (ADR-9, §33). This is a deliberate correction of the naive `role:customer` / `role:provider` guard idea.

**Mobile-only product scope** (ADR-11): the target device for **every** area — public booking, customer, provider, admin and authentication — is a smartphone in portrait (§29). The existing admin screens keep their markup, API calls, guards and URLs during the migration, but they are migrated to the mobile Design System incrementally. No separate desktop layout, no desktop-only optimisation and no "admin stays desktop" end state is part of this architecture. Preserving admin functionality does not mean preserving a desktop UX as the target.

The public funnel is anonymous only until submission: provider profile, services and availability are anonymous endpoints, while `POST /customer/bookings` is an authenticated command. §28.5 defines how the visitor's selection survives the login/register detour as a **non-authoritative intent**, and why the slot must be re-validated before anything is created.

**Product identity and language** (ADR-17, ADR-18): the user-facing product is «کاربن». Every area — public funnel, customer, provider, admin, authentication, payment result, onboarding, empty/error/forbidden states — displays that name with natural Persian copy only, in RTL, with Jalali dates and Persian digits (§24.6b–§24.6c). This changes **presentation only**: solution/project/namespace names, routes, JSON fields, DTO properties, enum values, permission and role identifiers, SignalR event names and gateway parameters keep their current values (§24.6d).

### 21.2 Architecture `[plan]`

```mermaid
flowchart TB
    subgraph shell["Application shell — app.ts / app.html"]
        R["<router-outlet>"]
    end

    subgraph layouts["layouts/ — one shell per audience"]
        AL["auth-layout<br/>(exists)"]
        PL["public-layout<br/>(new)"]
        CL["customer-layout<br/>(new)"]
        RL["provider-layout<br/>(new)"]
        DL["admin-layout<br/>(exists)"]
    end

    subgraph features["features/ — business areas, lazy loaded"]
        FA["auth"]
        FP["public-booking"]
        FC["customer"]
        FR["provider"]
        FD["admin"]
        FM["communication"]
    end

    subgraph shared["shared/ — reusable, business-agnostic"]
        SU["ui/ + forms/ + components/ + directives/ + pipes/ + utils/"]
    end

    subgraph core["core/ — app-wide infrastructure"]
        CA["auth/ (session, tokens, current user)"]
        CP["permissions/"]
        CX["api/ (HttpService, envelope, errors)"]
        CI["interceptors/ (authenticate, toast)"]
        CG["guards/ (authenticate, permission)"]
        CC["config/ (API origin, app config)"]
    end

    shell --> layouts
    layouts --> features
    features --> shared
    features --> core
    layouts --> shared
    layouts --> core
    shared --> core
    core -. "must not import" .-> features
```

**Shape:** `core` ← `shared` ← `layouts`/`features`, with `app.routes.ts` as the only file that knows about every area at once. The interceptor/guard stack stays exactly where it is functionally today (`app.config.ts` → `authenticateInterceptor` → `toastInterceptor`).

### 21.3 Reuse ledger — what Phase 1 keeps, adapts or adds

| Concern | Today `[verified]` | Phase 1 decision |
|---|---|---|
| Bootstrap/config | `src/main.ts`, `src/app/app.config.ts` | keep, extend providers only when a feature needs it |
| Auth behaviour | `core/services/authenticate.ts` (`AuthenticateService`) | keep logic and public API; it **moves** to `core/auth/` later (§31 step 3) |
| Token holder | `core/services/TokenStorage/token-storage.ts` | keep as-is |
| HTTP wrapper | `core/services/http.ts` (`HttpService`) | keep; later gains typed envelope helpers, not a new client |
| Interceptors | `core/interceptors/authenticate-interceptor.ts`, `.../toast/toast-interceptor.ts` | keep order; single-flight refresh added behind tests (§25.2) |
| Guards | `core/guards/authenticate-guard.ts`, `.../hasPermission/has-permission-guard.ts` | keep signatures; add a permission-set guard factory (§25.4) |
| Shells | `layout/auth-layout/`, `layout/admin-layout/` | keep; add three shells under `layouts/` |
| Lists | `shared/components/data-list/{base-list,data-list}.ts` | keep for admin; `BaseList` logic (signals, paging) is reused by new mobile lists, `DataList` table shell is **not** |
| Permission gate | `shared/components/permission/permission.ts` | keep; fix the header binding (§25.5) |
| Toasts | `core/services/toast/toast.ts`, `ToastInterceptor` | keep; later wrapped by a design-system snackbar (§29) |
| Realtime | `core/services/SignalR/notification-signalr.ts` | keep (force-logout only); do **not** assume notification push |
| Realtime scope | — | notifications are **pull-based** `[guide §9.5]`; the message screen polls/refreshes, it does not subscribe to SignalR |
| State library | none | none added (ADR-5) |
| UI library | none | none added; primitives are hand-built on design tokens in Phase 4, specified in Phase 2 |
| Branding / page title | `index.html` `<title>Store</title>`; `sidebar.html` logo text `store`; `app.ts` `title = signal('Store.Frontend')` | one identity constant `core/config/app-identity.ts` = «کاربن» (§24.6b); no technical project rename |
| Fonts | `public/assets/vendor/css/rtl/rtl.css` imports `farsi-fonts-styles-fa-num/{primary-iran-yekan,secondary-estedad}.css` (families `primary-font`/`secondary-font`); `public/assets/fonts/{IRANSans-web.woff,IranianSansRegular.ttf}` exist but are **not** referenced; `core.css` falls back to `Rubik` | keep IRAN Yekan + Estedad, self-hosted in `styles/base.css` as the **`en-num`** build before the vendor CSS is removed (step 16); the unused IRANSans files are not the active font and must not be described as such (§24.6e) |
| Copy / formatting | Persian template text, but `| date: 'yyyy/MM/dd HH:mm'` (Gregorian), `example@example.com` placeholder, `'U'` avatar fallback, admin-only wording on the login screen | inventory in §26.8; digit/Jalali/money pipes and label maps in Phase 4 (§24.6c) |

### 21.4 What Phase 0 §15 proposed, and what changed

| §15 proposal | Phase 1 outcome | Why |
|---|---|---|
| `core/{auth,api,permissions,guards,interceptors}` | **adopted** (plus `core/config`) | matches the real dependency graph |
| `layouts/` inside `shared`/`core` | **revised** — `layouts/` is top-level | shells compose feature pages, so they sit above features and shared, not inside either |
| `/dashboard/**` kept during migration | **adopted**; URL rename is a separate, redirect-guarded decision (§26.4) | avoids breaking bookmarks and every existing guard test at once |
| Extract the 6 permission strings into constants | **adopted** (`core/permissions/permission-names.ts`) | same strings, one source |
| Split `AuthenticateService` into auth + current-user/permissions | **rejected for now** (ADR-3) | one service with two responsibilities is a *design smell*, not a bug; splitting it touches guards, interceptors, layouts, header, sidebar, `Permission`, `UserSessionList` and SignalR simultaneously — poor risk/benefit before the product areas exist |
| Keep `BehaviorSubject` for compatibility | **adopted, constrained** — one writer (`AuthSessionService`), signals as the read path | kills the three-way drift in §13.7 |

---

## 22. Architecture boundaries and dependency rules

### 22.1 Layer responsibilities

| Layer | Responsibility | Belongs here | Must **not** contain | May import |
|---|---|---|---|---|
| `core/` | Application-wide, business-agnostic infrastructure | session/current-user, permission derivation, HTTP client + envelope typing, interceptors, guards, API origin config, the single product-identity constant, global error/toast mapping | booking/provider/user-management rules, page components, feature DTOs, anything that names a domain resource beyond auth, user-facing copy beyond the identity constant | Angular, RxJS, `core/*`, `models/api-response` (moves into `core/api`) |
| `layouts/` | Shell + navigation for one audience | app bar, bottom nav, sidebar (admin only), `<router-outlet>`, layout-level guard wiring, SignalR lifecycle | data fetching, business rules, feature DTOs | `core/*`, `shared/*`, and **route definitions only** for features |
| `shared/` | Reusable presentation and helpers with no domain knowledge | buttons, fields, cards, list items, badges, dialogs/sheets, the localization layer (digit conversion, `faNumber`, `jalaliDate`, money, label maps — §24.6c), directives (`Autofocus`, safe-area), pure utils | booking/user/provider models, feature API calls, feature state, "current provider" | `core/config`, Angular, RxJS |
| `features/` | Business slices: routes' page components, feature API clients, DTOs, feature state, feature-specific components | everything that names a domain concept and is used by one area (or by `communication`, see §22.3) | cross-feature imports of another feature's internals, app-wide singletons, shell chrome | `core/*`, `shared/*`, its own files, and **only** `features/communication`'s public route components (§22.3) |

### 22.2 Dependency matrix

Rows may import columns marked ✅; ❌ is forbidden and must be caught in review (no linter exists today — §13.10; an import-boundary rule is a Phase 3 follow-up, not a new dependency now).

| from \ to | `core` | `shared` | `layouts` | `features/*` | `features/communication` |
|---|---|---|---|---|---|
| `core` | ✅ | ❌ | ❌ | ❌ | ❌ |
| `shared` | ✅ (config only) | ✅ | ❌ | ❌ | ❌ |
| `layouts` | ✅ | ✅ | ✅ (shell chrome) | ✅ routes only | ✅ routes only |
| `features/*` | ✅ | ✅ | ❌ | ✅ own slice | ✅ public entry only |
| `app.routes.ts` / `app.config.ts` | ✅ | ❌ | ✅ | ✅ | ✅ |

Three consequences worth stating explicitly:

1. **`core` must not import `features`.** That is the rule that keeps `AuthenticateService`, the interceptors and the guards movable without a cascade. It also forbids the tempting shortcut "the interceptor navigates to the customer home" — the interceptor may only know `/auth/login` (as it does today) and must get any other destination from `core/config`.
2. **`shared` must not import `features`.** A `shared/ui/provider-card` would silently couple `shared` to the provider feature; provider cards live in `features/provider/components/`.
3. **`layouts` may reference feature *routes*, not feature *internals*.** A layout imports route arrays (or nothing at all, since `app.routes.ts` composes children), never a feature service.

### 22.3 Feature-to-feature communication

The only cross-feature dependency the product genuinely needs is "show this conversation" from both the customer and provider areas, and "open the booking" from a notification. Options considered:

| Option | Verdict |
|---|---|
| Customer and provider each own a copy of conversations/messages | ❌ duplicates ~6 components, paging logic, attachment upload/download and read-state handling; the backend serves one participant-scoped API for both `[guide §10]` |
| A global store both features write to | ❌ no demonstrated need; ADR-5 |
| **`features/communication` as an independent feature with public route components, composed by route config** | ✅ **chosen** |

The backend settles the argument: the conversation/message/attachment endpoints live under `/api/v1/customer/conversations`, are participant-scoped (`[guide §10.2]`), and use the same permissions for both sides. There is no provider-side conversation controller. A provider and a customer literally call the same routes with the same DTOs. So `communication` is **one feature, two mounts**: `/customer/messages/**` and `/provider/messages/**` both lazy-load the same standalone components; the active layout supplies the chrome.

Communication rules, in order of preference:

1. **Route navigation** (`routerLink` / `Router.navigate`) — the default. Features never import each other to "open" something; they link to a URL.
2. **Shared contract in `core` or `shared`** — e.g. `ApiResponse<T>`, `PagedResult<T>`, `PermissionName`, `Money`, `jalaliDate` pipe. Value types and pure helpers only.
3. **Query parameters / route data** — pass a booking id, a conversation id, a `reference`; the receiving feature re-fetches authoritative state from the API (mandatory for payment and booking status, §28.3).
4. **Public entry point barrel** — only `features/communication/index.ts` may be imported by another feature, and only for: `ConversationListPage`, `ConversationPage`, `conversationRoutes`. Everything else in that feature is private.

```mermaid
flowchart LR
    subgraph cust["features/customer"]
        CB["bookings"]
        CN["notifications"]
        CD["dashboard"]
    end
    subgraph prov["features/provider"]
        PB["bookings"]
        PP["profile / services / schedule"]
    end
    subgraph comm["features/communication (public entry only)"]
        CL["ConversationListPage"]
        CP2["ConversationPage"]
        CU["attachments"]
    end
    subgraph pub["features/public-booking"]
        PBK["provider page + booking flow"]
    end
    subgraph adm["features/admin"]
        AU["users / sessions / fee"]
    end

    CB -->|"routerLink /customer/messages/:id"| CL
    PB -->|"routerLink /provider/messages/:id"| CL
    CD -->|"notification deep link"| CB
    PBK -->|"internal returnUrl → re-validate slot → create → gateway"| CB
    CN -->|"deep link"| CB
    CL --> CP2
    CP2 --> CU
    PBK -. "X new booking, no API yet: poll on focus" .-> CB
```

No arrow in that diagram points from `admin` into another feature, and none points into `features/*` from `core`, `shared` or `layouts` (except through route config).

The single cross-area edge, `public-booking → customer`, is a *navigation* edge, not a dependency: authentication returns the visitor to the booking route with a safe internal `returnUrl`, the flow re-fetches availability and re-verifies the slot, and only then submits (`POST /customer/bookings`). There is deliberately **no** post-login redirect to `/customer/bookings/:id`: no booking exists before submission, and the documented contract has no booking-detail endpoint (§28.2 #1).

### 22.4 Rules that prevent circular dependencies

1. **One direction only:** `app → layouts → features → shared → core`. A feature that needs a shell capability (safe area, bottom-nav height) reads a CSS variable or a `shared/ui` spacing token, not the layout.
2. **No feature imports a sibling's service, model folder or internal component.** If it is needed twice, it is either a `shared` helper, a `core` contract, or a public entry point (§22.3 rule 4).
3. **Feature state is provided at the feature's route boundary**, not in `root`, so a lazily loaded feature cannot accidentally become an app-wide singleton with stale data (§30).
4. **Barrels only at documented public entry points** (`features/communication/index.ts`, temporary migration barrels §31.2). Barrels that re-export a whole feature are banned because they defeat lazy loading.
5. **DTOs are owned by the feature that calls the endpoint.** The same backend shape needed by two features (e.g. a booking reference) is duplicated deliberately rather than exported cross-feature — small duplication is cheaper than coupling, and the guide's snapshots make the shapes stable.
6. **Review check instead of tooling:** because there is no ESLint today, each migration PR states its new imports and the reviewer checks them against §22.2. A boundary rule can be added in Phase 3 if churn justifies it.

---

## 23. Proposed folder structure

### 23.1 Tree `[plan]`

`(e)` = exists today at that path · `(m)` = moved/adapted · `(n)` = new, created only when the feature is actually built

```text
src/
  app/
    app.ts, app.html                      (e) single <router-outlet>
    app.config.ts                         (e) providers; gains provideZonelessChangeDetection only if v21 needs it explicitly
    app.routes.ts                         (e) → becomes the area composition root (§24.5)

    core/
      auth/
        auth-session.service.ts           (m) ← core/services/authenticate.ts (same public API initially)
        token-storage.service.ts          (m) ← core/services/TokenStorage/token-storage.ts
        auth.models.ts                    (n) LoginResponse / RefreshTokenResponse / UserFullDataResponse,
                                             currently non-exported interfaces inside authenticate.ts
        refresh-coordinator.ts            (n) single-flight refresh (§25.2)
        area-access.service.ts            (n) provider-profile probe + provider capability signal (§25.4a)
      permissions/
        permission-names.ts               (n) const PERMISSIONS = { ... } — same strings, one source
        permission.service.ts             (m) permission derivation + hasPermission/hasAny/hasAll
      api/
        http.service.ts                   (m) ← core/services/http.ts
        api-response.ts                   (m) ← models/api-response.ts
        paged-result.ts                   (m) ← models/paginations/pagination.ts
        api-error.ts                      (n) typed error mapping used by toast + inline states
      interceptors/
        authenticate.interceptor.ts       (m) ← core/interceptors/authenticate-interceptor.ts
        toast.interceptor.ts              (m) ← core/interceptors/toast/toast-interceptor.ts
      guards/
        authenticate.guard.ts             (m)
        permission.guard.ts               (m) hasPermissionGuard + hasAnyPermissionGuard
        provider-profile.guard.ts         (n) /provider capability gate: probes GetMyProfile (§25.4a)
        area-entry.guard.ts               (n) post-login landing choice (§25.4b)
      config/
        api.config.ts                     (m) single origin source (§27)
        app-settings.ts                   (n) non-API settings (page size, upload limits, polling intervals)
        app-identity.ts                   (n) the only source of the product name: `{ displayName: 'کاربن', titleTemplate }` (§24.6b)
      services/
        toast.service.ts                  (m) ← core/services/toast/toast.ts
        notification-signalr.service.ts   (m) ← core/services/SignalR/notification-signalr.ts

    layouts/
      auth-layout/                        (m) ← layout/auth-layout/
      admin-layout/                       (m) ← layout/admin-layout/ (sidebar + header kept until Phase 5,
                                             then converted to the mobile shell per ADR-11)
      public-layout/                      (n) minimal chrome; no auth
      customer-layout/                    (n) mobile app bar + bottom nav
      provider-layout/                    (n) mobile app bar + bottom nav + "provider" entry
      shell/                              (n) shared shell pieces: app-bar.ts, bottom-nav.ts,
                                             safe-area.css — imported by customer/provider layouts
                                             (NOT by admin, which keeps its own sidebar/header)

    shared/
      ui/                                 (n) design-system primitives (Phase 4; specified in Phase 2)
        button/ icon-button/ text-field/ textarea/ select/ checkbox/ radio/ switch/
        badge/ card/ list-item/ bottom-sheet/ dialog/ snackbar/ skeleton/ empty-state/
        error-state/ stepper/ segmented-control/ load-more/
      forms/
        field-wrapper.ts                  (n) label + hint + error presentation
        validators.ts                     (n) phone, nationalCode, password, cross-field (run on normalized digits)
        form-error.pipe.ts                (n) first-error → Persian message
      i18n/
        digits.ts                         (n) Persian/Arabic-Indic/Latin digit conversion + input normalization (§24.6c)
        labels.ts                         (n) `LabelMap<T>` type + shared technical→Persian label maps (status, currency, …)
      components/
        permission/                       (e) ← shared/components/permission/
        data-list/                        (e) ← shared/components/data-list/ (admin only, until migrated)
      directives/
        autofocus.ts, safe-area.ts        (n)
      pipes/
        fa-number.pipe.ts                 (n) ۰۱۲۳ + grouping, sourced from `shared/i18n/digits.ts`
        jalali-date.pipe.ts               (n) Jalali (Persian) calendar display only — no zone conversion
        relative-time.pipe.ts             (n) "۳ دقیقه پیش"
      utils/
        calendar.ts                       (n) Jalali↔Gregorian calendar conversion/formatting (zone-free)
        timezone.ts                       (n) explicit provider-ZoneId/offset conversion; no hard-coded zone
        datetime.ts                       (n) UTC-instant parsing/formatting, DateOnly/TimeOnly handling
        money.ts                          (n) amount + the record's own currency (IRT→تومان, IRR→ریال); no conversion, no assumed unit
        query-params.ts                   (n) Gridify filter/order encoding, one implementation

    features/
      auth/
        login/                            (m) ← features/Authenticate/login/
        register/                         (m) ← features/Authenticate/register/
        auth.routes.ts                    (n)
      admin/
        dashboard/                        (m) ← features/dashboard/index/
        users/
          list/                           (m) ← features/dashboard/users/list/
          form/                           (m) ← features/dashboard/users/form/
          user.service.ts                 (m) ← core/services/Users/user-service.ts  (see §26.3 note)
          user.models.ts                  (m) ← models/Users/user.ts
        sessions/                         (m) ← features/dashboard/UserSessions/list/
        platform-fee/                     (n) GET/PUT admin/platform-booking-fee (§28)
        roles/ permissions/               (n, BLOCKED) only after seed gaps are fixed (§28.2)
        admin.routes.ts                   (n)
      public-booking/
        booking-intent.ts                 (n) safe returnUrl build/parse for the auth detour (§28.5)
        provider-page/                    (n) /p/:slug
        service-list/                     (n)
        availability/                     (n) /p/:slug/availability
        booking-create/                   (n) date+slot+confirm step
        payment-result/                   (n) /payment/result?reference=… (opaque; status read from the API)
        public-booking.api.ts             (n) /public/*, /payments/status/*
        booking-flow.state.ts             (n) route-scoped selection state
      customer/
        bookings/                         (n) list + detail + history + cancel/reschedule
        notifications/                    (n) list + unread count + mark read
        customer.routes.ts                (n)
      provider/
        profile/                          (n) create/get/update/activate/slug
        services/                         (n) list/form/activate/deactivate
        schedule/                         (n) weekly ranges + exceptions
        bookings/                         (n) provider list + confirm/complete/no-show
        provider.routes.ts                (n)
      communication/                      (n) public entry: index.ts
        conversations/                    (n) list
        conversation/                     (n) thread + composer + poll/refresh read state
        attachments/                      (n) picker, size/type pre-check, download via authorized endpoint
        communication.api.ts, communication.models.ts, communication.routes.ts

  styles/
    tokens.css                            (n) Phase 2 semantic tokens (:root custom properties)
    base.css                              (n) reset/typography/mobile base, replacing the 6-line styles.css
    legacy.css                            (n) explicit boundary for the vendored template (§27.4)
  index.html                              (e) vendor <link>s stay during migration (§27.4)
```

### 23.2 Per-folder contract

| Folder | Responsibility | Belongs | Must not be placed there | Depends on |
|---|---|---|---|---|
| `core/` | App-wide infrastructure and the only place that knows the auth contract | session, permissions, HTTP, interceptors, guards, API origin | any page, any booking/user DTO used by a screen, any feature service | Angular/RxJS only |
| `layouts/` | One shell per audience; composes routes and navigation | app bar, bottom nav, admin sidebar/header, `<router-outlet>`, layout guards, SignalR start/stop | data loading, business rules, feature components beyond route targets | `core`, `shared`, `shared/ui` |
| `shared/ui/` | Design-system primitives (Phase 4; specified in Phase 2) | anything reusable and domain-free, with tokenised CSS and `OnPush` | a component that calls the API or knows a `Booking` | `core/config`, tokens CSS |
| `shared/forms/` | Field composition + validation presentation | field wrapper, validators, error pipe | feature-specific forms | `shared/ui` |
| `shared/components/` | Legacy-but-reusable components kept until migrated | `Permission`, `DataList` (admin) | new product UI (goes to `shared/ui`) | `core` |
| `shared/pipes/`, `shared/utils/` | Pure, testable helpers | date/number/money formatting, query encoding | anything with state or HTTP | nothing but TS |
| `features/auth/` | Login, register, captcha; ends session on failure | pages, captcha calls, redirect target | permission derivation (that is `core`) | `core/auth`, `shared/forms` |
| `features/admin/` | Existing admin capability + platform fee | users, sessions, dashboard, fee | customer/provider UX, mobile shell | `core`, `shared` (incl. `DataList`) |
| `features/public-booking/` | Anonymous funnel: provider → service → availability → create → payment result | pages, `public/*` API client, flow state, `booking-intent` | customer booking lists (owned by `customer`) | `core/api`, `shared/ui` |
| `features/customer/` | Signed-in customer's bookings + notifications | list/detail/history, cancel/reschedule, notifications | provider booking management, admin tables | `core`, `shared/ui`, `communication` public entry |
| `features/provider/` | Provider profile, services, schedule, provider bookings | CRUD forms, schedule editor, booking actions | customer booking creation, admin fee | `core`, `shared/ui`, `communication` public entry |
| `features/communication/` | Conversations, messages, attachments for **both** sides | pages, API client, upload/read state | participant auth decisions (server-side), booking rules | `core`, `shared/ui` |

### 23.3 Depth and naming rules `[plan]`

- **Maximum depth: `features/<area>/<sub-area>/<file>`.** No `features/customer/bookings/list/components/card/...`; three levels under `features/` is the cap. The tree above already hits it.
- **File naming follows the repo's existing, non-CLI style**: `user-list.ts`, `booking-detail.ts`, `auth-session.service.ts` — but new service files carry the `.service.ts` suffix so `core` vs `feature` services are distinguishable. Existing files keep their names until they move (§31).
- **No `index.ts` barrels** except the two documented public entry points and temporary migration barrels (§31.2).
- **One class per file**, template and styles colocated (`booking-detail.ts|.html|.css`), matching current practice.
- **`loadComponent` per page**, `loadChildren` per feature area — never eager-import a feature `[verified: `AdminLayout` is the only eager import today, and it stays eager because it is the shell]`.
- **No empty folders.** A folder in §23.1 is created in the step that creates its first real file (§31). `admin/roles` and `admin/permissions` stay uncreated while blocked.

---

## 24. Angular technical decisions

Nothing in this section is implemented. It fixes conventions so Phase 4+ code does not drift. All of it is compatible with the installed stack (§4): Angular 21 standalone + zoneless, TypeScript 5.9 strict, RxJS 7.8, no UI library, no state library.

### 24.1 Components

| Kind | Rule |
|---|---|
| **All components standalone** | `standalone: true` is implicit in v21; no `NgModule` is introduced. `importProvidersFrom(ReactiveFormsModule)` in `app.config.ts` stays for compatibility, but new components still import what their template uses. |
| **Page component** | One per route. Lives at `features/<area>/<sub-area>/<page>.ts`, ends in `Page` in the class name only where the name would otherwise collide (e.g. `BookingDetailPage`). Fetches its own data through its feature service, owns its loading/empty/error state, and renders at most a screenful of composition. Target ≤ ~250 lines of TS; if it grows past that, extract presentational children. |
| **Presentational component** | Takes `input()` signals, emits `output()`, calls nothing. Lives beside its page, or in `shared/ui` if domain-free. No `HttpClient`, no `Router` unless it is a link. |
| **Feature-specific component** | Domain-aware, reusable inside one feature only (e.g. `SlotPicker`, `BookingStatusBadge`, `WorkingRangeEditor`). Not exported outside the feature. |
| **Change detection** | `OnPush` on every new component (today only 4 use it — §3). Zoneless means a missed signal is a missed render, so state must be signals, not plain fields. |
| **DI style** | `inject()` in new code (matches the newer files); constructor DI only in files being moved unchanged. |
| **Template syntax** | `@if` / `@for` / `@switch` control flow; `@for` always with `track`. No `*ngIf`/`*ngFor` in new templates (existing templates keep theirs until touched). |
| **Inputs/outputs** | Signal `input()`/`input.required()`/`output()`/`model()` — matching `Permission` and `DataList` today. No `@Input()` decorators in new code. |
| **Accessibility** | Every interactive element has an accessible name; icon-only buttons get `aria-label`; toasts/errors announced via `role="alert"`. Verified in Phase 4+ at 320–430 px. |

### 24.2 State management

**Signals are the read path; RxJS is the transport.** No NgRx, no component store, no new state dependency (ADR-5).

| State | Where | Mechanism | Lifetime |
|---|---|---|---|
| Session / current user | `core/auth/auth-session.service.ts` | one `BehaviorSubject<UserFullData\|null>` retained for API compatibility + `signal`s (`currentUser`, `userName`, `permissions`) derived from it. **One writer.** | app |
| Permissions | `core/permissions/permission.service.ts` | `computed` from the session's permission set; synchronous `hasPermission(string): boolean` (call sites require sync — §12) | app |
| Token holder | `core/auth/token-storage.service.ts` | in-memory fields, unchanged semantics | app |
| Feature pages | feature folder | `signal`/`computed` inside the page or a feature store | page/route |
| Multi-step flow | `features/public-booking/booking-flow.state.ts` | `@Injectable({providedIn: 'root'})` guard? **No** — provided on the flow's route, so leaving the flow discards it | booking flow |
| List paging/filter | feature list page | mirrors `BaseList`'s signal shape (`items/loading/error/page/pageSize/rowCount/totalPages`) — reuse `BaseList` where the admin Gridify contract fits, otherwise a feature-local equivalent | page |
| Cross-route cache | feature service | short-lived `signal` cache only where the API is expensive and staleness is harmless (e.g. provider public profile). Never for bookings, payments, notifications, messages. | feature |
| Server truth after mutation | always refetch | bookings/payments/notifications/messages must re-read from the API after a mutation `[guide §4, §7]` | — |

Rules:

1. **Signals for anything a template renders.** No manual `ChangeDetectorRef`.
2. **RxJS for HTTP, interceptor operators, debounced search, and multi-request composition.** A subscription that outlives the component uses `takeUntilDestroyed()`.
3. **No duplicate sources of truth.** If `AuthSessionService` holds the user, no page caches a copy of the user for display. If a feature store holds a list, the server is refreshed rather than a second local array being maintained.
4. **`BehaviorSubject` is frozen API, not a pattern to copy.** Only `AuthSessionService` may keep it until every `currentUser$` consumer is migrated (Phase 4+).
5. **No state in `shared`.** A `shared/ui` component never owns application state.
6. **Route-scoped providers for feature state** (`providers: [BookingFlowState]` on the flow route) so a lazily loaded feature cannot leak state across sessions.

### 24.3 Data access

```text
page/component
   └─ feature service (features/<area>/*.api.ts | *.service.ts)
        └─ HttpService (core/api/http.service.ts)  ← prefixes API origin, withCredentials: true
             └─ HttpClient → authenticateInterceptor → toastInterceptor → network
```

| Concern | Convention |
|---|---|
| **Client per feature** | One service per feature area (`user.service.ts`, `public-booking.api.ts`, `communication.api.ts`). No god-service. Methods named after intent (`getMyBookings(query)`), not after verbs (`get`). |
| **Envelope** | Backend always returns `{ data, isSuccess, status, message, errors }` → `ApiResponse<T>` in `core/api`. Feature services unwrap **once** and expose `Observable<T>` (throwing on `isSuccess === false`) so components never re-check `isSuccess`. Existing callers that inspect `isSuccess` keep working during migration. |
| **DTOs** | Interfaces owned by the feature, matching backend JSON exactly, including enum **names** (the API uses `JsonStringEnumConverter` `[guide §2.5]`) and `DateOnly`/`TimeOnly` as strings. No `any`. `noPropertyAccessFromIndexSignature` is on, so index signatures need bracket access. |
| **Paged results** | `PagedResult<T> = { items, page, pageSize, rowCount, totalPages }` (already the real shape). Query params: `page`, `pageSize`, plus `filter`/`orderBy` where the endpoint supports Gridify. |
| **Query encoding** | Gridify filter/order strings are built in **one** helper (`shared/utils/query-params.ts`), replacing `UserList.buildFilter()`'s inline template. Same output as today (pinned by `user-service.spec.ts` / list behaviour). |
| **Errors** | Two layers: `ToastInterceptor` (global, existing Persian mapping) and a feature-local `errorMessage` signal for inline states. A feature never shows a toast for an error the global interceptor already toasted; it uses the inline state for retryable screens. Field-level validation errors from `400` `ResultDTO.errors` map onto form controls where the endpoint names the field (§24.4). |
| **Loading/empty/error** | Every list/detail screen has explicit `loading`, `empty`, `error` signals and renders the three `shared/ui` states. No screen renders "nothing" while loading. |
| **Cancellation** | `switchMap` for search/typeahead and any request superseded by a newer one; `takeUntilDestroyed()` for the rest. No manual `unsubscribe` (today only `Index` does it — §9). |
| **Retries/timeouts** | No blanket retry. `API_CONFIG.timeout` (currently unused) is applied per call only where the UX needs it (payment status polling). Never retry `POST` booking/payment mutations. |
| **Uploads** | `POST /customer/conversations/{id}/messages/attachments` is multipart; `HttpClient` with `FormData`, progress events surfaced by the composer. Limits come from the backend (`5 MiB`/file, `4`/message) and are pre-checked client-side as UX only. |
| **Binary downloads** | Attachments are fetched as `Blob` through the authorized endpoint and turned into an object URL; no raw storage paths exist in any response `[guide §10.5]`. |

### 24.4 Forms

| Rule |
|---|
| **Reactive Forms only**, typed (`FormGroup<{...}>`) — `FormBuilder.nonNullable` for new forms. No template-driven forms in new code. |
| **One `shared/forms/field-wrapper`** provides label, hint, required marker, `aria-describedby`, and the first error message; every field uses it, so error presentation is identical across features. |
| **Client validation mirrors backend rules where they are known** (phone required, password ≥ 8, national code, message ≤ 2000 chars, amount > 0) and is never treated as authoritative `[guide §8]`. |
| **Validation timing:** errors appear on blur or on submit attempt, not on every keystroke; submit is disabled while `invalid || submitting` (matches `Login`'s existing approach). |
| **Server errors:** the `400` error list is attached to controls when a matching field name exists, otherwise shown above the form. `409` (conflict, e.g. slot taken) renders as an inline alert with a "choose another time" action, never a generic toast alone. |
| **Persian numerals** in display via `faNumber` pipe; inputs use `inputmode` (`tel` for phone, `numeric` for codes/amounts) so the mobile keypad is correct. Values posted to the API stay Latin digits (backend integer/string expectations unchanged). |
| **Destructive confirmation** | `shared/ui/dialog` (or bottom sheet on mobile) replaces `window.confirm` (`UserSessionList.revokeSession`). |
| **No cross-field magic** | Password confirmation and date/time pairs get explicit group validators in `shared/forms/validators.ts`. |

### 24.5 Routing

Principles:

1. **Lazy at feature boundaries.** `app.routes.ts` composes areas; each area exposes `<area>.routes.ts` with `loadChildren`. Pages use `loadComponent`. `AdminLayout` stays eager (it is the shell for `/dashboard`, as today).
2. **Layouts are parent routes.** `path: 'customer'` + `component: CustomerLayout` + `canActivate: [authenticateGuard]` + `children`. A layout never contains a page's logic.
3. **Three guard tiers** (details in §25.4): `authenticateGuard` on the layout, permission guard(s) on the page, and — for `/provider/**` only — a **capability** guard that proves a `ServiceProviderProfile` exists (§25.4a). An **area-entry** guard exists only where a landing decision is needed (`/` after login, §25.4b).
4. **Session restoration happens once per navigation, at the layout.** `authenticateGuard` already re-fetches the user when `isLoggedIn()` is false; new areas reuse it unchanged instead of each adding a `resolve`.
5. **URL changes are independent of folder moves.** Moving `features/dashboard/**` → `features/admin/**` keeps `/dashboard/**` (§26.4). A URL rename is a separate change with explicit `redirectTo` entries for every old path and a test.
6. **Explicit redirects replace the wildcard's silence.** The catch-all `{ path: '**', redirectTo: '/dashboard/index' }` is replaced by: explicit redirects for the five dead paths (§26.5), a `not-found` page, and a wildcard that lands there (ADR-4).
7. **Titles and scroll:** each route gets a `title` (`'ورود | نوبت'` style) and `provideRouter(routes, withInMemoryScrolling({scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled'}))` — needed for mobile back-navigation feel.
8. **No `canMatch` role sniffing.** Access control is permission-based; `canActivate` reads the already-loaded permission set.

Target route composition `[plan]`:

```mermaid
flowchart TD
    ROOT[""] --> AUTH["/auth — AuthLayout"]
    ROOT --> PUB["/ — PublicLayout"]
    ROOT --> CUST["/customer — CustomerLayout + authenticateGuard"]
    ROOT --> PROV["/provider — ProviderLayout + authenticateGuard"]
    ROOT --> ADM["/dashboard — AdminLayout + authenticateGuard (existing URLs)"]

    AUTH --> L["login (+ internal returnUrl)"]
    AUTH --> RG["register (+ internal returnUrl)"]

    PUB --> HOME["landing / provider link entry"]
    PUB --> PP["/p/:slug — provider public profile"]
    PUB --> AV["/p/:slug/availability"]
    PUB --> BK["/p/:slug/book — resumes from returnUrl"]
    PUB --> PR["/payment/result?reference=…"]

    CUST --> CB["/bookings"]
    CUST --> CBD["/bookings/:id"]
    CUST --> CH["/bookings/:id/history"]
    CUST --> CN["/notifications"]
    CUST --> CM["/messages"]

    PROV --> PD["/dashboard"]
    PROV --> PP2["/profile"]
    PROV --> PS["/services"]
    PROV --> PSCH["/schedule"]
    PROV --> PB["/bookings"]
    PROV --> PM["/messages"]

    ADM --> AI["/index"]
    ADM --> AU["/users/list"]
    ADM --> AF["/platform-fee"]
    ADM --> AS["/user/sessions"]
```

`/dashboard/users/create|edit/:id|view/:id` keep their current paths and guards; they are omitted above for brevity, not removed.

### 24.6 Internationalization, RTL and formatting

| Concern | Decision |
|---|---|
| Language | **Persian only, in every area and every phase.** No English UI, no language option, no language switcher, no runtime locale toggle. `index.html` keeps `lang="fa" dir="rtl"`; `dir` is never toggled at runtime. |
| Product name | «کاربن» on every user-facing surface, from one constant (`core/config/app-identity.ts`, §24.6b). Technical identifiers are not renamed (§24.6d). |
| Localization framework | **None.** No `@angular/localize`, no i18n runtime, no translation library. Copy is Persian in templates, as today. Future localization readiness means: no Persian copy inside `core`/`shared/utils`, and no concatenated sentences in TS (use full template strings) — so extraction later is mechanical. |
| Numbers — display | Persian digits via the `faNumber` pipe, sourced from `shared/i18n/digits.ts`; grouping separator applied; `null`/`undefined` → `—`. |
| Numbers — input | Numeric inputs accept Persian (۰-۹), Arabic-Indic (٠-٩) and Latin (0-9) digits; `normalizeDigits()` converts to Latin **before** validation and submission. API payloads always carry Latin digits. |
| Money | `amount` is a **whole number of units in the record's own `currency`** and is displayed verbatim with that unit: `1000` + `IRR` → «۱٬۰۰۰ ریال», `1000` + `IRT` → «۱٬۰۰۰ تومان», unknown code → verbatim, `null` currency → number only. No conversion, no ÷10/×10, no cross-currency total, no assumed default (§24.6e, §24.6c). |
| Calendar (Jalali) | Persian-calendar presentation only: `Intl.DateTimeFormat('fa-IR', { calendar: 'persian' })` centralised in `shared/pipes/jalali-date.pipe.ts` + `shared/utils/calendar.ts`. It converts a calendar date for display; it performs **no** time-zone conversion. No new date library. Gregorian values from the API are converted only at the render boundary, never in a request payload. |
| Provider-local wall clock | `DateOnly` / `TimeOnly` values (`AvailableSlotDTO.StartTime/EndTime`, schedule ranges, `date` query params) are already provider-local. Render them verbatim; never pass them through `new Date(...)`, never shift them by the phone's zone. Booking creation posts `date` + `startTime` exactly as received (§28.3). |
| UTC instants | `StartAtUtc` / `EndAtUtc` / `CreatedAt` / `ExpiresAt` / `VerifiedAt` are instants. Parse and format them through `shared/utils/datetime.ts`; when the payload also carries an offset-bearing value (`StartLocal`/`EndLocal` as `DateTimeOffset`, `StartOffset`/`EndOffset` per slot) prefer **that** value over any client-side conversion. |
| Direction | RTL everywhere, inherited from `<html dir="rtl">`. Logical CSS properties only (`margin-inline-start`, `inset-inline-end`, `padding-block`). No `left`/`right`, no `float`. `dir="ltr"` is used **only** for technical values (phone, email, national code, URLs, reference codes), never for layout. |
| Icons | Directional icons (back/forward, chevrons, send) mirror with `[dir]`; non-directional icons (bell, user, calendar) never mirror. Icon-only buttons require a Persian `aria-label`. |
| Fonts | **Decided (§24.6e):** `primary-font` = **IRAN Yekan**, `secondary-font` = **Estedad**, at weights 400/500/700 (300 available, unused by the scale), self-hosted in the **`en-num`** build and declared in `styles/base.css` before the vendor CSS is removed. Today the vendor `rtl.css` loads the `fa-num` build, which must not survive: the font may not remap digits, because Persian digits come from the pipeline only. `core.css`'s `Rubik` stays a fallback; `public/assets/fonts/{IRANSans-web.woff,IranianSansRegular.ttf}` are unreferenced and not the active font. |
| Copy ownership | Copy is natural Persian written by the feature that renders it; no Lorem Ipsum, no English template string, no placeholder Latin sentence. Shared *labels* for technical values live in label maps (§24.6c), not in components. |
| Time zone (resolution) | The browser time zone is **never** assumed to be the provider's `[guide §5]`. Three inputs, three rules: (1) `AvailableSlotsDTO.TimeZoneId`, `PublicServiceProviderDTO.TimeZoneId`, `ServiceProviderProfileDTO.TimeZoneId` and `CustomerBookingDTO.ProviderTimeZoneId` name the provider's zone; (2) `AvailableSlotDTO.StartOffset`/`EndOffset` and `CustomerBookingDTO.StartLocal`/`EndLocal` are the authoritative offset for a specific instant — **prefer them over any conversion**; (3) `shared/utils/timezone.ts` converts only with an **explicit, browser-supported** `timeZone` argument (`Intl.DateTimeFormat({ timeZone })`). No module may default to `Asia/Tehran` or any other fixed zone. A provider `TimeZoneId` is a .NET `TimeZoneInfo` identifier, which is **not** guaranteed to be accepted by `Intl` (§24.6a), so an unverified identifier is never used for conversion. |

### 24.6a Time-zone interoperability rules `[plan — refined in R2]`

The API's `TimeZoneId` values come from .NET (`TimeZoneInfo`), not from the browser. On Windows the server may return a **Windows** id (`"Iran Standard Time"`); on Linux the same code path may return an **IANA** id (`"Asia/Tehran"`). `Intl.DateTimeFormat` accepts only IANA-style ids and throws `RangeError` for anything else. The frontend therefore treats a zone id as an *unverified hint*, not as a conversion input.

| Input | Rule | If it cannot be honoured |
|---|---|---|
| `AvailableSlotDTO.StartTime`/`EndTime` | Provider-local wall clock. Render verbatim; never parse with `new Date(...)`. | — (no conversion needed) |
| `AvailableSlotDTO.StartUtc`/`EndUtc` | UTC instants. Format with an explicit zone, or show the provider's local value instead. | show the local value + label |
| `AvailableSlotDTO.StartOffset`/`EndOffset`, `CustomerBookingDTO.StartLocal`/`EndLocal` | Authoritative offset for that instant. **Prefer these** for display; formatting with the offset never needs a zone id. | — (always available where they are sent) |
| `TimeZoneId` (provider profile / public provider / `ProviderTimeZoneId`) | Never the browser's zone; never a default. Pass to `Intl` only after verification that it is a browser-supported id. | use offsets/local values; label the zone as "به وقت ارائه‌دهنده" without naming a zone |

Rules:

1. **Preference order:** API-supplied local value or offset → verified IANA mapping → nothing. Client-side conversion using a zone id is the *last* resort, never the first.
2. **No implicit zone.** `new Intl.DateTimeFormat('fa-IR', {...})` without `timeZone` is forbidden in provider-context code: it silently uses the phone's zone, which is exactly the bug this rule exists to prevent. The only exception is explicitly viewer-time display, which must be labelled as such.
3. **Explicit and guarded.** Every `Intl` call passes `timeZone` and is wrapped so a `RangeError` degrades to the offset/local value instead of breaking the screen.
4. **Windows → IANA requires a verified mapping.** If production returns Windows ids, a small explicit mapping table (id → IANA) plus a unit test per row is required; a heuristic (string replacement, prefix guessing) is **not** acceptable, and an unmapped id is treated as unsupported rather than converted approximately.
5. **No fixed zone constant anywhere** — not `Asia/Tehran`, not `UTC` as a stand-in for a provider zone. Literal zone ids appear only in tests.
6. **Calendar ≠ zone.** `shared/utils/calendar.ts` (Persian calendar presentation) never converts zones; `shared/utils/timezone.ts` never decides which calendar is used; `shared/utils/datetime.ts` handles instants and `DateOnly`/`TimeOnly`.
7. **Failure is visible, not silent.** A screen that cannot honour a conversion shows the provider-local value or the raw offset and says which it is showing — it never falls back to the viewer's zone as if it were the provider's.

Q-P1-11 (§34.3) now gates **two** things: the onboarding zone picker *and* any browser-side conversion that depends on the accepted identifier catalogue. Screens that use only API-supplied local values and offsets are not gated.

### 24.6b Product identity, Persian-only and RTL contract `[plan — added in R3]`

These are product requirements, not a translation task that can be deferred. They apply to every phase from Phase 3 onward and to every area listed in §21.1.

**Identity rules.**

1. The displayed name is **«کاربن»** exactly, in Persian script. The romanised "Karbon" may appear in repository documents and package metadata, never in the UI.
2. The name comes from **one** constant: `APP_IDENTITY.displayName` in `core/config/app-identity.ts`. `index.html`'s `<title>` and the document-title suffix derive from it; no component or template hardcodes «کاربن» (tested, §32.3 #16).
3. Surfaces that must show it: browser title, login and register, the public funnel and payment-result pages, customer and provider shells, the admin shell and sidebar brand, onboarding, confirmation dialogs, empty/error/forbidden states, toasts, validation messages and tooltips.
4. The previous names `Store`, `store`, `Store.Frontend` and any template brand may not appear in the UI. Existing Persian admin wording that names the *admin dashboard* instead of the product (e.g. the login subtitle) is rewritten in the same phase that touches the screen (§26.8).

**Persian-only rules.**

5. All user-facing labels, headings, descriptions, buttons, menus, form labels, placeholders, hints, validation messages, errors, notifications and help text are natural Persian. Literal translations that read awkwardly are rejected in review; the goal is native phrasing, not word-for-word mapping.
6. No English template text, no third-party example copy, no Lorem Ipsum, no English placeholder. Technical values may appear in Latin inside a Persian sentence (phone number, email, reference code) and are marked `dir="ltr"` where the bidi algorithm would otherwise reorder them.
7. No English language option and no language switcher. `@angular/localize`, an i18n runtime and any translation library stay out of the project (ADR-18).
8. Backend-supplied English text is **never rendered raw**: known error `message`/`status` values are mapped to Persian in `core/api/api-error.ts`, and an unmapped error falls back to a Persian generic message. This matters today — the API returns `"Login successful"` and `"Tokens Expired login again"`.

**RTL and typography rules.**

9. RTL is a property of the shell and the design system, never of an individual page: `<html dir="rtl">` is set once, primitives use logical properties, and a page may not re-implement direction.
10. Persian text stays readable at 320, 360, 390 and 430 CSS px: no letter-spacing on Persian, line-height ≥ 1.7 for body copy, no fixed-width containers sized for Latin strings, and truncation only where the full value is reachable another way.
11. Numerals follow §24.6c and §24.6e in both directions: Persian digits on screen and produced by the pipeline only, Latin digits on the wire, and no font-level digit mapping.

**How each phase inherits this** (§31.3a): Phase 3 is structural and changes no copy; Phase 4 builds the identity constant, the formatting layer and the auth/brand copy; Phase 5 rewrites and reviews copy screen by screen while re-skinning admin; Phase 6 audits every screen; Phase 7 ships features Persian-only from their first commit. A phase is **not accepted** while a screen it owns shows Latin UI copy, a placeholder brand, or a raw English API message.

### 24.6c Localization and formatting layer `[plan — added in R3]`

One layer, three responsibilities, no overlap. Everything user-facing goes through it; nothing else formats dates, numbers or money.

| Helper | Location | Contract | Must not |
|---|---|---|---|
| `toPersianDigits(value)` / `toLatinDigits(value)` | `shared/i18n/digits.ts` | Character-level conversion between ۰-۹, ٠-٩ and 0-9, idempotent, preserves separators and non-digit characters | format numbers, add grouping, or touch dates |
| `normalizeDigits(input)` | `shared/i18n/digits.ts` | Converts every accepted digit form to Latin for validation and submission; applied at the form boundary and again before a numeric payload is built | be applied to a display value that is already Persian |
| `faNumber` pipe | `shared/pipes/fa-number.pipe.ts` | Persian digits + grouping; `null`/`undefined` → `—` | return Latin digits or parse a localized string back to a number |
| `jalaliDate` pipe + `calendar.ts` | `shared/pipes/jalali-date.pipe.ts`, `shared/utils/calendar.ts` | Gregorian instant/`DateOnly` → Jalali display with Persian month names, via `Intl.DateTimeFormat('fa-IR', { calendar: 'persian' })` | convert a time zone, or change a value that is sent to the API |
| `formatAmount(amount, currency)` | `shared/utils/money.ts` | Renders the amount with the label of its **own** currency: `IRT` → تومان, `IRR` → ریال, unknown code → code verbatim, `null` → grouped number with no unit; whole units exactly as received (§24.6e) | assume تومان, convert IRR↔IRT, sum records with different currencies, or read a global default |
| `LabelMap<T>` + domain maps | `shared/i18n/labels.ts` (type), `features/*/**.labels.ts` (values) | Maps a raw technical value to its Persian label; unknown value renders the raw value | invent a state, translate the value that is sent back, or key a map by a Persian string |
| `datetime.ts` / `timezone.ts` | `shared/utils/` | UTC instants, `DateOnly`/`TimeOnly`, explicit-zone conversion (§24.6a) | decide the calendar, or default to any zone |

Rules:

1. **One direction per boundary.** Wire values stay exactly as the API sends them; Persian presentation happens at render. Persian digits are never sent to the backend.
2. **No formatting in components.** No bare `| date:` (that is today's `yyyy/MM/dd HH:mm` bug in the user list), no `toLocaleString()`, no inline `Intl` call, no hand-rolled digit replacement in a template. Review rule, not a wish.
3. **Currency travels with the amount.** Every DTO that carries an amount is rendered with its own `currency` field; where the DTO's currency is `null`, the number is shown without a unit and the gap is recorded. The platform fee is the concrete case: the domain default is `IRT` while the seeded row is `IRR`, so the screen shows «ریال» because the record says so (§24.6e).
4. **Dates are display-only conversions.** Jalali conversion never changes a request value: `date`/`startTime` are posted exactly as the API provided them (provider-local, §24.6, §28.3).
5. **Normalization is not formatting.** Digit normalization runs on input and before submit; the display pipe runs on output. Neither calls the other.
6. **Unknown values are honest.** An unmapped enum label, unknown currency code or unsupported zone id is shown as-is with Persian context, never silently replaced by a guess.

### 24.6d Displayed labels vs technical identifiers `[plan — added in R3]`

Persian-only applies to the **experience**, not to the contract. The following are untouchable and are never translated in code, requests or responses:

API routes and HTTP contracts · JSON property names · DTO/model property names · enum values on the wire · permission identifiers (`perm:*` strings and the strings in `PERMISSIONS`) · role identifiers (`SuperAdmin`, `User`) · database field names · namespaces, class/file names and internal identifiers · SignalR event and method names · payment-gateway parameters and callback contracts.

Presentation mapping happens in one direction only:

| Raw value (unchanged on the wire) | Displayed label |
|---|---|
| `Pending` (payment status) | «در انتظار تأیید» |
| `Paid`, `Failed`, `Expired`, `RequiresReconciliation` | «پرداخت‌شده», «ناموفق», «منقضی», «در حال بررسی» |
| `IRT` / `IRR` | «تومان» / «ریال» |
| `SuperAdmin` role name, if ever displayed | «مدیر کل» (display only; the identifier is unchanged) |

Rules: label maps are keyed by the raw value and live with the feature that owns the value; a form submits the raw value, never the label; a Persian string never appears where the backend expects an enum; no route, permission or DTO is renamed "for readability" (§24.6b, §24.6d).

### 24.6e Money and numeral presentation — resolved `[resolved in R4 — Q-P1-13, Q-P1-14]`

Two questions that Phase 1 deliberately left open are now settled. Neither answer changes a wire contract; both constrain Phase 2's tokens, Phase 4's helpers and Phase 5's platform-fee screen.

**Money semantics (Q-P1-13).** Evidence: `PlatformBookingFeeDTO(Amount decimal, Currency string)`; a live authenticated `GET /api/v1/admin/platform-booking-fee` on 2026-12-04 returned `{"amount":1000.00,"currency":"IRR","updatedAt":"2026-11-18T20:33:17.2478793"}`; `PaymentAmount.TryConvert` casts `(long)amount` and sends the same code to ZarinPal (minimum 1000 IRR / 100 IRT) with no rescale `[verified]`; `BookingDTO`, `ProviderBookingDTO`, `ServiceDTO`, `PaymentRedirectDTO`, `PaymentStatusDTO`, `PaymentResultDTO` each carry their own `Currency`, and `BookingDTO`/`ProviderBookingDTO`/`ServiceDTO`/`PaymentStatusDTO`/`CustomerBookingDTO.PlatformFeeCurrency` allow it to be null.

| # | Rule |
|---|---|
| 1 | An `amount` is a **whole number of units in its own `currency`** and is displayed verbatim with that unit's Persian label: `1000` + `IRR` → «۱٬۰۰۰ ریال». No `÷10`, no `×10`, no conversion to the other unit. 1000 IRR is not «۱۰۰ تومان» in this UI. |
| 2 | The label comes from the **record only** — never `PlatformSettings.DefaultCurrency`, never a literal. The platform-fee screen shows «ریال» while the domain default is `IRT`; that is the record speaking, not a bug. |
| 3 | The backend refuses to rescale, so the UI must not invent a rescale. If a value looks implausibly small (a `1000 IRR` fee is a 100-Toman fee), that is a **product** decision about the stored value, not a formatting decision. |
| 4 | **No unit switch in display.** The only place a unit is chosen is the platform-fee form's currency field; it submits `{amount, currency}` unchanged and re-reads the record after saving. A record later saved as `IRT` displays in تومان because the record changed. |
| 5 | **No cross-currency totals.** A sum or aggregate may combine records only when every `currency` is identical; mixed currencies render as separate labelled lines per code with no combined total. No conversion is ever used to make a total possible. |
| 6 | A `null`/missing currency → the number is shown grouped and **without a unit**. A screen that needs a unit for that value records it as a backend gap instead of assuming تومان. |
| 7 | Persian sentences about money name no unit ("هزینه رزرو", "مبلغ قابل پرداخت"); the unit exists only on the formatted amount, so copy can never contradict the record. |
| 8 | Every amount passes through `formatAmount`; no template writes a currency word or a digit-grouping expression directly (§24.6c rules 1–2). |

**Numeral and font strategy (Q-P1-14).**

| Decision | Value | Why |
|---|---|---|
| Families | `primary-font` = **IRAN Yekan**, `secondary-font` = **Estedad** — both already vendored (weights 300/400/500/700 for each) | no new family, no CDN, no added licence surface |
| Weights in the type scale | **400** body and inputs, **500** labels/list titles/emphasis, **700** headings, app-bar title and amounts; 300 stays available but is not loaded by the scale unless Phase 2 finds a display use | load only what the scale uses; Persian Text metrics differ from the Latin template, so fixed template heights are never reused |
| Digit mapping | **Pipeline only** — Persian digits come from `faNumber`/`toPersianDigits`; the font never maps digits | obeys §24.6c rule 5, and keeps technical Latin values (phone, email, national code, reference code, URLs, currency codes) in Latin glyphs |
| Font build | self-host the **`en-num`** build (`public/assets/vendor/fonts/farsi-fonts-en-num` + `farsi-fonts-styles-en-num`) in step 11, replacing today's `fa-num` import | the `fa-num` faces render Latin digits as Persian shapes, so a phone number or an `IRR` code would look Persian and stop being copyable; it is also the double-conversion risk named in §34.1 |
| Inputs | Persian, Arabic-Indic and Latin digits accepted; `normalizeDigits` converts to Latin before validation and submit; an input value is never piped | a display pipe on a bound control would corrupt the submitted number |
| Forbidden | `font-variant-numeric`, `letter-spacing` on Persian, `text-transform`, per-component `font-family` overrides, a second webfont stack | one typographic source; RTL and numeral correctness stay properties of the design system |

Concretely, the only app-level change this decision implies is **two `@import` lines** in the self-hosted font stylesheet at step 11 (`rtl.css` lines 3–4 today), plus declaring the families in `styles/base.css`. Nothing in `src/**` changes for R4. Licensing: both families already ship inside the repository; step 11 copies the distribution's licence/attribution file beside the self-hosted `woff2` files and keeps no CDN reference. A redistribution confirmation is a release note, not a technical gate.

Verification lives in §32.3 #15 and §17 items 14–16: a Persian amount and a Latin phone number must both render in their intended scripts in the same font, and `styles/base.css` must import the `en-num` stylesheet, not `fa-num`.

---

## 25. Authentication and authorization migration strategy

This is the highest-risk area. The rule is: **behaviour is preserved, defects are fixed only with a test that pins both the old and the new expectation.**

### 25.1 What must not change `[verified against source]`

1. Cookie-based auth: `withCredentials: true` on every verb in `HttpService`; **no** `Authorization` header anywhere (ADR-1).
2. Login payload exactly `{ phone, password, rememberMe, captchaId, captchaAnswer }` to `admin/Authentication/LoginWithPassword`, captcha first.
3. `TokenStorageService` in-memory semantics (set on login, cleared on logout, never persisted).
4. `admin/Authentication/RefreshToken` is never intercepted; a retried request is retried **once**.
5. Refresh failure → local state cleared → `/auth/login`.
6. Guard behaviour: `authenticateGuard` restores the session via `GET admin/Users/GetUserWithRolePermissions`; `hasPermissionGuard` shows the warning toast and redirects to `/dashboard/index`.
7. `AuthenticateService`'s public members used by templates/guards (`isLoggedIn`, `hasPermission`, `hasAnyPermission`, `hasAllPermissions`, `getCurrentUser`, `currentUser$`, `currentUser`, `userName`, `restoreSession`, `logout`, `fetchUserWithRolePermissions`, `generateCaptcha`, `login`, `register`). Names survive the move (§31.2).
8. Interceptor order `authenticateInterceptor` → `toastInterceptor` (a recovered 401 must never toast).
9. `sessionStorage.user_info` holds identity only, never a token.

### 25.2 Single-flight refresh

**Problem today** `[verified]`: `isRefreshing`, `refreshTokenSubject`, `getIsRefreshing`, `setIsRefreshing` and `refreshToken()` exist with **no callers**; N concurrent 401s each `POST RefreshToken`. With refresh-token rotation, all but one refresh can invalidate the others.

**Design** `[plan]`: one shared in-flight observable, created on the first 401 and reused by every other 401 until it settles. No new dependency, no `BehaviorSubject` coordination, no changes to the cookie contract.

```ts
// core/auth/refresh-coordinator.ts  (PLAN — not created)
let inFlight: Observable<void> | null = null;

export function refreshOnce(auth: AuthSessionService): Observable<void> {
  if (inFlight) return inFlight;                       // join the existing refresh

  inFlight = auth.refreshToken().pipe(
    map(response => {
      if (!response.isSuccess) throw new Error('refresh-failed');
    }),
    finalize(() => { inFlight = null; }),               // next 401 starts a new cycle
    shareReplay({ bufferSize: 1, refCount: false }),    // late joiners get the same result
  );
  return inFlight;
}
```

```ts
// core/interceptors/authenticate.interceptor.ts  (PLAN — shape only)
export const RETRIED = new HttpContextToken<boolean>(() => false);

export const authenticateInterceptor: HttpInterceptorFn = (req, next) => {
  // 1. refresh + logout are never retried through a refresh
  if (req.url.includes('Authentication/RefreshToken') || req.url.includes('Authentication/Logout')) {
    return next(req);
  }
  return next(req).pipe(
    catchError(error => {
      if (error.status !== 401 || req.context.get(RETRIED)) return throwError(() => error);
      return refreshOnce(inject(AuthSessionService)).pipe(
        switchMap(() => next(req.clone({ context: req.context.set(RETRIED, true) }))),
        catchError(refreshError => {
          inject(AuthSessionService).logoutAndRedirect();   // subscribes internally
          return throwError(() => refreshError);
        }),
      );
    }),
  );
};
```

Guarantees this preserves or establishes:

| Requirement | How |
|---|---|
| `withCredentials` kept | the refresh goes through `HttpService`/`AuthenticateService.refreshToken()`, unchanged |
| refresh endpoint excluded | URL check retained (first branch) |
| one retry only | `RETRIED` context token marks the cloned request; a second 401 propagates |
| parallel 401s share one refresh | `inFlight` + `shareReplay` |
| failure → clear + redirect | single `logoutAndRedirect()` entry point, used by the interceptor and SignalR |
| no infinite refresh loop | refresh/logout never enter the retry branch |
| no error toast on recovered 401 | interceptor order unchanged |

Tests required **before** this lands (they fail on today's code, pass on the new one): 3 concurrent 401s → exactly **1** `RefreshToken` POST and 3 successful retries; retried request returning 401 again → no second refresh, error propagates; refresh `isSuccess:false` → one logout, one redirect; logout request returning 401 → **no** refresh attempt.

```mermaid
sequenceDiagram
    participant C1 as Request A
    participant C2 as Request B
    participant I as authenticateInterceptor
    participant R as refreshOnce()
    participant API as Backend

    C1->>I: GET /bookings -> 401
    C2->>I: GET /notifications -> 401
    I->>R: refreshOnce() (creates inFlight$)
    I->>R: refreshOnce() (joins inFlight$)
    R->>API: POST Authentication/RefreshToken (1 call, cookies)
    API-->>R: 200 + rotated cookies
    R-->>I: complete
    I->>API: retry A (RETRIED=true)
    I->>API: retry B (RETRIED=true)
    API-->>I: 200 / 200
```

### 25.3 Logout

**Problem today** `[verified]`: `AdminLayout.onLogout()` and `Header.onLogout()` call `authService.logout()` without subscribing; the cold `POST admin/Authentication/Logout` never runs. Cookies survive; a reload re-authenticates. Only the SignalR force-logout path subscribes.

**Design** `[plan]`: logout is a local-first, server-best-effort operation with a single owner. One method, one redirect, no caller decides the order.

```ts
// core/auth/auth-session.service.ts  (PLAN)
logout(): Observable<void> {
  this.clearLocalState();                     // sync: subject, signals, permissions, tokens, sessionStorage
  return this.http.post('admin/Authentication/Logout', {}).pipe(
    timeout(3_000),                           // a dead server must not trap the user
    map(() => void 0),
    catchError(() => of(void 0)),             // best effort: local logout already happened
  );
}

logoutAndRedirect(returnUrl?: string): void {
  this.logout().subscribe({ complete: () => {
    this.signalr.stop();
    void this.router.navigate(['/auth/login'], returnUrl ? { queryParams: { returnUrl } } : {});
  }});
}
```

Properties:

- **Server call always happens** when online, because the owner subscribes.
- **Local state always clears**, even offline, because it is cleared before the request.
- **Navigation always happens**, because it is in `complete` (and `catchError` already swallows), not in a success-only branch.
- **SignalR stops** on every logout (today it is never stopped — §5.6).
- **`Authentication/Logout` is excluded from refresh-retry** (§25.2), so a 401 there cannot trigger a refresh that resurrects the session.
- Call sites shrink to `authService.logoutAndRedirect()` in `AdminLayout`, `Header` and `NotificationSignalRService`; `logout()` remains public for tests and non-navigating uses.

Required tests: clicking logout issues exactly one `POST Authentication/Logout`; local state is cleared **and** navigation to `/auth/login` happens even when the POST errors (mocked 500) and even when it times out; SignalR `stop()` is called; bootstraps with no `sessionStorage` token.

### 25.4 Permission resolution and guard strategy

**Problem today** `[verified]`: `fetchUserWithRolePermissions()` sets permissions to `userData.roles.flatMap(r => r.permissions)`. The top-level `UserFullData.permissions` (declared in `models/Users/user.ts`) is ignored, so a directly-granted `UserPermission` never passes a frontend check. This is pinned by an existing test that asserts the current (wrong) behaviour.

**Target: one resolver, union of every source the backend supplies.**

```ts
// core/permissions/permission.service.ts  (PLAN)
function resolvePermissions(user: UserFullData): ReadonlySet<string> {
  const fromRoles = (user.roles ?? []).flatMap(role => role.permissions ?? []);
  const direct = (user.permissions ?? []).map(p => p.name);
  return new Set([...fromRoles, ...direct]);
}
```

Why a union is the right shape:

- If the backend already populates `permissions` correctly, users with direct grants start working — a fix, not a regression.
- If it returns only direct grants, roles keep working through the first term.
- If it returned **everything** (a superset), the union would over-grant. That was the one dangerous case; it is now excluded by backend source (below).

**Resolved from backend source (Q-P1-2).** The response's `permissions` array is **direct grants only**, not a superset of role permissions:

| Fact | Evidence |
|---|---|
| `GET /admin/Users/GetUserWithRolePermissions` loads the caller through `GetByIdWithRolesAndPermissionsAsync` and maps to `UserWithRolePermissionsDTO` | `src/Application/Store.Application/Handlers/Users/Queries/GetUserWithRolePermissionsHandler.cs` |
| `UserWithRolePermissionsDTO` = `(Id, FirstName, LastName, Phone, Email, NationalCode, CreatedAt, Roles: List<RoleDetailDTO>, Permissions: List<PermissionDTO>)` | `src/Application/Store.Application/DTOs/Users/UserWithRolePermissionsDTO.cs` |
| The map fills `Permissions` from `src.UserPermissions` (the `UserPermission` join) and `Roles[].permissions` from each role's `RolePermissions` — two disjoint sources | `src/Application/Store.Application/Mappings/UsersMappingProfile.cs` (`CreateMap<User, UserWithRolePermissionsDTO>`) |
| `User.UserPermissions` is the direct-grant collection; `User.UserRoles` is separate | `src/Domain/Store.Domain/Entities/Users/User.cs` |

Because the two arrays are disjoint by construction, the union is safe: it cannot over-grant. It fixes an under-grant today — a directly-granted `UserPermission` never passes the current frontend check. Step 8 is therefore unblocked (§31.3) and keeps its own tests: roles-only, direct-only, both, duplicates collapsed. `agents/swagger.json` still declares no schema for this response, which is why the evidence above is the mapping and the entity, not the Swagger file.

**Permission names become constants** `[plan]`: `core/permissions/permission-names.ts`

```ts
export const PERMISSIONS = {
  usersGetAllUsers: 'usersGetAllUsers',
  usersCreateUser: 'usersCreateUser',
  usersUpdateUser: 'usersUpdateUser',
  usersGetUserById: 'usersGetUserById',
  userSessionGetUserSessionsByUserId: 'userSessionGetUserSessionsByUserId',
  rolesGetAllRoles: 'rolesGetAllRoles',
  // provider / customer / communication names added per feature, copied verbatim from the guide
} as const;
export type PermissionName = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];
```

Only strings the backend actually seeds are added; every new one is copied from `agents/BOOKING_BACKEND_GUIDE.md §11` — never invented. Strings do not change, so `sidebar-menu.ts` and route guards keep their meaning.

**Guard strategy** (all composition, no role names):

| Area | Guards | Rationale |
|---|---|---|
| `auth/*` | none | anonymous |
| public booking | none | public endpoints `[guide §11.2]` |
| `/customer/**` (layout) | `authenticateGuard` + `hasPermissionGuard(PERMISSIONS.bookingsGetCustomerBookings)` | customer capability is a permission, and the seeded `User` role holds it `[verified: RolePermissionSeeder.cs]` |
| `/provider/**` (layout) | `authenticateGuard` + `providerProfileGuard` + `hasAnyPermissionGuard([serviceProvidersGetProfile, servicesGetAllServices, schedulesGetWorkingSchedule, bookingsGetProviderBookings])` | **a permission is necessary but not sufficient**: `User` holds every `serviceProviders*` permission, so a customer-only user passes a permission check. Only the profile probe proves provider capability (§25.4a) |
| `/dashboard/**` | unchanged per-route `hasPermissionGuard(...)` | preserving admin behaviour exactly |
| Communication mounts | the layout guard already covers auth; **no** extra permission guard | conversation/message permissions gate the API; adding a page guard would duplicate |
| Payment result page | none | `GET /payments/status/{reference}` is anonymous and opaque `[guide §11.2]` |

New factory `[plan]` — additive, existing `hasPermissionGuard` untouched:

```ts
export function hasAnyPermissionGuard(permissions: readonly PermissionName[]): CanActivateFn { ... }
export function hasAllPermissionsGuard(permissions: readonly PermissionName[]): CanActivateFn { ... }
```
Denial behaviour matches the existing one: warning toast + redirect. **Redirect target must stop being hardcoded `/dashboard/index`** for customer/provider areas, so it becomes a parameter with the current admin target as default (`/dashboard/index`), preserving today's behaviour for existing routes.

### 25.4a Provider capability is a profile, not a permission `[verified against backend source]`

The seeded `User` role holds **every** provider permission, so neither a role test nor a permission test can identify a provider:

| Fact | Evidence |
|---|---|
| `User` includes `serviceProviders{CreateProfile,GetProfile,UpdateProfile,ActivateProfile,DeactivateProfile,ChangeSlug}`, every `services*` and `schedules*` name, `bookingsCreateBooking`, `bookingsGetProviderBookings`, `bookingsConfirmBooking`, … | `src/Infrastructure/Store.Infrastructure/Persistence/Seeders/RolePermissionSeeder.cs` (`UserRolePermissionNames`) |
| `GetMyProfile` is gated by `perm:serviceProvidersGetProfile` — a policy the `User` role satisfies | `src/Presentation/Store.WebApi/Controllers/Admins/ServiceProviderController.cs` |
| The handler answers `NotFound` when the caller owns no profile: `ServiceProviderProfile.GetByUserIdAsync(currentUserService.UserId)` returned `null` | `src/Application/Store.Application/Handlers/Providers/Queries/GetMyServiceProviderProfileHandler.cs` |
| `ResultStatus.NotFound` maps to HTTP **404** carrying the `ResultDTO` envelope | `src/Presentation/Store.WebApi/Controllers/BaseController.cs` (`MapError`) |

Consequences (corrections of the earlier plan text):

1. **A permission check cannot identify a provider.** A plain customer holds `serviceProvidersGetProfile` and would pass a permission-only guard. Any statement that the provider area is "authenticated + provider permissions" is insufficient.
2. **Roles cannot either.** Only `SuperAdmin` and `User` exist, and the SPA is never given a claim that separates the two sides.
3. **The probe is `GET /api/v1/admin/ServiceProvider/GetMyProfile`.** Side-effect-free, scoped server-side to `ICurrentUserService.UserId`, no ids from the client. Its outcomes are unambiguous:

| Probe outcome | Meaning | Frontend behaviour |
|---|---|---|
| `200` + `ServiceProviderProfileDTO` | caller owns a profile | provider area allowed |
| `404` (`isSuccess:false`, `status:"NotFound"`, `"Service provider profile not found."`) | authenticated user **without** a profile — a normal state, not an error | offer onboarding (§25.4a.2); never a generic error toast |
| `403` | caller lacks `serviceProvidersGetProfile` | provider area not offered; permission-denied state |
| `401` | session expired | refresh path (§25.2) |
| network failure | unknown | do **not** deny permanently: retryable state; the customer area stays usable |

Response shape, copied from `src/Application/Store.Application/DTOs/Providers/ServiceProviderProfileDTO.cs`:

```ts
// core/auth/area-access.models.ts (PLAN — not created)
interface ServiceProviderProfileDTO {
  id: number; userId: number; slug: string; timeZoneId: string; isActive: boolean;
  bookingPolicy: {
    slotIntervalMinutes: number; minimumNoticeMinutes: number; maximumAdvanceBookingDays: number;
    cancellationCutoffMinutes: number; reschedulingCutoffMinutes: number; requiresProviderConfirmation: boolean;
  };
  createdAt: string; updatedAt: string | null;
}
```

`isActive` is **not** an access condition: an inactive provider still owns the profile. The area opens, with a persistent banner and the `ActivateProfile` action; reactivation never requires re-creating the profile.

`AreaAccessService` (in `core/auth`, app-scoped) runs the probe **once per session**, on the first authenticated layout init, caches a tri-state (`unknown | provider | customer-only`), exposes `providerProfile()`, `hasProviderProfile()` and `providerProfileState()`, and clears on login/logout (§25.3). It lives in `core` because both the guard and the shells need it and `core` must not import a feature (§22.2); this is the single `admin/*` call `core` is allowed to make, recorded here so it is not later "cleaned up".

#### 25.4a.1 Users who are both customers and providers

Membership is not exclusive: a provider keeps customer capability (`bookingsGetCustomerBookings`, notifications, conversations). Rules:

- **The URL decides the active area** — `/customer/**` or `/provider/**`. There is no stored "current area", no `?area=` query and no `localStorage` flag, so a deep link can never disagree with the chrome.
- Both areas stay reachable for such a user; only the *entry link* is conditional on the probe.
- Switching is a plain navigation (`AreaAccessService.switchTo('provider' | 'customer')` → `router.navigate`). Cross-area state is **not** preserved: lists are re-fetched and an unfinished edit form is abandoned. This is deliberate — server truth is re-read on area entry (§30.2).
- The switch control lives in the app bar / account sheet ("خریدار" / "فروشنده") and renders **only** when the probe says `provider` — never from a permission test.

#### 25.4a.2 Users without a provider profile

A customer-only user gets a defined path instead of a dead end:

1. `providerProfileGuard` on `/provider/**` turns a probe `404` into a redirect to `/provider/onboarding` — not to `/customer`, and not to a toast-only dead end.
2. Onboarding explains the provider profile and collects `slug`, `timeZoneId` and the optional `bookingPolicy`, then calls `POST admin/ServiceProvider/CreateProfile` (`perm:serviceProvidersCreateProfile`, held by `User`). Request shape `[verified]`: `{ slug, timeZoneId, bookingPolicy? }` (`CreateServiceProviderProfileRequest.cs`).
3. On success the probe cache is invalidated and the user lands on `/provider/profile`. A new profile is not active, so the screen shows the activation step; the public page is not live yet.
4. The account sheet shows "ارائه‌دهنده شوید" for `customer-only` users. That is the only discovery path — no inference, no guessing from permissions.
5. Slug uniqueness is enforced server-side (unique index); a `409`/`400` renders as a form error. The client never claims uniqueness. The accepted `timeZoneId` values are whatever `TimeZoneInfo.TryFindSystemTimeZoneById` accepts on the server platform (`src/Application/Store.Application/Commons/Time/ProviderClock.cs`), which is platform-dependent — see Q-P1-11 before building a picker. The same catalogue question also gates browser-side conversion from a provider `TimeZoneId` (§24.6a): until it is answered, screens display the API's local values and offsets rather than converting a zone id.

### 25.4b Area entry after login `[plan]`

`postLoginPath()` in `core/auth` returns `/customer/bookings` by default and honours `returnUrl` when it is an internal path. It does **not** send a provider to `/provider`: a user who is both still lands in the customer area, and the provider area is one tap away (§25.4a.1). Rationale: the default must be stable for every account, must not depend on a probe that may fail, and must not delay the post-login render with an extra request. The probe starts when the first authenticated shell initialises, so pure customers pay one request per session and nothing at login.

`area-entry.guard.ts` is therefore small: it only handles `/` (the public landing after the landing page exists) and `/provider` without a child path. It is not a dispatcher between the two authenticated areas — direct URLs always win, and neither area is ever "hidden" behind the other.

**`returnUrl` rules** (shared with the booking handoff, §28.5): internal path only — it must start with a single `/`, must not start with `//`, must not contain a scheme or `javascript:`, and must match an allowlisted prefix (`/customer`, `/provider`, `/dashboard`, `/p`); anything else is discarded and `postLoginPath()` is used. It is a navigation hint, never an authorization input, and it is honoured only after a session exists.

Remaining product decision (Q-P1-1, §34.3): whether the default landing should stay `/customer/bookings` for providers too, and whether the switch belongs in the app bar or the account sheet. Both are UI choices; they cannot change the guard or the probe contract above.

### 25.5 Header permission bug

`[verified]` `src/app/shared/components/header/header.html` uses:

```html
<app-permission hasPermission="userSessionGetUserSessionsByUserId">
```
while `Permission` declares a signal input named **`permission`**. The attribute is not a declared input, so the gate is inert and the sessions menu is always visible.

**Fix (Phase 3, with tests):** `[permission]="PERMISSIONS.userSessionGetUserSessionsByUserId"`.

Regression tests: (1) `Header` renders the sessions entry when the user has the permission; (2) it does not render it when the user lacks it; (3) `Permission` rejects an unknown attribute at compile time is *not* testable, so the guard is the two behaviour tests plus a template review.

### 25.6 Guards, session restoration and unauthorized navigation

Preserved as-is (§25.1 items 6, 8) with these additions:

| Situation | Target behaviour |
|---|---|
| No session, protected URL | `authenticateGuard` → refresh-fetch → on failure `/auth/login` (today's behaviour) |
| Session valid, lacks page permission | warning toast + redirect to the area's index (`/dashboard/index` for admin today) |
| Unknown URL | 404 page with links to the user's home area (replaces silent `/dashboard/index`) |
| Login success | `postLoginPath()` → `/customer/bookings` (or an internal `returnUrl`); never a provider-only landing (§25.4b) |
| Logout | `/auth/login`, SignalR stopped, cookies revoked server-side (§25.3) |
| Force logout (SignalR) | stop hub + `logoutAndRedirect()` (already subscribes today; unified) |
| Payment result | anonymous page; status always re-read from the API |

Client guards are **UX only**. Every page's data still arrives from an endpoint that enforces its own `perm:` policy and ownership `[guide §11.10]`. A frontend guard must never be described as a security control.

```mermaid
flowchart TD
    NAV["Navigation request"] --> AUTHG{"authenticateGuard\n(layout)"}
    AUTHG -->|"currentUserSubject != null"| AREA
    AUTHG -->|"no user"| REST["GET admin/Users/GetUserWithRolePermissions"]
    REST -->|"200"| AREA
    REST -->|"401 / error"| REF["401 → RefreshToken (single-flight)"]
    REF -->|"refresh ok"| REST
    REF -->|"refresh failed"| LOGIN["/auth/login"]

    AREA{"permission guard(s)"} -->|"granted"| PAGE["Render page"]
    AREA -->|"denied"| DENY["toast + area index"]

    PAGE --> API["API call"]
    API -->|"403"| BACK["Backend is authoritative: render forbidden state\n(do not silently retry)"]
    API -->|"401"| REF
```

---

## 26. Existing admin panel migration

### 26.1 Functionality map

| Existing functionality | Existing location `[verified]` | Target location `[plan]` | Migration strategy |
|---|---|---|---|
| Login (captcha + password) | `src/app/features/Authenticate/login/` (`Login`) | `features/auth/login/` | move + re-export barrel during the move; adapt only chrome to mobile later |
| Register | `src/app/features/Authenticate/register/` (`Register`) | `features/auth/register/` | same |
| Auth session / current user / permissions | `src/app/core/services/authenticate.ts` (`AuthenticateService`) | `core/auth/auth-session.service.ts` + `core/permissions/permission.service.ts` | **move whole**, keep public API; no split (§21.4) |
| Token holder | `core/services/TokenStorage/token-storage.ts` | `core/auth/token-storage.service.ts` | move, behaviour identical |
| HTTP wrapper | `core/services/http.ts` (`HttpService`) | `core/api/http.service.ts` | move, then add envelope helpers |
| Refresh-retry interceptor | `core/interceptors/authenticate-interceptor.ts` | `core/interceptors/authenticate.interceptor.ts` | move; single-flight fix is a **separate** step with tests (§31 steps 3, 7) |
| Toast interceptor | `core/interceptors/toast/toast-interceptor.ts` | `core/interceptors/toast.interceptor.ts` | move, order preserved |
| Auth guard | `core/guards/authenticate-guard.ts` | `core/guards/authenticate.guard.ts` | move, signature preserved |
| Permission guard | `core/guards/hasPermission/has-permission-guard.ts` | `core/guards/permission.guard.ts` | move; add `hasAny/hasAll` variants |
| Dashboard home (health) | `features/dashboard/index/index.ts` (`Index`) | `features/admin/dashboard/` | move; health check is an admin/ops screen, not a product screen; mobile card layout in Phase 5 step 15 (§26.7) |
| Platform booking fee | — (no UI today) | `features/admin/platform-fee/` | **new** screen over `GET/PUT admin/platform-booking-fee`; mobile form in Phase 5 step 15 (§26.7) |
| User list | `features/dashboard/users/list/` (`UserList`, `BaseList`) | `features/admin/users/list/` | move; keep `DataList` table for now, mobile list + filter sheet in Phase 5 step 14 (§26.7) |
| User form (create/edit/view) | `features/dashboard/users/form/` (`UserForm`) | `features/admin/users/form/` | move; split the three modes later only if the component keeps growing; mobile layout in Phase 5 step 14 (§26.7) |
| User sessions | `features/dashboard/UserSessions/list/` (`UserSessionList`) | `features/admin/sessions/` | move; replace `window.confirm` with the dialog/bottom-sheet primitive in Phase 4, mobile list in Phase 5 step 15 (§26.7) |
| User API client | `core/services/Users/user-service.ts` (`UserService`) | `features/admin/users/user.service.ts` | move **into the feature** — only admin screens call it, and `AuthenticateService` already bypasses it (§26.3) |
| Health UI client | `core/services/HealthCheck/health-check.ts` | `features/admin/dashboard/health-check.service.ts` | move into the dashboard feature |
| Toast service | `core/services/toast/toast.ts` (`ToastService`) | `core/services/toast.service.ts` | move; stay global (used by guards/interceptors) |
| SignalR force-logout | `core/services/SignalR/notification-signalr.ts` | `core/services/notification-signalr.service.ts` | move; lifecycle fixed in the logout step |
| Admin shell | `layout/admin-layout/` (`AdminLayout`) | `layouts/admin-layout/` | move; sidebar/header kept temporarily, converted to the mobile shell in Phase 5 (ADR-11) |
| Auth shell | `layout/auth-layout/` (`AuthLayout`) | `layouts/auth-layout/` | move |
| Sidebar | `shared/components/sidebar/` (`Sidebar`) | `layouts/admin-layout/sidebar/` | move: it is admin chrome, not shared UI |
| Header | `shared/components/header/` (`Header`) | `layouts/admin-layout/header/` | move + fix the permission binding (§25.5) |
| Permission gate | `shared/components/permission/` (`Permission`) | `shared/components/permission/` | **stays**; used by admin chrome and future features |
| List controller/table | `shared/components/data-list/{base-list,data-list}.ts` | `shared/components/data-list/` | **stays**; new mobile lists borrow `BaseList`'s signal shape, not the table |
| Menu config | `src/app/config/sidebar-menu.ts` | `layouts/admin-layout/sidebar-menu.ts` + `core/permissions/permission-names.ts` | move; dead entries removed (§26.5) |
| API config | `src/app/config/api.config.ts` | `core/config/api.config.ts` | move + single-source fix (§27) |
| Models | `src/app/models/**` (`api-response`, `paginations/pagination`, `Lists/ListQuery`, `Users/user`, `UserSession/UserSession`, `Sidebar/SidebarMenuItem`, `Captcha/CaptchaResponse`) | `core/api/*`, feature-local `*.models.ts` | split by owner (§26.3) |
| Global styles | `src/styles.css` (6 lines) | `styles/base.css` | replaced by Phase 2 base + tokens (no visual change yet) |
| Vendor CSS | `src/index.html` 11 `<link>`s + `public/assets/**` | unchanged, then `angular.json` `styles` (§27.4) | keep until admin screens are migrated |

### 26.2 Route map

| Existing path | Component | Guard | Target path | Target route handling |
|---|---|---|---|---|
| `/auth` | `AuthLayout` | — | `/auth` | keep |
| `/auth/login` | `Login` | — | `/auth/login` | keep (+ optional `returnUrl`) |
| `/auth/register` | `Register` | — | `/auth/register` | keep |
| `/auth` (empty) | redirect → `login` | — | same | keep |
| `/dashboard` | `AdminLayout` | `authenticateGuard` | `/dashboard` | keep component/guard; layout moves to `layouts/admin-layout` |
| `/dashboard/index` | `Index` | inherited | same | keep |
| `/dashboard/users/list` | `UserList` | `hasPermissionGuard('usersGetAllUsers')` | same | keep path + permission string |
| `/dashboard/users/create` | `UserForm` | `hasPermissionGuard('usersCreateUser')` | same | keep |
| `/dashboard/users/edit/:id` | `UserForm` | `hasPermissionGuard('usersUpdateUser')` | same | keep |
| `/dashboard/users/view/:id` | `UserForm` | `hasPermissionGuard('usersGetUserById')` | same | keep |
| `/dashboard/user/sessions` | `UserSessionList` | `hasPermissionGuard('userSessionGetUserSessionsByUserId')` | same | keep (note singular `user`) |
| `/dashboard/platform-fee` | *does not exist today* | `hasAnyPermissionGuard([platformBookingFeeGet, platformBookingFeeUpdate])` (planned) | same | **new** screen, built in Phase 5 step 15 (§26.7); SuperAdmin-only by permission |
| `/dashboard` (empty) | redirect → `index` | — | same | keep |
| `''` | redirect → `/dashboard/index` | — | `/` | **changes**: public landing; the admin redirect becomes `/` → post-login area (§24.5) |
| `**` | redirect → `/dashboard/index` | — | `**` | **changes**: 404 page (§26.5) |

**No admin URL is renamed in Phase 3.** `/dashboard/**` stays authoritative while the files move, so bookmarks, the sidebar's relative `route` values and every guard test keep working. Renaming to `/admin/**` is an optional later step with `redirectTo` entries — not part of this plan's committed steps.

### 26.3 Ownership decisions that change today's layout

- **`UserService`: `core` → `features/admin/users`.** It is imported only by `UserList`, `UserForm` and `UserSessionList` `[verified by search]`. `AuthenticateService` calls `admin/Users/GetUserWithRolePermissions` through `HttpService` directly, so no `core` code depends on `UserService`. Moving it removes an admin-specific dependency from `core` and satisfies §22.2.
- **`Sidebar`/`Header`: `shared` → `layouts/admin-layout`.** They render admin-template chrome, are permission-bound to the admin menu and have no second consumer. Leaving them in `shared` would make `shared` depend on admin navigation data.
- **`DataList`/`BaseList`: stay in `shared`.** `BaseList` is a paging/search pattern that mobile lists will reuse (with a different view), and `DataList` is still used by admin until Phase 5. Revisit only if the mobile list diverges enough that sharing becomes artificial.
- **`models/` folder is dissolved.** `api-response` + `pagination` + `ListQuery` → `core/api`; `Users/user.ts` → `features/admin/users/user.models.ts` (the auth-facing subset `UserInfo`/`UserFullData` → `core/auth/auth.models.ts`, because `AuthenticateService` needs them); `UserSession` → `features/admin/sessions/session.models.ts`; `SidebarMenuItem` → `layouts/admin-layout/`; `CaptchaResponse` → `features/auth/auth.models.ts`. This duplicates `UserSession`'s type into one owner instead of two (§9).

### 26.4 Service and model migration order

Move **leaf-first** to keep the tree compiling at every step: models → pure services (`ToastService`, `TokenStorageService`) → `HttpService` → `AuthenticateService` → interceptors/guards → layouts → admin feature. Temporary barrels (§31.2) absorb the import-path churn, so each step is a small, reviewable diff with a green build.

### 26.5 Dead and unsupported navigation

`[verified]` These targets do not exist as routes and are currently swallowed by the `**` wildcard:

| Target | Where referenced | Classification | Target decision |
|---|---|---|---|
| `/users` | `UserForm.goBack()`, `UserForm.updateUser()` success | **bug** — the list lives at `/dashboard/users/list` | fix to `router.navigate(['/dashboard/users/list'])` (Phase 3, with a test) |
| `/profile` | `header.html` (two links: the identity block and "پروفایل من") | **unsupported feature** — no self-profile endpoint exists in the contract; `UserFullData` is read-only and `UpdateUser` is an admin operation on another user's record | remove the links for now; render the identity block without `routerLink`; add a profile page only if a backend self-profile endpoint is introduced (Q-P1-4) |
| `settings` | `sidebar-menu.ts` → `dashboard/settings` | **unsupported feature** — nothing exists | remove the menu entry |
| `roles/list` | `sidebar-menu.ts` | **blocked** — `RoleController` exists `[guide §11.12]` but the exact seeded permission names are unverified and role mutation is broken (`rolesRemoveRole` never granted) | keep out of the UI until §26.6 is resolved |
| `permissions/list` | `sidebar-menu.ts` | **blocked** — same; note the entry reuses `rolesGetAllRoles`, almost certainly the wrong permission | keep out of the UI |

Replacing the wildcard (§24.5 rule 6) is what stops this class of bug from being invisible: after the change, an unknown path renders 404 instead of silently pretending to be the dashboard.

### 26.6 Admin roles and permissions — verified support vs. gaps

`[verified from guide §11.11–§11.12]`

- `RoleController` and `PermissionController` exist and apply `perm:` policies. Roles/permissions data is part of the identity module, not the booking module.
- The seeder defines **`SuperAdmin`** and **`User`** and grants all defined permissions to `SuperAdmin`.
- **`rolesRemoveRole`** is required by `RoleController.RemoveRole` but the seeder defines `rolesDeleteRole` instead → no role can remove a role.
- **`permissionsAssignPermissionToRole`** is required by `PermissionController.AssignPermissionToRole` and is not defined/granted → no role can change a role's permissions.
- `[blocked]` The exact list of seeded permission names for the remaining role/permission read endpoints (e.g. `rolesGetAllRoles`, `permissionsGetAllPermissions`) and the exact DTOs live in backend controllers that are **not in this repository**. `agents/swagger.json` does not carry policy names.

**Decision:** the admin UI does **not** expose role/permission screens in Phases 3–7. Building them would either ship buttons that always 403 or invite a frontend workaround for a backend seed defect. Re-enable only when: (a) the seeder grants the two missing permissions, (b) the read permissions are confirmed, and (c) the DTO shapes are read from the controllers. Until then the sidebar entries are removed (§26.5) and no route exists — an explicit gap, not an empty screen.

### 26.7 Mobile Admin migration — screens, order and acceptance criteria `[plan — added in R2]`

Phase 5 of the phase map (§31.3a) migrates the existing admin screens onto the **same** mobile Design System the customer and provider areas use (ADR-11). It is a UI migration, not a rewrite: endpoints, query parameters, permission strings, guards and URLs are unchanged, and every screen keeps its current behaviour while its presentation changes.

**Prerequisite and order.** Steps 11–12 (Phase 4) must be green first: the shell (`app-bar`, bottom nav/drawer), list/filter patterns, form fields and page states must exist. Then, one screen per commit:

| Step | Screen | Today `[verified]` | Mobile pattern | Mandatory tests | Acceptance criteria |
|---|---|---|---|---|---|
| 13 | Admin shell | `AdminLayout` + `Sidebar` + `Header` (desktop template) | app bar (title, account) + drawer for the existing menu; bottom nav only if the destination set is ≤ 4; safe-area insets | layout spec green; every `/dashboard/**` route still resolvable | every admin destination reachable at 320 px; no horizontal overflow; no route renamed |
| 14 | User management — list | `UserList` + `BaseList` + `DataList` table | list rows (name, phone, status), search field, filter bottom sheet, "load more" | query params (`page`, `pageSize`, sort, filter) identical to today; search/filter; empty + error + forbidden states | list renders at 320/360/390/430; create/edit/view/sessions entries reachable; permission denial shows the existing toast behaviour |
| 14 | User management — form (create/edit/view) | `UserForm` | one field per row, sticky submit, inline validation, section cards | payload per mode; validators; server `400`/`409` mapped to fields; cancel returns to the list | keyboard never covers the last field; submit disabled while saving; all three modes reachable by their current URLs |
| 15 | User sessions | `UserSessionList` | list + revoke action in a confirmation bottom sheet | revoke call + refetch; sheet confirm/cancel; empty state | destructive action is a sheet, never `window.confirm`; list readable at 320 px |
| 15 | Dashboard (health) | `Index` + `HealthCheckService` | stat/health rows as cards; no invented metrics | health service contract; error state | renders from the existing endpoint only; no fabricated counters |
| 15 | Platform fee | *new* — `GET/PUT admin/platform-booking-fee` | single form + current value + save | GET/PUT payload exact; `amount`/`currency` validation; SuperAdmin-only `403` state; no optimistic update | forbidden state honest for non-SuperAdmin; saved value re-read from the server; the unit is the record's own (`IRR` today → «۱٬۰۰۰ ریال», no ÷10 — §24.6e) |

Rules:

1. **API contracts and permissions are preserved.** No endpoint, query parameter, request body or permission string may change during the re-skin; the desktop table's paging/sorting/filtering must keep working through the mobile list.
2. **Tables become mobile lists.** No shrunk table, no horizontal scroll, no desktop breakpoint fork; filters move into a bottom sheet, and paging becomes "load more" with an explicit end state.
3. **Routes keep working.** `/dashboard/index`, `/dashboard/users/list`, `/dashboard/users/create|edit/:id|view/:id`, `/dashboard/user/sessions` and `/dashboard/platform-fee` stay as documented in §26.2, including guards.
4. **Legacy dependencies are removed per screen, not globally.** A screen's dedicated template markup/CSS is deleted in the commit that migrates it; shared template CSS is removed only in step 16, when no unmigrated screen uses it.
5. **Not in this migration:** role/permission screens (blocked by Q-P1-5), `admin/Reports/*` (out of scope pending Q-P1-8) and any new admin capability. They are explicit gaps, not empty screens (§26.5, §26.6).
6. **Screen-specific tests** are listed in §32.4; **acceptance** for every screen = `ng build` + `ng test` green, the mobile viewport check at 320/360/390/430 px, and the manual smoke of that screen (§17 items 10–11).
7. **Persian-only on every migrated screen.** Copy is rewritten or reviewed in the same commit, dates/numbers/amounts go through the Phase 4 pipes and label maps (§24.6c), and the acceptance adds "no Latin UI copy, no English backend `message`, RTL intact at 320 px" (§17 items 14–16, §26.8). A screen whose Persian copy is still pending is not migrated yet — it stays on the legacy template rather than shipping half-translated.

**When legacy CSS can be removed (step 16).** Only after *all* of the following hold: (a) steps 13–15 are merged and their acceptance passed; (b) the 11 template `<link>`s leave `src/index.html` — fixed into a bundle, or deleted with the stylesheets (step 11 proved they cannot be bundled as-is: broken `boxicons.css` font paths, ~1.9 MB against the 1 MB `initial` budget) — and `ng build` is warning-free again; (c) a global search shows no remaining use of template classes (`.row`, `.col-*`, `.card`, `.btn*`, `.table*`, `.form-control`, template JS helpers) outside the legacy stylesheet itself; (d) every migrated screen has been visually checked after removal, including Persian text rendering; (e) IRAN Yekan/Estedad are self-hosted in the **`en-num`** build and declared in `styles/base.css`, because today the vendor `rtl.css` loads the `fa-num` build and is the only thing loading the fonts at all (§24.6e, §27.4). Until then `styles/legacy.css` documents the boundary but the CSS stays loaded.

**Step-16 readiness note (found during step 13).** `layouts/auth-layout`, `features/auth/login` and `features/auth/register` are the remaining Bootstrap-marked surfaces outside `/dashboard/**`: they still use template form/button/grid classes. They are not in the steps 13–15 screen list, so they are scheduled **with step 15**; step 16 may not remove `app-legacy.css` until those three have been migrated to the Phase 4 primitives (`app-text-field`, `app-button`, `app-card`) and re-checked at 320–430 px.

### 26.8 Persian-only and identity migration inventory (existing app) `[plan — added in R3]`

What the existing app shows today `[verified]`, what it must become, and the phase that owns the change. This is the concrete worklist behind §24.6b; it is not a translation project, and it does not remove any functionality.

| Surface | Current | Required | Owning phase |
|---|---|---|---|
| Browser title | `<title>Store</title>` (`index.html`) | derived from `APP_IDENTITY.displayName` → «کاربن» | Phase 4 (step 12) |
| Shell brand | `sidebar.html` logo text `store` | «کاربن» (admin shell keeps its place in the layout) | Phase 5 (step 13) |
| App class title | `app.ts` `title = signal('Store.Frontend')` | identity constant; must never reach a template | Phase 4 (step 12) |
| Login copy | «برای دسترسی به داشبورد مدیریت خود وارد شوید.» (admin-only framing, no product name) | Karbon-facing wording for all audiences; no admin-only claim | Phase 4 (step 12) |
| Register copy | Persian, generic | review for Karbon identity and natural phrasing | Phase 4 (step 12) |
| User list dates | `user.createdAt` passed through Angular's bare `date` pipe with `yyyy/MM/dd HH:mm` (Gregorian, Latin digits) | `jalaliDate` + `faNumber` (§24.6c) | Phase 5 (step 14) |
| Email placeholder | `placeholder="example@example.com"` (`users/form/form.html`) | Persian hint/placeholder; the `dir="ltr"` technical input stays | Phase 5 (step 14) |
| Avatar fallback | `{{ user?.firstName?.charAt(0) || 'U' }}` (`header.html`) | first letter of the name or a Persian/neutral fallback — never a stray Latin `U` | Phase 5 (step 13) |
| Icon-only actions | view/edit/delete/disable/enable, bell, menu toggle, logout — icons without Persian `aria-label` | Persian `aria-label` on every icon-only control (also an a11y requirement) | Phase 5 (steps 13–14) |
| Menu labels | already Persian (`داشبورد`, `کاربران`, `نقش ها`, `دسترسی ها`) | kept; dead entries removed in step 9 for functional reasons, not copy | Phase 3 (step 9) |
| Validation/success text | Persian inline messages; server `message` shown raw by toasts | map known backend messages to Persian; Persian fallback (§24.6b rule 8) | Phase 4 (step 11) |
| Emails/phones/codes | Latin digits with `dir="ltr"` | display Persian digits where read-only; keep Latin on submit; `dir="ltr"` only on the value | Phase 4 (pipes) + Phase 5 (screens) |
| Template/demo assets | `assets/js/{config,helpers}.js`, `demo.css`, `vendor/**` with English comments, demo classes and `Rubik` fallback | never surfaced in UI; removed with the legacy boundary in step 16, after the Persian font is self-hosted | Phase 5 (step 16) |
| Backend English messages | e.g. `"Login successful"`, `"Tokens Expired login again"` | mapped to Persian; raw English never rendered | Phase 4 (step 11) |

Rules: no screen is migrated while its copy is still English or placeholder; no functionality is dropped to simplify localization (routes, permissions and calls are unchanged); newly introduced shared components must support RTL and Persian content by default (§29.2).

---

## 27. Environment and API configuration

### 27.1 Problems to fix `[verified]`

| Problem | Evidence |
|---|---|
| Production build calls localhost | `API_CONFIG.apiUrl` = `environment.production ? 'https://server.com/api/v1' : 'https://localhost:7071/api/v1'`; no `fileReplacements`, so `environment.production` is always `false` |
| Two config sources that can drift | `src/app/config/api.config.ts` and `src/environments/environment.ts` both hold an `apiUrl`; nothing reads the environment one |
| Origin and API path are hardcoded separately | `API_CONFIG.baseUrl` (`https://localhost:7071`) vs `apiUrl` (`.../api/v1`) |
| Unused timeout | `API_CONFIG.timeout` has no reader |
| Vendor CSS unresolved by the bundler | 11 warnings from `src/index.html` (§11.2) |

### 27.2 Target configuration `[plan]`

```text
src/environments/
  environment.ts              // development
  environment.production.ts   // production (added to angular.json fileReplacements)

// environment.ts
export const environment = {
  production: false,
  apiOrigin: 'https://localhost:7071',   // scheme + host + port only
  apiPrefix: '/api/v1',
};

// environment.production.ts
export const environment = {
  production: true,
  apiOrigin: '',   // REQUIRED before any deployment — real origin is not known (Q-P1-3)
  apiPrefix: '/api/v1',
};
```

`core/config/api.config.ts` derives everything from one source and is the **only** place that composes URLs:

```ts
export const API_CONFIG = {
  origin: environment.apiOrigin,
  apiUrl: `${environment.apiOrigin}${environment.apiPrefix}`,
  hubUrl: `${environment.apiOrigin}/hubs/notifications`,
  timeoutMs: 30_000,
} as const;
```

Rules:

1. **No URL literal in any feature or component.** `HttpService` prefixes `API_CONFIG.apiUrl`; SignalR uses `API_CONFIG.hubUrl`; health checks use `API_CONFIG.origin`.
2. **`apiOrigin` is never derived from `window.location`** — the SPA and API are separate origins in every environment today (`4200 → 7071`).
3. **Production origin is a deployment input, not a guess.** An empty value must fail loudly at startup (a one-line guard in `app.config.ts` for production builds) rather than silently calling a placeholder host. The real host stays an unresolved item.
4. **`fileReplacements`** are added to the `production` configuration in `angular.json` — a config-only change, alongside a unit test asserting: dev build resolves `https://localhost:7071/api/v1`, production build resolves `${fileReplacement.apiOrigin}/api/v1`.
5. **Cookie/credential behaviour is not environment-specific.** `withCredentials: true` stays unconditional. The cross-origin requirements (CORS with credentials, `SameSite`/`Secure` cookie attributes) are backend/deployment settings, documented in the manual checklist (§17 item 2); the frontend must never switch to a `Bearer` header for a production build (ADR-1).

### 27.3 Environment-specific settings beyond the API

These belong in `core/config/app-settings.ts`, not in feature code: default `pageSize`, booking-flow polling interval (payment status), attachment pre-check limits (`5 MiB`, `4` files — UI hints only), toast durations, and the "provider local date" format. None of them may encode a business rule the backend also enforces.

### 27.4 Legacy vendor CSS: controlled boundary

`[verified]` The 11 template stylesheets are loaded by `<link>` from `src/index.html` and left verbatim in `dist/.../browser/index.html`; the files are copied from `public/assets`. Admin markup depends on those global Bootstrap-like classes. The design system cannot coexist with an unconstrained global stylesheet unless the boundary is explicit.

**Incremental strategy (no premature removal):**

| Stage | Action | Gate |
|---|---|---|
| Phase 4 (step 11) | Create `src/styles/{tokens,base}.css` with semantic custom properties on `:root` and mobile base rules. Load them through `angular.json.styles` **after** nothing else changes. | New areas can use tokens; admin visuals unchanged |
| Phase 4+ | New feature components use only `app-`-prefixed classes + tokens; component styles, `OnPush`. No new use of template/Bootstrap utility classes. | Code review rule |
| Phase 4 (step 11) | `[verified — cannot be done without changing assets]` Bundling the 11 stylesheets through `angular.json` `styles` fails: `assets/vendor/fonts/boxicons.css` references `../fonts/boxicons.{eot,ttf,woff,woff2,svg}`, which do not exist (only `../fonts/boxicons/boxicons.*` does), so the Angular CSS resource plugin errors with "Could not resolve"; root-absolute paths (`/assets/css/demo.css`) fail too. The bundle would also add ~1.9 MB of CSS against the 1 MB `initial` error budget. The `<link>`s therefore stay in `src/index.html`, unchanged in order, until step 16. | 11 Beasties "Unable to locate stylesheet" warnings are accepted (inlining stays enabled); no new warning appears |
| Phase 5 (steps 13–15) | Migrate admin screens one at a time (§26.7); each screen's Bootstrap dependency is deleted with it. | Screen-by-screen visual check |
| Phase 5 (step 16) | Remove template CSS and `public/assets/vendor/css` + JS helpers when no consumer remains. | Global search proves no remaining class usage after steps 13–15, **and** IRAN Yekan/Estedad are self-hosted in `styles/base.css` as the `en-num` build (today the vendor `rtl.css` loads the `fa-num` build — §24.6e) |

**Containment rules until step 16:** new components must not override global element selectors (`a`, `input`, `table`), must not rely on `.row/.col-*/.card/.btn`, and must scope every rule inside their own component. `styles/legacy.css` is documentation-of-intent only — the actual legacy CSS stays in `index.html` until step 16, because moving it twice adds risk for no benefit.

**Step 11 finding (verified).** Moving the 11 `<link>`s into `angular.json` `styles` is not a config-only change: `boxicons.css` points at `../fonts/boxicons.*` while the repository only has `../fonts/boxicons/boxicons.*`, so the CSS resource plugin fails (`Could not resolve`), and the combined bundle (~1.9 MB) exceeds the `initial` 1 MB error budget. Fixing the font paths would edit vendored assets that are deleted in step 16 anyway. Decision: keep the 11 `<link>`s in `src/index.html` byte-identical and in order, keep `optimization.styles.inlineCritical` at its default (`true`), and accept the 11 Beasties "Unable to locate stylesheet" warnings until step 16, which either bundles or removes the files. `ng build` remains exit 0 with no warnings of its own.

Also recorded here (not changed in Phase 1): `src/index.html` sets `user-scalable=no, maximum-scale=1.0`, which blocks pinch-zoom and fails accessibility; the mobile viewport policy belongs to the design-system phase (specified in Phase 2, implemented in Phase 4).

---

## 28. Backend feature mapping

Everything below is copied from `agents/BOOKING_BACKEND_GUIDE.md` §11 and §5–§10. No endpoint, field, status or permission is invented. Where the guide does not state a DTO shape, the DTO column says so and the frontend must read the controller/handler before coding it.

### 28.1 Feature ↔ endpoint map

| Frontend feature | Endpoints (v1) | Auth | Permission policy | Request / response notes | Depends on | Backend gaps |
|---|---|---|---|---|---|---|
| **Provider public profile** | `GET /public/service-providers/{slug}` | anonymous | — | returns the active provider's public profile; field list not enumerated in the guide `[blocked]` | — | none known |
| **Public service list** | `GET /public/service-providers/{slug}/services` | anonymous | — | advertised `MinPrice`/`MaxPrice` is **not** a charge `[guide §1.3]` | provider profile | none known |
| **Availability** | `GET /public/service-providers/{slug}/availability?serviceId&date` | anonymous | — | `date` is `DateOnly` (provider-local); response carries UTC instants + local times + offsets | service list | none known |
| **Booking creation** | `POST /customer/bookings` | cookie JWT | `perm:bookingsCreateBooking` | body `providerSlug, serviceId, date, startTime`; response is `PaymentRedirectDTO` `(BookingId, PaymentId, PublicReference, Amount, Currency, PaymentStatus, BookingStatus, ExpiresAt, RedirectUrl)` with an `AwaitingPayment` booking; the browser is sent to `RedirectUrl`; client never supplies end/duration/price/fee/status | availability, service, payment | the booking id exists only in the create response and does not survive the full-page gateway round trip (§28.5) |
| **Booking payment** | `GET /customer/bookings/{bookingId}/payment`, `POST /customer/bookings/{bookingId}/payment/retry` | cookie JWT | `perm:paymentsGetBookingPayment`, `perm:paymentsRetryBookingPayment` | latest attempt/status for an owned booking; retry only while `AwaitingPayment` with a live hold | booking | reconciliation queue missing (§28.2) |
| **Payment result** | `GET /payments/status/{reference}` (authoritative), `GET /payments/zarinpal/callback?authority&status` (browser return, server-side 302 to the configured result page) | anonymous | — | route is `/payment/result?reference=…`; the reference is the only value the browser receives. Response is `PaymentResultDTO` = `PublicReference, PaymentStatus, BookingStatus, Amount, Currency, ReferenceId, IsPaid, IsPending, RequiresReconciliation, VerifiedAt, ExpiresAt` — **no booking id, no internal ids**. Unknown reference → `404` with the `ResultDTO` envelope. Success is never inferred from the URL (§28.3) | — | no reconciliation resolution endpoint (§28.2 #6); projection carries no booking id, so the page cannot deep-link to the booking |
| **Customer booking list** | `GET /customer/bookings` | cookie JWT | `perm:bookingsGetCustomerBookings` | query `status, paymentStatus, from, to, upcoming, page, pageSize, sortDirection`; offset instants, end-exclusive | — | no detail endpoint (§28.2) |
| **Booking detail** | — | — | — | `[blocked]` No `GET /customer/bookings/{id}` appears in the guide's endpoint list. A detail screen must either use a list item plus `/history` + `/payment`, or wait for a detail endpoint. Do **not** invent one. | list, history, payment | **missing endpoint (confirm)** |
| **Booking history** | `GET /customer/bookings/{id}/history` | cookie JWT | `perm:bookingsGetBookingHistory` | caller must own the booking; ordered rows with action + old/new status + times | booking detail | shares the detail gap above |
| **Booking lifecycle actions** | `POST /customer/bookings/{id}/{confirm,cancel,reschedule,complete,mark-no-show}` | cookie JWT | `bookingsConfirmBooking`, `bookingsCancelBooking`, `bookingsRescheduleBooking`, `bookingsCompleteBooking`, `bookingsMarkBookingAsNoShow` | confirm/complete/no-show are provider-only; cancel/reschedule are either party with provider cutoffs; reschedule body `date, startTime, reason?`; status does not change on reschedule | booking, availability (reschedule) | no reason requirement enforced for cancel (optional in guide) |
| **Provider booking list** | `GET /admin/ProviderBooking/GetProviderBookings` | cookie JWT | `perm:bookingsGetProviderBookings` | query `status, fromDate, toDate, upcoming, page, pageSize, sortDirection`; provider identity = caller | provider profile | no provider "today"/summary endpoint; derive from this list |
| **Provider profile management** | `/admin/ServiceProvider/{CreateProfile, GetMyProfile, UpdateProfile, ActivateProfile, DeactivateProfile, ChangeSlug}` | cookie JWT | `perm:serviceProviders*` (one per action) | create: `slug`, `timeZoneId`, optional `bookingPolicy`; update: time zone + policy; slug uniqueness enforced server-side | — | no self-profile endpoint for a plain user (§28.2) |
| **Service management** | `/admin/Service/{CreateService, UpdateService/{id}, ActivateServiceById, DeactivateServiceById, GetAllServices, GetServiceById/{id}}` | cookie JWT | `perm:services*` | paged list uses Gridify (`filter`, `orderBy`); deactivating a service keeps booking snapshots | provider profile | none known |
| **Working schedule** | `/admin/WorkingSchedule/{GetMySchedule, AddWorkingTimeRange, UpdateWorkingTimeRange/{id}, EnableWorkingTimeRangeById, DisableWorkingTimeRangeById}` | cookie JWT | `perm:schedules*` | provider-local `TimeOnly` ranges, multiple per weekday; overlap → conflict; update/disable rejected when affected bookings exist | provider profile | known race with concurrent booking creation `[guide §12.1 #25]` |
| **Schedule exceptions** | `GET /admin/WorkingSchedule/GetExceptions?from&to`, `POST /SetException`, `DELETE /RemoveException/{id}` | cookie JWT | `perm:schedulesGetScheduleExceptions`, `schedulesSetScheduleException`, `schedulesRemoveScheduleException` | one exception per local date; `IsClosed` or custom ranges that **fully replace** the weekly schedule; rejected when bookings exist | schedule | none known |
| **Notifications** | `GET /customer/notifications`, `/unread-count`, `POST /{id}/read`, `POST /read-all` | cookie JWT | `perm:notificationsGetMyNotifications`, `notificationsGetUnreadCount`, `notificationsMarkAsRead`, `notificationsMarkAllAsRead` | recipient-scoped; newest first; read state from `ReadAt`; page/pageSize clamped 1–100; `NotificationType` is a **string** | — | no push (pull only) — poll/refresh on focus |
| **Conversations** | `POST /customer/conversations` (body `providerSlug`), `GET /customer/conversations`, `GET /{id}`, `POST /{id}/read`, `GET /{id}/unread-count` | cookie JWT | `perm:conversations*`, `perm:messagesMarkConversationAsRead`, `perm:messagesGetUnreadMessageCount` | direct customer↔provider only; participant-scoped reads; existing conversation returned with a message; no participant ids from the client | provider profile (slug) | **no provider-side endpoints** — see §28.3 |
| **Messages** | `GET /{id}/messages`, `POST /{id}/messages` (body `content`), `POST /{id}/messages/attachments` (multipart) | cookie JWT | `perm:messagesGetConversationMessages`, `perm:messagesSendMessage` | page 1 is the **latest** chunk returned chronologically; text ≤ 2000 chars; text or attachment required; no edit/delete | conversation | no typing/read receipts (out of scope) |
| **Attachments** | `POST /{id}/messages/attachments`, `GET /attachments/{attachmentId}` | cookie JWT | `perm:messagesSendMessage`, `perm:messagesDownloadAttachment` | JPEG/PNG/WebP by magic bytes, 5 MiB/file, 4/message, 30 MiB request; download is participant-only with `private, no-store, nosniff` | message | no delete, no orphan cleanup; bytes are not URL-addressable |
| **Admin platform fee** | `GET /admin/platform-booking-fee`, `PUT /admin/platform-booking-fee` | cookie JWT | `perm:platformBookingFeeGet`, `perm:platformBookingFeeUpdate` | body `amount`, `currency`; ZarinPal constraints validated server-side; **SuperAdmin-only** (not in the seeded `User` role) | — | no fee history/audit endpoint |
| **Admin users / sessions** (existing) | `admin/Users/*`, `admin/UserSessions/*` | cookie JWT | `perm:users*`, `perm:userSession*` | already consumed (§7.2) | — | `meliCode` vs `nationalCode` naming inconsistency (§7.3) |
| **Admin roles / permissions** | `admin/Role/*`, `admin/Permission/*` | cookie JWT | `perm:roles*`, `perm:permissions*` | DTOs not in this repository `[blocked]` | — | seed gaps (§26.6) |

### 28.2 Backend gaps the frontend must not paper over

| # | Gap | Consequence for the frontend | Handling |
|---|---|---|---|
| 1 | No booking detail endpoint in the documented contract | `/customer/bookings/:id` cannot be a simple GET; deep links from notifications have nothing authoritative to load | `[blocked]` implement detail from list + history + payment, or request the endpoint. Do **not** fabricate a detail response. |
| 2 | No provider-side conversation list/messages endpoints | Provider area must call the `customer/conversations` routes (they are participant-scoped, not role-scoped) | `features/communication` uses one API client for both mounts; document the path mismatch so it is not "fixed" later |
| 3 | No self-profile endpoint (view/update own name/phone) | `/profile` cannot be implemented; only admin `UpdateUser` exists | remove the dead links (§26.5); profile editing stays a backlog item |
| 4 | Role/permission seed mismatch (`rolesRemoveRole`, `permissionsAssignPermissionToRole`) | No role/permission admin UI is safe to ship | excluded (§26.6) |
| 5 | No final service price collection | The platform fee must never be presented as the service price; there is no "amount due" screen | copy rule for Phase 7 + ADR note |
| 6 | Reconciliation is a state, not a workflow (`RequiresReconciliation`, no queue/resolve endpoint) | The customer must see an "under review" state and must not retry blindly | dedicated payment-result state: pending/review/failed/paid, all from `/payments/status/{reference}` |
| 7 | Notifications are pull-only (SignalR = force-logout only) | No live badge/push; polling on focus/interval is the only option | `notifications` feature polls unread-count; do not claim realtime |
| 8 | No provider summary/statistics endpoint | Provider home cannot show counts without N list calls | provider home links to lists instead of invented metrics, or derives from `GetProviderBookings` (unpaged totals not guaranteed) |
| 9 | Outbox retention / orphan attachments / schedule-vs-booking race | Not user-visible in the UI, but documented | no frontend workaround; recorded as backend operational items |

### 28.3 Rules the API map imposes on the frontend

1. **Never request availability that the backend did not compute.** Slots come only from the availability endpoint; the client does not step through schedule ranges.
2. **Send `date` + `startTime` in provider-local terms**, exactly as returned by availability; never convert using the phone's time zone.
3. **Payment success only from `GET /payments/status/{reference}`**, re-read on entry, on focus and on an explicit retry. Query params are identification only: `reference` identifies the attempt, `error=invalid` (added by the backend when the callback failed) is a hint that the attempt could not be resolved, and neither is a status. The `PaymentResultDTO` flags are the whole truth — `isPaid` / `isPending` / `requiresReconciliation` — and a page must render `RequiresReconciliation` as "under review", never as success or failure.
4. **Re-read after every mutation** — booking actions, notifications, messages, fee updates. Local optimistic state is allowed for text input only, never for status.
5. **No role-name branching.** `User` covers both audiences; branch on permissions and provider-profile responses.
6. **Ownership is the server's job.** No screen filters "my" rows client-side as a security measure; the endpoints are already scoped.
7. **A restored selection is a suggestion, not a reservation.** The public booking flow may prefill provider/service/date/start from the URL after authentication, but it must re-fetch availability and re-verify the slot before submitting (§28.5). The backend re-validates anyway (`CreateBookingHandler` requires an exact calculated slot match and returns conflict otherwise); the frontend must not rely on that as the only check.

### 28.4 Payment result page contract `[verified against backend source]`

The route and the page are decided by the backend's redirect, not by convenience. Verified flow:

```mermaid
sequenceDiagram
    participant B as Customer browser
    participant API as Store.WebApi
    participant Z as ZarinPal
    B->>Z: pay platform fee
    Z-->>B: browser redirect to the registered callback
    B->>API: GET /api/v1/payments/zarinpal/callback?authority&status
    API->>Z: server-to-server verify (persisted amount/currency)
    API-->>B: 302 Payment:ResultPageUrl?reference=<opaque>[&error=invalid]
    B->>API: GET /api/v1/payments/status/<reference>
    API-->>B: PaymentResultDTO (authoritative)
```

| Fact | Evidence |
|---|---|
| The callback is `GET /api/v1/payments/zarinpal/callback?authority&status`, anonymous, and always answers with a 302 | `src/Presentation/Store.WebApi/Controllers/Public/ZarinPalCallbackController.cs` |
| The destination is `Payment:ResultPageUrl` from server configuration; the request cannot influence it | `src/Application/Store.Application/Commons/Payments/PaymentSettings.cs` + the controller |
| `TryBuildResultUrl` requires an absolute `http`/`https` URL, rejects user-info, strips fragments, **preserves an existing query string**, and appends `reference` (URL-encoded) plus optional `error` | `PaymentSettings.TryBuildResultUrl` |
| A misconfigured result URL returns HTTP **500** and no redirect | the controller (`StatusCode(500, result)`) |
| Unknown/invalid authority still redirects, with `error=invalid` | controller: `error = result.IsSuccess ? null : "invalid"` |
| The status endpoint is `GET /api/v1/payments/status/{reference}`, anonymous, and answers `404` for an unknown reference | `src/Presentation/Store.WebApi/Controllers/Public/PaymentStatusController.cs`, `GetPaymentByReferenceHandler` |

**Route decision:** `/payment/result` with a **query parameter** — `reference` — because that is literally what the backend appends to the configured URL. `/payment/result/:reference` (a path segment) would render an empty page in production while looking correct in local tests. The configured `Payment:ResultPageUrl` per environment must therefore point at the SPA's `/payment/result`, and the page must work when a previously configured URL already contributed a query string.

Page rules:

1. **Read `reference` from the query string; ignore everything else.** `error=invalid` may only switch the copy to "نتیجه پرداخت نامعتبر است"; it never decides paid/failed. No other parameter is read, and the page never adds its own parameters.
2. **One request drives the whole page:** `GET /payments/status/{reference}`, rendered from `isPaid` / `isPending` / `requiresReconciliation` / `paymentStatus`, never from the URL (§28.3 rule 3).
3. **States:** `isPaid` → success + amount/currency/`verifiedAt`; `isPending` → "در حال بررسی" with polling; `requiresReconciliation` → "در انتظار بررسی پشتیبانی" with no retry button; `BookingStatus = Cancelled` or a failed/expired attempt → failure with an honest reason; `404`/missing reference → invalid-link state with links home and (if signed in) to the customer bookings list.
4. **Polling** only while `isPending`: a normal interval (~3 s) with a bounded total (~60 s), paused when the tab is hidden and resumed on focus, stopped at the first terminal state and on component destroy. It never re-calls ZarinPal — the status endpoint reads persisted state, so polling is cheap and safe.
5. **Anonymous by contract:** no guard, no session requirement, no `withCredentials` assumption for correctness. A signed-in visitor may see a "نوبت‌های من" link, but the page never blocks on identity.
6. **No booking deep link from this page.** `PaymentResultDTO` deliberately carries no booking id, so the only safe navigation is to the customer booking list. Adding `?bookingId=` client-side would invent a contract the backend does not send.
7. **Retry (when offered) is the booking's retry endpoint**, `POST /customer/bookings/{bookingId}/payment/retry`, which this page cannot call because it has no booking id — so the page offers "بازگشت به نوبت‌ها", not a retry button. Retry lives on the booking screen (`perm:paymentsRetryBookingPayment`).

### 28.5 Anonymous booking → authentication handoff `[plan — added in R2]`

The funnel is half anonymous and half authenticated, and the split is at submission:

| Fact | Evidence |
|---|---|
| Provider profile, services and availability are anonymous | `agents/BOOKING_BACKEND_GUIDE.md` §11.2 (`/api/v1/public/service-providers/...`) |
| Booking creation requires a session and a permission | `BookingController.CreateBooking` is `[Authorize(Policy = "perm:bookingsCreateBooking")]` (`src/Presentation/Store.WebApi/Controllers/Customer/BookingController.cs`) |
| The create response carries the gateway redirect | `CreateBookingHandler` returns `ResultDTO<PaymentRedirectDTO>`; `PaymentRedirectDTO` includes `RedirectUrl`, `BookingId`, `PublicReference` (`src/Application/Store.Application/DTOs/Payments/PaymentDTOs.cs`) |
| Route-scoped flow state does not survive navigation | `BookingFlowState` is provided on the flow route (§24.2, §30.1); leaving `/p/:slug/book` destroys it |
| There is no booking detail endpoint | §28.2 #1 |

```mermaid
flowchart TD
    A["Visitor browses /p/:slug\n(profile, services, availability)"] --> B["Selects service + date + slot\nBookingFlowState (route-scoped)"]
    B --> C{"Submit: session?"}
    C -->|"yes"| H["POST /customer/bookings"]
    C -->|"no"| D["Navigate /auth/login?returnUrl=/p/:slug/book?serviceId&date&startTime\n(or /auth/register with the same returnUrl)"]
    D --> E["Session established"]
    E --> F["Return to /p/:slug/book with the intent"]
    F --> G["Re-fetch availability for service + date"]
    G --> I{"startTime still offered?"}
    I -->|"yes"| J["Pre-select it; user confirms"]
    I -->|"no"| K["Clear the slot, explain it is no longer available\nkeep service + date, ask for another slot"]
    J --> H
    K --> B
    H --> L{"result"}
    L -->|"created"| M["location.assign(PaymentRedirectDTO.RedirectUrl)"]
    L -->|"409 conflict"| K
    M --> N["Gateway → /payment/result?reference=…\nstatus read from the API (§28.4)"]
```

**Intent mechanism.** The only thing that crosses the authentication boundary is a **safe internal return URL** carrying the four non-authoritative fields of the create request:

```
/auth/login?returnUrl=%2Fp%2F%3Aslug%2Fbook%3FserviceId%3D12%26date%3D2026-12-01%26startTime%3D09%3A30
```

Nothing else is persisted: no `sessionStorage`, no `localStorage`, no global store, no cookie. The URL is the state, so a refresh, a back button, a second tab or a register→login detour behaves identically.

**Rules.**

1. **Non-authoritative only.** The intent is `providerSlug` (from the route), `serviceId`, `date`, `startTime` — exactly the create body, nothing about price, duration, availability or the platform fee. It is a *prefill*, not a hold.
2. **Validated before use.** The return URL must be an internal path (single leading `/`, no `//`, no scheme, no `javascript:`) matching the allowlist `/p/`; parameters are parsed with a whitelist and format-checked (`serviceId` positive integer, `date` `YYYY-MM-DD`, `startTime` `HH:mm`). Anything malformed discards the whole intent and opens the provider page rather than submitting a guessed request.
3. **Re-validate after login, always.** On return the flow refetches availability for the provider/service/date and only pre-selects `startTime` if the API still returns it. A slot that disappeared is cleared with an explicit "این نوبت دیگر در دسترس نیست" state; the user picks another slot and only then submits.
4. **Never auto-submit.** Neither the restored URL nor a cached availability response may trigger `POST /customer/bookings`; creation requires a user action on fresh server data.
5. **Conflict is a normal state.** `409` from create (slot taken between confirm and submit) lands in the same "pick another slot" state, with the date and service preserved.
6. **Registration is supported the same way.** `/auth/register` accepts the same validated `returnUrl`; if the existing flow completes a session (auto-login) the intent is restored immediately, and if registration requires out-of-band confirmation the intent simply lives in the URL the user returns to — no stronger guarantee is claimed (Q-P1-12).
7. **No invented destination.** There is no post-login redirect to `/customer/bookings/:id`: the booking does not exist yet and no detail endpoint is documented. After creation the browser goes to `PaymentRedirectDTO.RedirectUrl`, and after payment the only status source is `/payment/result?reference=…` (§28.4).
8. **`BookingId` is not persisted.** It exists only in the create response; the full-page gateway round trip loses it, and `PaymentResultDTO` deliberately contains none. Any later "my bookings" navigation goes to the list.
9. **Browsing stays anonymous.** No guard on `/p/**`; login is requested at the submit action only, and the button labels the requirement instead of failing with a `401`.

| Failure at submit | Behaviour |
|---|---|
| `401` / expired session | keep the intent in the return URL, go to login, resume as above |
| Session lost again after login | repeat login; the intent is still in the URL, still not trusted |
| Slot no longer offered | "pick another slot", service + date preserved |
| Service or provider became unavailable (`404`/`409`) | return to the provider page with an explicit message; do not retry blindly |
| `5xx`/network | error + retry, intent preserved in the URL |

---

## 29. Mobile-first architecture

The target device is a smartphone in portrait, 320–430 CSS px `[skill §4]`. Phase 1 defines only **integration points**; colours, type scale, spacing and component specs are Phase 2.

### 29.1 Navigation model

| Audience | Primary navigation | Secondary | Why |
|---|---|---|---|
| Public booking | none (single funnel) + back | sticky bottom "ادامه/پرداخت" action inside the flow | a visitor must never be able to wander into authenticated chrome; submission is the only authentication boundary and resumes from the internal `returnUrl` (§28.5) |
| Customer | bottom nav: **نوبت‌ها · اعلان‌ها · پیام‌ها** (3 tabs); account sheet trigger in the app bar («حساب من») | app bar: title + back + account sheet; detail pages have no bottom nav | 3 tabs + app-bar account sheet trigger (§10.1), thumb reach, no hamburger |
| Provider | bottom nav: **نوبت‌ها · سرویس‌ها · برنامه · پیام‌ها** (+ profile via app bar) | app bar action for create | daily operational tasks beat a profile tab |
| Admin (migrating) | existing sidebar/header while screens are unmigrated; each migrated screen joins the mobile shell (app bar + drawer, bottom nav only where the destination set is small) | header dropdown | admin is preserved, **not** exempted: no separate desktop layout, no desktop-only optimisation (ADR-11) |

Architecture integration points (specified in Phase 2, implemented in Phase 4):

- `layouts/shell/app-bar` — title slot, back button, one trailing action slot. Used by customer/provider/public layouts **and by migrated admin screens** (ADR-11).
- `layouts/shell/bottom-nav` — data-driven from a per-layout array of `{ label, icon, route, permission? }`; renders nothing when a layout has no items. The customer layout additionally renders the customer↔provider switch entry when `AreaAccessService.hasProviderProfile()` is true (§25.4a.1).
- `shared/directives/safe-area` + CSS `env(safe-area-inset-*)` variables on the shell only, so pages never re-implement insets.
- Layout CSS reserves a bottom padding equal to nav height + safe area, so content is never hidden behind the bar.

### 29.2 Interaction and layout conventions

| Concern | Convention |
|---|---|
| Single column | pages use one column; no `row/col` grid, no horizontal scroll. `overflow-x: clip` on the shell is a guard, not the design |
| Direction | RTL inherited from the shell; logical properties in every primitive; `dir="ltr"` only on technical values (phone, email, code). Direction is never re-implemented per page (§24.6b rule 9) |
| Persian typography | base 16 px with line-height ≥ 1.7, no letter-spacing on Persian, no fixed heights copied from the Latin template; IRAN Yekan 400/500/700 with Estedad as secondary; digits rendered through `faNumber` over the `en-num` build, never by a font trick (§24.6c, §24.6e) |
| Copy | every shell, state and control label is Persian; the product is named «کاربن» from the identity constant; no English placeholder or raw backend message (§24.6b, §26.8) |
| Touch targets | every interactive element ≥ 44×44 px including icon buttons; spacing utility enforces the minimum hit area even for 24 px icons |
| Lists | card/list-item rows, not tables; pagination becomes "load more" or infinite scroll with an explicit end state |
| Overlays | dialogs become bottom sheets under ~600 px; one overlay at a time; body scroll locked while open; focus trapped; `Escape`/back closes |
| Forms | one field per row, 16 px minimum input font (prevents iOS zoom), sticky submit that never covers the last field, keyboard-aware scroll into view |
| Page states | every page has loading (skeleton), empty, error+retry, and forbidden states; states are layout-level components in `shared/ui` |
| Back navigation | browser back must work for every route change; no `location.href`; in-flow steps use child routes so back steps correctly |
| Scroll | router scroll restoration on; overlays save/restore scroll position |
| PWA / offline | **out of scope** — no service worker, no manifest requirement. Recorded so it is not accidentally assumed |
| Payment return | `/payment/result?reference=…` is a normal anonymous page reachable on any device; it must not depend on session state and must tolerate a missing/unknown reference with an explicit error state |
| Booking resume after login | the flow returns to `/p/:slug/book` from the internal `returnUrl`, re-fetches availability, pre-selects the slot only if the API still offers it, and never renders a restored slot as confirmed (§28.5) |

### 29.3 What Phase 4 must build before any product screen

A minimal but real foundation, in dependency order: tokens → base CSS → button/icon-button → text field + field wrapper → list-item/card → badge → app bar → bottom nav → empty/error/skeleton → bottom sheet/dialog → snackbar. That is the smallest set every listed screen needs; anything else waits for a screen that requires it.

---

## 30. State ownership and feature communication

### 30.1 Ownership table

| State | Owner | Scope | Notes |
|---|---|---|---|
| Session, current user, permissions | `core/auth` + `core/permissions` | app | single writer; signals for reads; `BehaviorSubject` retained as compatibility surface |
| API origin/settings | `core/config` (compile-time constants) | app | not reactive |
| Toast queue | `ngx-toastr` via `ToastService` | app | no custom store |
| Public provider profile / services / availability | `features/public-booking` | page/route | re-fetch on slug or date change; no caching across providers |
| Booking selection (service, date, slot) | `features/public-booking/booking-flow.state.ts` | route-scoped provider | discarded when leaving the flow — including the login detour; only the non-authoritative intent travels through the internal `returnUrl` and is re-validated against availability (§28.5). Never persisted to storage |
| Customer bookings | `features/customer/bookings` | page | refetch after any mutation; optional short-lived list cache is **not** planned |
| Provider profile / services / schedule | `features/provider` | page/feature service | schedule edits invalidate availability expectations; refetch schedule after mutation |
| Provider bookings | `features/provider/bookings` | page | refetch after confirm/complete/no-show |
| Notifications | `features/customer/notifications` | app-visible badge + list page | unread count is the only shared value; refresh on focus and after read actions |
| Conversations / messages / read markers | `features/communication` | page | messages are server-ordered; the client appends only after a successful POST, then refetches |
| Admin users/sessions/fee | `features/admin` | page | existing `BaseList` signal pattern |

### 30.2 Local vs shared, and how features talk

- **Local to a page** by default. A page owns its data, its loading/error signals and its forms; leaving the page discards them.
- **Shared between routes only when the value must survive navigation** and is not server-authoritative: the booking-flow selection (survives step navigation inside the flow only; the login detour is handled by the return URL, §28.5) and the unread-notification badge (needs to appear in a layout).
- **Never shared for server truth.** No global booking cache, no "current booking" singleton, no store for conversations. This prevents stale payment/status data, which the guide explicitly warns about.
- **Communication between features happens through the URL** (§22.3): `/customer/messages/:id`, `/customer/bookings/:id`, `/payment/result?reference=…`. The recipient re-fetches.
- **The only cross-feature import allowed** is `features/communication/index.ts` (routes + two page components).
- **Layouts read state, never own it.** `CustomerLayout` may read `notificationUnreadCount()`; it must not fetch it on the feature's behalf (the feature decides when to poll).

---

## 31. Incremental migration plan

### 31.1 Principles

1. **Move, don't rewrite.** Every existing file keeps its logic; only imports and locations change.
2. **One step = one commit = one green build + green tests.** No step leaves the app non-building.
3. **URLs do not change with folders.** Admin stays at `/dashboard/**` throughout.
4. **Product feature work starts only after the foundation is green** — structural migration (steps 2–10), design system (11–12), admin migration (13–16) and the acceptance gate (17), matching the skill's mandated order.
5. **Each step states its regression net.** If a step changes behaviour, the test that proves the new behaviour is written in the same step.

### 31.2 Temporary barrels (allowed, with an expiry)

During moves, a one-line barrel at the **old** path re-exports from the new one, e.g. `src/app/core/services/authenticate.ts` → `export * from '../auth/auth-session.service';`. Rules:

- Max lifetime: the step that finishes the fan-out (each barrel is deleted in the step that updates its last importer).
- Never a `export *` of a whole feature; only specific modules.
- A barrel must be deleted before the feature phase begins; the plan's last migration step greps for leftovers.

### 31.3a Phase map — canonical stage names and execution order `[added in R2]`

The programme has seven distinct stages. The names below are canonical in this document; whenever a section says "Phase N" it means this table.

| Phase | Name | Scope | Steps | Depends on |
|---|---|---|---|---|
| **Phase 0** | Existing project audit | audit, baseline build/tests, characterization specs (§1–§20) | 0 | — (done) |
| **Phase 1** | Target architecture design | this document: structure, boundaries, strategy, roadmap (§21–§36) | 1 | Phase 0 (done) |
| **Phase 2** | Design System **documentation** | [`FRONTEND_DESIGN_SYSTEM.md`](./FRONTEND_DESIGN_SYSTEM.md) — tokens, primitives, shells, page states, admin shell spec. Nothing executable | — | Phase 1 — **done 2026-12-04** |
| **Phase 3** | **Structural migration** of the existing Angular app | config single source, model split, `core` moves, layouts, auth hardening, routing hygiene, admin feature move. No new visual language, no tokens, no primitives | 2–10 | Phase 1 architecture (step 1) — **done 2026-12-04** |
| **Phase 4** | Design System **implementation** | tokens, base CSS, `shared/ui` primitives, `shared/forms`, area shells | 11–12 | Phase 2 document reviewed — **done 2026-12-06 (§36.6)** |
| **Phase 5** | **Mobile Admin migration** | admin shell, users list/form, sessions, dashboard, platform fee, legacy CSS removal | 13–16 | Phase 4 green + Phase 3 admin move (step 10) — **done 2026-12-08 (§36.13)** |
| **Phase 6** | Foundation acceptance gate | prompt's acceptance list, full test/build run, mobile viewport proof | 17 | Phases 3–5 — **done 2026-12-08 (§36.13)** |
| **Phase 7** | Product feature implementation | public booking, customer, provider, communication | 18 | Phase 6 — **done 2026-12-17; Slices 7.1–7.7 (§36.14–§36.20)** |

**Why this order, and how it maps to the mandate.** `FRONTEND_FOUNDATION_PROMPT.md` numbers the design-system *implementation* as Phase 3 and the app restructure as Phase 4. This plan runs the **structural** work first (steps 2–10) because it is mechanical, keeps URLs and behaviour identical, keeps the app shippable at every commit, and does not need the design language at all — while the rule that no token or primitive exists before the design-system document is reviewed is preserved absolutely. Renumbering only the phases that changed makes the sequence explicit instead of leaving "Phase 3" ambiguous between two different kinds of work.

| `FRONTEND_FOUNDATION_PROMPT.md` heading | Plan phase | Note |
|---|---|---|
| Phase 0 — Safety baseline and repository audit | Phase 0 | same |
| Phase 1 — Target architecture and migration plan | Phase 1 | same |
| Phase 2 — Plan the mobile design system | Phase 2 | same |
| Phase 3 — Implement the design system and shared foundation | **Phase 4** | steps 11–12 |
| Phase 4 — Restructure the existing app safely | **Phase 3** | steps 2–10 |
| Phase 5 — Foundation acceptance gate | **Phase 6** | step 17 |
| (new) Mobile admin migration | **Phase 5** | ADR-11, §26.7 |
| Phase 6 — Product feature implementation | **Phase 7** | step 18 |

Rules that follow from the map:

1. **Phase 3 is structural only.** It may move files, add temporary barrels (§31.2), fix the three auth defects and add permission constants, but it must not introduce tokens, a primitive, a new visual pattern or a renamed URL. Its acceptance is "same app, new folders, green build".
2. **Phase 4 may not start before Phase 2's document is reviewed** (§31.6). No token file, no `shared/ui` component, no base CSS exists before that review.
3. **Phase 5 is a real phase, not a cleanup pass.** It has its own steps, per-screen tests and acceptance criteria (§26.7) and cannot be declared done while any listed screen is still desktop table markup.
4. **Phase 6 gates Phase 7.** Product features do not start on a foundation that has not passed the acceptance gate, and the gate is not passed on a partially migrated admin.
5. **Persian-only is inherited, not restated.** Every phase applies §24.6b–§24.6d to the screens it owns: Phase 3 changes no copy (structural only); Phase 4 builds the identity constant, the formatting layer and the auth/brand copy; Phase 5 rewrites and reviews admin copy screen by screen; Phase 6 audits all areas; Phase 7 ships features Persian-only from their first commit. No phase may add an English string, a language switcher, a placeholder brand or a raw English API message, and no phase is accepted while a screen it owns fails §17 items 14–16.

### 31.3 Steps

| # | Step | Files / features affected | Target | Depends on | Tests required | Acceptance | Rollback |
|---|---|---|---|---|---|---|---|
| 0 | Baseline (done) | specs only | — | — | 14 files / 50 tests | build exit 0, tests exit 0 | revert spec commit |
| 1 | Architecture freeze (this doc) | `agents/*.md` | — | Phase 0 accepted | — | doc reviewed; no source touched | n/a |
| 2 | Config single source | `angular.json`, `src/environments/environment*.ts`, `src/app/config/api.config.ts`, new `api.config.spec.ts` | `core/config` (later) | step 0 | dev URL assertion; production build uses replacement; no other file reads `environment.apiUrl` | `ng build` (dev + prod config) exit 0; spec green | delete `environment.production.ts` + `fileReplacements` (single commit) |
| 3 | Split `models/` by owner | `src/app/models/**` (7 files) | `core/api/*`, `core/auth/auth.models.ts`, `features/admin/*/models`, `layouts/admin-layout/sidebar-menu.ts` | step 2 | existing 50 tests still green; no behavioural change | `ng build` + `ng test` exit 0; import graph has no `models/` | revert move commit (barrels) |
| 4 | Move core services | `http.ts`, `toast.ts`, `token-storage.ts`, `authenticate.ts` (+ their specs) | `core/api`, `core/services`, `core/auth` | step 3 | `authenticate.spec.ts`, `token-storage.spec.ts`, `toast.spec.ts` unchanged assertions | build + 50 tests green; barrels in place | revert commit |
| 5 | Move guards + interceptors; add `PERMISSIONS` | `core/guards/**`, `core/interceptors/**`, `app.routes.ts`, `app.config.ts`, `sidebar-menu.ts`, `header.html`, `user-list.html`, new `permission-names.ts` | `core/guards`, `core/interceptors`, `core/permissions` | step 4 | guard + interceptor specs unchanged; new test that every permission string appears in `PERMISSIONS` | build + tests green; strings byte-identical | revert |
| 6 | Move layouts + admin chrome | `layout/*`, `shared/components/{sidebar,header}` | `layouts/*` | step 5 | `admin-layout.spec.ts`, `auth-layout.spec.ts` green; header renders | build + tests; `/dashboard` renders | revert |
| 7 | **Auth hardening batch** (see note) | `authenticate-interceptor.ts`, `authenticate.ts`, `admin-layout.ts`, `header.ts`, `notification-signalr.ts` | same paths | steps 4–6 | **new**: single-flight (3), logout server-call/offline (3), logout 401 no-refresh, SignalR stop on logout, header permission gate (2) | all new tests fail on the old code and pass on the new; existing interceptor/guard specs unchanged | revert commit (behaviour change is isolated here) |
| 8 | Permission union (Q-P1-2 verified — §25.4) | `authenticate.ts`/`permission.service.ts` | `core/permissions` | step 5 | resolver unit tests; direct-grant test flips from pinned-gap to granted | roles-only, direct-only, both and duplicate cases green; 50-test baseline unchanged | revert (behaviour change isolated here) |
| 9 | Routing hygiene | `app.routes.ts`, `user-form.ts` (`/users` fix), `header.html` (`/profile`), `sidebar-menu.ts` (`settings`, `roles/list`, `permissions/list`), new `not-found` page | routes + `features/admin` | steps 5–7 | route tests: each old path resolves to expected component or 404; `/users` no longer silent | build + tests; manual: unknown URL shows 404 | revert |
| 10 | Move admin feature | `features/dashboard/**`, `UserService`, `HealthCheck` | `features/admin/**` | steps 3–6 | `user-service.spec.ts` unchanged; admin layout spec; route test that `/dashboard/users/list` still loads `UserList` | build + tests + manual admin smoke (§17 items 10–11) | revert |
| 11 | Design-system foundation (**Phase 4**, done) | `src/styles/*`, `shared/ui/*`, `shared/i18n/*`, `shared/pipes/*`, `shared/utils/*`, `core/api/api-error.ts` | tokens, base CSS, Persian type scale, digit/Jalali/money helpers, Persian label maps and error mapping (§24.6c) | step 10 + Phase 2 doc reviewed (§31.6) | primitive component tests; digits/Jalali/money/label-map tests (§32.3 #15); backend-message mapping test (#16) | build + tokens documented; no `| date:` left in new code | revert (additive only) |
| 12 | Area shells + identity (**Phase 4**, done) | `layouts/{public,customer,provider}`, `layouts/shell/*`, `core/config/app-identity.ts`, auth-screen chrome copy, `core/auth/area-access.service.ts`, `core/guards/{provider-profile,area-entry}.guard.ts` | new layouts; «کاربن» title/brand constant and Persian auth copy (§26.8) | step 11; Q-P1-1 decides only where the switch control sits | layout specs; probe/guard specs per area (§32.3 #9, #11); identity test (#16) | build + tests + mobile viewport check + §17 items 14–16 on the new shells | revert |
| 13 | Admin mobile shell (**Phase 5**) | `layouts/admin-layout/*`, reuse of `layouts/shell/{app-bar,bottom-nav}` | same URLs | step 12 | layout spec; every `/dashboard/**` route still resolves | build + tests; all admin destinations reachable at 320 px; no horizontal overflow | revert (legacy chrome restored) |
| 14 | Admin users — list + form (**Phase 5**) | `features/admin/users/{list,form}`, `shared/ui` list/filter/field primitives | same routes and guards | step 13 | list query params/search/filter; form payload per mode; `400`/`409` mapping (§32.4) | build + tests + viewport check + manual smoke of list and all three form modes | revert screen |
| 15 | Admin sessions, dashboard, platform fee (**Phase 5**) | `features/admin/{sessions,dashboard,platform-fee}` | same routes; fee screen new | step 14 | revoke + refetch; health contract; fee GET/PUT payload + `403` state (§32.4) | build + tests + viewport check + manual smoke | revert screen |
| 16 | Legacy CSS removal (**Phase 5 close**) | `src/index.html`, `angular.json` `styles`, `public/assets/vendor/css` | — | steps 11, 14, 15 + the auth screens (`auth-layout`, `login`, `register`) migrated with step 15, + global grep (§26.7) | build warning-free; no template class usage remains | global search proves no consumer; every migrated screen re-checked after removal | revert commit (CSS restored) |
| 17 | Foundation acceptance gate (**Phase 6**) | — | — | steps 2–16 | §32.1 baseline + §32.3 suites | the mandate's acceptance list: build, login, refresh, credentials, expiry, permissions, user management, admin reachability, 320/360/390/430 px, no desktop fork, plus the Persian-only/RTL/identity audit (§17 items 14–16) — reported with exact results | n/a |
| 18 | Product features (**Phase 7**) | `features/public-booking`, `customer`, `provider`, `communication` | new | step 17; each feature additionally waits for its own answer (§31.6) | per-feature service + component tests (§32) | feature-by-feature acceptance with the manual checklist | per-feature revert |

**Step 7 is deliberately isolated.** Three defects are fixed in one commit because they share one risk surface (session lifecycle) and one test suite; splitting them would leave an intermediate state where logout is subscribed but refresh is still uncoordinated, or vice versa. If any one of the three needs more design (e.g. logout UX), it can be split out — the tests already distinguish them.

```mermaid
flowchart LR
    S0["0 baseline\n50 tests"] --> S1["1 arch freeze"]
    S1 --> S2["2 config single source"]
    S2 --> S3["3 split models"]
    S3 --> S4["4 move core services"]
    S4 --> S5["5 guards/interceptors\n+ PERMISSIONS"]
    S5 --> S6["6 move layouts"]
    S6 --> S7["7 auth hardening\nsingle-flight + logout + header"]
    S7 --> S8{"8 permission union\nbackend answer?"}
    S8 -->|"confirmed"| S9["9 routing hygiene"]
    S8 -->|"blocked"| S9
    S9 --> S10["10 move admin feature"]
    S10 --> S11["11 design tokens + primitives\nPhase 4"]
    S11 --> S12["12 area shells\nPhase 4"]
    S12 --> S13["13 admin mobile shell\nPhase 5"]
    S13 --> S14["14 users list + form"]
    S14 --> S15["15 sessions / dashboard / fee"]
    S15 --> S16["16 legacy CSS removal"]
    S16 --> S17["17 acceptance gate\nPhase 6"]
    S17 --> S18["18 product features\nPhase 7"]
```

### 31.4 Keeping the app usable throughout

- Steps 2–10 are **internal moves with URLs unchanged**; the running admin panel behaves identically after each commit.
- Step 7 is the only behaviour change before the product work, and it is scoped to session lifecycle; every changed behaviour has a test and can be reverted alone.
- Steps 11–12 add new shells and primitives; `/dashboard/**` keeps its layout and template CSS until step 13 starts migrating screens to the mobile shell, so admin users see no change in the meantime (ADR-11).
- Steps 13–16 change admin **presentation** only, one screen per commit: URLs, guards, query parameters, payloads and permission strings are untouched, and each screen is independently revertible. After step 16 the legacy template CSS is gone, which is why the step is gated on a global search (§26.7).
- Steps 17–18 come last: the acceptance gate verifies the whole foundation, and only then do product routes appear. Step 18 replaces the existing `''` → admin redirect with an explicit public landing; the old admin URL keeps working.

### 31.5 What is explicitly **not** in this plan

No Angular upgrade, no NgModule introduction, no UI framework, no state library, no ESBuild→Webpack change, no backend change, no test-framework change, no URL rename of `/dashboard/**`, no deletion of the vendored template CSS, no PWA, no i18n runtime, no English UI or language switcher, no runtime locale switching, no renaming of technical identifiers for display reasons (§24.6d), no separate desktop layout or desktop-only breakpoint treatment (ADR-11).

### 31.6 Phase gates — each unresolved decision blocks only its dependent step

Earlier versions of this plan implied that the auth answers gated the whole programme. They do not. The gates are narrow and independent:

| Gate | Blocks | Does **not** block |
|---|---|---|
| Phase 2 document reviewed (design system) | steps 11–12 only | steps 2–10 (moves and auth hardening), Phase 2 authoring itself |
| ~~Q-P1-2 — do `UserFullData.permissions` hold direct grants?~~ **Resolved (§25.4):** yes, `User.Permissions` → `UserWithRolePermissionsDTO.Permissions`, disjoint from role permissions. Step 8 is unblocked. | — (no longer blocking) | — |
| Q-P1-3 — real production API origin + cookie topology | **production deployment only** (step 2's production `apiOrigin` value, `fileReplacements` output, CORS/cookie verification) | design-system work, local development, and steps 11–13 against `https://localhost:7071` |
| Q-P1-1 — default landing + where the switch control lives | the switch control's placement (§25.4b) and the landing default | the probe/guard contract (§25.4a), which is decided |
| Q-P1-6 — customer booking detail endpoint | the booking **detail** screen | booking list, history links, payment result |
| Q-P1-7 — provider conversation endpoints | only the *permanence* of calling `/customer/conversations` from `/provider/**`; the mount itself proceeds | communication feature |
| Q-P1-4 — self-profile endpoint | the customer "account" tab's profile editing | account tab as a navigation surface |
| Q-P1-5 — role/permission seed gaps | admin roles/permissions screens | all other admin screens |
| Q-P1-10 — is `Payment:ResultPageUrl` registered per environment? | first end-to-end payment test in that environment | building the payment-result page |
| Q-P1-11 — accepted `timeZoneId` catalogue/platform (IANA vs Windows) | the provider onboarding **zone picker** and **any browser-side conversion from a provider `TimeZoneId`** (§24.6a); a text input plus API-supplied offsets is the fallback | everything that renders API-supplied local values or offsets (§24.6), Jalali formatting, and all of Phases 3–5 |
| Q-P1-12 — does registration complete a session immediately? | only the register branch of the booking handoff (§28.5 rule 6) | the login branch, and the rest of the funnel |
| Q-P1-11 evidence (2026-12-11) | **partial:** the running Windows server accepted the IANA id `Asia/Tehran` on `CreateProfile` and echoed it from availability; one identifier is proven, not the full catalogue. The picker stays gated (§36.15). | — |
| Q-P1-12 evidence (2026-12-11) | **answered for the running backend:** `RegisterHandler` writes the user and default role and returns «Registered successfully now try to login.» with no tokens or cookies, so registration does **not** start a session (§36.15). | — |

Rules that follow:

1. **No gate is transitive.** A blocked deployment does not stop the design system; an unverified permission semantic does not stop a button token; an unknown time-zone catalogue does not stop Jalali formatting.
2. **A blocked step is skipped, not faked.** Steps 8, 13-detail and the admin role screens simply do not start; nothing ships a placeholder that pretends to be the feature.
3. **Every gate has an owner and a question id** (§34.3), so "blocked" is always traceable to a named answer rather than a feeling.

---

## 32. Testing strategy

### 32.1 Baseline that must never regress

`npx ng test --watch=false` → **14 files / 50 tests, exit 0** (§11.4). Every migration step ends with this suite green plus its own additions; assertions may be extended, never weakened. These are **mocked-HTTP** tests: they pin the frontend contract (URL, method, body, query, redirect, state), not real backend behaviour — the manual checklist in §17 covers the latter and nothing here should be read as proof of a working API.

### 32.2 Layers

| Layer | Tool | What it covers | Existing |
|---|---|---|---|
| Pure unit | Vitest | pipes (number/date/money), query encoding, permission resolver, `postLoginPath`, validators | utils mostly absent → new |
| Service contract | Vitest + `HttpTestingController` | every endpoint: method, URL, body, query, envelope unwrap, error mapping | `user-service.spec.ts`, `authenticate.spec.ts` |
| Guard/interceptor | Vitest + `HttpTestingController` | allow/deny/redirect, retry-once, single-flight, refresh exclusion | 5 interceptor + 3 guard tests |
| Component | Vitest + `TestBed` | rendering states (loading/empty/error/forbidden), input/output wiring, form validation | login/register/layout specs |
| Route | Vitest + `RouterTestingHarness` | each migrated path resolves to the right component; redirects; guards applied | not yet |
| Mobile viewport | manual (Phase 4+) | 320/360/390/430 px, no horizontal overflow, 44 px targets, keyboard, safe areas, back navigation | not yet |
| E2E | none | no framework installed; adding Playwright is **not** part of this plan | — |

### 32.3 Minimum tests before authentication, authorization or area access is restructured (steps 7, 8 and 12)

1. **Single-flight:** 3 concurrent 401s → exactly one `RefreshToken` POST; all three retried once and succeed. (Today: fails.)
2. **Retry-once guard:** the retried request returning 401 does not trigger a second refresh; the error propagates to the caller.
3. **Refresh failure:** one `logout`, one navigation to `/auth/login`, local state cleared, original error propagated.
4. **Refresh exclusion:** a `RefreshToken` request that 401s is not itself retried; an `Authentication/Logout` request that 401s triggers no refresh.
5. **Logout reaches the server:** clicking logout issues exactly one `POST admin/Authentication/Logout`.
6. **Offline logout:** the same click with a mocked 500/timeout still clears state and navigates.
7. **SignalR lifecycle:** logout calls `stop()`; force-logout uses the same single redirect path.
8. **Header permission gate:** sessions entry visible with the permission, absent without it.
9. **Guard matrix per area:** `/customer/**`, `/provider/**`, `/dashboard/**` allow/deny with mocked permission sets; denial shows the toast and redirects to the area index.
10. **Permission resolver:** roles-only, direct-only, both (union), duplicates collapsed; direct-grant behaviour flag-dependent (step 8).
11. **Provider capability probe:** `providerProfileGuard` with a mocked `GetMyProfile` — `200` allows, `404` redirects to `/provider/onboarding`, `403` denies with the permission state, network error renders a retryable state and does **not** deny; the probe runs once per session and is re-run after login/logout.
12. **Payment result page:** `?reference=` read correctly and any other parameter ignored; `404` renders the invalid-link state; `isPending` polls and stops at a terminal state; `requiresReconciliation` renders "under review" with no retry action; no booking deep link is fabricated from a DTO that has no booking id.
13. **Booking intent across authentication (§28.5):** an anonymous submit navigates to `/auth/login?returnUrl=…` with only `providerSlug`, `serviceId`, `date`, `startTime`; a hostile or malformed `returnUrl` (`//evil.example`, `https://…`, `javascript:…`, non-allowlisted path, bad date/time format) is discarded in favour of `postLoginPath()`; after login the flow returns to `/p/:slug/book`, refetches availability, and pre-selects the slot **only** when the API still offers it; a missing slot renders the "no longer available" state; a `409` on create lands in that same state; no booking is ever created from a restored URL without a user action.
14. **Time-zone safety (§24.6a):** formatting a slot with `StartOffset` never calls an implicit-zone `Intl` constructor; a Windows-style `TimeZoneId` (`"Iran Standard Time"`) degrades to the offset/local value instead of throwing; no literal `Asia/Tehran` exists outside tests.
15. **Digits, Jalali and money (§24.6c):** `toPersianDigits`/`toLatinDigits` cover Persian (۰-۹), Arabic-Indic (٠-٩) and Latin digits and are idempotent; `normalizeDigits` is applied before validation and before every numeric submit payload, and a form filled with Persian digits posts Latin digits; `faNumber` groups thousands and never returns Latin digits; `jalaliDate` renders a known Gregorian value as the expected Jalali date with a Persian month name and performs no zone conversion; `formatAmount` labels `IRT` as تومان and `IRR` as ریال, shows an unknown code verbatim, never converts between the two, and renders a `null` currency with no unit; no aggregate combines two different currencies; the self-hosted font stylesheet imports the `en-num` build, not `fa-num` (§24.6e).
16. **Identity, copy and error mapping (§24.6b):** `APP_IDENTITY.displayName` is «کاربن» and no feature template contains the literal name; the document title derives from the constant; known backend messages (`"Login successful"`, `"Tokens Expired login again"`) are mapped to Persian; an unmapped error falls back to a Persian generic message and never renders the raw English `message`.

### 32.4 Feature-phase coverage (Phase 5 admin screens and Phase 7 features)

| Feature | Must-have tests |
|---|---|
| Admin mobile screens (Phase 5, §26.7) | users list query params/search/filter + empty/error/forbidden; user form payload per mode (create/edit/view) + `400`/`409` mapping; sessions revoke + refetch + confirm sheet; health contract; fee GET/PUT payload and SuperAdmin-only `403` state |
| Public booking | service contract for profile/services/availability; date change refetches; slot list rendered from server data only; booking POST body exact; 409 renders conflict state; login detour preserves only slug/service/date/startTime and re-validates the slot before create (§28.5) |
| Payment result | reference read from the `reference` query param only; status mapping (`Pending/Initiated/Paid/Failed/Expired/RequiresReconciliation`) → UI state; `error=invalid` never treated as failure of payment; polling only while `isPending`; missing/unknown reference → invalid-link state |
| Customer bookings | list filters/query params; cancel/reschedule confirmation + refetch; history rendering (action/old→new/time) |
| Notifications | unread count, read, read-all, empty state, pagination |
| Provider profile/services/schedule | create/update payloads; overlap conflict on ranges; exception replace semantics (closed vs custom); activate/deactivate |
| Provider bookings | list query params; confirm/complete/no-show actions with refetch; unauthorized action surfaces 403 state |
| Communication | conversation create by slug; message POST then refetch ordering; attachment pre-check (5 MiB/4 files/type) and progress; participant error → not-found state, not "forbidden detail" |
| Admin platform fee | GET/PUT payload, SuperAdmin-only visibility (403 renders forbidden), no optimistic update; the displayed unit comes from the record's `currency` (`IRR` in the seed, not the `IRT` default), rendered as «۱٬۰۰۰ ریال» with no ÷10 (§24.6e) |
| All features — Persian-only | every new screen renders Persian copy only, Persian digits, Jalali dates and the record's own currency label; no English placeholder, template string or raw backend message survives (§24.6b–§24.6d, §26.8) |

### 32.5 Not claimed

No test here proves backend authorization, cookie policy, ZarinPal, outbox, notifications, or browser behaviour. Those stay in §17's manual checklist; the backend's own `dotnet test` suites remain the authority for server behaviour.

---

## 33. Architecture Decision Records

Format: decision · evidence · recommendation · reasoning · alternatives · risks · unresolved.

### ADR-1 — Cookie-based authentication stays; no Bearer header
- **Evidence:** JWT is read from the `access_token` cookie `[guide §2.6]`; `HttpService` sets `withCredentials: true` on all verbs and no `Authorization` header exists `[verified]`; refresh rotates cookies `[guide §2.6]`.
- **Recommendation:** keep cookies; keep `withCredentials` unconditional; treat cookies as a backend/deployment contract.
- **Reasoning:** no token ever touches JS-readable storage (XSS surface), the backend contract is authoritative, refresh/logout already work with cookies.
- **Alternatives:** move tokens to `localStorage` + Bearer (rejected: new XSS surface + backend change); keep tokens in memory + header (rejected: breaks reload/refresh contract, requires backend change).
- **Risks:** cross-origin cookie policy (`SameSite`/`Secure`) and CORS-with-credentials can break in production; SPA and API on different sites need `SameSite=None; Secure`.
- **Unresolved:** production origin/topology (Q-P1-3).

### ADR-2 — Single-flight refresh via one shared in-flight observable
- **Evidence:** N concurrent 401s each refresh today; `isRefreshing`/`refreshTokenSubject` are dead code `[verified]`.
- **Recommendation:** `refreshOnce()` with `shareReplay({bufferSize:1, refCount:false})` + `finalize` reset; `HttpContextToken RETRIED`; exclude refresh **and** logout.
- **Reasoning:** preserves every observable behaviour (cookies, exclusion, retry-once, redirect) while making concurrent 401s safe under token rotation; no new dependency, no `BehaviorSubject` coupling.
- **Alternatives:** queue with `refreshTokenSubject` (works but is exactly the dead code that was never wired — more state to get wrong); `exhaustMap` on a service subject (harder to test); refresh proactively on a timer (unnecessary, and wrong for background tabs).
- **Risks:** a stuck in-flight refresh blocks retries — mitigated by `finalize` + backend timeout; `refCount:false` keeps the result alive for the retry window only.
- **Unresolved:** none functional; confirm backend rotation invalidates the old refresh token (assumed from "rotation" in the guide).

### ADR-3 — Keep `AuthenticateService` whole; do not split it in this migration
- **Evidence:** one service owns login/refresh/logout + current user + permissions; 10+ consumers `[verified]` (§12).
- **Recommendation:** move it to `core/auth/auth-session.service.ts` with its public API intact; extract only `PermissionService` (pure reads) if it stays small.
- **Reasoning:** splitting is a refactor with a large blast radius and no user-visible benefit; the coupling that matters (permission reads) can be separated without touching the auth flow.
- **Alternatives:** split into `AuthApi` + `CurrentUserStore` + `PermissionService` now (rejected: touches guards, interceptors, layouts, header, sidebar, `Permission`, `UserSessionList`, SignalR in one step).
- **Risks:** the class grows; mitigated by keeping it free of HTTP plumbing beyond `HttpService` and by documenting the seam.
- **Unresolved:** whether a later phase justifies the split (revisit after product features exist).

### ADR-4 — Feature-oriented folders; URLs unchanged during the move
- **Evidence:** 51 TS files, two shells, one feature cluster; deep relative imports; no path aliases `[verified]`.
- **Recommendation:** `core / layouts / shared / features` with the rules in §22; `/dashboard/**` keeps its paths; the wildcard becomes 404.
- **Reasoning:** the product adds four areas; feature slices keep ownership clear and lazy loading natural, and decoupling folder moves from URL changes keeps bookmarks and every guard test valid.
- **Alternatives:** keep the current `features/` + `layout/` split (rejected: `core` currently hosts admin-only `UserService`, and chrome lives in `shared`); a single flat `pages/` tree (rejected: no boundaries); path renames now (rejected: silent-break risk for zero user benefit).
- **Risks:** churn across every import during steps 3–6; barrels + leaf-first order contain it.
- **Unresolved:** whether to eventually publish `/admin/**` as an alias (deferred).

### ADR-5 — Signals for state, RxJS for transport; no state library
- **Evidence:** Angular 21 zoneless (no zone.js), signals already used in `DataList`, `UserList`, `Index`, `Login`, `Register`, `UserSessionList` `[verified]`.
- **Recommendation:** signals + `computed` for renderable state; `BehaviorSubject` only where an existing API requires it; feature stores provided at route scope; no NgRx/NGXS/component-store.
- **Reasoning:** matches the installed architecture, avoids a dependency and a second mental model, and the app's state is mostly page-scoped server data.
- **Alternatives:** NgRx (rejected: no cross-feature shared-state need, heavy boilerplate); RxJS-only `BehaviorSubject` stores (rejected: more manual subscription/teardown risk in zoneless).
- **Risks:** ad-hoc feature stores can diverge in shape; mitigated by one documented pattern per list/detail.
- **Unresolved:** none.

### ADR-6 — Legacy vendor CSS is preserved behind a boundary, removed screen by screen
- **Evidence:** 11 template stylesheets + 988 asset files; admin markup depends on their classes; build warnings from root-relative hrefs `[verified]`.
- **Recommendation:** tokens/base CSS alongside it; new components use `app-` classes and tokens only; move `<link>`s into `angular.json` in Phase 4 (step 11) to silence warnings; remove template CSS only in Phase 5 step 16, after the last admin screen is migrated (§26.7).
- **Reasoning:** deleting it breaks every existing admin screen; a hard global override policy would cause regressions that are hard to attribute.
- **Alternatives:** rewrite admin UI now (rejected: out of scope and high risk); keep using Bootstrap utilities for new screens (rejected: contradicts mobile design system and RTL control).
- **Risks:** duplicate visual languages during transition; class-name collisions if prefixes are not enforced.
- **Unresolved:** none blocking; the migration of admin screens to the design system is now a Phase 5 commitment (ADR-11), so removal of the legacy CSS follows that work instead of waiting on a product decision.

### ADR-7 — One API origin, environment-driven, with `fileReplacements`
- **Evidence:** `API_CONFIG` hardcodes two origins and duplicates `environment.apiUrl`; no `fileReplacements`; production always builds with `production: false` `[verified]`.
- **Recommendation:** `environment.{apiOrigin, apiPrefix}` + derived `API_CONFIG`; `fileReplacements` for production; no URL literals outside config; fail loudly if the production origin is empty.
- **Reasoning:** one source removes drift, makes the production build correct, and is a small, testable change.
- **Alternatives:** runtime config file fetched at boot (rejected for now: adds a loading phase and a deploy artifact; revisit if one build must serve multiple environments); keep hardcoding (rejected: broken production build).
- **Risks:** `fileReplacements` changes build output — verified by a URL assertion; misconfigured CORS surfaces only at runtime.
- **Unresolved:** the real production origin (Q-P1-3).

### ADR-8 — Admin role/permission management is not built yet
- **Evidence:** controllers exist; `rolesRemoveRole` and `permissionsAssignPermissionToRole` are required but never granted; exact read-permission names and DTOs are not in this repository `[guide §11.11–11.12]`.
- **Recommendation:** remove the two dead sidebar entries; build no role/permission screens until the seeder is fixed and the read contracts are confirmed.
- **Reasoning:** any UI here would either always 403 or encode a frontend workaround for a backend defect, violating the "never fabricate support" rule.
- **Alternatives:** build read-only lists now (tempting, but the permission name for the permissions list is unverified and the sidebar's reuse of `rolesGetAllRoles` suggests drift); build with role-name checks (rejected: no role claim is exposed to the SPA).
- **Risks:** admin capability appears reduced vs. the old menu (it was never functional — the routes did not exist).
- **Unresolved:** when the backend fixes the seed (Q-P1-5).

### ADR-9 — Distinct layouts; permission-based area guards (no role branching)
- **Evidence:** two roles only (`SuperAdmin`, `User`); `User` covers customer **and** provider permissions; one profile per user `[guide §3.1, §11.11]`.
- **Recommendation:** four authenticated/public shells (public, customer, provider, admin); area access by permission sets; **provider capability proved by the `GetMyProfile` probe through `providerProfileGuard`**, never by a role test and never by a permission test alone; customer/provider share `layouts/shell` components instead of duplicating chrome.
- **Reasoning:** matches the backend's actual model, avoids inventing a customer/provider role, and keeps the two shells visually consistent.
- **Alternatives:** one mega layout with conditional nav (rejected: mixes audiences, harder guards); separate duplicated layouts (rejected: duplicated bar/nav code); permission-only provider guard (rejected: every `User` holds the provider permissions — §25.4a).
- **Risks:** a user who is both customer and provider needs a way to switch areas; every session with a provider profile pays one extra `GetMyProfile` request (cached for the session).
- **Unresolved:** where the switch control lives and the landing default (Q-P1-1); the probe contract itself is decided in §25.4a.

### ADR-10 — Communication is an independent feature, mounted twice
- **Evidence:** one participant-scoped API under `/customer/conversations` used by both sides; identical permissions; no provider-side controller `[guide §10, §11.9]`.
- **Recommendation:** `features/communication` with a public entry (`conversationRoutes`, two pages); mounted at `/customer/messages/**` and `/provider/messages/**`; no cross-feature imports of customer/provider internals.
- **Reasoning:** the backend has exactly one implementation; duplicating it per area would duplicate upload/download/read-state logic and drift.
- **Alternatives:** conversations inside each area (rejected: duplication); a shared `shared/messaging` component set (rejected: it is domain logic, not presentation); a global messaging store (rejected: ADR-5).
- **Risks:** the provider area calling a `customer/*` route looks wrong later — mitigated by a documented comment in the API client; layout chrome differs, so pages must not assume bottom-nav labels.
- **Unresolved:** none functional; confirm the provider is allowed by policy on those routes (permissions are shared, ownership is participant-based — `[guide §10.2]` supports it).

### ADR-11 — One mobile design system for every area, admin included
- **Evidence:** the target device is a smartphone at 320–430 px `[skill §4]`; today's admin UI is a desktop template with sidebar + Bootstrap tables `[verified]`; product decision in this revision: preserve admin *functionality*, not its desktop *experience*.
- **Recommendation:** public, customer, provider, admin and auth all target the mobile Design System; the legacy admin screens keep their markup, URLs, guards and API calls until each is migrated in Phase 5; no separate desktop layout, no desktop-only breakpoint fork, no "desktop remains the real admin" exception.
- **Reasoning:** one shell and one primitive set keeps the codebase and the acceptance checklist single; a desktop fork would permanently double shell/maintenance and contradict the product goal; incremental migration keeps the regression surface equal to one screen at a time.
- **Alternatives:** admin stays desktop-only (rejected by product decision — Q-P1-9 resolved); responsive dual layout built now (rejected: doubles the surface before the design system exists); big-bang admin rewrite (rejected: no green build between steps, no rollback).
- **Risks:** dense admin screens (tables, filters, batch actions) need new mobile interaction patterns (list + filter sheet, not a shrunken table) — real Phase 5 effort, not a CSS pass. Temporary visual inconsistency while both languages coexist (ADR-6).
- **Unresolved (fixed in R2):** the screen order is now explicit — shell → users list → user form → sessions → dashboard → platform fee → legacy CSS removal, each with tests and acceptance criteria (§26.7).

### ADR-12 — Provider capability is a profile, not a permission or a role
- **Evidence:** the seeded `User` role holds every `serviceProviders*`, `services*` and `schedules*` permission `[verified: RolePermissionSeeder.cs]`; `GetMyProfile` returns `404 NotFound` when `ServiceProviderProfile.GetByUserIdAsync(currentUser.UserId)` is null `[verified: GetMyServiceProviderProfileHandler.cs + BaseController.MapError]`; only `SuperAdmin`/`User` roles exist.
- **Recommendation:** `/provider/**` is guarded by `authenticateGuard` + `providerProfileGuard` (probe `GET admin/ServiceProvider/GetMyProfile`, tri-state, cached per session) + permission guards; `404` → `/provider/onboarding`; `isActive:false` → banner + activate, not denial; both areas reachable for a user who is both; the URL is the active area.
- **Reasoning:** it is the only server-supplied signal that distinguishes the two capabilities, it is already the endpoint the provider area needs anyway, and it uses no invented claim or role.
- **Alternatives:** permission-only guard (rejected: lets customers in); role-based guard (rejected: no such role exists); a new "isProvider" claim (rejected: backend change, out of scope); redirect everyone to provider and let the API 403 (rejected: confusing UX, wasted requests).
- **Risks:** an extra request per session; a `404` misread as an error; a network failure mistaken for "not a provider". Mitigated by the tri-state probe, an explicit retry state and guard tests for 200/404/403/timeout.
- **Unresolved:** none functional; onboarding copy and switch placement are UI decisions (Q-P1-1, Q-P1-11).

### ADR-13 — Payment result route follows the backend redirect; status is always server-read
- **Evidence:** `ZarinPalCallbackController` 302-redirects to `Payment:ResultPageUrl` with only `reference` (and `error=invalid` on failure) appended by `PaymentSettings.TryBuildResultUrl`; status comes from anonymous `GET /payments/status/{reference}` → `PaymentResultDTO` `[verified]`.
- **Recommendation:** the SPA route is `/payment/result?reference=…` (query parameter, not a path segment); the page is anonymous, reads only `reference`, renders exclusively from `PaymentResultDTO`, polls only while `isPending`, and never links to a booking id because the DTO has none.
- **Reasoning:** the backend owns the contract and appends a query parameter; anything else breaks in production while appearing to work locally. Treating persisted state as the only truth is the one rule that survives gateway quirks, aborted callbacks and duplicate returns.
- **Alternatives:** `/payment/result/:reference` with a server-side rewrite (rejected: needs deployment config that does not exist); passing `status=OK` through the redirect (rejected: untrusted and not sent); reading `error` as failure (rejected: it only means the callback could not resolve the attempt).
- **Risks:** a misconfigured `Payment:ResultPageUrl` silently sends users elsewhere (Q-P1-10); reconciliation has no resolution endpoint, so the page must show "under review" honestly (§28.2 #6).
- **Unresolved:** per-environment result-page configuration (Q-P1-10); reconciliation workflow (backend).

### ADR-14 — Calendar, time zone and UTC instants are three separate concerns
- **Evidence:** the API mixes them deliberately: `AvailableSlotDTO` carries `StartTime`/`EndTime` (provider-local) **and** `StartUtc`/`EndUtc` **and** `StartOffset`/`EndOffset`; `CustomerBookingDTO` carries `ProviderTimeZoneId` plus `StartLocal`/`EndLocal` as `DateTimeOffset`; provider profiles carry only `TimeZoneId` `[verified: DTO sources]`.
- **Recommendation:** three utilities with no overlap — `shared/utils/calendar.ts` (Jalali↔Gregorian, zone-free), `shared/utils/timezone.ts` (explicit, browser-supported `timeZone` argument, offset formatting, never a default zone), `shared/utils/datetime.ts` (UTC instants, `DateOnly`/`TimeOnly`); `jalali-date` pipe is presentation only. Provider-local values are rendered verbatim; offset-bearing values are preferred over client conversion. A provider `TimeZoneId` is a .NET identifier that may be a **Windows** id `Intl` rejects, so it is used only after verification via an explicit mapping table, and never as the first choice (§24.6a).
- **Reasoning:** a single "format date" helper is where every DST and non-Tehran bug is born. The API already tells the client which kind of value it holds; the frontend's job is to not collapse the distinction.
- **Alternatives:** hard-code `Asia/Tehran` (rejected explicitly: providers are not guaranteed to be in Iran, `TimeZoneId` is per profile and validated server-side); one date library (rejected: no new dependency, `Intl` is sufficient); store a converted local time (rejected: it re-introduces the phone's zone).
- **Risks:** developers reaching for `new Date(startTime)` for a `TimeOnly`; a Windows id reaching `Intl.DateTimeFormat` and throwing `RangeError`; a screen quietly falling back to the phone's zone. Mitigated by three named modules, guarded conversion with an offsets fallback, review rule and unit tests using a non-Tehran provider zone.
- **Unresolved:** the accepted `timeZoneId` catalogue (IANA vs Windows) — Q-P1-11, which now gates browser-side conversion as well as the onboarding picker.

### ADR-15 — Booking intent crosses authentication as a validated internal return URL
- **Evidence:** `POST /customer/bookings` requires a session (`BookingController` policy `perm:bookingsCreateBooking`) while profile/services/availability are anonymous `[guide §11.2]`; `BookingFlowState` is route-scoped and destroyed on navigation (§24.2); the create response returns `PaymentRedirectDTO` with a `RedirectUrl` and a `BookingId`, but a full-page gateway round trip loses both, and `PaymentResultDTO` carries no booking id `[verified: PaymentDTOs.cs]`; no `GET /customer/bookings/{id}` exists (§28.2 #1).
- **Recommendation:** the visitor's selection survives the login/register detour only as a **safe internal `returnUrl`** carrying `providerSlug`, `serviceId`, `date`, `startTime` — parsed against an allowlist, format-validated, never trusted as availability; on return the flow re-fetches availability, re-verifies the slot, and creates the booking only after a user action; the browser then follows `PaymentRedirectDTO.RedirectUrl` (§28.5).
- **Reasoning:** the URL is the only state that survives navigation, refresh, a second tab and a register→login detour without a second store or a stale cache; keeping it to the create-request fields means a forged link cannot invent price, duration or a reservation; re-validation is mandatory because the backend cannot hold a slot for an unauthenticated visitor.
- **Alternatives:** route-scoped `BookingFlowState` carried across login (rejected: it is destroyed, and making it global introduces a cross-session cache of booking data); `sessionStorage` intent (rejected: a second store with its own expiry and no benefit over the URL); creating the booking before login (rejected: impossible, the endpoint is authenticated); trusting the restored slot (rejected: the hold does not exist yet).
- **Risks:** a slot disappears between restore and submit (handled as a normal "pick another slot" state, including `409`); open-redirect misuse of `returnUrl` (allowlist + internal-path validation, §25.4b); users resuming into a stale `serviceId` (`404`/`409` return to the provider page).
- **Unresolved:** whether registration completes a session immediately (Q-P1-12); it affects only the register branch, not the mechanism.

### ADR-16 — Structural migration precedes design-system implementation; the design-system document gates primitives
- **Evidence:** the structural moves (steps 2–10) are internal — config, models, `core`, layouts, auth hardening, routing, admin feature — and change no visual output `[plan §31.3]`; the design-system primitives (steps 11–12) do not exist yet; the mandate forbids implementing primitives before the design-system document is reviewed.
- **Recommendation:** Phase 3 is the structural migration of the existing app, Phase 4 is design-system implementation gated by the Phase 2 document, Phase 5 is the mobile admin migration, Phase 6 the acceptance gate, Phase 7 product features (§31.3a). Phase numbering is explicit and mapped 1:1 to `FRONTEND_FOUNDATION_PROMPT.md` headings.
- **Reasoning:** the two kinds of work have different failure modes — a move can be verified by "same app, green build", a design change cannot. Running moves first keeps every commit shippable, keeps the design-system document authoritative over the visual language, and stops a migration commit from silently introducing a primitive.
- **Alternatives:** design system first, then moves (rejected: the moves would then mix visual and structural changes, and the prompt's own order would gate unrelated work); a single combined phase (rejected: no rollback boundary, no per-step acceptance); keep the prompt's numbering as-is (rejected: it labels two different activities "Phase 3" and "Phase 4" ambiguously once the admin migration was inserted).
- **Risks:** readers assuming the prompt's numbering — mitigated by the mapping table in §31.3a and by using names (structural migration, design-system implementation) wherever a step is referenced.
- **Unresolved:** none; the order is a plan decision, not a product question.

### ADR-17 — «کاربن» is the displayed product identity; technical names are unchanged
- **Evidence:** the app currently ships placeholder identity in three places — `index.html` `<title>Store</title>`, `sidebar.html` logo text `store`, `app.ts` `title = signal('Store.Frontend')` — while the repository, Angular project (`Store.Frontend`) and backend projects are named `Store` `[verified]`. The product requirement names the product «کاربن» and explicitly separates product naming from project naming.
- **Recommendation:** introduce one constant (`core/config/app-identity.ts`) with `displayName: 'کاربن'`; derive the document title from it; use it on auth screens, shells, payment result, onboarding and state copy. Do **not** rename the solution, repository, Angular project, .NET projects, namespaces or any route.
- **Reasoning:** a single constant makes the name auditable and replaceable, and keeps a product rebrand from turning into a repository-wide rename that would break build scripts, deployment pipelines, namespaces and every backend contract reference.
- **Alternatives:** rename the Angular project and repository to Karbon (rejected: build/deploy/namespace churn for a display concern, and explicitly out of scope); hardcode «کاربن» in each template (rejected: unverifiable drift, and tests cannot pin one source); keep `Store` in the UI (rejected by the product requirement).
- **Risks:** the technical name still appears in developer-facing surfaces (logs, bundle names, `app.spec.ts`), which is acceptable but must not leak into the UI; a future rename would need a deliberate migration, not a copy edit.
- **Unresolved:** official English/Latin spelling for non-UI metadata ("Karbon" is assumed, used only in documentation).

### ADR-18 — Persian-only, RTL and Persian typography are foundation concerns
- **Evidence:** the app is already `lang="fa" dir="rtl"`, its template copy is Persian, and it loads a Persian font stack through the vendor `rtl.css`; but presentation is inconsistent (Gregorian dates, Latin email placeholder, `'U'` avatar fallback, admin-specific login wording) and there is no shared formatting layer `[verified]`. The requirement makes Persian-only mandatory for every existing and future screen, with no language switcher.
- **Recommendation:** treat Persian-only as a foundation contract (§24.6b): one identity constant, logical CSS properties in every primitive, a Persian type scale specified in Phase 2, digit/Jalali/money/label helpers in `shared` (Phase 4), and per-screen copy review in Phase 5. No `@angular/localize`, no i18n runtime, no translation library, no language option.
- **Reasoning:** retrofitting RTL or a numeral strategy per page is exactly how mixed-direction layouts and double-converted digits appear; putting both in the shell and the primitives makes correctness the default and makes the Phase 6 audit mechanical.
- **Alternatives:** a translation layer with a `fa` resource file (rejected: one locale, no switching requirement, and it would tempt English keys into templates); per-page RTL fixes (rejected: unenforceable, and the audit cannot be automated); adding an English option "for later" (rejected explicitly by the requirement).
- **Risks:** copy review becomes a bottleneck if it is deferred to Phase 6; mitigated by reviewing copy in the commit that migrates each screen (§26.7 rule 7). Persian text metrics differ from the Latin template's assumptions, so fixed heights from the old CSS must not be carried over.
- **Unresolved:** who signs off Persian copy (Q-P1-15). The family, weights and numeral strategy are resolved in §24.6e.

### ADR-19 — Persian presentation only; digits, Jalali and money are centralized and never touch the wire
- **Evidence:** the API mixes provider-local wall clock, UTC instants, offsets and a per-record `currency` (domain default `IRT`, seeded platform fee `IRR`, `PaymentAmount` knows both `IRT` and `IRR`) `[verified from backend source]`; today the only formatting in the app is a bare Gregorian `| date:` in the user list and no digit handling at all `[verified]`.
- **Recommendation:** one localization layer (§24.6c) with strict separation: `digits.ts` converts and normalizes digits, `faNumber`/`jalaliDate` are display pipes, `money.ts` renders amount + own currency, `calendar.ts` is zone-free, `timezone.ts`/`datetime.ts` own instants and offsets, `labels.ts` maps raw values to Persian. Requests carry Latin digits and unchanged values.
- **Reasoning:** each of these fails differently — a Jalali bug shows the wrong day, a zone bug shifts the hour, a digit bug corrupts a submitted number, a currency bug misstates the price. Separate helpers make each failure testable in isolation and prevent the "one format function" that collapses all four.
- **Alternatives:** a date/number library (rejected: no new dependency, `Intl` covers display); localizing numbers server-side (rejected: backend contract change, out of scope); a `CurrencyPipe` with a global default (rejected: it hides the per-record currency and invites a Toman assumption).
- **Risks:** double conversion (a fa-num font on top of Persian-digit strings, or `faNumber` applied to an already-normalized value); mitigated by one-direction rules and idempotency tests (§32.3 #15). Label maps drifting from backend enums; mitigated by keying maps with the raw value and failing loudly in tests for unmapped values.
- **Unresolved:** none — the `IRT`/`IRR` display semantics are settled in §24.6e (whole units of the record's own currency, no conversion, no cross-currency totals, no unit in copy).

---

## 34. Risks and unresolved questions

### 34.1 Risks introduced or amplified by the migration

| Risk | Why | Mitigation |
|---|---|---|
| Import churn during moves (steps 3–6) | Deep relative imports, no path aliases | leaf-first order, temporary barrels, one commit per step, `ng build` gate |
| Auth regression during step 7 | Three fixes touch the session lifecycle | new tests written to fail first; step isolated and revertible; manual checklist §17 items 1–8 after merge |
| Single-flight hides a real 401 loop | A retry storm could look like one refresh | `RETRIED` token + error propagation test; log refresh failures at debug only |
| Permission union over-grants | Only if `permissions` were a superset of role permissions | excluded by backend source (§25.4: direct grants are mapped from `User.UserPermissions`, disjoint from roles); union tests still cover the duplicate/both cases |
| `fileReplacements` breaks a deploy | Build output changes | URL assertion test + production build inspection before release |
| Legacy CSS removal too early | Admin markup depends on it | boundary rules (§27.4); removal only in Phase 5 step 16, gated on a global search and the last migrated screen (§26.7) |
| Route changes orphan bookmarks | `/` and `**` change meaning | old admin URL kept; explicit 404 page; new landing only when public booking exists |
| Mobile-first work lands after admin | Admin screens would look desktop on phones | admin is preserved first, then migrated screen by screen to the mobile shell in Phase 5 (ADR-11); no desktop fork is built in the meantime |
| Provider probe misread | `404` from `GetMyProfile` is normal for a customer, but `403`/network failure look similar if mishandled | tri-state probe (§25.4a); retry state on network failure, no permanent denial; guard tests for 200/404/403/timeout |
| Time-zone drift | Provider-local slots or offsets rendered via `new Date()` or a hard-coded `Asia/Tehran` shift by hours for non-Tehran providers and across DST | `calendar`/`timezone`/`datetime` split (§24.6, ADR-14); review rule "no literal zone id outside tests"; unit tests with a non-Tehran zone |
| Payment result route mismatch | `Payment:ResultPageUrl` is server configuration; if it points at a path segment or another page, the SPA result page never renders | Q-P1-10; page handles missing/invalid reference explicitly; one manual end-to-end payment check per environment (§17) |
| Admin mobile migration stalls | "Temporary" legacy chrome becomes permanent and admin remains desktop-shaped | ADR-11 makes it a Phase 5 deliverable; the screen order, per-screen tests and acceptance criteria are fixed in §26.7, and legacy CSS removal (ADR-6) is gated on it |
| Booking intent lost or trusted after login | route-scoped state dies on navigation, and a restored slot may already be taken | intent carried only by a validated internal `returnUrl` (§28.5); availability refetched and the slot re-verified before create; `409` maps to the same "pick another slot" state |
| Windows time-zone id rejected by the browser | .NET may return `"Iran Standard Time"`, which `Intl` refuses | API-supplied local values/offsets preferred; explicit mapping or offsets-only fallback; guarded conversion (§24.6a) |
| Admin migration expands into new features | re-skinning turns into building roles/reports screens | §26.7 fixes the screen list and excludes roles/permissions and `admin/Reports` (Q-P1-5, Q-P1-8) |
| Backend gaps block screens | Missing booking detail, no provider conversations controller, seed gaps | documented per feature (§28.2); screens are not built until the gap is resolved |
| No lint pipeline | Boundary rules are review-only (§22.4) | review checklist; add tooling only if churn justifies it |
| Backend not running in this workspace | No real cookie/payment verification | §17 checklist; manual sign-off before auth or payment work ships |
| Persian-only drifts into the wire contract | A "translate everything" reading invites Persian enum values, renamed DTO fields or translated permission strings, which fail silently at runtime | §24.6d lists the untouchable identifiers; label maps are keyed by the raw value; contract tests pin request bodies byte-for-byte |
| Digits converted twice | `faNumber` on an already-Persian string, a fa-num font on top of Persian digits, or normalization applied at render can corrupt display or submissions | one conversion per direction (§24.6c rules 1–2); normalization only at input/submit boundaries; idempotency tests (§32.3 #15) |
| English backend messages leak into the UI | The API returns English text (`"Login successful"`, `"Tokens Expired login again"`); toasts today show the server message | `core/api/api-error.ts` maps known messages/codes; fallback is a Persian generic message; raw English is never rendered (§24.6b rule 8) |
| Currency unit assumed | Domain default is `IRT`, the live seeded platform fee is `IRR` (`1000.00`), and each service/payment/booking carries its own sometimes-null `currency` | render `amount` with its own `currency`, never rescaled; `null` renders no unit; no mixed-currency totals (§24.6e) |
| Font removal breaks Persian text | The vendor `rtl.css` is the only thing loading IRAN Yekan/Estedad; step 16 deletes vendor CSS | `styles/base.css` self-hosts the `en-num` build and declares the families in step 11, verified before step 16 (§24.6e) |
| RTL regressions in new primitives | Copied LTR examples, physical `margin-left`, unmirrored directional icons, `dir="ltr"` on a layout container | logical properties only, icon-mirroring matrix, review rule, RTL check at 320 px per screen (§29.2) |
| Copy is only "partly" Persian | Template/demo strings, icon-only controls without labels and stale admin wording are easy to miss | §26.8 inventory, per-screen acceptance (§26.7 rule 7), Phase 6 audit (§17 items 14–16) |

### 34.2 Consistency checks performed on this plan

Every target path, class and permission named above was cross-checked against the working tree or the guide: `AuthenticateService`, `TokenStorageService`, `HttpService`, `ToastService`, `UserService`, `HealthCheckService`, `NotificationSignalRService`, `BaseList`, `DataList`, `Permission`, `Sidebar`, `Header`, `AuthLayout`, `AdminLayout`, `Login`, `Register`, `Index`, `UserList`, `UserForm`, `UserSessionList`, `authenticateGuard`, `hasPermissionGuard`, `authenticateInterceptor`, `toastInterceptor`, `API_CONFIG`, `sidebarMenu`, `ApiResponse`, `PaginatedResponse`, `UserFullData`, `UserInfo`, `Role`, `Permission` (model), `UserSession`, `SidebarMenuItem`, `CaptchaResponse`. The endpoint/permission matrix copies the guide's strings verbatim; nothing was renamed or invented.

The revision additionally verified these **backend** files (read-only, never modified): `Controllers/Public/ZarinPalCallbackController.cs`, `Controllers/Public/PaymentStatusController.cs`, `Commons/Payments/PaymentSettings.cs`, `Handlers/Payments/HandleZarinPalCallbackHandler.cs`, `Handlers/Payments/GetPaymentByReferenceHandler.cs`, `DTOs/Payments/*.cs` (`PaymentResultDTO`, `PaymentStatusDTO`, `PaymentCallbackResultDTO`), `Handlers/Providers/Queries/GetMyServiceProviderProfileHandler.cs`, `DTOs/Providers/ServiceProviderProfileDTO.cs`, `Requests/Providers/Commands/CreateServiceProviderProfileRequest.cs`, `Commons/Time/ProviderClock.cs`, `Handlers/Availability/Queries/GetAvailableSlotsHandler.cs`, `DTOs/Availability/AvailableSlotsDTO.cs`, `DTOs/Bookings/CustomerBookingDTO.cs`, `Persistence/Seeders/RolePermissionSeeder.cs`, `Controllers/BaseController.cs`. Revision R2 added `Handlers/Bookings/Commands/CreateBookingHandler.cs`, `Controllers/Customer/BookingController.cs` (`[Authorize(Policy = "perm:bookingsCreateBooking")]`) and `DTOs/Payments/PaymentDTOs.cs` (`PaymentRedirectDTO`) to verify the booking handoff contract in §28.5. Everything asserted about the probe, the payment redirect and the offset/local-time fields comes from those files; anything not in them remains marked `[blocked]`.

Revision R3 additionally verified, read-only, the surfaces behind §26.8: `src/index.html` (`<title>Store</title>`, `lang="fa" dir="rtl"`, 11 vendor stylesheets), `src/app/shared/components/sidebar/sidebar.html` (logo text `store`), `src/app/shared/components/header/header.html` (`'U'` avatar fallback, `/profile` links, Persian menu copy), `src/app/features/Authenticate/login/login.html` and `register/register.html`, `src/app/features/dashboard/users/list/user-list.html` (`| date: 'yyyy/MM/dd HH:mm'`), `src/app/features/dashboard/users/form/form.html` (`example@example.com`), `src/app/config/sidebar-menu.ts`, `src/app/app.ts` (`title = signal('Store.Frontend')`). Font facts come from `public/assets/vendor/css/rtl/rtl.css` (imports `farsi-fonts-styles-fa-num/{primary-iran-yekan,secondary-estedad}.css`; families `primary-font`/`secondary-font`), `public/assets/vendor/fonts/farsi-fonts-styles-fa-num/primary-iran-yekan.css` (weights 300/400/500/700), `public/assets/fonts/{IRANSans-web.woff,IranianSansRegular.ttf}` (present, unreferenced) and `core.css` (`Rubik` fallback). Currency facts come from backend domain source: `Entities/Settings/PlatformSettings.cs` (`DefaultCurrency = "IRT"`), `Persistence/Seeders/PlatformSettingsSeeder.cs` (`new PlatformSettings(1000, "IRR")`), `Commons/Payments/PaymentAmount.cs` (`Rial = "IRR"`, `Toman = "IRT"`), `Entities/Services/Service.cs` and `Entities/Payments/Payment.cs` (per-record `Currency`). R3 read no live API data: the supplied refresh token had expired (`401 "Tokens Expired login again"`).

### 34.2a R4 evidence — live dev API and the font build `[verified]`

R4 authenticated against the running dev API and read the money contract end to end. `POST /api/v1/admin/Authentication/LoginWithPassword` with the dev seed (`09120000000`) returned `200` and set `access_token`/`refresh_token` cookies; with that cookie jar, `GET /api/v1/admin/platform-booking-fee` returned `{"amount":1000.00,"currency":"IRR","updatedAt":"2026-11-18T20:33:17.2478793"}`. `PaymentAmount.TryConvert` was re-read and confirms the gateway receives `(long)amount` with the same currency code and only a per-unit minimum (1000 IRR / 100 IRT) — no rescale anywhere. `grep Currency` over `DTOs/**` confirms the per-record code on `BookingDTO`, `ProviderBookingDTO`, `ServiceDTO`, `PaymentRedirectDTO`, `PaymentStatusDTO`, `PaymentResultDTO` and `CustomerBookingDTO.PlatformFeeCurrency`, several nullable. Font evidence: `farsi-fonts-styles-{fa-num,en-num}/{primary-iran-yekan,secondary-estedad}.css` both exist with weights 300/400/500/700 and point at `farsi-fonts-{fa,en}-num` (`156` files in the `en-num` directory); `rtl.css` lines 3–4 import the `fa-num` stylesheets; no licence file ships inside either font directory. `GET admin/Service/GetAllServices` answers `404 "Service provider profile not found."` for the seed admin, which is why the fee record — not a service list — is the live money evidence.

### 34.3 Unresolved questions (must be answered before the step that depends on them)

| ID | Question | Blocks | Who can answer |
|---|---|---|---|
| Q-P1-1 | Where does a signed-in user land, and where does the customer↔provider switch live? **Partly resolved:** `/customer/bookings` as default and "the URL is the active area" are decided (§25.4b). Open: switch control placement (app bar vs account sheet) and whether a provider should land in `/provider` when the probe is already cached. | switch placement (step 12), landing default | product |
| Q-P1-2 | ~~Does `GET admin/Users/GetUserWithRolePermissions` populate `UserFullData.permissions` with direct grants only?~~ **Resolved (verified in backend source, §25.4):** yes — `User.Permissions` (the `UserPermission` join) mapped separately from `User.Roles[].RolePermissions`. The union cannot over-grant. | nothing — step 8 unblocked | — (answered) |
| Q-P1-3 | What is the real production API origin and the production cookie topology (same site vs cross site)? | **production deployment only** — the production `apiOrigin` value and CORS/cookie verification (§31.6); not design-system work | operations/product |
| Q-P1-4 | Is a self-profile feature required (view/update own name/phone)? No endpoint exists today. | `/profile` route, customer "account" tab | product + backend |
| Q-P1-5 | When will the backend seeder grant `rolesRemoveRole` / `permissionsAssignPermissionToRole`, and what are the read permission names/DTOs for roles and permissions? | admin roles/permissions UI | backend |
| Q-P1-6 | Is a customer booking **detail** endpoint planned (`GET /customer/bookings/{id}`)? Without it, deep links and history pages need a workaround. | customer booking detail | backend |
| Q-P1-7 | Should providers get their own conversation endpoints, or is calling `/customer/conversations` from the provider area accepted permanently? | step 18 (communication) | backend |
| Q-P1-8 | Is `admin/Reports/*` (PDF report) in scope? It exists in the API and is unused. | admin navigation completeness | product |
| Q-P1-9 | ~~Should the admin area adopt the mobile design system or stay desktop-only?~~ **Resolved (ADR-11):** mobile-only, admin screens migrate incrementally in Phase 5. | nothing — decision recorded | product (decided) |
| Q-P1-10 | Is `Payment:ResultPageUrl` configured to the SPA's `/payment/result` in every environment, and is its current query string compatible with the appended `reference`? | the first end-to-end payment test in that environment (§28.4) | operations/backend config |
| Q-P1-11 | Which `timeZoneId` values does production accept (IANA vs Windows ids — `TimeZoneInfo.TryFindSystemTimeZoneById` is platform-dependent), and is a canonical list available for a picker? If Windows ids are possible, is a verified IANA mapping acceptable? | two places: (a) the provider onboarding time-zone **picker** (a validated text input is the fallback); (b) **any browser-side conversion from a provider `TimeZoneId`** (§24.6a) — until answered, screens render API local values/offsets instead of converting a zone id | backend/operations |
| Q-P1-12 | Does `/auth/register` complete a session immediately (auto-login), or does it require out-of-band confirmation before the first authenticated request? | only the register branch of the booking handoff (§28.5 rule 6) | backend/product |
| Q-P1-13 | ~~What does each `amount` mean for display, is a unit switch expected, and which label does the platform fee use when the seeded row (`IRR`) disagrees with the domain default (`IRT`)?~~ **Resolved (§24.6e, R4):** the amount is whole units of its **own** currency and is displayed verbatim with that label — no ÷10, no conversion, no assumed default; the platform fee therefore shows «۱٬۰۰۰ ریال» because the live record says `IRR`; the only unit choice is the fee form's currency field; mixed currencies are never summed. Verified live (`1000.00 IRR`) and in `PaymentAmount.TryConvert` (no rescale). | nothing — money formatting, the platform-fee label and cross-record sums are decided | — (answered) |
| Q-P1-14a | ~~Which vendored family/weights are chosen?~~ **Resolved (§24.6e, R4):** IRAN Yekan (`primary-font`) with Estedad (`secondary-font`), weights 400/500/700 in the scale (300 available), self-hosted in `styles/base.css`, no CDN, no new family. | nothing — Phase 2 typography tokens use this stack | — (answered) |
| Q-P1-14 | ~~Should Persian digits come from the `fa-num` font build or only from the pipeline?~~ **Resolved (§24.6e, R4):** pipeline only — the font never maps digits; step 11 self-hosts the **`en-num`** build so Latin technical values stay Latin. Residual, non-blocking: a licence/attribution file must be copied beside the self-hosted fonts and a redistribution confirmation noted at release. | nothing technical — the numeral strategy and font build are decided; step 11 executes the import swap | product/legal (release note only) |
| Q-P1-15 | Who owns Persian copy review and sign-off, and is a copy deck required before Phase 4? | copy acceptance in Phases 5–7 (not a technical gate) | product |

---

## 35. Handoff to Phase 2 (design system)

**Delivered:** [`agents/FRONTEND_DESIGN_SYSTEM.md`](./FRONTEND_DESIGN_SYSTEM.md) (2026-12-04, 21 sections + 3 appendices) covers items 1–15 below and is the only Phase 2 artifact. It wrote no source, style, spec or configuration, and it applies the §24.6e money/numeral/font decisions as fixed constraints. Its review is the gate for steps 11–12; it does not gate Phase 3.

Phase 2 was to produce `agents/FRONTEND_DESIGN_SYSTEM.md` and nothing executable, deciding the following, which Phase 1 deliberately did not:

1. **Token set** — semantic colour roles (surface/background/border/text/muted/primary/success/warning/danger/info/disabled), type scale (mobile-readable Persian sizes and line heights for IRAN Yekan at the 400/500/700 weights fixed in §24.6e), spacing scale, radius, elevation, z-index layers, motion durations, touch-target constants, safe-area variables. No dark theme unless requested.
2. **Primitive inventory and APIs** — inputs/outputs/variants/states for the §29.3 list, plus accessibility behaviour (focus ring, `aria-*`, error announcement, sheet focus trap) and RTL rules.
3. **Shell specs** — app bar and bottom nav dimensions/behaviour, content inset, scroll/overlay conventions, keyboard avoidance.
4. **Page-state specs** — skeleton, empty, error+retry, forbidden, conflict, payment-pending/under-review.
5. **Legacy boundary spec** — which template classes new code may not use, the `app-` prefix rule, and how the admin screens will be re-skinned later (ADR-6).
6. **Verification protocol** — 320/360/390/430 px checks, no horizontal overflow, 44 px targets, safe areas, back navigation; plus the viewport meta change (`user-scalable=no` must go).
7. **Area chrome spec** — the customer↔provider switch control (placement, opened state, labels, what happens when the probe is still `unknown`), the provider onboarding screens (create profile → activate), and how a `customer-only` account discovers onboarding (§25.4a.2).
8. **Payment-result states** — the §28.4 states as page-state specs: paid, pending (with its polling affordance), under-review (`RequiresReconciliation`), failed/cancelled, and invalid-or-missing reference. Copy must never imply the URL proves payment.
9. **Admin mobile shell spec** — how each existing table screen becomes a list + filter sheet, the drawer vs bottom-nav choice per admin destination set, and the screen-by-screen Phase 5 checklist for the screens fixed in §26.7 (users list, user form, sessions, dashboard, platform fee) plus the legacy-CSS removal gate. This is a design-system deliverable even though it is implemented later.
10. **Booking-resume states** — the post-login return to `/p/:slug/book`: restored-selection state, "slot no longer available" state, conflict state, and how the login prompt is presented at the submit action without making the funnel feel authenticated (§28.5).
11. **Time-zone display spec** — which value each surface shows (provider-local time, offset-bearing value, or viewer time), how an unsupported/Windows `TimeZoneId` is presented when only offsets are available, and the copy that labels the zone (§24.6a).
12. **Persian typography and RTL spec** — type scale, line heights and weights for IRAN Yekan at 320–430 px, the already-decided numeral strategy (pipeline-mapped digits over the `en-num` build, §24.6e), logical-property rules, the icon-mirroring matrix, and bidi rules for phone/email/codes inside Persian sentences (§24.6b).
13. **Localization primitives spec** — the exact APIs and edge cases of `faNumber`, `jalaliDate`, `formatAmount`, `normalizeDigits`/`toPersianDigits`, the `LabelMap<T>` shape, where domain label maps live, and the Persian copy deck for shared states (loading/empty/error/forbidden/offline/conflict) (§24.6c).
14. **Identity spec** — where «کاربن» appears (title template, auth screens, public/customer/provider/admin shells, payment result, onboarding), the exact wording, and the rule that the name comes from one constant (§24.6b).
15. **Persian-only audit checklist** — the per-screen checklist derived from §26.8 and §17 items 14–16, reusable as the Phase 5 screen acceptance and the Phase 6 gate.

Constraints inherited by Phase 2: Angular 21 standalone, signals, zoneless, `OnPush`, Persian RTL with IRAN Yekan/Estedad self-hosted in the `en-num` build and pipeline-rendered Persian digits (§24.6e) + boxicons, Persian-only copy with «کاربن» from one identity constant, centralized digit/Jalali/money/label helpers, no new UI library, no Storybook, no design tokens implemented before the doc is reviewed, and **one mobile design language for every area including admin** (ADR-11). Phase 2 is **documentation-only**: it produces this one document, writes no source, no CSS, no component and no token file, and must not modify `src/app/**`, `src/styles/**`, `angular.json`, `src/index.html` or any spec.

Phase 4 (design-system implementation) then executes steps 11–12 of §31.3, keeping `ng build` and the 50-test baseline green. Per §31.6, the review of this Phase 2 document gates **only** steps 11–12; it does not gate the structural migration (Phase 3), the deployment question (Q-P1-3) or the permission semantics (Q-P1-2), and those do not gate it. Phase 5 (mobile admin migration, §26.7) consumes these primitives and therefore follows Phase 4 — a step dependency, not an additional gate.

---

## 36. Phase 1 conclusion and boundaries

**Delivered:** the target architecture (§21–§24), folder structure and boundaries (§22–§23), authentication/authorization strategy (§25), admin migration map plus the mobile admin migration plan (§26, §26.7), environment and legacy-CSS strategy (§27), backend feature map with explicit gaps plus the anonymous-booking authentication handoff (§28, §28.5), mobile-first architectural principles (§29), state ownership and feature communication (§30), the incremental roadmap with its canonical phase map (§31, §31.3a), testing strategy (§32), nineteen ADRs (§33), the product-identity and Persian-only/RTL/formatting contract with its existing-app inventory (§24.6b–§24.6e, §26.8), and the risk/unresolved register (§34).

**Not delivered, by design:** no file was moved or renamed; `AuthenticateService`, the interceptors, the guards, `app.routes.ts`, `app.config.ts`, `angular.json`, `src/index.html` and every component/service/template are byte-identical to the Phase 0 state; no design tokens, no UI primitives, no booking/customer/provider screens, no dependency added, no Angular upgrade, no backend or migration change. The only files this whole effort has modified are specs (Phase 0) and this document (Phase 1).

**Gate model (replaces the earlier "two answers before Phase 3" rule):** each open decision blocks only the step that depends on it (§31.6). Concretely — the Phase 2 design-system **document** is the only gate for steps 11–12 and is not blocked by anything; Q-P1-2 is now answered from backend source (§25.4), so it no longer gates anything — step 8 proceeds with its own tests; Q-P1-3 gates **production deployment only**, not design-system development; Q-P1-10 gates the first end-to-end payment test; Q-P1-6 gates the customer booking detail screen; Q-P1-5 gates the admin role/permission screens; Q-P1-11 gates the onboarding time-zone picker **and** any browser-side conversion from a provider `TimeZoneId` (§24.6a); Q-P1-12 gates only the register branch of the booking handoff (§28.5); Q-P1-13 and Q-P1-14 are resolved in §24.6e (R4), so they now gate nothing; Q-P1-15 is a copy sign-off, not a technical gate.

### 36.1 Revision R1 — Phase 1 review corrections

This revision changed exactly these sections: §21.1 (areas table: payment result route, provider audience, admin mobile target), §21.1/§21.2 (mobile-only scope paragraph, ADR-11), §23.1 (folder tree: `area-access.service.ts`, `provider-profile.guard.ts`, `area-entry.guard.ts`, `calendar/timezone/datetime` split, payment-result route, admin-layout note), §24.5 (guard tiers, route diagram), §24.6 (calendar / provider-local / UTC / time-zone rows), §25.4 (guard table, plus new §25.4a/§25.4a.1/§25.4a.2/§25.4b), §25.6 (login-landing row), §26.1 (admin shell), §28.1 (payment-result row), §28.3 (rule 3), new §28.4 (payment-result contract), §29.1–§29.2 (admin nav, shell integration points, payment return), §31.3 (steps 11–13 dependencies), §31.4, §31.5, new §31.6 (phase gates), §32.3 (#11, #12), §32.4 (payment-result coverage), §33 (ADR-6, ADR-9 amendments; new ADR-11…ADR-14), §34.1 (five risk rows), §34.3 (Q-P1-1, -2, -3 rewording; Q-P1-9 resolved; new Q-P1-10, Q-P1-11), §35 (items 7–9, documentation-only constraint, gate note), §36 (counts, gate model, this log), plus §25.4, §31.3 (step 8), §31.6, §34.1 and §34.3 for the Q-P1-2 verification that resolved the permission-union question. No application source, spec, `angular.json` or `index.html` was touched; the backend was read (not modified) to verify §25.4a, §28.4 and §24.6.

### 36.2 Revision R2 — Phase 1 review corrections (booking handoff, phase order, time zones, admin migration)

This revision changed exactly these sections:

- **Public booking authentication flow:** §21.1 (public-booking row + anonymous-until-submission note), §22.3 (diagram arrow and the cross-area note), §24.5 (login/register show the internal `returnUrl`; `/p/:slug/book` resumes from it), §25.4b (`returnUrl` validation rules), new §28.5 (facts table, flow diagram, intent mechanism, nine rules, failure states), §28.1 (create-booking row: `PaymentRedirectDTO`), §28.3 (new rule 7), §29.1–§29.2 (submit boundary; booking-resume row), §30.1–§30.2 (booking selection does not survive login), §32.3 (#13), §32.4 (public-booking row), §33 (new ADR-15), §34.1 (booking-intent risk), §34.3 (new Q-P1-12), §35 (item 10), §23.1–§23.2 (`booking-intent.ts`).
- **Phase naming and order:** new §31.3a (canonical phase map + prompt mapping table + four rules), §31.1 (principle 4), §31.3 (steps 11–18: phases attached, admin steps added, product features renumbered to 18), §31.3 mermaid (steps 13–18), §31.4 (steps 13–16 change admin presentation only; 17–18 last), §31.6 (Q-P1-11/Q-P1-12 rows), §33 (new ADR-16), §35 (phase numbers), §36 (gate model); every stray "Phase 2/3", "Phase 3" where it meant the design-system implementation, "Phase 5–6" and "Phase 6" reference was corrected to the phase map (Part I §15 sketch, §21.3, §23.1–§23.2, §24, §26.1, §27.4, §29, §32.2, §33 ADR-6, §34.1, §35).
- **Time-zone interoperability:** §24.6 (time-zone row), new §24.6a (input/rule table, seven rules, Q-P1-11 gating), §25.4a.2 (onboarding note), §33 (ADR-14 recommendation/risks/unresolved), §34.1 (Windows-id risk), §34.3 (Q-P1-11 expanded), §32.3 (#14), §35 (item 11).
- **Admin mobile migration:** new §26.7 (prerequisite, per-screen table for shell/users list/user form/sessions/dashboard/platform fee, six rules, legacy-CSS removal gate), §26.1 (platform-fee row; Phase 5 step references for list, form, sessions, dashboard), §27.4 (phase column corrected; removal moved to step 16), §29.1 (admin nav unchanged), §31.3 (steps 13–16), §32.4 (admin test row), §33 (ADR-6, ADR-11 resolved), §34.1 (two admin risks), §35 (item 9), §36.
- **Consistency:** §28.1 create row now names the verified response DTO; §34.2 records the additional backend files read for it; §31.3a states the deviation from the mandate's numbering and maps it explicitly; this log supersedes nothing in §36.1.

No application source, spec, test, dependency, `angular.json` or `index.html` was touched in this revision; the backend repository was read only (`CreateBookingHandler`, `DTOs/Payments/PaymentDTOs.cs`, `Controllers/Customer/BookingController.cs` — the last two for §28.1/§28.5).

### 36.3 Revision R3 — product identity «کاربن» and Persian-only requirements

Documentation-only revision; no application or backend source was modified.

- **Identity and language contract:** header/status block (product name vs technical names), §21.1 (identity paragraph), §21.3 (branding, fonts, copy/formatting ledger rows), §22.1 (`core` owns the identity constant; `shared` owns the localization layer), §24.6 (language, product name, number display/input, money, calendar, direction, icons, fonts, copy ownership), new §24.6b (identity/Persian-only/RTL rules 1–11 and per-phase inheritance), new §24.6c (localization/formatting layer contract and six rules), new §24.6d (displayed labels vs untouchable technical identifiers), §29.2 (direction, Persian typography, copy rows), §31.5 (no English UI, no language switcher, no identifier renaming for display).
- **Architecture decisions:** new ADR-17 (identity constant, no project rename), ADR-18 (Persian-only/RTL/typography as foundation), ADR-19 (Persian presentation only; centralized digits/Jalali/money; wire untouched); §33 preamble and §36 delivered count updated to nineteen ADRs.
- **Structure and phases:** §23.1 (`core/config/app-identity.ts`, `shared/i18n/{digits,labels}.ts`, pipe/money/validator comments), §31.3a rule 5 (Persian-only inheritance per phase), §31.3 steps 11, 12 and 17 (targets, tests and acceptance now include the formatting layer, identity and the Persian/RTL audit), §26.7 rule 7 (copy is rewritten in the screen's own migration commit), §26.7 legacy-CSS gate condition (e) (self-hosted Persian font before vendor CSS removal), §27.4 (font dependency recorded).
- **Existing-app inventory:** new §26.8 — browser title, shell brand, app title signal, login/register wording, Gregorian `| date:`, email placeholder, `'U'` avatar fallback, missing Persian `aria-label`s, raw backend messages, demo/vendor assets, with the owning phase for each.
- **Verification and gates:** §17 intro (as of R3: API reachable on 2026-11-21 but the supplied refresh token was expired, so authenticated flows remained unverified — superseded by §36.4), §17 items 14–16 (Persian-only audit, identity, digits/Jalali/money), §32.3 #15–#16, §32.4 (platform-fee currency unit; all-features Persian-only row), §34.1 (seven new risks), §34.2 (R3 read-only evidence: template surfaces, font stack, backend currency constants), §34.3 (Q-P1-13 currency semantics, Q-P1-14 font/numeral choice, Q-P1-15 copy sign-off), §35 items 12–15 and constraints, §36 gate model.

Verified after editing: no application source, spec, `angular.json`, `src/index.html` or dependency was touched; the backend repository was read only. Currency facts were verified from backend domain source rather than assumed, and no live authenticated API data was available (expired refresh token).

### 36.4 Revision R4 — Q-P1-13 and Q-P1-14 resolved (money, numerals, font)

Documentation-only revision; no application source, spec, style, `angular.json`, `src/index.html` or backend file was modified. The dev API became available for this revision, so the money contract was read live instead of inferred, and the font build was inspected on disk.

- **New §24.6e** decides both questions in one place: eight money rules (whole units of the record's own currency; label from the record only; no `÷10`/`×10`; no display-time unit switch; no cross-currency totals; `null` currency renders no unit; Persian sentences name no unit; `formatAmount` is the only formatter) and the numeral/font table (IRAN Yekan + Estedad, weights 400/500/700, `en-num` build, pipeline-only digits, no `font-variant-numeric` or letter-spacing).
- **Propagated decisions:** §24.6 (Money and Fonts rows), §24.6b rule 11, §24.6c (`formatAmount` row, rule 3), §26.7 (platform-fee acceptance, legacy-CSS gate condition (e)), §27.4 (step-16 gate), §29.2 (Persian typography row), §32.3 #15, §32.4 (platform-fee row), §34.1 (currency and font risks), §35 (items 1 and 12, inherited constraints), §36 (gate model).
- **Questions closed:** Q-P1-13 and Q-P1-14 are marked resolved in §34.3, with a new Q-P1-14a splitting out the family/weight half; ADR-18 and ADR-19 no longer list either as unresolved, and the gate model no longer gates anything on them. No other question changed state.
- **Live evidence (new §34.2a):** dev login `POST admin/Authentication/LoginWithPassword` (`09120000000`) → `200` + `access_token`/`refresh_token` cookies; `GET admin/platform-booking-fee` → `{"amount":1000.00,"currency":"IRR","updatedAt":"2026-11-18T20:33:17.2478793"}`; `PaymentAmount.TryConvert` re-read (no rescale, per-unit minimum 1000 IRR / 100 IRT); `grep Currency` over `DTOs/**` (per-record, several nullable); `farsi-fonts-styles-en-num` present for both families at 300/400/500/700 with `156` face files, while `rtl.css` still imports the `fa-num` build and no licence file sits inside either font directory.
- **Explicitly not changed:** no source, style, spec, route, DTO, pipe, token file or backend code; the only app-level step this decision creates is the `fa-num` → `en-num` import swap at step 11 (§24.6e). The React/Angular runtime, build and test baseline are therefore untouched by R4.

Verified after editing: heading order `24.6 → 24.6a → 24.6b → 24.6c → 24.6d → 24.6e`, fences balanced, and `git status` shows no change under `src/`, `public/`, `angular.json` or `package.json`.

### 36.5 Phase 3 progress — structural migration steps 2–10

Steps 2–10 of §31.3 are implemented. The app is the same product with the target folder shape; no token, primitive, style, route URL or API contract was introduced.

| Step | Result |
|---|---|
| 2 | `environment.{apiOrigin,apiPrefix}` is the only API source; `core/config/api.config.ts` derives `baseUrl`/`apiUrl`; `fileReplacements` swaps in `environment.production.ts` (empty origin until Q-P1-3), and `assertApiConfigured()` fails loudly on first use instead of calling a placeholder host. New `api.config.spec.ts`. |
| 3 | `models/` dissolved: `api-response`/`paged-result`/`list-query` → `core/api`; auth identity/response types → `core/auth/auth.models.ts`; user list/form contracts → `features/admin/users/user.models.ts`; `SidebarMenuItem` + menu data → `layouts/admin-layout/sidebar-menu.ts`. Unused duplicate models (`ListFilterOption`, `ListSortOption`, `UserSession`, `CaptchaResponse`) removed; `CaptchaResponse` lives in `core/auth` because `core` may not import `features` (deviation from §26.3, recorded here). |
| 4 | Services moved: `core/api/http.service.ts`, `core/auth/{auth-session,token-storage}.service.ts`, `core/services/{toast,notification-signalr}.service.ts`; `UserService` → `features/admin/users`, `HealthCheckService` → `features/admin/dashboard`. Class names and public APIs unchanged. |
| 5 | Guards/interceptors renamed to `core/guards/{authenticate,permission}.guard.ts` and `core/interceptors/{authenticate,toast}.interceptor.ts`; new `core/permissions/permission-names.ts` (`PERMISSIONS`, `PermissionName`) used by routes. Test pins every string byte-identically. |
| 6 | `layouts/{auth-layout,admin-layout}`; `Sidebar`/`Header` moved into `layouts/admin-layout/{sidebar,header}`. `/dashboard/**` URLs untouched. |
| 7 | Single-flight refresh (`core/auth/refresh-coordinator.ts`) shared by concurrent 401s; retried requests carry an `HttpContextToken` so a second 401 never refreshes again; `Authentication/Logout` 401s are never refreshed; refresh failure sends exactly one logout and redirects once; the admin layout now **subscribes** to logout (the request is actually sent) and stops SignalR first. Header's permission input binding fixed (`[permission]`). |
| 8 | Permission union: role permissions + direct `UserFullData.permissions`, de-duplicated; the old pinned gap is replaced by union tests (roles-only, direct-only, duplicates). |
| 9 | Routing hygiene: `UserForm` navigates to `/dashboard/users/list` (three call sites) instead of the dead `/users`; `/profile` links removed (no self-profile endpoint, Q-P1-4); `settings`, `roles/list`, `permissions/list` removed from the sidebar; explicit `NotFound` page replaces the silent wildcard. |
| 10 | Admin feature moved to `features/admin/{dashboard,users,sessions}`; the health service moved with the dashboard. |

Verification: `npx ng build` (production configuration, `fileReplacements` active) exit 0; `npx ng test --watch=false` → **17 files / 66 tests, exit 0** (54 after step 2; +2 auth-union, +3 interceptor single-flight/retry/logout, +3 header gate, +2 layout logout, +2 permission-registry tests). No browser, screenshot or live-API flow was exercised; the manual checklist in §17 remains outstanding.

**Phase 1 ends here; Phase 2 is recorded in §36.4 and the Phase 3 structural migration in §36.5.**

### 36.6 Phase 4 progress — design-system implementation (steps 11–12)

Steps 11 and 12 of §31.3 are implemented. Phase 4 ends at the step-12 gate; nothing under `/dashboard/**` was restyled and the legacy vendor CSS still loads as `<link>`s.

| Step | Result |
|---|---|
| 11 | `styles/{tokens,base,legacy}.css` behind the `styles.css` layer order; 15 content primitives (button, icon-button, field, text-field, textarea, select, checkbox, toggle, card, list-item, badge, chip, segmented, avatar, amount) and 8 state/overlay primitives (spinner, skeleton, empty/error/forbidden state, sheet, dialog, snackbar); `shared/{i18n,pipes,utils,forms}`; `core/api/api-error.ts`; 6 spec files. 234 tests / 34 files at the end of the step. |
| 12 | `core/config/app-identity.ts` + `AppTitleStrategy`; `layouts/shell/{app-bar,bottom-nav,shell-frame,account-sheet}`, `shared/directives/safe-area.ts`, `styles/shell.css`; `layouts/{public,customer,provider}`; `core/auth/{area-access.service,area-access.models,area-paths,area-entry}.ts`; `core/guards/{provider-profile,area-entry}.guard.ts` and the any/all permission guards; dev-only `/dev/design-system` gallery with four tab routes. |

**Step 12 decisions and boundaries**

1. **Identity.** `APP_IDENTITY` is the only brand source. `AppTitleStrategy` renders «{page} | کاربن» for a titled route and «کاربن» for a route without one; `index.html` keeps «کاربن» as the static fallback (§18.1). Feature templates contain no literal brand: the auth headings interpolate `APP_IDENTITY.displayName`.
2. **Root component.** `App` no longer holds a `title` signal, so no project name (`Store`, `Store.Frontend`) remains in it; it renders the outlet plus the one app-wide `app-snackbar`. The identity reaches the document from `index.html` and the title strategy, not from a dead field.
3. **Auth copy.** «ورود به کاربن», «برای مشاهدهٔ نوبت‌ها و مدیریت حساب وارد شوید.», «ساخت حساب در کاربن», «قبلاً حساب ساخته‌اید؟»; template CSS, form fields, captcha flow and API contracts are untouched.
4. **Shells.** `app-app-bar` and `app-bottom-nav` share the §5.8 frosted recipe (solid fallback first, frosted inside `@supports`, reduced-transparency fallback). `app-shell-frame` owns the single scroll region, reserves both bar heights, applies `appSafeArea`, and exposes `visualViewport` as `--app-keyboard-inset`. The bottom nav renders nothing for an empty or fully permission-filtered item list.
5. **Area access.** `AreaAccessService` probes `GET admin/ServiceProvider/GetMyProfile` once per session, caches `provider`/`customer-only`/`forbidden`, treats a network failure as retryable `error`, and clears on any session change (including a logout that emits only `null`). A `404` is `customer-only`, never an error; the probe request carries a new `SILENT_HTTP_ERRORS` context token so the global toast interceptor stays silent for it.
6. **Guards.** `providerProfileGuard`: `200` allows (an inactive profile included), `404` redirects to `/provider/onboarding`, `403` denies with the permission toast, a network error does not deny. `postLoginPath()`/`sanitizeReturnUrl()` accept only single-slash internal paths under `/customer`, `/provider`, `/dashboard`, `/p`, and reject protocol-relative, scheme, `javascript:`, control-character and traversal forms. `hasAnyPermissionGuard` / `hasAllPermissionsGuard` are additive; `hasPermissionGuard` keeps its signature and `/dashboard/index` redirect.
7. **Not routed yet.** The public, customer and provider layouts are built and tested, but `/customer/**` and `/provider/**` routes arrive with Phase 7; the guards and layouts are therefore covered by unit/component tests only, and an authenticated account still lands on `/dashboard/index` because login navigation was intentionally not changed.
8. **Dev gallery.** `/dev/design-system` (colours, typography, components, states) uses the real shell. `angular.json` `fileReplacements` swaps `design-system.routes.ts` for `design-system.routes.production.ts`, which returns `[]`: a production build has neither the route nor a gallery chunk (verified in `dist/`).
9. **Part-4 fresh-eyes.** `app-sheet`'s unused `variant` input was deleted (content shape differs, the panel had no branch), and sheet/dialog now share `bindOverlay()` in `shared/ui/overlay/overlay.ts` for the scroll lock, initial focus, Tab trap, Escape and focus restore.

**Verification (2026-12-06):** `npx ng build` exit 0 with the 11 known legacy-stylesheet warnings and no `design-system` chunk; `npx ng test --watch=false` → 42 files / 290 tests, exit 0; both `npx tsc -p tsconfig.{app,spec}.json --noEmit --noUnusedLocals` runs exit 0; token/RTL grep audit clean. Not done: no browser, screenshot or live-API run — the 320/360/390/430 visual check and the §17 items 14–16 audit of the shells remain manual.

**Still open:** Q-P1-1 (switch placement is implemented as the account sheet per §10.1; the post-login default stays `/customer/bookings`), Q-P1-3, Q-P1-10, Q-P1-11, and the Phase 3 questions that never blocked a step.

### 36.7 Phase 4 visual craft pass — iOS 18 surface (2026-12-07)

The step-12 gallery was reviewed in a live browser and read as a wireframe: the
vendored template's unlayered CSS was outranking every `@layer`, so new screens
painted Tahoma on a grey canvas with default buttons, and the icon fonts 404'd.
This pass fixes the cause and raises the surface to the craft skill
(`agents/skills/ios-modern-persian-ui-craft/SKILL.md`). No route, DTO, guard,
permission, auth or `/dashboard/**` screen changed.

1. **Cascade.** The eleven template stylesheets are no longer `<link>`s. They are
   imported from `public/assets/css/app-legacy.css` into `layer(app.legacy)`, and
   the order is `app.tokens, app.base, app.legacy, app.components, app.utilities`
   (declared in `index.html` and `styles.css`). Legacy sits **above** `app.base`
   so the admin keeps its exact rendering, and **below** `app.components` so
   every primitive outranks it without `!important`. `styles/modern.css` is the
   only unlayered file: scoped to `.app-modern-root` (carried by
   `app-shell-frame`) it re-asserts the font family and heading colour that the
   template sets with direct element selectors. Side effects: the 11 build
   warnings are gone, and the inline safe area is now composed inside
   `app-shell-frame` instead of a `padding-inline` utility that silently zeroed
   the page padding.
2. **Icons.** New `shared/ui/icon/` (`app-icon`): 33 semantic names, hand-drawn
   24 × 24 outlines (`stroke-width: 1.75`, round caps/joins), decorative by
   contract. Every `shared/ui/*`, `layouts/shell/*`, customer/provider layout and
   gallery icon now uses it; `boxicons` remains only for the unmigrated admin.
3. **Tokens and primitives.** Carbon `#111113`, Accent Blue `#0071E3`
   (`#0062C4` for small accent text), grouped `#F2F2F7` canvas, `--app-radius-control`
   14 px, `--app-radius-lg` 18 px, `--app-radius-sheet` 28 px, whisper-soft
   elevation, iOS spring easing, `--app-control-height` 50 px. Controls: soft
   filled fields with a white focus surface and 3 px halo, iOS toggle (51 × 31,
   `#34C759`), iOS segmented (soft track, elevated white thumb), 50 px carbon CTA
   with specular depth and `scale(0.97)`, 78 % frosted bars with
   `saturate(180%) blur(20px)`, 28 px sheet with a `#D1D1D6` handle and blurred
   backdrop. Control leading is 1.3; prose stays 1.7.
4. **Showcase.** Added the fifth tab «نمونه صفحه» (`sample/`), a realistic booking
   screen composed only of shipped primitives: provider card with avatar, grouped
   appointment details, Jalali date, provider-local time, status badges, slot
   chips, Toman `app-amount` and a sticky CTA that clears the bottom nav.
   The gallery defaults to it.

**Verification (2026-12-07):** `npx ng build` exit 0 with **one** known warning
(`Unable to locate stylesheet: …/assets/css/app-legacy.css` — the critical-CSS
inliner resolves `<link>`s from the project root, and this is a public asset that
is copied to `dist/browser/assets/css/` and served at runtime; the previous
11-warning set is gone) and no gallery chunk; `npx ng test --watch=false` → 43 files / 295 tests, exit 0 (new
`icon.spec.ts`; icon-name and DOM assertions updated where markup moved on
purpose); both `tsc --noEmit --noUnusedLocals` runs exit 0. Live dev server at
`http://127.0.0.1:4210/dev/design-system`: computed `font-family` is
`"IRAN Yekan", Estedad, Tahoma, sans-serif` on the shell, headings and control
labels (no Tahoma fallback), Latin digits still render Latin (en-num face), CTA
50 px / 14 px, cards white on `#F2F2F7`, chips and toggles in their iOS states,
no horizontal overflow at 320 or 390 px, and the network log contains no 404 for
any icon or font request. Not done: a full 320/360/390/430 review of every
primitive on a physical device; `/customer/**` and `/provider/**` remain
unrouted until Phase 7.

### 36.8 Phase 5 step 13 — admin mobile shell (2026-12-07)

`AdminLayout` now composes `app-shell-frame`: a frosted app bar with the active
route's `title`, a 44 × 44 menu trigger (`aria-label`, `aria-expanded`,
`aria-controls="admin-drawer"`) and a start-side drawer at `--app-z-sheet`. The
legacy `Sidebar`, `Header`, `Header`'s spec and `sidebar-menu.ts` are deleted, and
so is the last `.logo-style` rule.

- **Navigation is data.** `admin-menu.ts` holds the three existing destinations
  (`/dashboard/index`, `/dashboard/users/list`, `/dashboard/user/sessions`) with
  the same Persian labels and the same `PERMISSIONS.*` checks; `/dashboard/platform-fee`
  is deliberately absent until step 15 creates that route.
- **Overlay plumbing is shared.** `AdminDrawer` calls `bindOverlay` for scroll
  lock/restore, initial focus, the Tab trap, Escape and focus restoration to the
  trigger; it also closes on navigation (its own `NavigationEnd` subscription)
  and on a backdrop tap, and locks nothing while closed.
- **Identity.** The drawer brand is `APP_IDENTITY.displayName`, the footer shows
  the signed-in person's avatar (initials, or the neutral person glyph when the
  session carries no name — never a Latin `'U'`) and «خروج از حساب», which stops
  the hub and then calls the unchanged logout contract.
- **App-bar API fix.** Actions are now `TemplateRef` inputs
  (`[leadingAction]`, `[pageAction]`) instead of attribute slots. A camelCase
  attribute selector can never match a re-projected node inside `app-shell-frame`
  (the DOM lowercases attribute names), so `appBarAction` had never rendered any
  content — the customer/provider account button was silently dropped. Both
  layouts were moved to `[pageAction]`.

**Verification (2026-12-07):** `npx ng build` exit 0 (the one documented
`app-legacy.css` inliner warning); `npx ng test --watch=false` 43 files / 315
tests green (17 `AdminLayout`, 10 `AdminDrawer`); both `tsc --noEmit
--noUnusedLocals` runs exit 0. Live at `/dev/admin-shell` (dev-only preview route,
absent from production through the gallery's file replacement): trigger 44 × 44
with `aria-label="منوی مدیریت"`, `aria-expanded` false→true, drawer 320 px on the
inline start (269 px at 320 px), full height, `role="dialog"`, `aria-modal`,
focus on the panel, body scroll locked while open and released on Escape, brand
«کاربن», no horizontal overflow at 320/360/390/430 px (document scrollWidth equals
the viewport at each), app bar 57 px, page padding 12 px below 360 px.
Not verified live: the migrated shell around the real `/dashboard/**` screens,
which need a session (`authenticateGuard`); route resolution for all three
destinations is covered by the layout spec instead.

### 36.9 Phase 5 step 14 — users list and form (2026-12-07)

**Shell width.** The canvas was full-bleed on a phone but unbounded on a wide
preview, and the bar, list and sheet did not agree on a column. One token,
`--app-layout-max-inline-size: 480px`, is now applied identically to
`app-shell-frame` (`100%` up to the cap, centred), `app-app-bar`,
`app-bottom-nav` and the `app-sheet` panel. The horizontal inset stays single
source: 16 px (12 px at ≤ 360 px) from the shell only — the migrated pages add
vertical rhythm and no inline padding. §7.2 documents both rows.

**Users list** (`features/admin/users/list`). The `DataList` table is gone. Rows
are `app-list-item`s in a grouped `app-card` (name + avatar initials, phone in
Persian digits, Jalali date as meta, status badge), with a debounced search field
(`300 ms`), filters/sort in an `app-sheet`, removable chips for active filters,
and «بارگذاری بیشتر» with the explicit «همهٔ موارد نمایش داده شد» end state.
One row action sheet holds مشاهده / ویرایش / پایان دادن به نشست‌ها /
غیرفعال‌سازی or بازگردانی / حذف, each behind its existing `PERMISSIONS.*` check
(read at click time, so a late permission payload cannot cache a wrong answer).
Delete, disable and revoke go through the destructive `app-dialog` (cancel
focused), then refetch and `SnackbarService`. Skeleton, first-use and no-results
empty states, error+retry and the `403` forbidden state are all wired.

Requests go through `buildGridifyParams`: `filter` (`field=*value`), `orderBy`,
`page`, `pageSize` — the same names the desktop sent. Sort is now encoded in
Gridify's own form (`-createdAt` for descending) instead of `createdAt desc`,
which is the util's documented encoding and is accepted by the same endpoint.

**Users form** (`features/admin/users/form`). Create/edit/view on their existing
URLs. A detail page has no drawer trigger: `AdminPageChrome` (new, layout-level)
lets the page set the app bar's back link to `/dashboard/users/list` and, on the
list, its single create action; ownership is tracked so the outgoing page cannot
clear the incoming page's chrome. One field per row on a white card (name,
family name, phone `tel`/`ltr`, national code `numeric`/`ltr`, optional email,
password only when creating), `normalizeDigits()` on blur and again before
validation, a sticky carbon submit that follows the shell's keyboard inset, and a
read-only card in view mode with Persian digits and a Jalali timestamp.

Contract unchanged: `CreateUserRequest` (with `meliCode`) and `UpdateUserRequest`
(id + fields), `nationalCode` read on load, password `required` + `minLength(8)`
in create mode. `400` → «اطلاعات ارسال‌شده معتبر نیست.», `409` → the refresh hint;
no English backend text reaches the UI.

The Phase-4 email placeholder (`example@example.com`) is gone; placeholders and
hints are Persian.

**Review harness.** `/dev/users/{list,create,view/:id}` renders the real
components inside `AdminLayout` with fixture data and a per-route service/auth
stub, because `/dashboard/**` needs a live session. It lives in
`design-system.routes.ts`, which production replaces with an empty module.

**Verification (2026-12-07).** `npx ng build` exit 0 (one documented
`app-legacy.css` inliner warning); `npx ng test --watch=false` 45 files / 345
tests green (17 users-list, 10 user-form, 8 user-service, plus the route specs);
both `tsc --noEmit --noUnusedLocals` runs exit 0; no Bootstrap/template class
remains under `features/admin/users/**`. Live at `/dev/users/list`:
`document.scrollWidth === clientWidth` at 320/360/390/430 px (305/360/390/430),
card width = viewport − 2 × the single inset, no clipped row title or meta; at
900 px the shell, app bar and sheet are all 480 px wide at the same offset
(210 px). Row action sheet lists only permitted actions, the destructive dialog
opens with focus on cancel, and the sheet closes before the dialog opens.
Not verified: the same screens against the real API and a signed-in session
(`authenticateGuard`), which the harness cannot stand in for.

### 36.10 Phase 5 step 15 (part 1) — sessions, health, platform fee (2026-12-08)

**Pre-fixes.** The admin drawer now shares the shell's column: its panel is
positioned with `max(0px, calc((100vw - var(--app-layout-max-inline-size)) / 2))`
on the inline start, so it is flush to the screen at 320–430 px and aligned to
the centred 480 px column above that (measured at 900 px: shell 210–690, panel
right edge 690). Gridify sorting went back to the desktop's encoding —
`buildGridifyOrderBy` emits `<field> asc|desc` (`createdAt desc`), direction
always explicit — so the list query string is byte-identical to the pre-migration
screen; the util spec and the users-list spec assert the new form.

**Sessions** (`features/admin/sessions/list`). Same URL, same guard, same
`UserService.getUserSessionsByUserId` / `revokeSession`. The table is a grouped
card of `app-list-item`s: a Persian device description derived from the stored
user agent («کروم · ویندوز»), the origin with Persian digits, and the sign-in
instant in Jalali date-time. Revoke is the documented two-step flow — row →
`app-sheet` action → destructive `app-dialog` with §17.4 copy — and never
`window.confirm`; success refetches and reports through `SnackbarService`. The
backend answers **404** when the user has no active session
(`GetUserSessionsByUserIdHandler`), so 404 renders the empty state rather than
an error; 403 renders `app-forbidden-state`.

**Health dashboard** (`features/admin/dashboard`). Renders only
`HealthCheckService.getHealthChecks()`: one overall card (aggregate status +
newest reported time) and one row per reported entry, deduplicated by name —
which matches the registration in `HealthCheckExtensions` (one entry per check:
sql-server, disk-space, server-memory, redis). Status text is mapped to Persian
with its tone; an unknown status reads «نامشخص» instead of a guessed value. The
service's `duration` is shown as «۱۲ میلی‌ثانیه»; no counter, total or metric is
computed anywhere. Skeleton, empty and error+retry states are wired.

**Platform fee** (`features/admin/platform-fee`, new). Contract verified against
the backend source, not the guide: `PlatformBookingFeeDTO(Amount, Currency,
UpdatedAt)` and `UpdatePlatformBookingFeeBody(Amount, Currency)` on
`api/v1/admin/platform-booking-fee`, with policies `perm:platformBookingFeeGet` /
`perm:platformBookingFeeUpdate`. The two permission strings are added to
`PERMISSIONS`; the route is `/dashboard/platform-fee` behind
`hasAnyPermissionGuard([...])`; the drawer row is SuperAdmin-visible because the
menu now supports an any-of `permissions` set.

The screen renders the stored amount through `app-amount` with the **record's own
currency** and no ÷10 (`1000 IRR` → «۱٬۰۰۰ ریال»), plus `updatedAt` in Jalali. The
edit form exists only with `platformBookingFeeUpdate`: an `app-text-field`
(`numeric`, `dir="ltr"`) normalised with `normalizeDigits()` at submit and an
`app-select` whose option values are the raw `IRT`/`IRR` codes with Persian
labels. A save `PUT`s `{ amount, currency }` and then **re-reads with GET**; there
is no optimistic value. `403` → `app-forbidden-state`, `409` → inline conflict
banner with «بارگذاری مجدد», `400` → the mapped Persian message (the fee messages
are in `KNOWN_MESSAGES`), other failures → snackbar.

**Verification (2026-12-08).** `npx ng build` exit 0; `npx ng test --watch=false`
49 files / 373 tests green (7 sessions, 7 health, 9 fee component, 2 fee service,
2 drawer visibility, plus the updated util/permission/route specs); both
`tsc --noEmit --noUnusedLocals` runs exit 0; no legacy Bootstrap class remains
under `features/admin/**`. Live at `/dev/admin/{sessions,health,platform-fee}`
(fixture harness, since the real routes need a session): rows, sheet, destructive
dialog (cancel focused), fee value «۱٬۰۰۰ ریال», no horizontal overflow at
320/360/390/430, and the drawer aligned to the 480 px column at 900.
Not verified: these screens against the live API and a signed-in SuperAdmin —
the harness supplies fixtures, so real `403`/`409` responses and the real health
payload were not exercised end to end.

### 36.11 Phase 5 step 15 (part 2) — auth layout, login, register (2026-12-08)

**Half-spaces from part 1.** Scanned every `.ts`/`.html` under `src/app` for the
common compounds written without U+200C (`می`/`نمی` + verb, «میلی‌ثانیه»): none.
«خارج می‌شود», «میلی‌ثانیه», «هم‌زمان» and «می‌بینید» already carry the half-space,
so no part-1 string needed a fix.

**Auth layout** (`layouts/auth-layout`). The legacy full-viewport flex box is gone.
The layout is one column: the 480 px `--app-layout-max-inline-size` cap, a single
source of inline padding (16 px, 12 px at ≤ 360 px), `--app-safe-top`/`-bottom`
insets, and the product wordmark from `APP_IDENTITY.displayName` — never a literal
(§18.1). It carries `.app-modern-root` on its host, so the modern canvas and
typography win the cascade without `app-shell-frame`: the auth funnel has no app
bar, no bottom nav and no drawer (§7.5), so composing the shell would add chrome
the area does not have.

**Login** (`features/auth/login`). Contract unchanged: `ngOnInit` →
`generateCaptcha()`, `POST admin/Authentication/LoginWithPassword` with
`{ phone, password, rememberMe, captchaId, captchaAnswer }`, `rememberMe` default
`true`, `minLength(8)` on the password. The screen is now an `app-card` with
`app-text-field` (`tel`/`password`/`numeric`, `dir="ltr"` on the technical values),
`app-checkbox`, and one full-width charcoal `app-button` that keeps its box while
loading and cannot be pressed twice (a `submitting()` guard in addition to the
button's own disabled state). The captcha renders in an inset well next to a
44 × 44 `app-icon-button` (`refresh`, aria-label «دریافت کد امنیتی جدید»); a failed
captcha request reports inline instead of through a toast. Digits are normalized
with `normalizeDigits()` before validation and before the payload — on submit and
on the phone field's blur — so Persian digits are accepted and Latin digits are
sent. Errors are `toApiErrorMessage()` output (never the English backend text) and
validation copy is Persian in the field's reserved message slot. A failed attempt
requests a fresh captcha, as before. Navigation uses a `sanitizeReturnUrl()`-checked
`returnUrl` when present and `/dashboard/index` otherwise (until Phase 7); success
feedback moved from `ToastService` to the app-wide `SnackbarService`, which is
already hosted at the root.

Because §6.3 says "disabled is for not yet valid, a failing submit sends and shows
the error", the submit is no longer disabled while the form is invalid: it marks
the fields touched and surfaces their Persian messages.

**Register** (`features/auth/register`). Same treatment with
`POST admin/Authentication/Register` and the unchanged fields
`{ firstName, lastName, phone, password, captchaId, captchaAnswer }`, returning to
`/auth/login` on success. The password-match rule is a group validator
(`passwordMismatch`) surfaced on the confirmation field's error slot, so the mismatch
message is announced once, in place, instead of a detached paragraph. Phone and
captcha digits are normalized at the same boundary; names are trimmed on submit.

**Verification (2026-12-08).** `npx ng build` exit 0 (the known
`Unable to locate stylesheet: D:\assets\css\app-legacy.css` warning only);
`npx ng test --watch=false` 49 files / 383 tests green — the auth slice grew from
7 to 17 specs: auth layout 3, login 8 (captcha load + refresh, exact payload with
Persian digits normalized on the wire, `rememberMe` off, short-password validation,
loading state without a second submit, validated `returnUrl`, rejected external
`returnUrl`, mapped Persian error), register 6 (captcha, exact payload, mismatch,
short password, navigation, mapped error). Both `tsc --noEmit --noUnusedLocals`
runs exit 0.

Live on the dev server: `/auth/login` and `/auth/register` at 320/360/390/430 px
have no horizontal overflow (`scrollWidth === clientWidth`, no element past the
viewport) — card widths 281/321/343/383 px with 12 px inline padding up to 360 px
and 16 px above it; every register field is 309 px at 390 px and the page scrolls
(1145 px) instead of clipping; at 900 px the column is exactly 480 px, 210–690.
The captcha well was exercised with a synthetic 400 × 120 image: it renders
167 × 50 px inside the 247 px well at 320 px with no overflow. The console shows
no Angular errors; the only failures are the captcha request's
`ERR_CERT_AUTHORITY_INVALID` because no backend is reachable from the dev server.

**Legacy boundary, before step 16.** No Bootstrap/Sneat class remains under
`layouts/auth-layout/**` or `features/auth/**` (the only match anywhere is the
guard assertion inside `auth-layout.spec.ts`), and `src/app/**` outside
`shared/components/**` has none at all. `shared/components/data-list` has **zero**
consumers (as is `shared/components/permission`), and `window.confirm` appears
only in a comment. `app-legacy.css` and
`public/assets/vendor/**` are still present and still loaded — removing them, the
now-unused `shared/components/data-list`, and the `ToastService` plumbing is
step 16.

Not verified: sign-in and registration against the live API (the captcha request
cannot reach it from the dev server), so real `400`/`401` responses, a real captcha
image and the post-login redirect into `/dashboard/**` were not exercised end to
end; the client behaviour is covered by the stubbed specs above.

### 36.12 Live frontend ↔ backend integration — diagnosis (2026-12-08)

**Symptom.** With the API running on `https://localhost:7071`, `/auth/login` never
reached it: the captcha request failed and the screen showed «اتصال اینترنت برقرار
نیست.», which hid the real cause (`status: 0` is what the browser reports for any
blocked request).

**Cause 1 — the dev origin was not the allowed origin.** The checked-in CORS
policy allows exactly `http://localhost:4200`, and the dev server was running on
`http://127.0.0.1:4210`. Measured against the live API:

| Request | Origin | Result |
|---|---|---|
| `POST GenerateCaptcha` | `http://localhost:4200` | `200` + `Access-Control-Allow-Origin: http://localhost:4200` + `Allow-Credentials: true` |
| `POST GenerateCaptcha` | `http://127.0.0.1:4210` | `200` with **no** `Access-Control-Allow-Origin` → the browser discards it |
| `OPTIONS LoginWithPassword` | `http://127.0.0.1:4210` | `204`, no CORS headers |
| `OPTIONS LoginWithPassword` | `http://localhost:4200` | `204` + `Allow-Origin`, `Allow-Methods: POST`, `Allow-Headers: content-type`, `Allow-Credentials: true` |

Because the policy is an exact allow-list, `127.0.0.1` and `localhost` are
different origins: the API answers, the browser drops the response. Using a
different **port** breaks it the same way.

**Cause 2 — the Kestrel development certificate.** Earlier runs logged
`net::ERR_CERT_AUTHORITY_INVALID` for every API call, i.e. TLS was rejected before
CORS was even evaluated. The certificate served on `:7071` is
`CN=localhost` self-signed (SHA-1 `4C4D38BAD3…B106EC`, valid to 2027-07-20);
`dotnet dev-certs https --check --trust` now reports it as trusted, and this
browser loads `https://localhost:7071/swagger/index.html` and its XHRs without a
prompt. Nothing in the SPA can or should bypass this: the fix is trusting the dev
certificate once, not weakening verification.

**Fix applied (frontend only, no backend change).** `angular.json` → `serve`
options pin `host: "localhost"`, `port: 4200`, so `npm start` / `ng serve` always
bind the origin the backend allows. No API code changed: `environment.apiOrigin`
stays `https://localhost:7071`, `withCredentials` stays unconditional, and the
cookie contract is untouched.

**Verified end to end in the browser on `http://localhost:4200` (2026-12-08).**
`POST GenerateCaptcha` → `200`; a real captcha was read from the rendered image and
entered; `OPTIONS LoginWithPassword` → `204`, `POST LoginWithPassword` → `200` with
`access_token`/`refresh_token` (`path=/; secure; samesite=none; httponly` — the
cross-site shape the production topology needs); `GET admin/Users/
GetUserWithRolePermissions` → `200` with the cookie; the app navigated to
`/dashboard/index`; `/hubs/notifications` negotiate → `204` + `200` and the socket
connected on `wss://localhost:7071`; `/health-ui-api` → `200`. A full page reload
kept the session on `/dashboard/index`, so the third-party `Secure`/`SameSite=None`
cookies are stored and replayed.

Backend contract confirmed read-only: `LoginBody` is
`{phone, password, rememberMe, captchaId, captchaAnswer}` and the `200` body is
`{data: {accessToken, refreshToken}, isSuccess, status, message, errors}`, which is
exactly what `AuthenticateService.login` consumes before
`fetchUserWithRolePermissions()`.

**Not verified.** Registration against the live API (it writes a user row, so it
was left alone), payment/callback flows, and any non-development host. Nothing in
this section changes step 16: legacy CSS removal is still independent of the dev
origin.

### 36.13 Phase 5 step 16 and Phase 6 step 17 — legacy removal and acceptance gate (2026-12-08)

**Fonts were relocated before anything was deleted.** The six `en-num` faces that
`styles/base.css` declares left the vendor bundle for permanent, family-scoped
paths, and only then did `public/assets/vendor/**` go:

| From | To |
|---|---|
| `public/assets/vendor/fonts/farsi-fonts-en-num/iran-yekan-{400,500,700}.{woff2,woff}` | `public/assets/fonts/iran-yekan/` |
| `public/assets/vendor/fonts/farsi-fonts-en-num/estedad-{400,500,700}.{woff2,woff}` | `public/assets/fonts/estedad/` |

The six `@font-face` URLs in `src/styles/base.css` now point at
`/assets/fonts/<family>/…`. The `fa-num` variants were **not** carried over: the
face must never remap digits (§24.6e). The template bundle shipped no
licence/attribution file, so none could be moved; `public/assets/fonts/SOURCE.md`
records provenance, weights and the obligation to add the upstream licence before
redistribution.

**Deleted in step 16.**

- `src/index.html`: the `<link>` to the legacy stylesheet, the two template
  helper scripts (`assets/vendor/js/helpers.js`, `assets/js/config.js`), the
  template `<html>` classes and the `data-theme` / `data-assets-path` /
  `data-template` attributes, and `app.legacy` from the `@layer` declaration.
- `public/assets/vendor/**` (all CSS incl. the 11 template stylesheets,
  `boxicons` / `fontawesome` / `flag-icons` / both farsi font builds, vendor JS
  and libs), `public/assets/css/app-legacy.css`, `public/assets/css/demo.css`,
  `public/assets/js/{config,helpers}.js`,
  `public/assets/fonts/IRANSans-web.woff`,
  `public/assets/fonts/IranianSansRegular.ttf`.
- `src/app/shared/components/data-list/**` and
  `src/app/shared/components/permission/**` — both verified consumer-free
  (grep guard run before the `rm`, and no barrel exported them) — which leaves
  `src/app/shared/` without a `components/` directory.
- `src/styles/legacy.css` (the documentation-only boundary) and
  `src/styles/modern.css`.

**Cascade.** `src/styles.css` declares
`@layer app.tokens, app.base, app.components, app.utilities` and imports only
`tokens.css`, `base.css`, `shell.css`. `modern.css` was unlayered only to
out-specify template element rules, so its `.app-modern-root`
typography/canvas/colour block is folded into `@layer app.base`, where component
styles still override it and no `!important` was needed.

**Favicon defect found while checking for 404s.** `index.html` pointed at
`assets/img/favicon/favicon.ico`, which never existed in `public/` (the file is
`public/favicon.ico`), so every load 404'd. The href is now `favicon.ico`.

**Kept deliberately — `ToastService` is not dead code.** `ToastService`,
`toastInterceptor` and `provideToastr` stay: they are live (permission and
provider-profile guard denials, HTTP status → message mapping), and their
stylesheet comes from `node_modules/ngx-toastr/toastr.css` through `angular.json`,
not from the deleted vendor tree. Removing them would delete behaviour, not
legacy.

**One gate fix.** The dashboard's check-name map had no Persian label for the
backend probe named `Endpoint` (the `Store WebApi` group's own `/health` check),
so Latin leaked into the UI; it now maps to «نقطهٔ پایانی», and the screen has
zero Latin words.

**Commands, all after the final edit.**

| Command | Result |
|---|---|
| `npx ng build` | **exit 0, 0 warnings** — the Beasties "Unable to locate stylesheet" warning left with the `<link>`; no dev/showcase chunk in the bundle |
| `npx ng test --watch=false` | **49 files / 383 tests passed**, exit 0, no assertion changed |
| `npx tsc -p tsconfig.app.json --noEmit --noUnusedLocals` | exit 0 |
| `npx tsc -p tsconfig.spec.json --noEmit --noUnusedLocals` | exit 0 |
| `grep -rniE "app-legacy\|assets/vendor\|boxicons\|data-list\|window.confirm" src` | no matches; no Bootstrap/Sneat utility class in any template either |

**Live verification in the browser (`http://localhost:4200` → `https://localhost:7071`).**

| Screen | Result |
|---|---|
| `/dashboard/index` | live cards only (no invented counters): «وضعیت کلی سامانه ناسالم», «نقطهٔ پایانی»، «فضای دیسک»، «ردیس»، «حافظهٔ سرور»، «پایگاه داده», Jalali «آخرین بررسی: ۱۷ آذر ۱۴۰۵، ۲۲:۲۹» |
| `/dashboard/users/list` | four real users, Persian digits and Jalali dates; «فیلترها و ترتیب» sheet opens with Persian options and applying «قدیمی‌ترین» re-queried `orderBy=createdAt asc` (`200`), reordered the rows and showed the chip «تاریخ ایجاد · صعودی» |
| row action sheet → `/dashboard/users/view/1` | «مشاهدهٔ کاربر» shows name, Persian phone, email, «کد ملی —», status, Jalali «۱۲ مهر ۱۴۰۵، ۱۶:۱۲» and «بازگشت به فهرست» |
| `/dashboard/users/create` | «بازگشت», all six fields with Persian labels/hints, Persian validation fired on blur: «شمارهٔ موبایل حداکثر ۲۰ نویسه است.» with `aria-invalid="true"`; **not submitted**, so no row was written |
| `/dashboard/user/sessions` | the real session list — device, origin, Jalali sign-in times — plus «برای پایان دادن به یک نشست، همان ردیف را انتخاب کنید.» |
| `/dashboard/platform-fee` | `app-amount` renders «۱٬۰۰۰ ریال» from the record's own `IRR` (no ÷10), «آخرین به‌روزرسانی: ۲۷ آبان ۱۴۰۵، ۲۰:۳۳», currency select «تومان / ریال» with «ریال» selected |
| drawer → «خروج از حساب» | `OPTIONS admin/Authentication/Logout` `204` → `POST` `200`; console `Information: Connection disconnected.`; landed on `/auth/login` with `document.cookie` empty; reload stayed logged out |
| `/auth/login` (after removal) | captcha `200`, image read and answered, `OPTIONS LoginWithPassword 204` → `POST 200` → `GET GetUserWithRolePermissions 200` → `/dashboard/index`; SignalR negotiated (`204` + `200`) |

**The dashboard's «ناسالم» is real backend state, not a frontend defect.**
`GET /health-ui-api` returns the `Store WebApi` group as `Unhealthy` because its
`Endpoint` probe calls `/health` and gets `404 NotFound`; the `ready` group
(`sql-server`, `redis`, `disk-space`, `server-memory`) is `Healthy`. The screen
renders that payload verbatim instead of inventing a green state, and the backend
was not touched.

**Fonts, network and viewports.**

- `document.fonts.check('16px "IRAN Yekan"')` is `true` and the computed
  `font-family` is `"IRAN Yekan", Estedad, Tahoma, sans-serif` on dashboard, users
  list, user view, user create, sessions, platform fee and login. Estedad also
  loads where a component asks for it (the sort chip).
- A full reload produced **no 404**: every stylesheet, script, font and API call
  answered `200`/`304`, including `/assets/fonts/iran-yekan/*.woff2`, and the
  favicon now resolves.
- **No horizontal overflow** (`scrollWidth == clientWidth`) at **320, 360, 390 and
  430 px** on dashboard, users list, user view, user create, sessions, platform
  fee and login. Measured with exact-width same-origin frames (scrollbar
  suppressed, since a classic desktop scrollbar steals 15 px and would otherwise
  emulate 305/345/375/415), and cross-checked on a real 320 px viewport where
  `clientWidth` is 305 for the same reason: overflow 0 and no element outside the
  box.

**Still unverified after the gate** (all listed in §17): token expiry, revoked
refresh token, concurrent 401s, permission enforcement and direct grants with a
non-SuperAdmin account, SignalR force-logout from another session, and the write
half of user management (create/edit/delete/disable) — the last one on purpose, so
the development database is not polluted. Phase 7 was not started.

### 36.14 Phase 7 slice 7.1 — public provider profile and availability (2026-12-11)

**Scope.** Anonymous `/p/:slug` and `/p/:slug/availability` under `PublicLayout`,
wired lazily from `app.routes.ts` with `BookingFlowState` provided on the `/p`
route (§24.2 rule 6). No guard, no `/auth/**`, `/dashboard/**` or `/dev/**` route
changed, no dependency added and no backend file touched. The root `""` redirect
still goes to the admin dashboard until the customer/public landing slice exists.

**Backend contract verified read-only in `D:\work\Projects\Store` on 2026-12-11.**

- `PublicServiceProviderDTO(Slug, ProviderName, TimeZoneId, BookingPolicy)` — no
  user id, phone, email or account state is returned.
- `PublicServiceDTO(Id, Name, Description?, DurationMinutes, MinPrice, MaxPrice,
  Currency?)`; only active services are returned.
- `AvailableSlotsDTO(ProviderSlug, ServiceId, Date, TimeZoneId, DurationMinutes,
  SlotIntervalMinutes, Slots)` and `AvailableSlotDTO(StartUtc, EndUtc, StartTime,
  EndTime, StartOffset, EndOffset)`.
- `ServiceProvidersController` (`api/v{version}/public/service-providers/{slug}[/services|/availability]`,
  `[AllowAnonymous]`); `GetAvailableSlotsHandler` answers `404` for an unknown
  provider/service, `400` for a past or out-of-window `DateOnly`, and otherwise
  computes every slot server-side.

**Implemented.** `features/public-booking/`: `public-booking.models.ts`,
`public-booking.api.ts` (single envelope unwrap, `ApiEnvelopeError`, silent HTTP
context so the page owns its states), `booking-flow.state.ts` (route-scoped
`provider`/`service`/`date`/`slot`), `public-booking.routes.ts`,
`provider-page/` and `availability/` (template + CSS). `shared/utils/calendar.ts`
gained `formatJalaliWeekday` and `formatJalaliMonthDay` for the date strip.

**Behaviour.** The provider page renders the active provider, each service with
Persian duration and its advertised `minPrice`/`maxPrice` through `app-amount` in
the service’s own currency (single amount when min = max), and a note that the
provider sets the final price. Selecting a service navigates to
`/p/:slug/availability?serviceId=…`. Availability renders only the backend’s
`StartTime`/`EndTime` verbatim with one «به وقت ارائه‌دهنده» label, never passes
`TimeZoneId` to `Intl`, and refetches on a date change through `switchMap`. The
sticky «ادامه» is disabled until a slot is chosen and writes the selection into
the flow state (Slice 7.2 owns the handoff); nothing is submitted.

**Checks (2026-12-11).**

- `npx tsc --noEmit --noUnusedLocals` (app and spec configs): exit `0`, `0` errors.
- `npx ng test --watch=false`: **53 files / 411 tests passed**, exit `0`
  (383 baseline + 28 new: API 7, flow state 5, provider page 7, availability 9).
- `npx ng build`: exit `0`, **0 warnings**, initial `467.84 kB` (`128.34 kB`
  transfer); new lazy chunks `provider-page` `9.72 kB` and `availability` `14.19 kB`.

**Live verification (`http://localhost:4200` → `https://localhost:7071`,
read-only).** At 320, 360, 390 and 430 px on `/p/unknown-slug` and
`/p/unknown-slug/availability?serviceId=1`: horizontal overflow `0`, no Latin UI
word, computed family `"IRAN Yekan", Estedad, Tahoma, sans-serif` and
`document.fonts.check('16px "IRAN Yekan"') === true`. The first pass showed the
global 404 toast over the not-found page; the three public calls now carry
`SILENT_HTTP_ERRORS`, and the re-check showed only the page’s own Persian copy.

**Not verified — backend data.** The development database currently holds
`0` `ServiceProviderProfiles` and `0` `Services` (read-only query; `4` users).
No populated provider page or real slot list could be shown, and no row was
written to create one. Populated rendering, the date switch, verbatim local times
and the Windows `TimeZoneId` case are covered by the component tests only, not by
a live screen.

**Polish from the Step 17 report.** The users-list sort option already reads
«قدیمی‌ترین» with the ZWNJ, so no change was needed.

### 36.15 Phase 7 slice 7.2 — booking confirmation, auth handoff and payment result (2026-12-11)

**Scope.** `/p/:slug/book` under `PublicLayout`, anonymous `/payment/result`,
the booking-intent helpers, `bookingsCreateBooking` in the permission registry,
and the availability CTA handoff. No `/customer/**`, `/provider/**`,
notification or messaging route was added, no backend file was edited and no
dependency was added. Root `""` still redirects to the admin dashboard.

**Backend contract verified read-only in `D:\work\Projects\Store` on 2026-12-11.**

- `CreateBookingRequest(ProviderSlug, ServiceId, DateOnly Date, TimeOnly StartTime)`
  on `POST api/v1/customer/bookings`; the handler derives duration, end time,
  price, fee and status, and answers `404`/`409`/`400` for a missing provider or
  service, an inactive one, or a slot that is no longer offered.
- `PaymentRedirectDTO(BookingId, PaymentId, PublicReference?, Amount, Currency,
  PaymentStatus, BookingStatus, ExpiresAt, RedirectUrl)`.
- `PaymentResultDTO(PublicReference, PaymentStatus, BookingStatus, Amount,
  Currency, ReferenceId?, IsPaid, IsPending, RequiresReconciliation, VerifiedAt?,
  ExpiresAt?)` on `GET api/v1/payments/status/{reference}` (`[AllowAnonymous]`,
  `404` for an unknown reference, no booking id in the projection).
- `RegisterHandler` completes no session (Q-P1-12): it returns the created user
  and the message «Registered successfully now try to login.»

**Temporary development data (created through the live admin API, not SQL).**

| Entity | Id | Values |
|---|---|---|
| `ServiceProviderProfile` | `1` | slug `karbon-demo`, user `1`, `Asia/Tehran`, default policy, active |
| `Service` | `1` | «کوتاهی مو», 45 min, `350,000`–`550,000` `IRT` |
| `Service` | `2` | «اصلاح ریش و سبیل», 30 min, `200,000`–`300,000` `IRT` |
| `WorkingTimeRange` | `1`–`7` | Sunday–Saturday, `09:00`–`18:00` |

These rows exist only for visual checks; delete them (or reuse the slug) when
they are no longer useful. The first service create call sent the Persian names
as `?` because of the shell encoding, and a UTF-8 `UpdateService` call corrected
both rows; the public endpoint then returned the correct names.

**Implemented.** `booking-intent.ts` (strict slug/`serviceId`/date/time parse,
canonical path, login/register detours built through `sanitizeReturnUrl`,
`TimeOnly` → `HH:mm`), `browser-redirect.ts` (injectable gateway handoff),
`booking-page/` and `payment-result/`, API methods `createBooking` and
`getPaymentStatus` (both silent), `HttpService.post`'s optional `HttpContext`,
`?:slug/book` in the booking routes and the `/payment/result` route in
`app.routes.ts`. The availability CTA now navigates to the booking page with
`serviceId`, `date` and `startTime`; login and register keep a validated
`returnUrl` across their mutual links, and register returns to login with it.

**Behaviour.** The booking page re-fetches provider, services and fresh
availability on every entry and only enables the action when the backend still
offers the exact start time; nothing is auto-submitted and nothing is stored in
`localStorage`/`sessionStorage`. Anonymous: «ورود و ادامهٔ رزرو» with the intent
in `returnUrl`. Signed in: `POST /customer/bookings` with exactly
`{providerSlug, serviceId, date, startTime}`, double-submit disabled, then the
injected redirect goes to `PaymentRedirectDTO.redirectUrl`. `409` (and a fresh
read without the slot) shows «این نوبت دیگر در دسترس نیست.» with «انتخاب زمان
دیگر»; `401` repeats the login detour; `404` discards the intent. The result
page renders only from `PaymentResultDTO`: paid, pending with ~3 s polling
(≤ 60 s, paused when hidden, resumed on visibility, manual «بررسی دوباره» after
the bound), reconciliation with no retry, failed, expired, cancelled and
invalid/`404`. `error=invalid` adds the copy hint only; the reference is shown
Latin, `dir="ltr"`, selectable and muted.

**Checks (2026-12-11).**

- `npx tsc --noEmit --noUnusedLocals` (app and spec configs): exit `0`, `0` errors.
- `npx ng test --watch=false`: **56 files / 443 tests passed**, exit `0`
  (411 before this slice + 32 new: intent 6, booking page 10, payment result 15,
  availability handoff 1).
- `npx ng build`: exit `0`, **0 warnings**. New lazy chunks: `payment-result`
  `18.20 kB`, `booking-page` `16.23 kB`.

**Live verification (`http://localhost:4200` → `https://localhost:7071`).**
Populated `/p/karbon-demo` and `/p/karbon-demo/availability?serviceId=1` show
both real services, Persian durations, the advertised ranges and the backend’s
`16:30`/`17:00` slots with one «به وقت ارائه‌دهنده» label. `/p/karbon-demo/book`
with `startTime=17:00` shows the restored banner and summary; with `18:00` it
shows the slot-gone warning and only «انتخاب زمان دیگر». The anonymous CTA read
«ورود و ادامهٔ رزرو»; after signing in through the login screen with the booking
`returnUrl`, it returned to the same page and read «تأیید و پرداخت». The submit
was **not** pressed, so no payment attempt or gateway transaction was created.
`/payment/result` with no reference and with `?reference=unknown-ref-123` (live
`404`) both render the invalid-link state with no global toast.

At 320, 360, 390 and 430 px the booking and payment pages have horizontal
overflow `0` and no Latin UI copy (the temporary provider name is API data); at
900 px the content column is `448 px`, inside the cap.

**One live fix.** The sticky action on the booking page used the translucent
gradient from the availability page, so the note behind it showed through the
action area; it now has an opaque canvas background and a subtle top shadow.

**Not verified — live payment states.** The database holds no booking or
payment row, so paid, pending, reconciliation, failed, expired and cancelled
were exercised by tests only. The gateway redirect itself was not followed.

**Next.** Slice 7.3 (`/customer/bookings` and the customer area) is not started.

### 36.16 Phase 7 slice 7.3 — customer area and customer bookings (2026-12-11)

**Scope.** Lazy `/customer` area behind `authenticateGuard`, its bookings list and
detail, the six customer booking/payment permissions, a shared envelope helper,
and one duplicate-snackbar fix. No `/provider/**`, notification, messaging or
account route, no backend file and no dependency. Root `""` still redirects to
the admin dashboard.

**Backend contract verified read-only and live on 2026-12-11.**

- `GET /api/v1/customer/bookings` — `status`, `paymentStatus`, `from`, `to`,
  `upcoming`, `page`, `pageSize` (clamped 1–100), `sortDirection`; end-exclusive
  instants; `PagedResult<CustomerBookingDTO>`.
- `CustomerBookingDTO(BookingId, StartAtUtc, EndAtUtc, BookingStatus, CreatedAt,
  ProviderName, ProviderBusinessName?, ProviderTimeZoneId, StartLocal?, EndLocal?,
  ServiceId, ServiceName, DurationMinutes, PlatformFeeAmount, PlatformFeeCurrency?,
  PaymentStatus?, PaymentReference?)` — **no** `providerSlug`, advertised price
  range or payment-hold instant.
- `GET /{id}/history` → `BookingHistoryDTO(Id, Action, PreviousStatus?, NewStatus?,
  Previous/NewStartAtUtc?, Previous/NewEndAtUtc?, ChangedByUserId?, ChangedByName?,
  Reason?, CreatedAt)`; `BookingHistoryAction` = `Created, Confirmed, Cancelled,
  Rescheduled, Completed, NoShow, PaymentPending, PaymentReceived, PaymentFailed,
  PaymentExpired`.
- `POST /{id}/cancel` body `CancelBookingBody(Reason?)` → `BookingDTO`; terminal
  booking and a passed cancellation window answer `409` with English messages.
- `POST /{id}/reschedule` body `RescheduleBookingBody(DateOnly Date, TimeOnly
  StartTime, Reason?)` → `BookingDTO`; the server recomputes duration, windows and
  availability and answers `409` for a slot that is taken or outside the window.
- `GET /{id}/payment` → `PaymentStatusDTO` (latest attempt, `expiresAt` hold,
  `isPaid`, `requiresReconciliation`, `failureMessage`); `POST /{id}/payment/retry`
  → `PaymentRedirectDTO` and only while `AwaitingPayment` with a live hold.
- No `GET /customer/bookings/{id}` exists anywhere in the controller.

**Live test rows (created through the API, not SQL).** Booking `1` «کوتاهی مو»
2026-12-14 09:00, and booking `2` «اصلاح ریش و سبیل» 2026-12-15 10:00, both
`AwaitingPayment` with a failed ZarinPal attempt (`IRR` 1,000, references
`17e6fb32…`, `0407dc4b…`). Booking `1` was rescheduled in the browser to
2026-12-15 09:00 and booking `2` was cancelled with a reason.

**Implemented.** `core/api/envelope.ts` (the single `unwrapResponse` /
`ApiEnvelopeError`; `public-booking.api.ts` re-exports it), `core/browser/
browser-redirect.ts` (moved out of the public feature so both areas share it),
`features/customer/customer.routes.ts`, `layouts/customer-detail-layout/`
(back action, no bottom nav), `features/customer/customer-bookings/`:
`customer-bookings.models.ts`, `.api.ts` (all six routes, silent contexts),
`.labels.ts` (shared status maps + `Cancelled` payment + ten history labels),
`booking-lookup.service.ts` (cached row; otherwise a bounded newest-first scan of
the customer's own list, three pages of 100), `bookings-list/` and
`booking-detail/`. All six permissions added to `PERMISSIONS`; `hasPermissionGuard`
gained an optional denial target; eleven new backend messages mapped to Persian.

**Behaviour.** The list sends only the chosen filters, renders the provider's
stored wall clock with one «به وقت ارائه‌دهنده» label, the platform fee in the
record's own currency, and the payment status as a second badge. States: skeleton,
first-use, no-results with filter chips, retryable error, forbidden, explicit
end-of-list, «بارگذاری بیشتر». The detail screen reads appointment data from the
list projection and history/payment live; cancel and reschedule post the minimal
body, re-read booking, history and payment on success, and keep the sheet open
with Persian copy on `409`. Retry appears only for `AwaitingPayment` with an open
hold and is never shown for `RequiresReconciliation`. UTC instants that the API
serializes without a designator are read as UTC (domain contract) and rendered
«به وقت شما».

**Checks (2026-12-11).**

- `npx tsc --noEmit --noUnusedLocals` (app and spec configs): exit `0`.
- `npx ng test --watch=false`: **59 files / 473 tests passed**, exit `0`
  (443 before + 30 new: API 8, list 10, detail 12).
- `npx ng build`: exit `0`, **0 warnings**; lazy `booking-detail` 28.59 kB,
  `bookings-list` 16.18 kB, `customer-routes` 10.39 kB.

**Live verification (`http://localhost:4200` → `https://localhost:7071`).**
Signed in as `09120000000`, `/customer/bookings` lists both real bookings with
Persian Jalali dates, provider-local ranges, badges and «۱٬۰۰۰ ریال»;
`/customer/bookings/1` shows the summary, payment attempt, hold «به وقت شما» and
history. Reschedule posted `2026-12-15 09:00` (a first attempt with `09:30` was
rejected by the server because it overlapped booking `2` and rendered «این زمان
برای این نوبت در دسترس نیست.» with the sheet kept open); the page then showed the
new date and a «تغییر زمان» history row. Cancel posted a reason for booking `2`,
which became «لغوشده» and lost both actions. `/payment/result?reference=17e6…`
renders the real failed state. Overflow `0` at 320/360/390/430 px, column `480 px`
at 900 px, single snackbar host, no Latin UI copy except the API's provider name.

**Fix outside the slice.** `app.html` and `app-shell-frame` both rendered
`app-snackbar`, so every shell screen showed each message twice; the shell host
was removed and the single root host remains.

**Not verified.** Paid, pending, reconciliation and expired payment states need a
successful gateway transaction, which the dev ZarinPal sandbox rejects; they stay
test-covered only.

**Backend improvement opportunities (recorded, not worked around).**

1. **No `GET /customer/bookings/{id}`.** The detail screen must scan the list
   (cached row, else ≤ 300 records) and cannot support an authoritative deep link.
2. **`CustomerBookingDTO` has no `providerSlug`.** Reschedule cannot call the
   public availability endpoint, so it offers a provider-local date and time and
   lets the server validate instead of showing real free slots.
3. **No advertised `minPrice`/`maxPrice`/`currency` in `CustomerBookingDTO`.** The
   detail cannot show the service price range, although `BookingDTO` already has it.
4. **No `paymentHoldExpiresAt` in `CustomerBookingDTO`.** The hold is read from
   the payment attempt, which costs a second request.
5. **UTC instants serialized without `Z`** (`startAtUtc`, `createdAt`,
   `expiresAt`, history times); the client appends `Z` on the documented contract.
6. **No cutoff flags.** Cancel/reschedule buttons are always offered for a
   non-terminal booking and rely on the server's `409` to explain a passed window.
7. **Inconsistent payment projections.** Retry answers `PaymentRedirectDTO` while
   the read answers `PaymentStatusDTO`; both are handled, but one shape would be
   simpler.

### 36.17 Slice 7.4 — provider onboarding, profile and services (2026-12-11)

**Scope.** `/provider/onboarding`, `/provider/profile`, `/provider/services`,
`/provider/services/create`, `/provider/services/edit/:id`. Nothing from
schedules, provider bookings, notifications or messaging was started.

**Contracts verified read-only** (`Admins/ServiceProviderController`,
`Admins/ServiceController`, their requests, validators and Gridify maps):

| Route | Request | Answer |
| --- | --- | --- |
| `POST admin/ServiceProvider/CreateProfile` | `slug`, `timeZoneId`, optional `bookingPolicy` | `ServiceProviderProfileDTO` |
| `GET admin/ServiceProvider/GetMyProfile` | — | `ServiceProviderProfileDTO` (`404` without one) |
| `PUT admin/ServiceProvider/UpdateProfile` | `timeZoneId`, `bookingPolicy` | profile |
| `POST admin/ServiceProvider/ActivateProfile` / `DeactivateProfile` | empty | profile |
| `PUT admin/ServiceProvider/ChangeSlug` | `{ slug }` | profile |
| `GET admin/Service/GetAllServices` | `filter`, `orderBy`, `page`, `pageSize` (default 10) | paged `ServiceDTO` |
| `GET admin/Service/GetServiceById/{id}` | — | `ServiceDTO` |
| `POST admin/Service/CreateService` | `name`, `description`, `durationMinutes`, `minPrice`, `maxPrice`, `currency` | `ServiceDTO` |
| `PUT admin/Service/UpdateService/{id}` | same body, id in the route | `ServiceDTO` |
| `POST admin/Service/ActivateServiceById` / `DeactivateServiceById` | `{ serviceId }` | `ServiceDTO` |

Permissions: `serviceProviders{CreateProfile,GetProfile,UpdateProfile,ActivateProfile,DeactivateProfile,ChangeSlug}`
and `services{CreateService,GetAllServices,GetServiceById,UpdateService,ActivateServiceById,DeactivateServiceById}`.
Gridify maps `Name`, `Description`, `IsActive`, `CreatedAt`. Validation: slug
`^[a-z0-9]+(?:-[a-z0-9]+)*$` 3–100; duration 1–1440; prices ≥ 0 and
`maxPrice >= minPrice`; slot interval 5–480; notice/cutoffs 0–10080; advance
1–365. The profile has no business name, bio or address fields — the screens
show only what the DTO has.

**Files.** New: `features/provider/provider.models.ts`,
`provider-profile.api.ts`, `provider-services.api.ts`, `provider.routes.ts`,
`onboarding/` (page + spec), `profile/` (page + spec),
`services/service-list/` and `services/service-form/` (pages + specs),
`layouts/provider-detail-layout/`, `core/guards/provider-onboarding.guard.ts`
(+ spec), API specs for both clients. Changed:
`core/permissions/permission-names.ts` (+ spec, 12 names),
`core/api/http.service.ts` (`put` accepts a silent `HttpContext`),
`core/api/api-error.ts` (Persian mappings for slug/time zone/policy/service
messages), `app.routes.ts` (`/provider`), `core/auth/area-paths.ts`
(`PROVIDER_HOME_PATH = /provider/services`, since bookings arrive in 7.5),
`layouts/shell/account-sheet/` copy («ارائه‌دهنده» instead of «فروشنده»),
`shared/i18n/labels.ts` and `customer-bookings.labels.ts` «لغو‌شده» ZWNJ.

**Behaviour.** Onboarding is outside `providerProfileGuard`; a provider who
opens it is redirected to `/provider/profile`. The form posts only
`slug`/`timeZoneId` and (when the advanced section is opened) the policy, maps
`409` onto the slug field and `400` onto the time zone, then invalidates the
probe, toasts and lands on the profile page. The profile page shows the
activation banner, the full `/p/{slug}` link with copy and preview, a slug sheet
with inline `409`, and a time-zone/policy form that re-renders from the PUT
answer. The services list uses Gridify (`Name=*…`, `IsActive=…`,
`createdAt|name asc|desc`), currency from each record, load-more, row sheet and
a confirm dialog for deactivation; the form enforces the cross-field price rule
and normalises Persian digits before submit.

**Checks.** `tsc --noEmit --noUnusedLocals` for `tsconfig.app.json` and
`tsconfig.spec.json`: both exit 0. `npx ng test --watch=false`: 66 files, 507
tests, all pass (473 before the slice; the reschedule sheet now also asserts
its honest «free slots are not previewed here» copy). `npx ng build`: exit 0, 0 warnings.

**Live verification** (`http://localhost:4200` → `https://localhost:7071`).
Signed in as `09120000000`: `/provider/services` listed the two seeded services
with «۴۵ دقیقه», the 350,000–550,000 IRT range and «فعال»; created service `3`
«تست سرویس ۷.۴» (30 min, 300,000–400,000 IRT) after the form rejected
`maxPrice < minPrice` inline; edited it to «…ویرایش‌شده»; deactivated and
reactivated it from the row sheet with the dialog and refetched list.
`/provider/profile` showed the active banner and
`http://localhost:4200/p/karbon-demo`, copied it with a Persian confirmation,
rejected an occupied slug (`karbon-demo-2`, owned by profile `2`) inline with
«این نشانی عمومی قبلاً استفاده شده است.», saved slot interval `20` and
re-rendered `20` from the PUT answer, then deactivated (inactive banner) and
reactivated the profile. `/provider/onboarding` as an existing provider
redirected to `/provider/profile`. Account-sheet switching ran
`/provider/profile → /customer/bookings` with the provider entry present.
Overflow `0` at 320, 360, 390 and 430 px on list, profile and form; at 900 px the
page stays a centred column and does not overflow. No application console
errors; the only failed requests were the expected pre-login `401` probes and
the deliberate `409`.

**Backend improvement opportunities (recorded, not worked around).**

1. **`usersGetUserWithRolePermissions` is missing from the `User` role
   (blocking).** Login calls `admin/Users/GetUserWithRolePermissions`, whose
   policy is absent from `RolePermissionSeeder.UserRolePermissionNames`. A
   freshly created non-admin user (ids `10003`, `10004`) authenticates but gets
   `403` on that call, so the SPA never establishes a session and bounces to
   `/auth/login`. The customer-only onboarding path therefore could not be
   driven end to end in the browser; the guard redirect and form behaviour are
   test-covered only. Add the permission to the `User` role (or make the
   endpoint self-scoped).
2. **`CreateProfile` returns an already active profile.** The live answer had
   `isActive: true` with no activation call, so onboarding lands on the active
   banner, not the inactive one the design assumed. Decide whether creation
   should start inactive and document it.
3. **No `businessName`/`bio`/address on the profile.** The public page and the
   management page can only present the slug and the policy; a provider cannot
   describe the business.
4. **No endpoint to grant or update user permissions.** There is no supported
   way to repair the role gap for an existing test account through the API.
5. **`Activate/DeactivateProfile` and `Activate/DeactivateServiceById` answer
   with the entity but do not expose a state machine.** The client keeps its own
   dialog copy; it cannot know a server-side rule (for example a minimum of one
   active service) before calling.
6. **No profile-image or storefront fields** for the provider area, and no
   `updatedAt` formatter contract (the DTO sends it without `Z`).

### 36.18 Slice 7.5 — provider working schedule, exceptions and bookings (2026-12-12)

**Scope.** `/provider/schedule` (weekly ranges, schedule exceptions) and
`/provider/bookings` + `/provider/bookings/:id` (list, detail, lifecycle
actions). `PROVIDER_HOME_PATH` returns to `/provider/bookings`, and `/provider`
redirects there. Messages stay out (Slice 7.7).

**Contracts verified read-only** against `D:/work/Projects/Store`:

- `Admins/WorkingScheduleController`: `GetMySchedule`, `AddWorkingTimeRange`,
  `UpdateWorkingTimeRange/{id}`, `EnableWorkingTimeRangeById` and
  `DisableWorkingTimeRangeById` (body field `rangeId`), `GetExceptions?from=&to=`
  (`DateOnly`), `SetException`, `RemoveException/{id}`; policies
  `schedules*`.
- `WorkingScheduleDTO`, `WorkingTimeRangeDTO`, `ScheduleExceptionDTO`,
  `ScheduleExceptionRangeDTO`, and the six request records.
- `Admins/ProviderBookingController.GetProviderBookings` with `status`,
  `fromDate`, `toDate`, `upcoming`, `page`, `pageSize`, `sortDirection`, and
  `ProviderBookingDTO` (`BookingId … CreatedAt`).
- `Customer/BookingController` `confirm`, `complete`, `mark-no-show`
  (`Body? { reason }`, so `{}` is valid), policies `bookings*`.
- `JsonStringEnumConverter` is registered (`WebApiServiceExtensions`), so
  `dayOfWeek` is `"Saturday"` and `status` is `"Pending"`; `TimeOnly` is
  `HH:mm:ss` and `DateOnly` is `YYYY-MM-DD`.
- `GetBookingHistoryHandler` accepts the provider as an owner, so the detail
  page reads `/customer/bookings/{id}/history`.

**Implemented.**

- `provider.models.ts` gained the schedule, exception and provider-booking DTOs.
- `provider-schedule.api.ts` (8 routes) and `provider-bookings.api.ts` (list,
  `findBooking` scan, confirm, complete, no-show, history).
- `provider-time.ts`: UTC-instant normalization, provider-zone rendering from
  `GetMyProfile().timeZoneId` with an honest viewer-zone fallback, and
  zone-free `DateOnly` helpers.
- `schedule/`: segmented «برنامهٔ هفتگی» | «استثناها و تعطیلی‌ها», seven days
  from Saturday, verbatim `TimeOnly` ranges with active/inactive badges, add and
  edit in a sheet (`startTime < endTime`, inline `409`), enable/disable in a row
  sheet, a 60-day exception window, closed/custom-hours exceptions, and removal
  behind a destructive dialog. Every mutation refetches.
- `bookings/booking-list/`: server paging, status/upcoming/sort filters with
  chips, five states, provider-zone time labels.
- `bookings/booking-detail/`: summary, `tel:` contact, confirm/complete/no-show
  behind dialogs with `409` copy, and history. `ProviderDetailLayout` now reads
  `title` and `backLink` from route `data`, so the booking detail returns to
  `/provider/bookings` and hides the bottom nav (§7.5).
- Permissions: the 12 `schedules*` and provider `bookings*` names added to
  `permission-names.ts`, byte-identical to the policy names.
- `HttpService.delete` accepts a silent `HttpContext`, like `put`.

**Tests.** 3 new spec files: schedule (weekday order and verbatim ranges, add
payload, overlapping `409` inline, `start < end`, disable payload, blocked
disable copy, exception window and rendering, closed versus custom-hours
payloads), booking list (query parameters, filters, forbidden, empty), booking
detail (provider-zone rendering, confirm and no-show payloads with refetch,
`409` copy). `ng test` → 69 files / 524 tests pass. `ng build` exit 0, 0
warnings. Both `tsc --noEmit` runs clean.

**Live evidence (dev API, user `09120000000`, profile `karbon-demo`).**
`GetMySchedule`, `GetExceptions`, `GetProviderBookings` (with `status` and
`upcoming` filters) and `GetMyProfile` returned the expected shapes. A Saturday
range was added, edited, disabled and enabled (`{ rangeId }`); an overlapping add
and a disabled-range conflict answered `409`; an end-before-start request
answered `400`; a closed exception was set, replaced with custom hours, and
removed. In the SPA: `/provider` → `/provider/bookings`, list and detail render
provider-local Jalali times with «به وقت ارائه‌دهنده», the detail back link is
`/provider/bookings` with no bottom nav, an exception was created and deleted
through the sheet and dialog, and overflow is 0 at 320/360/390/430 px with the
480 px cap centred at 900 px.

**Backend Improvement Opportunities (recorded, backend untouched).**

1. **No provider-scoped booking read by id.** The detail page scans
   `GetProviderBookings` newest-first (max 5 × 100 rows). A
   `GET admin/ProviderBooking/{id}` would remove the scan and the not-found race.
2. **`ProviderBookingDTO` has no local-time fields.** It sends only
   `StartAtUtc`/`EndAtUtc`; the UI must convert with the profile's `timeZoneId`,
   and a Windows-style id degrades to the viewer's zone. `StartLocal`/`EndLocal`
   (as `CustomerBookingDTO` has) would make provider screens consistent.
3. **No payment status, platform fee or duration** on `ProviderBookingDTO`, so
   the provider cannot see whether the booking was paid; duration is derived from
   the two instants.
4. **No delete for a working time range.** A range can only be disabled, so test
   or obsolete ranges stay in the schedule forever.
5. **Schedule validation errors break the envelope.** `400` answers from the
   FluentValidation pipeline use PascalCase `{Data,IsSuccess,Status,Message,Errors}`
   with `Message: null`, while handlers return camelCase `ResultDTO`. The client
   can only fall back to a status message. One envelope shape would fix it.
6. **Lifecycle routes live under `/customer`.** `confirm`, `complete` and
   `mark-no-show` are provider actions served by `Customer/BookingController`;
   provider URLs would document the permission model better.
7. **Dev payment sandbox still fails**, so confirm/complete/no-show could not be
   exercised live end to end (no paid booking exists); their payloads and refetch
   are covered by unit tests only.

### 36.19 Slice 7.6 — in-app notifications and unread badge (2026-12-12)

**Scope.** `/customer/notifications` inside `CustomerLayout`, the live unread
count on the «اعلان‌ها» bottom-nav item, and the provider cancel/reschedule
actions that were missing from `/provider/bookings/:id` (Slice 7.5 follow-up).
Conversations and messages stay out (Slice 7.7).

**Contracts verified read-only** against `D:/work/Projects/Store`:

- `Customer/NotificationController`: `GET /` (`isRead`, `page`, `pageSize`),
  `GET /unread-count`, `POST /{id}/read`, `POST /read-all`; policies
  `notificationsGetMyNotifications`, `notificationsGetUnreadCount`,
  `notificationsMarkAsRead`, `notificationsMarkAllAsRead`.
- `NotificationDTO`: `Id, Type, Title, Message, ReferenceType, ReferenceId,
  IsRead, ReadAt, CreatedAt`; `unread-count` and `read-all` answer
  `ResultDTO<int>`, `{id}/read` answers the updated DTO.
- `NotificationType`: `BookingPaidAwaitingConfirmation`, `BookingPaidConfirmed`,
  `BookingConfirmed`, `BookingCancelled`, `BookingRescheduled`,
  `BookingCompleted`, `NewMessageReceived`.
- Cancel/reschedule handlers: the owning provider may cancel any non-terminal
  booking and reschedule within the reschedule window; `Cancelled`, `Completed`
  and `NoShow` are terminal. The provider DTO carries `serviceId`, so real
  availability is reachable through the public provider endpoint with the
  profile `slug`.
- `BookingNotificationFactory` and `MessageNotificationFactory` write English
  `title`/`message` (verified in source).

**Implemented.**

- Four `notifications*` permission strings added byte-identically; the route is
  guarded by `notificationsGetMyNotifications` and denies to
  `/customer/bookings`.
- `notifications.api.ts` (four routes, silent), `notifications.models.ts`,
  `notifications.labels.ts` (Persian title/summary/icon/tone per type, and a
  booking deep-link resolver) and `notifications-unread.service.ts`.
- The unread facade owns the only shared value: it refreshes on session start,
  window `focus`, `visibilitychange`, and after each read action; it clears on
  logout and keeps the last value on a silent failure. `CustomerLayout` reads it
  and `BottomNav` renders a Persian badge (`۹۹+` above 99) with a count in the
  link's accessible name.
- The page has «همه» | «خوانده‌نشده» | «خوانده‌شده» (mapped to an omitted /
  `false` / `true` `isRead`), «خواندن همه» when unread > 0, «به‌روزرسانی»,
  unread/read row treatment (badge text, not colour alone), Jalali timestamp
  with «به وقت شما», load-more plus explicit end, and the loading, first-use,
  no-results, error and forbidden states.
- The backend's English `title`/`message` are never rendered; the page shows the
  Persian type copy instead. Conversation references return no link until
  Slice 7.7, so there is no dead link.
- Provider detail gained «تغییر زمان نوبت» (real availability slots from
  `/public/service-providers/{slug}/availability`, provider-local date, optional
  reason) and «لغو نوبت» (destructive sheet, optional reason). Both are
  permission-gated, report `409` in Persian, and refetch booking and history.
- Fresh-eyes cleanup: the provider duration now uses the shared
  `asUtcInstant`; the dead `vi` import in the booking-list spec is removed.

**Tests.** 3 new spec files and 2 extended ones: notifications API (params,
empty body, integer answers), unread facade (session start, focus, silent
failure, logout), notifications page (Persian copy instead of English, filter,
mark-one + deep link, mark-all + reload, load-more, forbidden), provider
cancel/reschedule payloads and refetch, bottom-nav capped badge. `ng test` →
**73 files / 545 tests pass**. `ng build` exit 0, **0 warnings**. Both
`tsc --noEmit --noUnusedLocals` runs clean.

**Live evidence (dev API, user `09120000000`, profile `karbon-demo`).** The two
existing notifications (an earlier customer cancel and reschedule) rendered with
Persian type copy and «به وقت شما». Marking one read through the API moved the
unread count 2 → 1; in the SPA the unread filter showed only that row, «خواندن
همه» moved the badge to 0, showed the snackbar, and the empty filtered state;
switching to «همه» showed both read rows. A read row deep-linked to
`/customer/bookings/2`. On `/provider/bookings/1` the reschedule sheet loaded
real slots for 2026-12-15 and moved the booking 9:00 → 10:00 with a reason; the
cancel sheet then cancelled it with a reason. Status became «لغو‌شده», the
action card disappeared, and history gained both entries. Overflow was 0 at
320/360/390/430 px (305/345/375/415) for notifications, the column was 480 px
centred at 900 px, and provider detail was 305 at 320 px; no console errors.

**Backend Improvement Opportunities (recorded, backend untouched).**

1. **Notification text is hard-coded English.** `BookingNotificationFactory`
   and `MessageNotificationFactory` build `title`/`message` in English, embed a
   provider-zone timestamp, and expose no localised fields. The UI must ignore
   them and render its own Persian type copy, so the service name, exact time
   and reason are not shown. Localised fields (or a message key plus arguments)
   would let the client keep that context.
2. **A self-booking action notifies the actor.** When the same user is customer,
   provider and actor, `OtherParty` falls through to both distinct parties and
   creates one notification for the actor. Live provider reschedule/cancel
   produced notifications 3 and 4 for the acting user (unread 0 → 2). The guide
   describes notifying only the party that did not make the change, so this is
   untested or undocumented behaviour.
3. **`referenceType` is a free string** (`"Booking"`, `"Conversation"`) with no
   enum, and `referenceId` has no documented route mapping. The client hard-codes
   the booking deep links.
4. **`NotificationDTO.IsRead` duplicates `ReadAt`.** Two read markers can drift;
   the entity already derives `IsRead` from `ReadAt`, so the DTO could expose one.
5. **No type filter and no bulk delete.** The list can filter only by read state;
   a busy account cannot narrow by category or clear old rows.
6. **Provider lifecycle routes stay under `/customer`.** Cancel and reschedule are
   now provider actions too, but they are still served by
   `customer/bookings/{id}/…` (unchanged from §36.18 #6).

### 36.20 Slice 7.7 — direct conversations, messages and image attachments (2026-12-17)

**Scope.** `/customer/messages` and `/customer/messages/:id` (customer shell and
detail shell), `/provider/messages` and `/provider/messages/:id` (provider shell
and detail shell), the `/p/:slug` «گفت‌وگو با ارائه‌دهنده» CTA, and the
`NewMessageReceived` notification deep link. This completes Phase 7 (Slices
7.1–7.7). Group chats, typing indicators, edit/delete, reactions and SignalR
message push remain out of scope.

**Contracts verified read-only** against `D:/work/Projects/Store`:

- `POST /api/v1/customer/conversations` body `{ providerSlug }` →
  `ConversationDetailsDTO`; an existing pair returns the existing conversation
  with the message «Conversation already exists.»; self → `409` «You cannot start
  a conversation with yourself.»; unknown provider → `404`.
- `GET /api/v1/customer/conversations?page&pageSize` →
  `PagedResult<ConversationDTO>` with `id`, `customerUserId`, `providerUserId`,
  `otherParticipantUserId`, `otherParticipantName`, `lastMessage`,
  `lastMessageAt`, `unreadCount`, `createdAt`; ordered by latest activity. No
  provider slug and no attachment flag.
- `GET /{id}` → `ConversationDetailsDTO` (`id`, `customerUserId`,
  `providerUserId`, `participants[{ userId, name }]`, `lastMessage { id,
  senderUserId, content, createdAt, hasAttachments } | null`, `unreadCount`,
  `createdAt`); non-participant → `404`.
- `GET /{id}/messages?page&pageSize` (default 50) → `PagedResult<MessageDTO>`;
  page 1 is the latest chunk, returned chronologically; `MessageDTO` carries
  `attachments[{ id, originalFileName, contentType, fileSize }]`.
- `POST /{id}/messages` body `{ content }` (max 2000 chars).
- `POST /{id}/messages/attachments` multipart fields `content` (optional) and
  `attachments` (files); limits 4 files, 5 MiB/file, JPEG/PNG/WebP magic bytes,
  30 MiB request.
- `POST /{id}/read` and `GET /{id}/unread-count` → `ResultDTO<DateTime>` /
  `ResultDTO<int>`.
- `GET /api/v1/customer/conversations/attachments/{attachmentId}` → binary
  `File`, participant-only, `Content-Type` from the file, `Cache-Control:
  private, no-store`, `X-Content-Type-Options: nosniff`.
- Policies: `conversationsCreateConversation`, `conversationsGetMyConversations`,
  `conversationsGetConversationById`, `messagesSendMessage`,
  `messagesGetConversationMessages`, `messagesMarkConversationAsRead`,
  `messagesGetUnreadMessageCount`, `messagesDownloadAttachment`.

**Implemented.**

- `features/communication` is an independent feature. Its public entry
  `index.ts` exports only `ConversationListPage`, `ConversationPage` and
  `createCommunicationRoutes`. `customer.routes.ts` and `provider.routes.ts`
  mount the same factory twice (the provider mount adds
  `providerProfileGuard`); neither imports the other's internals. The single
  participant-scoped backend controller means both mounts call
  `/customer/conversations`; this is documented at the top of
  `communication.api.ts` (ADR-10).
- The eight permission strings were added byte-identically to
  `permission-names.ts`; `api-error.ts` maps conversation, message and
  attachment backend errors to Persian.
- `PageChromeService` in `core/ui` lets a detail page set the app-bar title and
  one refresh action without importing a layout. Both detail layouts now read
  route `data.title` / `data.backLink` (with their old booking/provider
  defaults) and render the chrome action; the conversation page sets the
  counterparty name and resets the override on destroy.
- List page: server order only, avatar + name, text preview or «تصویر» for an
  attachment-only last message, Jalali timestamp with «به وقت شما», unread badge
  in Persian digits when `> 0`, explicit «به‌روزرسانی» plus focus/visibility
  refresh, load-more with an explicit end state, and skeleton/first-use/error/
  forbidden states.
- Thread page: counterparty name in the detail app bar, back link to the
  current area's list, no bottom nav, chronological bubbles (own dark on one
  side, counterparty light on the other) with Jalali time and «به وقت شما»,
  page 1 latest with a top «بارگذاری پیام‌های قدیمی‌تر» that prepends older pages,
  `POST /{id}/read` gated by `messagesMarkConversationAsRead` and silent on
  open and when refreshed messages bring a newer counterparty message, refresh
  icon + focus/visibility refresh, and an honest «این گفت‌وگو یافت نشد.» for
  non-participant `404`.
- `AttachmentImage` loads every image as a `Blob` through `HttpClient`
  (`withCredentials: true`, `SILENT_HTTP_ERRORS`), never a raw `<img src>` URL,
  and owns its object URL lifetime (revoked on destroy and before a reload).
  It renders a thumbnail, a lightbox sheet with «دانلود تصویر», a skeleton and
  a retry state.
- Composer: sticky bottom bar respecting `--app-keyboard-inset` and the safe
  area, auto-growing `app-textarea` (2000 limit, counter from 1800), 44×44
  attachment picker (`accept="image/jpeg,image/png,image/webp"`, `multiple`, the
  native input is `hidden`), and a 44×44 RTL-mirrored send button with a
  loading state. Client pre-checks reject a batch above 4 files, above 5 MiB per
  file or outside JPEG/PNG/WebP and keep the existing selection; selected
  thumbnails can be removed. Text-only sends use `POST /{id}/messages`; sends
  with files use the multipart endpoint with progress events. A failed send
  keeps the draft and files; a successful send clears the composer and refetches
  the latest messages (no permanent optimistic message).
- Cross-feature entry points use URL navigation only: `NewMessageReceived` deep
  links to `/customer/messages/:id`; `/p/:slug` shows «گفت‌وگو با ارائه‌دهنده»
  when signed in with `conversationsCreateConversation` and not on the user's own
  provider profile, calls the new `PublicBookingApi.startConversation`, and
  navigates to the thread (signed out goes through
  `/auth/login?returnUrl=/p/:slug`; `409` self-conversation is shown in
  Persian). Shared UI gained `Field.reserveMessages`, `Textarea.compact` and the
  `download`, `image`, `paperclip` and `send` icons.

**Tests.** Six new spec files (`communication.api`, `attachment-rules`,
`attachment-image`, `conversation-list`, `conversation`, `communication.routes`)
plus updated `notifications.spec.ts` and a rewritten `provider-page.spec.ts`.
`npx ng test --watch=false`: **79 files / 591 tests pass** (40 tests in the
communication specs). `npx ng build`: exit 0, **0 warnings**. Both
`tsc --noEmit --noUnusedLocals` runs clean.

**Live evidence** (`http://localhost:4200` → `https://localhost:7071`). Signed
in as `09120000000`; opened `/p/karbon-demo-2` («Test User») and used
«گفت‌وگو با ارائه‌دهنده»: `POST /customer/conversations` returned conversation
`1` and the SPA landed on `/customer/messages/1`. Sent a real Persian message,
then selected a 3,164-byte PNG and sent it with a caption: the multipart POST
returned `200`, the client refetched messages, and `GET
/customer/conversations/attachments/1` returned `200` `Content-Type: image/png`
with `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`;
the thumbnail rendered from a blob URL and the lightbox sheet showed the image
with «دانلود تصویر». `/customer/messages` listed the thread with the text
preview, time, «به وقت شما» and the end state. Signed in through the API as
`10003` (`09121112233`) and sent a Persian reply and an attachment-only PNG
from the provider side: the customer list showed unread badge «۲» with the text
preview, opening the thread fired `POST /customer/conversations/1/read` → `200`
and showed the counterparty bubbles on the opposite side with the light tone;
back on the list the badge was gone; after the provider's attachment-only
message, pressing «به‌روزرسانی» showed «تصویر» with badge «۱», and opening the
thread fired `POST /read` → `200` again and loaded attachments `1` and `2` via
`GET /attachments/{id}` → `200`. The three provider messages produced
`NewMessageReceived` notifications; clicking a «پیام تازه» row deep-linked to
`/customer/messages/1`. `/provider/messages` rendered the same list in the
provider shell with the provider bottom nav, and `/provider/messages/1` showed
the thread with back link `/provider/messages` and no bottom nav.
`/customer/messages/99999` rendered «این گفت‌وگو یافت نشد.» with the return
action. Horizontal overflow was `0` on the list and thread at 320, 360, 390, 430
and 900 px (the main column caps at 480 px at 900 px; composer widths
296/336/358/398/448 px). No application console errors; the only failed
requests were expected `401` token-refresh rotations, the deliberate 404 on the
non-participant probe, and one test-only provider probe whose Persian body was
mangled to `?` by the shell before being resent correctly.

**Backend Improvement Opportunities (recorded, backend untouched).**

1. **List and conversation DTOs omit provider context.** `ConversationDTO` has
   `otherParticipantName` but no provider slug or avatar, and
   `ConversationDetailsDTO` has no provider slug or avatar either. The client
   cannot deep-link from a thread to `/p/{slug}` or show a real provider image
   without another lookup.
2. **Attachment-only previews are inferred.** `lastMessage` is the message
   content string and there is no `hasAttachments` or attachment type on
   `ConversationDTO`; the client shows «تصویر» when the preview is empty. A
   caption-less non-image attachment would be mislabelled.
3. **No message push or per-message read receipts.** Delivery is pull-only on
   focus/visibility or an explicit refresh, and `POST /{id}/read` marks the
   whole conversation (`ResultDTO<DateTime>`), so the UI cannot show which
   message was read or offer real-time unread updates without SignalR push.
4. **No thumbnail variant.** Every preview downloads the full protected
   attachment blob; a smaller server-side variant would reduce mobile data.
5. **Backend error text is English** for conversation/message/attachment rules
   (already mapped to Persian on the client); structured error codes would be
   safer than string matching.
6. **Provider lifecycle routes stay under `/customer`.** As in §36.18 #6 and
   §36.19 #6, the provider mount has to call `/customer/conversations` because
   one participant-scoped controller serves both sides (ADR-10).
7. **No message delete or attachment cleanup.** Dev and user mistakes (or
   orphaned files) cannot be removed through the API; there is also no supported
   way to grant `usersGetUserWithRolePermissions` to the seeded provider user
   (`10003`) through the API for browser login, so provider-side UI testing
   relied on that account's API token.


## §36.21 — Phase 7 final wrap-up pass (2026-12-17)

**Post-login default.** `Login` no longer carries a private
`/dashboard/index` default: it calls `postLoginPath(returnUrl)` from
`core/auth/area-entry.ts`, so every sign-in lands on `/customer/bookings`
unless a validated internal `returnUrl` is present. `sanitizeReturnUrl()`
stays the only gate for the hint (same allowlist, same rejection of external,
protocol-relative, scheme, control-character and traversal forms). `login.spec`
now asserts the default landing and that an external `returnUrl` falls back to
`/customer/bookings`; the validated-returnUrl test is unchanged.

**Admin entry from the business areas.** `core/auth/area-paths.ts` now exports
`ADMIN_HOME_PATH = '/dashboard/index'`. `AccountSheet` adds a permission-gated
«پنل مدیریت» row that navigates to `ADMIN_HOME_PATH` and closes the sheet. It
is visible only for a `SuperAdmin` role or an account holding
`usersGetAllUsers` or `platformBookingFeeGet`. The sheet also starts the
one-per-session provider probe when it is opened unresolved (`ensureLoaded()`
from an effect), so customer screens no longer stay on the probe skeleton until
some other route runs the probe. `AdminDrawer` adds a footer row
«رفتن به بخش خریدار» that closes the drawer and navigates to
`/customer/bookings`, so an admin can return to the customer experience from
the admin shell.

**Bottom-nav and flow sweep.** The customer bottom nav had a dead fourth tab,
«حساب», pointing at the non-existent `/customer/account`. It is removed: the
customer nav is now the three live destinations «نوبت‌ها» (`/customer/bookings`),
«اعلان‌ها» (`/customer/notifications`) and «پیام‌ها» (`/customer/messages`),
with the account sheet triggered from the app-bar «حساب من» action (design system
§10.1). The provider nav keeps its four live tabs: `/provider/bookings`,
`/provider/services`, `/provider/schedule` and `/provider/messages`; its
account sheet is also in the app bar. The `bottom-nav.spec` fixture now uses
live routes; no dead link or placeholder stub remains in either layout.
`/payment/result` «نوبت‌های من» navigates to `/customer/bookings` and the
`/p/:slug` booking and conversation CTAs keep their existing returnUrl flows
(covered by `payment-result.spec` and `provider-page.spec`). The root `/`
redirect stays temporary (`/dashboard/index`) until the dedicated Landing Page
is built.

**Tests.** `login.spec` adds the default-landing case; `account-sheet.spec`
adds four cases (hidden for non-admin, visible and navigating for each of the
two permissions, visible for `SuperAdmin`, probe on open); `admin-drawer.spec`
adds the customer-area link case. `npx tsc -p tsconfig.app.json --noEmit
--noUnusedLocals` and `tsc -p tsconfig.spec.json --noEmit --noUnusedLocals`:
exit 0. `npx ng test --watch=false`: **79 files / 598 tests pass**.
`npx ng build`: exit 0, **0 warnings**.

**Live evidence** (`http://localhost:4200` → `https://localhost:7071`; dev
server stopped after the run). Signed in as `09120000000`: the SPA landed on
`/customer/bookings`; the bottom nav rendered three links and the app bar had
the «حساب من» action. The account sheet resolved its probe and showed identity,
«رفتن به بخش ارائه‌دهنده», «پنل مدیریت» and «خروج از حساب». «پنل مدیریت»
navigated to `/dashboard/index`; the admin drawer listed its four destinations
and «رفتن به بخش خریدار» in the footer, which navigated back to
`/customer/bookings`. The customer «اعلان‌ها» and «پیام‌ها» tabs loaded;
switching to the provider area landed on `/provider/bookings`, and the four
provider tabs (bookings, services, schedule, messages) all loaded. Horizontal
overflow was `0` on `/customer/bookings` at 320, 360, 390 and 430 px, and on
the account sheet, admin drawer, notifications, messages and provider tabs at
320 px. The console had no application errors (only Vite/Angular development
logs and SignalR connection info). No raw English UI copy appeared; the only
Latin text was backend user data (the signed-in name and «Test User» / «Admin
User» initials). The changed labels use the same ZWNJ conventions as the rest of
the app («نوبت‌ها», «اعلان‌ها», «پیام‌ها», «ارائه‌دهنده»).

**Remaining frontend-only items before the Landing Page.**
1. Design and build the dedicated Landing Page for `/`; until then `/` still
   redirects to `/dashboard/index`, so «بازگشت به صفحهٔ اصلی» from
   `/payment/result` also lands on the admin entry.
2. Decide whether `/payment/result` should restore the server session on a hard
   reload: `signedIn()` reads `isLoggedIn()`, which is false after a hard reload
   on the anonymous page even with a valid cookie until an authenticated guard
   restores the user, so «نوبت‌های من» is hidden in that case.
3. Revisit `NotFound` («بازگشت به داشبورد» → `/dashboard/index`) once the
   Landing Page exists; a signed-out visitor currently reaches the login screen
   from it.
4. Sync the design-system summary tables that still list «حساب» as a customer
   bottom-nav tab (§7.5) with the implemented §10.1 placement (app-bar account
   sheet).
5. The §36.20 backend improvement opportunities remain unchanged (no backend
   changes in this pass).

## §36.22 — Public Landing Page at `/` + wrap-up loose ends (2026-12-17)

**Approved spec and docs.** Created `agents/FRONTEND_LANDING_SPEC.md` (architecture,
ADR-20 responsive exception, tokens, 9-section plan, motion/parallax rules, route
wiring, acceptance criteria). Synced `agents/FRONTEND_DESIGN_SYSTEM.md`: customer
bottom nav is the 3 tabs «نوبت‌ها · اعلان‌ها · پیام‌ها» plus the app-bar account
sheet trigger; added the ADR-20 row (only `/` is full-width inside a centered
`1240px` container; every app screen stays in the 480 px mobile column); split
the public page title row into provider page vs full-width landing. `NotFound`
now links «بازگشت به صفحهٔ اصلی» to `/`.

**Wrap-up decisions.** `/payment/result` stays strictly anonymous. A silent
session restore is not clean today: `authenticateInterceptor` refreshes a `401`
and, if refresh fails, calls `authService.logout()` and
`router.navigate(['/auth/login'])`, so a guest could see 401 console noise and
be redirected off the result page. Trade-off: after a hard reload on
`/payment/result` with a valid cookie but no in-memory user, «نوبت‌های من» stays
hidden until the visitor enters a guarded area. No backend, schema or dependency
changes; `sanitizeReturnUrl('/provider/onboarding')` is allowlisted (test added
to `area-entry.guard.spec.ts`).

**Landing implementation.** Root `/` is now the lazy `LandingPage` route with no
route `title` (document title exactly «کاربن»), outside every app shell; wildcard
stays last. New files: `core/config/app-settings.ts` (`demoProviderSlug =
'karbon-demo'`), `features/landing/landing.{ts,html,css}`,
`landing-data.ts`, `landing-faq.{ts,html,css}`, `booking-mockup.{ts,html,css}`.
`LandingPage` implements the sticky frosted header (guest «ورود» + «شروع کن»;
signed-in «رفتن به حساب من» → `/customer/bookings`; no guest probe), Hero
(exact headline, phone mockup, two floating depth cards at `≥ 960px`), Problem &
Solution, Live Demo (`dir="ltr"` path bar, `/p/karbon-demo` with
`#customer-experience` fallback for null/blank slug), 3-step How It Works,
Customer Experience with the local-Signals interactive mockup (2 services,
3 dynamic Jalali dates, 6 time chips, live labelled preview, zero HTTP calls),
3×2 Why Karbon (implemented features only), 5-item FAQ accordion
(`grid-template-rows`, `aria-expanded`/`aria-controls`, `inert`, Arrow/Home/End),
Final CTA and Footer with Jalali copyright year. CTAs: guest primary
`/auth/register?returnUrl=/provider/onboarding`; signed-in non-provider
`/provider/onboarding`; signed-in provider «رفتن به پنل ارائه‌دهنده» →
`/provider/bookings`. Shared helpers: `formatJalaliYear()` in
`shared/utils/calendar.ts`; `link` and `shield` outline icons added to `app-icon`.
All `--landing-*` tokens and CSS live under `features/landing/`, with logical
properties only and compositor-only motion (Hero staggered `translate3d(0,14px,0)`
+ opacity, one passive rAF-throttled scroll listener writing
`--landing-parallax` while Hero is in view, one `IntersectionObserver` with
`threshold: 0.15` and immediate `unobserve`, `DestroyRef` teardown, full
`prefers-reduced-motion` bypass).

**Build budget.** `angular.json` `anyComponentStyle` budget raised from
`4kB`/`8kB` (warning/error) to `28kB`/`40kB` so the single full-width landing
component stylesheet (`24.64 kB` compiled) builds with 0 warnings; the initial
bundle budget is unchanged. First build exposed a real cascade bug: the generic
`.landing a { color: inherit }` outranked button colour classes and hid primary
button text; replaced with `.landing :where(a)`. The header brand link also got
`min-block-size: 44px` so every visible landing target is ≥ 44 px tall.

**Tests.** Added `landing.spec.ts` (14 cases: sections/copy/brand, guest vs
customer vs provider CTAs and links, demo slug present/blank/null fallback,
guest probe silence, signed-in probe, Jalali year, observer unobserve +
disconnect + scroll listener removal, reduced-motion bypass, IO fallback),
`landing-mockup.spec.ts` (6 cases incl. `HttpTestingController.verify()`),
`landing-faq.spec.ts` (5 cases), `not-found.spec.ts` (1), `app.routes.spec.ts`
(2), plus the returnUrl case. Final results: `npx tsc -p tsconfig.app.json
--noEmit --noUnusedLocals` exit 0; `npx tsc -p tsconfig.spec.json --noEmit
--noUnusedLocals` exit 0; `npx ng test --watch=false`: **84 files / 627 tests
pass**; `npx ng build`: exit 0, **0 warnings**, lazy `landing` chunk `84.84 kB`
raw / `13.03 kB` transfer, initial total `485.24 kB` raw / `132.39 kB` transfer.

**Live browser evidence** (`http://localhost:4200`, local Chromium panel +
headless Chrome CDP for media emulation; dev server stopped after the run).
Title «کاربن». Measurements: 320 px (client 305 with scrollbar, container 305, padding
12 px, single column, hero buttons 281 px full width, phone 281 px), 360 px
(padding 12 px, brand 44 px, min target 44 px, 0 small targets), 390/430 px
(padding 16 px, single column, hero buttons full width, mockup phone 343/344 px),
1024/1280/1440 px (2-col Hero/Problem/Experience, 3-col Steps/Why, FAQ 760 px,
container 1009/1240/1240 px, desktop nav + floating cards `flex`, header 73 px).
`scrollWidth === clientWidth` at every width (0 horizontal overflow).
Fonts loaded: `Estedad` 500/700 + `IRAN Yekan` 400/500/700, all font requests
200/304, computed H1 `Estedad` 700 52 px and body `IRAN Yekan`. Console had only
Vite/Angular development logs; zero console errors, zero 404s, zero anonymous
401s (landing made no API calls). Real clicks: mockup service → «اصلاح ریش و
سبیل» ۳۰ دقیقه ۲۰۰٬۰۰۰ تا ۳۰۰٬۰۰۰ تومان, date → «فردا، ۲۸ آذر», time → ۱۰:۳۰,
summary updated each time; FAQ open/close updated `aria-expanded` and `inert`;
header anchor scrolled `#how-it-works` to section top 88 px (below 73 px header,
heading 184 px, visible). Navigation `/` → `/p/karbon-demo` (real provider page,
`app-shell-frame` 480 px, no overflow), `/` → `/auth/login` (column 480 px, no
overflow, title «کاربن»), `/` → `/auth/register?returnUrl=%2Fprovider%2Fonboarding`.
Scroll reveal revealed 26/26 elements progressively; scroll at 300 px set
`--landing-parallax: 9.27px` with float/glow only translate matrices (mobile
390 px: `0.00px`). CDP `prefers-reduced-motion: reduce`: `matchMedia` true, Hero
animation `none`/0s, all 26 reveals opacity 1 with transform none, no parallax
property after scroll, float/glow transform none, FAQ/mockup/button transitions
0s. Frame pacing during a 100-frame programmatic scroll at 1280 px: avg 16.68 ms,
p50 16.7 ms, p95 16.8 ms, max 16.8 ms, 0 frames > 25 ms; reveal transition
properties `opacity, transform`.

**Remaining notes.** (1) `/payment/result` anonymous trade-off above stays open
until the interceptor supports a truly silent restore. (2) `anyComponentStyle`
budget is now `28kB`/`40kB`; if future components should keep the old `4kB`/`8kB`
guard, the landing sheet would need to be split or moved to a route-scoped
lazy stylesheet outside the component-style budget. (3) No backend files or DB schema were
modified; no npm dependencies were added; all Phase 7 and landing work remains
uncommitted in the working tree.

## §36.23 — Landing editorial redesign: white / cool gray / carbon (2026-12-19)

**Direction.** Replaced the 9-section SaaS layout and the warm yellow/cream
palette with an editorial Apple/Linear direction native to Karbon's real
white/cool-gray/carbon iOS palette. Zero yellow, cream, beige or amber; zero
eyebrow pill, floating decorative cards, radial glows, boxed Before/After
comparison, 3×2 icon-circle grid or boxed list rows. Full-bleed surface rhythm
(`#FFFFFF` → `#F5F5F7` → `#FFFFFF` → `#F5F5F7` → white with a `#111113`
closing band → white footer), typography-led hierarchy and `0.5–1px` hairlines.
Tokens alias `--app-*` (white `--app-neutral-0`, gray `--app-neutral-25`,
sunken `--app-neutral-50`, carbon `--app-charcoal-900`, muted
`--app-neutral-500`, iOS blue `--app-blue-600` / `--app-blue-700` /
`--app-blue-50`). Blue is limited to active states, links and selection inside
the mockup; primary CTAs are carbon.

**Structure.** Header (60 px frosted white, anchors «تجربهٔ رزرو» /
«امکانات» / «سؤالات متداول») + 5 sections + footer:
1. Editorial Hero (`landing-hero`, `landing-device`): exact h1, tighter
   subtitle, carbon primary CTA + ghost «دیدن نمونهٔ زنده», realistic iOS
   device frame (white cards on `#F2F2F7`, Jalali date chip, time chips,
   carbon «ادامه»), desktop parallax on the frame only.
2. Unified Demo & Customer Experience (`#demo-experience`, `#F5F5F7`):
   3-step walkthrough synced with the local-Signal mockup (restyled to the
   real app grammar: white grouped cards on `#F2F2F7`, iOS blue selection,
   carbon time chip and CTA), `dir="ltr"` path pill `/p/karbon-demo`,
   inline CTA «باز کردن صفحهٔ نمونهٔ واقعی»; `#customer-experience` anchor
   kept inside the section for the null/blank-slug fallback.
3. How It Works + Capabilities (`#features`, white): 3-step hairline strip
   (no cards, no giant numerals) + 2-column hairline capability rows with
   understated outline icons (six real implemented features only).
4. Editorial FAQ (`#faq`, `#F5F5F7`): sticky 35% intro + borderless hairline
   accordion (65%); same five honest Q&As, `grid-template-rows`, `inert`,
   `aria-expanded`/`aria-controls`, Arrow/Home/End.
5. Dark carbon closing band (`landing-cta`): rounded 28 px `#111113` card
   inside the 1200 px container, white heading «اولین قدم برای نوبت‌دهی
   مرتب‌تر رو بردار.», `#A1A1A6` subtitle, white primary CTA + translucent
   dark secondary. Minimal white footer (`landing-footer`) with brand, five
   real links («ورود», «ساخت حساب», «صفحهٔ نمونه», «امکانات»,
   «سؤالات متداول») and Jalali copyright year.

**CSS modularity and budget.** `angular.json` `anyComponentStyle` budget is
restored to the original `4 kB` warning / `8 kB` error. The landing page is
split into `landing`, `landing-hero`, `landing-device`, `landing-experience`,
`booking-mockup`, `landing-features`, `landing-faq`, `landing-cta`,
`landing-footer` plus `landing.models.ts`, so every stylesheet compiles under
4 kB with 0 build warnings. Motion is unchanged in engineering: compositor-only
`transform`/`opacity`, hero entrance `translate3d(0, 14px, 0)` + opacity
`700ms cubic-bezier(0.22, 1, 0.36, 1)`, single passive rAF-throttled scroll
listener writing `--landing-parallax` on `.landing-hero` while it is in view
(max 22 px, `0` below 768 px, CSS transform disabled below 768 px), single
`IntersectionObserver` (`threshold: 0.15`, immediate `unobserve`), gentle
opacity + 10 px reveal, `DestroyRef` teardown and full
`prefers-reduced-motion: reduce` bypass. Route wiring, auth/guest behaviour,
returnUrl, demo fallback, `/payment/result` decision and backend/read-only
rules are unchanged.

**Docs & tests.** `agents/FRONTEND_LANDING_SPEC.md` rewritten for the 5-section
editorial architecture, new token table and acceptance criteria. Landing tests
updated to the new section IDs/copy while keeping every route, auth,
returnUrl, fallback, mockup and ARIA assertion. Final results:
`npx tsc -p tsconfig.app.json --noEmit --noUnusedLocals` exit 0;
`npx tsc -p tsconfig.spec.json --noEmit --noUnusedLocals` exit 0;
`npx ng test --watch=false`: **84 files / 627 tests pass**;
`npx ng build`: exit 0, **0 warnings** with the restored `4 kB` budget, lazy
`landing` chunk `73.73 kB` raw / `11.90 kB` transfer, initial total
`485.24 kB` raw / `132.40 kB` transfer.

**Live browser verification.** See the final landing report; measured at
320/360/390/430 px and 1024/1280/1440 px for zero horizontal overflow, zero
yellow/cream/glow styles, loaded Estedad + IRAN Yekan, reduced-motion
compliance, anchor scrolling, mockup/FAQ interaction and app-shell isolation
on `/p/karbon-demo` and `/auth/login`.
