# Booking Backend Guide

> **Audience:** developers and AI agents changing the StoreWebApi booking, payment, notification or messaging code.
>
> **Basis:** this document was written from the current source, EF maps, migrations and executable tests on 2026-11-17. It supersedes `../architecture.md`, which is an older generic architecture prompt and is wrong about several booking-era facts (notably that there are no tests, no active domain events and no explicit transactions).
>
> **Scope note:** the booking, availability, payment, outbox, notification and messaging paths were inspected directly. The older identity/user/role/report modules were inspected at the API, authorization, seeding and persistence level, but their individual handlers were not reviewed line by line.

## Table of contents

1. [Source map and how to use this guide](#1-source-map-and-how-to-use-this-guide)
2. [Architecture and project conventions](#2-architecture-and-project-conventions)
3. [Domain model and database relationships](#3-domain-model-and-database-relationships)
4. [Booking business logic](#4-booking-business-logic)
5. [Availability, schedules, time zones and DST](#5-availability-schedules-time-zones-and-dst)
6. [Double-booking prevention and concurrency](#6-double-booking-prevention-and-concurrency)
7. [Platform fee and ZarinPal payments](#7-platform-fee-and-zarinpal-payments)
8. [Domain events and the transactional outbox](#8-domain-events-and-the-transactional-outbox)
9. [Notification system](#9-notification-system)
10. [Conversations, messages and attachments](#10-conversations-messages-and-attachments)
11. [API endpoints and authorization](#11-api-endpoints-and-authorization)
12. [Problems, root causes and implemented fixes](#12-problems-root-causes-and-implemented-fixes)
13. [Testing strategy](#13-testing-strategy)
14. [Configuration and operational requirements](#14-configuration-and-operational-requirements)
15. [Known limitations and future work](#15-known-limitations-and-future-work)
16. [Rules for future AI agents](#16-rules-for-future-ai-agents)
17. [Feature implementation checklist](#17-feature-implementation-checklist)
18. [Verification record and areas not fully inspected](#18-verification-record-and-areas-not-fully-inspected)

---

## 1. Source map and how to use this guide

### 1.1 Solution layout

| Project | Responsibility | Important roots |
|---|---|---|
| `Store.Domain` | Entities, value objects, enums, domain events, invariants. No infrastructure dependencies except MediatR contracts for `INotification`. | [`src/Domain/Store.Domain`](../src/Domain/Store.Domain) |
| `Store.Application` | MediatR requests/handlers, FluentValidation validators, DTOs, repository contracts, business support services. | [`src/Application/Store.Application`](../src/Application/Store.Application) |
| `Store.Infrastructure` | EF Core context/maps/migrations, repositories, Unit of Work, outbox, ZarinPal transport, local file storage, caching, SignalR, Quartz. | [`src/Infrastructure/Store.Infrastructure`](../src/Infrastructure/Store.Infrastructure) |
| `Store.WebApi` | Controllers, JWT authentication, dynamic authorization policies, middleware, rate limiting, health checks, composition root. | [`src/Presentation/Store.WebApi`](../src/Presentation/Store.WebApi) |
| `Store.Application.Tests` | Pure unit tests for domain logic, handlers, validators, calculators and factories. | [`tests/Store.Application.Tests`](../tests/Store.Application.Tests) |
| `Store.Infrastructure.IntegrationTests` | SQL Server integration tests and HTTP/API tests; also hosts the fake gateway and fake file storage. | [`tests/Store.Infrastructure.IntegrationTests`](../tests/Store.Infrastructure.IntegrationTests) |

There is **no separate `Store.WebApi.IntegrationTests` project**. HTTP tests live in the infrastructure integration-test project and boot the real API through `WebApplicationFactory<Program>`.

### 1.2 Reading order

For a change in booking behaviour read, in order:

1. [`Booking.cs`](../src/Domain/Store.Domain/Entities/Bookings/Booking.cs)
2. the relevant handler under [`Handlers/Bookings`](../src/Application/Store.Application/Handlers/Bookings)
3. [`BookingRepository.cs`](../src/Infrastructure/Store.Infrastructure/Persistence/Repositories/Bookings/BookingRepository.cs)
4. the closest test under [`tests/Store.Infrastructure.IntegrationTests/Bookings`](../tests/Store.Infrastructure.IntegrationTests/Bookings)

For payment work add [`BookingPaymentService.cs`](../src/Application/Store.Application/Commons/Payments/BookingPaymentService.cs), [`HandleZarinPalCallbackHandler.cs`](../src/Application/Store.Application/Handlers/Payments/HandleZarinPalCallbackHandler.cs) and [`PaymentFlowIntegrationTests.cs`](../tests/Store.Infrastructure.IntegrationTests/Payments/PaymentFlowIntegrationTests.cs).

For event/notification work add [`DataBaseContext.cs`](../src/Infrastructure/Store.Infrastructure/Persistence/Contexts/DataBaseContext.cs), [`OutboxProcessor.cs`](../src/Infrastructure/Store.Infrastructure/Services/DomainEvents/OutboxProcessor.cs) and [`NotificationOutboxIntegrationTests.cs`](../tests/Store.Infrastructure.IntegrationTests/Outbox/NotificationOutboxIntegrationTests.cs).

### 1.3 Current implementation at a glance

- A booking is **not confirmed when it is created**. It starts as `AwaitingPayment`, holds the slot for `Payment:HoldMinutes`, and only moves to `Pending` or `Confirmed` after ZarinPal server-to-server verification.
- The platform fee is a **fixed admin-configured booking fee**, snapshotted on both `Booking` and `Payment`. The service's `MinPrice`/`MaxPrice` is an advertised range, **not** the amount charged by the platform.
- Availability and booking creation share one calculator. The schedule is stored as provider-local wall-clock time; every instant is stored in UTC.
- Double booking is prevented by a per-provider SQL Server application lock plus `SERIALIZABLE` transaction and an overlap re-check inside the lock. Optimistic `RowVersion` remains the protection for normal booking updates.
- Business changes and domain events commit together through an outbox. Delivery happens after commit through MediatR; failures are retried by Quartz. Notifications and the outbox processed marker commit in the same save.
- Messages deliberately do **not** update the conversation row, which removes the old concurrent-send `RowVersion` conflict. Message ordering is derived from the `Messages` table.
- In-app notifications are persistent. SignalR is currently used only for force-logout, not for pushing booking/message notifications.

---

## 2. Architecture and project conventions

### 2.1 Dependency direction

```mermaid
flowchart TD
    W["Store.WebApi<br/>controllers, auth, middleware"] --> A["Store.Application<br/>CQRS handlers, validators, contracts"]
    W --> I["Store.Infrastructure<br/>EF Core, repos, outbox, gateway"]
    I --> A
    A --> D["Store.Domain<br/>entities, value objects, events"]
    T1["Store.Application.Tests"] --> A
    T2["Store.Infrastructure.IntegrationTests"] --> I
    T2 --> W
```

`Store.Domain` does not reference Application or Infrastructure. `Store.Infrastructure` implements contracts declared in Application. `Store.WebApi` is the composition root: [`Program.cs`](../src/Presentation/Store.WebApi/Program.cs) calls `AddPresentation`, `AddJwtAuthentication`, `AddCaching`, `AddApplication`, `AddInfrastructure`, rate limiting and API versioning.

### 2.2 CQRS and MediatR conventions

- Requests are records implementing `IRequest<ResultDTO<T>>`; there is no separate `ICommand`/`IQuery` marker. Commands live under `Requests/{Feature}/Commands`, queries under `Requests/{Feature}/Queries`.
- Handlers live under `Handlers/{Feature}/Commands|Queries`, implement `IRequestHandler<TRequest,TResponse>`, and use primary constructors.
- Controllers are thin: they call `BaseController.Send(request)` and `HandleResult(response)`. Business rules belong in the handler/domain, not the controller.
- MediatR handlers and FluentValidation validators are discovered by assembly scan in [`ApplicationServicesRegistration.cs`](../src/Application/Store.Application/ApplicationServicesRegistration.cs).
- Pipeline order is `LoggingBehavior` → `ValidationBehavior` → `CacheInvalidationBehavior` → handler.
- Validation runs all validators and throws `ValidationException`; [`ExceptionHandlingMiddleware.cs`](../src/Presentation/Store.WebApi/Middlewares/ExceptionHandlingMiddleware.cs) converts that into HTTP 400 with an error list. Any other unhandled exception becomes a generic HTTP 500.
- There is no AutoMapper profile convention to imitate for new booking features: most booking/payment DTO mapping is explicit (`DTO.From(...)` or record construction). AutoMapper is registered and used by some older profile/service/schedule code.

### 2.3 Result pattern and HTTP mapping

[`BaseController.cs`](../src/Presentation/Store.WebApi/Controllers/BaseController.cs) maps result status as follows:

| `ResultStatus` | HTTP |
|---|---|
| `Success` | 200 OK |
| `NotFound` | 404 |
| `ValidationError` | 400 |
| `Conflict` | 409 |
| `Unauthorized` | 401 |
| `Forbidden` | 403 |
| `Error` | 500 |

Success is always `200 OK`; create endpoints do not return 201. `ResultDTO<T>` carries `Data`, `IsSuccess`, `Status`, `Message` and optional `Errors` in [`ResultDTO.cs`](../src/Application/Store.Application/Commons/DTOs/ResultDTO/ResultDTO.cs).

### 2.4 Repository and Unit of Work

- [`IUnitOfWork`](../src/Application/Store.Application/Contracts/Commons/IUnitOfWork.cs) exposes typed repositories lazily: users, sessions, roles, permissions, provider profiles, services, schedules, exceptions, bookings, payments, platform settings, notifications, conversations and messages.
- [`UnitOfWork.SaveChangesAsync`](../src/Infrastructure/Store.Infrastructure/Persistence/UnitOfWork.cs) calls `DataBaseContext.SaveChangesAsync` and then `IOutboxProcessor.ProcessPendingAsync`. The second call is post-commit delivery, not part of the transaction.
- Repositories derive from [`GenericRepository<T>`](../src/Infrastructure/Store.Infrastructure/Persistence/Repositories/Commons/GenericRepository.cs). `Remove` is a soft delete (`IsDeleted = true`, `DeletedAt`); `Revoke` restores. Global query filters hide soft-deleted rows unless `IgnoreQueryFilters` is used.
- Repositories do not auto-save except where a repository deliberately owns a transaction (`BookingRepository`). Normal handlers must call `SaveChangesAsync`.
- Repository interfaces and implementations are auto-registered by scanning Infrastructure for interfaces whose namespace contains `.Contracts`; see [`InfrastructureServicesRegistration.cs`](../src/Infrastructure/Store.Infrastructure/InfrastructureServicesRegistration.cs). Explicit registrations cover the outbox serializer/processor, ZarinPal HTTP client, SignalR, caching and Quartz.

### 2.5 EF Core conventions

- Every domain entity derives from [`BaseEntity`](../src/Domain/Store.Domain/Entities/Commons/BaseEntity.cs): `long Id`, `byte[] RowVersion`, `CreatedAt`, `UpdatedAt`, `IsDeleted`, `DeletedAt`, domain-event collection.
- [`BaseEntityMap<T>`](../src/Infrastructure/Store.Infrastructure/Persistence/EntityMaps/Commons/BaseEntityMap.cs) configures the key, `RowVersion` as row version/concurrency token, and `!IsDeleted` query filter. New maps call `base.Configure(builder)` first.
- `DataBaseContext.OnModelCreating` applies all `IEntityTypeConfiguration` classes from the Infrastructure assembly and applies soft-delete filters to every `BaseEntity`.
- Enums are stored as integers except `Notification.Type`, which is stored as a string. API JSON uses `JsonStringEnumConverter`, so clients see enum names.
- `DateTime` business instants are `datetime2` UTC. Provider-local schedule values are `TimeOnly` (`time`) and `DateOnly` (`date`). Do not store local instants in booking columns.
- Navigation includes are explicit; there is no lazy loading.

### 2.6 Authentication and authorization

- JWT bearer is read from the **`access_token` cookie**, not the Authorization header; see [`JwtAuthenticationExtensions.cs`](../src/Presentation/Store.WebApi/Extensions/JwtAuthenticationExtensions.cs). Refresh token handling is in the authentication controller/cookie service.
- The JWT carries a `user` claim containing JSON with the user id and refresh token; [`CurrentUserService`](../src/Infrastructure/Store.Infrastructure/Services/CurrentUserService.cs) parses it.
- [`RolePolicyProvider`](../src/Presentation/Store.WebApi/Authorizations/RolePolicyProvider.cs) resolves `perm:{name}` and `role:{name}` policies dynamically.
- Permission and role handlers first require an active session marker in cache (`ActiveSessions:UserSession:{refreshToken}`), then ask `IRolePermissionCacheService` for the user's permissions/roles. A valid JWT alone is not enough for a permission policy.
- `ICurrentUserService.UserId` is the only source of caller identity. Client-supplied customer/provider ids are not accepted by booking, payment, notification or conversation handlers.

### 2.7 How a typical feature is added

1. Add/extend the domain entity and its invariant methods; raise a domain event only if a post-commit reaction is required.
2. Add the entity map and `DbSet`, then a migration.
3. Add the repository contract under `Application/Contracts` and implementation under `Infrastructure/Persistence/Repositories`; add it to `IUnitOfWork`/`UnitOfWork` if handlers need it.
4. Add request record(s), FluentValidation validator(s), handler(s), DTO(s), and controller action(s) with a permission policy.
5. If a new permission is required, add it to `RolePermissionSeeder.AllPermissionDefinitions` and to the appropriate role list; remember existing databases only receive *new* permissions, so deployment must run the seeder.
6. If the feature raises an event that must travel through the outbox, register its stable type name in `DomainEventRegistry` and add a notification handler if needed.
7. Add unit tests for pure logic and SQL integration tests for transaction/concurrency behaviour; use HTTP tests for routing/authorization/status mapping.

Do not create a second repository/UoW/result abstraction, a second event bus, or a new generic settings table without a concrete need.

---

## 3. Domain model and database relationships

### 3.1 Entity inventory

| Entity | Table (default plural) | Key / important columns | Notes |
|---|---|---|---|
| `User` | `Users` | `Id`; unique `Phone`, indexed `Guid`, `NationalCode` | A user can be a customer and also own a provider profile. Soft delete. |
| `Role`, `Permission` | `Roles`, `Permissions` | `Id`; unique names (configuration) | Join entities `UserRole`, `RolePermission`, `UserPermission`. |
| `ServiceProviderProfile` | `ServiceProviderProfiles` | unique `UserId`, unique `Slug`; `TimeZoneId`, `IsActive` | Owns one `BookingPolicy` as an owned type. One profile per user. |
| `Service` | `Services` | FK `ServiceProviderProfileId`; owned `Duration`, `PriceRange` | `IsActive`. Price is an advertised min/max range, not a final charge. Cascade from profile. |
| `WorkingSchedule` | `WorkingSchedules` | unique `ServiceProviderProfileId` | One weekly schedule per provider. |
| `WorkingTimeRange` | `WorkingTimeRanges` | FK `WorkingScheduleId`; `DayOfWeek`, owned `Range`, `IsActive` | Multiple ranges per weekday; active ranges must not overlap (domain check in handlers). |
| `ScheduleException` | `ScheduleExceptions` | unique `(ServiceProviderProfileId, Date)`; `IsClosed` | One override per local date. |
| `ScheduleExceptionRange` | `ScheduleExceptionRanges` | FK `ScheduleExceptionId`; owned `Range` | Custom hours replacing the weekly schedule for that date. |
| `Booking` | `Bookings` | FKs customer, provider profile, service; UTC start/end; status | Stores service and fee snapshots. Restrict delete on customer/provider/service. |
| `BookingHistory` | `BookingHistories` | FK `BookingId`; action, old/new status and times | Cascade from booking; changed-by user restrict. |
| `Payment` | `Payments` | FK `BookingId`; amount, currency, gateway, authority, reference, public reference, status | One row per attempt. Cascade from booking. |
| `PlatformSettings` | `PlatformSettings` | single row by convention; fee amount/currency/update time | **No database constraint enforces exactly one row.** |
| `Notification` | `Notifications` | recipient, type, title/message, reference type/id, source event id, `ReadAt` | Unique `(SourceEventId, RecipientUserId)`. No FK to recipient. |
| `OutboxMessage` | `OutboxMessages` | unique `EventId`; type, JSON payload, attempts, locks, errors, dead-letter | Infrastructure class, not `BaseEntity`; no soft delete. |
| `Conversation` | `Conversations` | unique `(CustomerUserId, ProviderUserId)` | Direct customer/provider conversation only. |
| `ConversationParticipant` | `ConversationParticipants` | unique `(ConversationId, UserId)`; `LastReadAt` | Carries each side's read marker. |
| `Message` | `Messages` | FK `ConversationId`, sender user, content | Text ≤ 2000 chars; at least text or attachment required. |
| `MessageAttachment` | `MessageAttachments` | FK `MessageId`; unique `StorageKey`, original name, content type, size | Metadata only; bytes live in `IFileStorage`. |

### 3.2 Relationships

```mermaid
erDiagram
    USER ||--o| SERVICE_PROVIDER_PROFILE : owns
    USER ||--o{ BOOKING : books_as_customer
    SERVICE_PROVIDER_PROFILE ||--o{ SERVICE : offers
    SERVICE_PROVIDER_PROFILE ||--o| WORKING_SCHEDULE : has
    WORKING_SCHEDULE ||--o{ WORKING_TIME_RANGE : contains
    SERVICE_PROVIDER_PROFILE ||--o{ SCHEDULE_EXCEPTION : overrides
    SCHEDULE_EXCEPTION ||--o{ SCHEDULE_EXCEPTION_RANGE : contains
    BOOKING ||--o{ BOOKING_HISTORY : records
    BOOKING ||--o{ PAYMENT : attempts
    USER ||--o{ CONVERSATION : customer_or_provider
    CONVERSATION ||--o{ CONVERSATION_PARTICIPANT : includes
    CONVERSATION ||--o{ MESSAGE : contains
    MESSAGE ||--o{ MESSAGE_ATTACHMENT : has
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ USER_ROLE : assigned
    ROLE ||--o{ USER_ROLE : grants
    ROLE ||--o{ ROLE_PERMISSION : contains
    PERMISSION ||--o{ ROLE_PERMISSION : assigned
    USER ||--o{ USER_PERMISSION : direct
    PERMISSION ||--o{ USER_PERMISSION : grants
```

`Notification` and `OutboxMessage` intentionally have no EF navigation to booking/message; they use a type/id pair or an event id so delivery does not depend on the aggregate graph.

### 3.3 Value objects and invariants

- `TimeRange(start, end)`: start must be earlier than end; overlap is `start < other.end && end > other.start`. Pure wall-clock, no time zone conversion.
- `ServiceDuration(minutes)`: must be > 0.
- `PriceRange(min, max)`: non-negative and `max >= min`.
- `BookingPolicy`: owned by provider; defaults are slot interval 30, notice 60, horizon 60 days, cancellation cutoff 120, rescheduling cutoff 120, provider confirmation `false`. Constructor validates positive intervals/horizon and non-negative notices/cutoffs.
- `Booking.Create` only accepts `Pending`, `Confirmed` or `AwaitingPayment`; `AwaitingPayment` requires a hold expiry and end must be after start. It snapshots service name, duration, min/max price, currency, platform fee and fee currency.
- `Payment.Create` requires a positive amount, currency and gateway; expiry is UTC; `PublicReference` is a 32-character GUID ("N").
- `Conversation.Create` rejects equal users and creates exactly two participant rows whose read marker starts at creation time.
- `Message.Create` trims content; empty message with no attachment or content > 2000 is rejected.
- `Notification.Create` requires recipient, title, message and non-empty source event id.

### 3.4 Soft delete and historical records

All `BaseEntity` types use the global soft-delete filter. `GenericRepository.Remove` only marks deleted. Booking, history and payment rows are historical: booking FKs to customer/provider/service use `DeleteBehavior.Restrict`, and service edits do not rewrite existing booking snapshots. Do not "clean up" booking rows to make a test pass.

### 3.5 Important indexes and constraints

| Constraint/index | Purpose |
|---|---|
| `Users.Phone` unique; `Users.Guid` indexed | Identity lookup/uniqueness. |
| `ServiceProviderProfiles.Slug` unique; `UserId` unique | Public slug and one profile per user. |
| `Services (ServiceProviderProfileId, IsActive)`; `Name` | Provider service listing. |
| `WorkingSchedules.ServiceProviderProfileId` unique | One schedule per provider. |
| `WorkingTimeRanges (WorkingScheduleId, DayOfWeek, IsActive)` | Weekly range lookup. |
| `ScheduleExceptions (ServiceProviderProfileId, Date)` unique | One exception per local date. |
| `Bookings (ServiceProviderProfileId, StartAtUtc)` | Overlap/range queries and serializable range locks. |
| `Bookings (CustomerUserId, StartAtUtc)` | Customer list. |
| `BookingHistories (BookingId, CreatedAt)` | Ordered history. |
| `Payments.Authority`, `ReferenceId`, `PublicReference` unique **filtered where not null** | Gateway/attempt lookup. |
| `Payments (Status, ExpiresAt)` | Hold expiry sweep. |
| `Notifications (SourceEventId, RecipientUserId)` unique | Outbox replay idempotency. |
| `Notifications (RecipientUserId, CreatedAt)` and `(RecipientUserId, ReadAt)` | List and unread queries. |
| `OutboxMessages.EventId` unique; `(ProcessedAtUtc, NextAttemptAtUtc)` filtered | Event uniqueness and worker claim. |
| `Conversations (CustomerUserId, ProviderUserId)` unique | One direct conversation per pair. |
| `ConversationParticipants (ConversationId, UserId)` unique | One participant row per side. |
| `Messages (ConversationId, CreatedAt)` | Chronological paging/last message. |
| `MessageAttachments.StorageKey` unique | One storage object per row. |

**No database exclusion constraint exists for booking time ranges.** The no-overlap guarantee is implemented in `BookingRepository`, not by a unique index. Any new write path must use that repository.

---

## 4. Booking business logic

### 4.1 Statuses and transitions

```mermaid
stateDiagram-v2
    [*] --> AwaitingPayment: create + hold
    AwaitingPayment --> Pending: verified payment, provider requires confirmation
    AwaitingPayment --> Confirmed: verified payment, auto-confirm
    AwaitingPayment --> Cancelled: payment failed / expired / direct cancel
    Pending --> Confirmed: provider confirms
    Pending --> Cancelled: customer or provider cancels
    Confirmed --> Completed: provider completes
    Confirmed --> NoShow: provider marks no-show
    Confirmed --> Cancelled: customer or provider cancels
    Confirmed --> Confirmed: reschedule (time changes, status stays)
    Pending --> Pending: reschedule (time changes, status stays)
    Completed --> [*]
    Cancelled --> [*]
    NoShow --> [*]
```

| Status | Occupies provider schedule? | Meaning |
|---|---|---|
| `Pending` | Yes | Paid; waiting for provider confirmation. |
| `Confirmed` | Yes | Appointment is committed. |
| `AwaitingPayment` | Yes **only while `PaymentHoldExpiresAtUtc > UtcNow`** | Temporary reservation during platform-fee payment. Repository queries apply the time condition. |
| `Cancelled` | No | Terminal; releases the slot. |
| `Completed` | No | Terminal. |
| `NoShow` | No | Terminal. |

`BookingStatusExtensions.OccupiesSchedule` includes `AwaitingPayment`; the repository supplies the expiry test. Do not treat an expired hold as occupying.

### 4.2 Creation

`CreateBookingHandler` ([source](../src/Application/Store.Application/Handlers/Bookings/Commands/CreateBookingHandler.cs)):

1. Resolves the authenticated customer; rejects missing/disabled users.
2. Resolves the active provider by slug and the active service, requiring the service to belong to that provider.
3. Requires the singleton platform fee to exist, be positive and be payable through ZarinPal.
4. Resolves the provider time zone; invalid zones are an error, never a UTC fallback.
5. Rejects past dates and dates outside `MaximumAdvanceBookingDays` (provider local today).
6. Converts the requested provider-local `Date` + `StartTime` to UTC; an invalid DST-gap time is rejected.
7. Loads the working schedule, the date exception and occupying bookings, then runs the **same** `ProviderAvailabilityCalculator` used by the public availability endpoint.
8. Requires the requested UTC start to exactly match a calculated slot; duration/end come from the persisted service.
9. Creates an `AwaitingPayment` booking with a hold expiry (`Payment:HoldMinutes`, minimum 1) and snapshots the current platform fee.
10. Creates a `Payment` attempt for that snapshot and calls `BookingPaymentService.StartAsync`.

The client never supplies end time, duration, price, platform fee or initial status.

`BookingCreatedEvent` is raised while the booking is `AwaitingPayment`. It intentionally creates **no** notification; it is not proof of a successful booking.

### 4.3 Payment finalization

`Booking.MarkPaid(requiresProviderConfirmation, ...)` only accepts `AwaitingPayment`, clears the hold, sets `Pending` or `Confirmed`, appends a `PaymentReceived` history row and raises `BookingPaymentReceivedEvent`. The callback handler obtains `RequiresProviderConfirmation` from the provider's current policy.

### 4.4 Provider confirmation

`ConfirmBookingHandler` requires the caller to be the owning provider and the status to be `Pending`. It calls `Booking.Confirm`, which appends history and raises `BookingConfirmedEvent`. An unpaid `AwaitingPayment` booking cannot be confirmed; the API returns conflict (covered by `UnpaidBooking_CannotBeConfirmedByTheProvider`).

### 4.5 Cancellation

`CancelBookingHandler`:

- Requires caller to be either the customer or owning provider.
- Rejects terminal bookings.
- Applies the provider's `CancellationCutoffMinutes` only to the customer; the provider may always cancel.
- Calls `Booking.Cancel`, appends history and raises `BookingCancelledEvent`. Cancelling a `Pending`/`Confirmed` booking releases the slot because those statuses no longer occupy.

Edge behaviour: because `AwaitingPayment` is non-terminal, the generic cancel endpoint can cancel it. This sets `Cancelled` and raises `BookingCancelledEvent`, but does not close the open payment attempt or explicitly clear the hold column. The expiry job later marks the open payment `Expired`; a late verified callback is handled through reconciliation because the booking is no longer `AwaitingPayment`.

### 4.6 Rescheduling

`RescheduleBookingHandler`:

- Requires customer or provider ownership and a non-terminal booking.
- Applies the provider's `ReschedulingCutoffMinutes` regardless of which party initiates.
- Rejects past/out-of-horizon dates and nonexistent local times.
- Uses the booking's **duration snapshot**, excludes the current booking from occupancy, and reruns the shared calculator.
- Calls `Booking.Reschedule`, which requires the new start to differ, requires end−start to equal the original duration, and records previous/new times plus `BookingRescheduledEvent`.
- Commits through `BookingRepository.TryUpdateIfAvailableAsync`, which re-checks overlap under the provider lock.

Rescheduling is allowed for any non-terminal status, including `AwaitingPayment` and `Pending`; the status does not change. This is current behaviour, not an explicit policy exception.

### 4.7 Completion and no-show

- `CompleteBookingHandler`: provider only, `Confirmed` → `Completed`, history + `BookingCompletedEvent`.
- `MarkBookingAsNoShowHandler`: provider only, `Confirmed` → `NoShow`, history + `BookingMarkedAsNoShowEvent`.
- There is no automatic job that completes or marks no-shows after the appointment time.

### 4.8 History

Every lifecycle method appends `BookingHistory` in the same unit of work. Actions are `Created`, `Confirmed`, `Cancelled`, `Rescheduled`, `Completed`, `NoShow`, `PaymentPending`, `PaymentReceived`, `PaymentFailed`, `PaymentExpired`. The history query resolves access through `BookingAccessService` and returns rows ordered by `CreatedAt` then `Id`. History cannot be edited or deleted through the API.

### 4.9 Domain events by operation

| Operation | Event |
|---|---|
| Create | `BookingCreatedEvent` |
| Payment verified (`Booking.MarkPaid`) | `BookingPaymentReceivedEvent`; payment attempt also raises `PaymentSucceededEvent` |
| Payment rejected/failed attempt | `PaymentFailedEvent` |
| Hold released / payment failed or expired | `BookingPaymentHoldReleasedEvent` |
| Provider confirms | `BookingConfirmedEvent` |
| Cancel | `BookingCancelledEvent` |
| Reschedule | `BookingRescheduledEvent` |
| Complete | `BookingCompletedEvent` |
| No-show | `BookingMarkedAsNoShowEvent` |
| Verified payment cannot be applied | `PaymentRequiresReconciliationEvent` |
| Message sent | `MessageSentEvent` |

`PaymentSucceededEvent`, `PaymentFailedEvent` and `PaymentRequiresReconciliationEvent` currently have **no notification handlers**; only the booking payment-received event drives booking notifications.

---

## 5. Availability, schedules, time zones and DST

### 5.1 Data model for availability

- One `WorkingSchedule` per provider; many `WorkingTimeRange` rows per weekday (split shifts).
- Times are provider-local wall-clock values; no UTC conversion is stored for the weekly schedule.
- One `ScheduleException` per provider/date. `IsClosed = true` closes the date. `IsClosed = false` means its `ScheduleExceptionRange`s **fully replace** the weekly ranges for that date.
- Provider time zone is `ServiceProviderProfile.TimeZoneId`; provider profiles validate it on create/update. `ProviderClock.TryResolveTimeZone` is the only resolver used by booking/availability.

### 5.2 Slot calculation

[`ProviderAvailabilityCalculator.Calculate`](../src/Application/Store.Application/Commons/Availability/ProviderAvailabilityCalculator.cs) is a pure function of `AvailabilityInput`:

1. If an exception exists: closed → no ranges; open → use only its custom ranges. Otherwise use active weekly ranges matching the requested local weekday.
2. Merge overlapping ranges. A slot must fit entirely inside one merged range.
3. Move the cursor in `SlotIntervalMinutes` steps; do not create a slot if start + service duration exceeds the range end.
4. Convert each local start to UTC. If the local time is invalid (spring-forward gap), skip the slot.
5. Skip starts earlier than `UtcNow + MinimumNoticeMinutes`.
6. Compute `EndUtc = StartUtc + service duration`. **Never independently convert a local end time.**
7. Drop slots overlapping an occupying booking (`StartAtUtc < end && EndAtUtc > start`) after filtering by status.
8. Derive local start/end and UTC offsets **back from the UTC instants** for the response.
9. Sort by `StartUtc`.

Availability loads occupying bookings through `BookingWindow.ForLocalDate(date)`, which widens the UTC query window by one day on each side and then filters exactly in the calculator. This avoids needing time-zone math in SQL and covers every offset/DST boundary.

### 5.3 ProviderClock DST rules

[`ProviderClock.cs`](../src/Application/Store.Application/Commons/Time/ProviderClock.cs):

| Case | Behaviour |
|---|---|
| Normal local time | `TimeZoneInfo.ConvertTimeToUtc`. |
| Spring-forward nonexistent local time | `TryResolveUtc` returns `false`; availability skips the slot and booking/reschedule reject it. |
| Fall-back ambiguous local time | Uses the **larger offset**, i.e. the earlier UTC instant. The repeated local hour is offered exactly once. |
| Invalid/unknown time zone id | `TryResolveTimeZone` returns false. Availability, booking, reschedule and notifications do not silently use server UTC. Booking/availability return an error or an explicit labelled UTC rendering in notification text. |
| Local day start | Tries 00:00–03:00 because some zones transition at midnight. |

The end instant is always `StartUtc.Add(duration)`, so elapsed service time stays correct across a fall-back transition even when the local clock shows a repeated hour. Local `EndTime` is derived from that UTC end, which can make the local end appear earlier/equal on a wall clock in a DST transition; the accompanying UTC offsets disambiguate it.

### 5.4 Why availability is recalculated

The public availability endpoint is only a preview. Between viewing and booking, another customer can take the slot, the provider can close a date, or a hold can expire. Therefore:

- Creation reloads schedule, exception and occupancy and recalculates slots, then requires the requested UTC start to be present.
- Rescheduling does the same, excluding the booking itself.
- The final overlap check happens inside the repository lock; calculator validation alone is not the concurrency guarantee.

### 5.5 Policy effects

| Policy field | Effect |
|---|---|
| `SlotIntervalMinutes` | Start-time grid. |
| `MinimumNoticeMinutes` | Earliest offered/acceptable start. |
| `MaximumAdvanceBookingDays` | Inclusive horizon from provider-local today. |
| `CancellationCutoffMinutes` | Customer cancellation deadline; provider bypasses. |
| `ReschedulingCutoffMinutes` | Reschedule deadline for both parties. |
| `RequiresProviderConfirmation` | After verified payment: `Pending` vs `Confirmed`. |

Scheduling mutations that shrink availability (disable/update an active range, set/close an exception) consult `IProviderBookingConflictChecker`; if any occupying booking falls on an affected provider-local date, the change is rejected. There is no automatic rescheduling or cancellation of existing bookings.

---

## 6. Double-booking prevention and concurrency

### 6.1 Layers of protection

| Layer | What it does |
|---|---|
| Availability calculation | Hides occupied/overlapping slots. UX only; not a concurrency guarantee. |
| Application pre-check | Creation/reschedule only accept an exact calculated slot. Also not enough under races. |
| `SERIALIZABLE` transaction | Prevents phantoms/range changes during the re-check and insert/update. |
| `sp_getapplock` per provider | Serializes reservation/update work for the same provider. Second request waits, then re-reads after the first commit. |
| Overlap re-check inside lock | Final decision; rejects if any occupying row overlaps. |
| `RowVersion` optimistic concurrency | Protects normal booking/lifecycle updates; repository update also returns false on concurrency failure. |
| Unique filtered payment indexes | Prevent duplicate authority/reference/public reference. |

### 6.2 Repository transaction

[`BookingRepository.InsertWithReservationAsync`](../src/Infrastructure/Store.Infrastructure/Persistence/Repositories/Bookings/BookingRepository.cs):

1. `BeginTransactionAsync(IsolationLevel.Serializable)`.
2. `EXEC sp_getapplock @Resource = 'bookings:provider:{profileId}', @LockMode='Exclusive', @LockOwner='Transaction', @LockTimeout=10000`.
3. Query for any overlapping occupying booking (excluding the same id on update).
4. If overlap: return false (transaction disposed/rolled back).
5. Add booking and optional payment; `SaveChangesAsync` (the context detects the caller-owned transaction and writes outbox rows in it).
6. Commit.
7. Run `IOutboxProcessor.ProcessPendingAsync` **after commit**.

`TryUpdateIfAvailableAsync` uses the same transaction/lock/re-check then saves the tracked booking, catches `DbUpdateConcurrencyException` and lock conflicts, commits, and processes the outbox.

The lock is transaction-owned, so commit/rollback releases it. Lock conflicts recognized are SQL errors 1205 (deadlock) and 3960 (snapshot update conflict); a `sp_getapplock` timeout is currently **not inspected via its return code**. The `SERIALIZABLE` transaction remains the backstop, but this is a known implementation limitation, not a reason to remove the lock.

### 6.3 Why `AnyAsync` alone is insufficient

Two requests can both execute an `AnyAsync` overlap query, both see no rows, and both insert before either commit. Without a shared serialization point both succeed. The application lock forces the second transaction to wait and re-run the overlap query after the first commit; `SERIALIZABLE` keeps the read stable against writers that do not take the same lock.

### 6.4 Which operations take the provider lock

| Operation | Provider lock / serializable? | Reason |
|---|---|---|
| Create booking + payment attempt | Yes | Must atomically reserve slot and insert attempt. |
| Reschedule / verified payment finalization | Yes | New/changed interval must be revalidated against occupants. |
| Confirm / complete / no-show / ordinary cancel | No | Status transition only; `RowVersion` is sufficient. |
| Hold expiry | No | It only releases a slot; overlap queries already ignore expired holds. |
| Provider schedule/service edits | No shared lock | Conflict checker rejects changes that would strand existing bookings, but a concurrent creation can still race with a schedule reduction. |

### 6.5 Holds and expiry

- `Payment:HoldMinutes` (default 15, minimum 1 at creation) sets `Booking.PaymentHoldExpiresAtUtc` and `Payment.ExpiresAt`.
- `ExpirePaymentHoldsJob` runs every minute and processes up to 100 open attempts whose `ExpiresAt <= UtcNow`: `Payment.MarkExpired`, and if the booking is still `AwaitingPayment`, `ReleasePaymentHold` → `Cancelled`.
- Even if the job is delayed, `GetOccupyingBetweenAsync` ignores `AwaitingPayment` rows whose hold has elapsed, so the slot becomes bookable immediately in real time. The job keeps stored state and provider lists accurate.

### 6.6 Regression tests

[`BookingConcurrencyTests.cs`](../tests/Store.Infrastructure.IntegrationTests/Bookings/BookingConcurrencyTests.cs) is SQL Server-only and asserts:

- concurrent overlapping bookings store exactly one;
- non-overlapping/adjacent bookings both store;
- partial/containing/identical overlaps are rejected;
- `Pending` and `Confirmed` block availability;
- `Cancelled`, `Completed`, `NoShow` release it;
- concurrent reschedules to the same target produce exactly one winner.

[`PaymentFlowIntegrationTests.cs`](../tests/Store.Infrastructure.IntegrationTests/Payments/PaymentFlowIntegrationTests.cs) adds two customers racing for the same slot during payment (one success, one conflict) and concurrent callbacks finalizing at most once.

---

## 7. Platform fee and ZarinPal payments

### 7.1 Financial model

| Item | Who sets it | Who receives it | Stored where | ZarinPal? |
|---|---|---|---|---|
| Platform booking fee | Admin/super-admin via `/api/v1/admin/platform-booking-fee` | Platform | Singleton `PlatformSettings`, then snapshotted on `Booking` and `Payment` | **Yes** |
| Service final price | Business rule is not implemented; only advertised `MinPrice`/`MaxPrice` exist | Service provider directly | `Service.PriceRange`; booking snapshots min/max | **No** |
| Refund | No implementation | — | — | No |

Changing the admin fee affects **new** bookings/attempts only. `PaymentFlowIntegrationTests.AdminFeeChange_DoesNotRewriteExistingBookingOrAttempt` proves an existing booking and its attempt retain the old snapshot while a new booking uses the new fee.

### 7.2 PlatformSettings

- `PlatformSettings` is intended to be one row; `PlatformSettingsSeeder` creates `(1000, "IRR")` only when the table is empty.
- Update rejects amount ≤ 0, unsupported currency, fractional units or amounts below ZarinPal's minimum. Persisted amount is rounded to two decimals by the domain.
- Update uses `BookingCommandSupport.TrySaveAsync`; a concurrent modification is reported as `Conflict`.
- There is no per-provider fee and no database unique constraint on the singleton row.

### 7.3 Payment attempt lifecycle

```mermaid
stateDiagram-v2
    [*] --> Pending: Payment.Create
    Pending --> Initiated: gateway returns authority
    Pending --> Failed: gateway request fails
    Initiated --> Paid: server-to-server verification succeeds
    Initiated --> Failed: verification rejected / callback not OK
    Initiated --> Expired: hold expiry job
    Initiated --> RequiresReconciliation: verified but slot/booking cannot accept it
    Paid --> [*]
    Failed --> [*]
    Expired --> [*]
    RequiresReconciliation --> [*]
```

`PaymentStatus.IsOpen` is `Pending` or `Initiated`; these are the only statuses the expiry sweep and retry logic treat as unresolved. `Payment.MarkCancelled` exists but is not called anywhere in the current application.

### 7.4 Starting a payment

[`BookingPaymentService.StartAsync`](../src/Application/Store.Application/Commons/Payments/BookingPaymentService.cs):

- New booking: `TryReserveWithPaymentAsync` inserts booking + payment under the provider lock. If the slot was just taken, returns `Conflict` with a refresh message.
- Retry: adds/saves the new attempt **before** the external call, leaving the existing booking hold intact.
- Converts the persisted amount to a whole gateway amount and explicit currency. ZarinPal minimum is 100 IRT or 1000 IRR.
- Calls the gateway **outside any DB transaction**, using the persisted amount/currency, description and configured callback URL.
- Transport exceptions/timeouts become a failed request result. A failed request marks the attempt `Failed` but deliberately keeps the booking hold, allowing retry until expiry.
- Only a successful authority response calls `Payment.Initiate(authority, UtcNow)` and saves. The response contains the gateway redirect and public reference.

There is a small crash window after the gateway accepted the request but before the authority is saved; the attempt has no authority to verify. The hold eventually expires. There is no recovery job for that window.

### 7.5 Callback and verification

```mermaid
sequenceDiagram
    autonumber
    participant B as Customer browser
    participant Z as ZarinPal
    participant API as Callback endpoint
    participant H as HandleZarinPalCallbackHandler
    participant DB as SQL Server
    participant ZV as ZarinPal verify API
    participant R as Configured result page

    B->>Z: Pay platform fee
    Z-->>B: Redirect with authority + status
    B->>API: GET /payments/zarinpal/callback?authority&status
    API->>H: Handle(request)
    H->>DB: Find attempt by authority (with booking)
    alt already Paid / RequiresReconciliation
        H-->>API: Idempotent success
    else status is not OK
        H->>DB: Mark attempt Failed, release booking hold, outbox
        H-->>API: success (not paid)
    else status OK
        H->>DB: Read persisted amount/currency
        H->>ZV: Verify(amount, currency, authority)
        alt communication failure
            H-->>API: pending, attempt stays open
        else rejected
            H->>DB: Mark Failed, release hold
        else verified / already verified
            H->>DB: Mark Paid; mark booking Paid under provider lock
            alt slot no longer available
                H->>DB: payment RequiresReconciliation, release hold
            else success
                H->>DB: booking Pending/Confirmed, history/outbox
            end
        end
    end
    API->>R: 302 with opaque reference (or error=invalid)
```

Key rules:

- The callback query string is **untrusted**. `authority` only identifies the persisted attempt; `status` only decides whether verification is attempted. Neither proves payment.
- Verification always uses the persisted attempt amount, currency and authority. A client-supplied amount is never accepted.
- ZarinPal code 100 and 101 (`AlreadyVerified`) both confirm the attempt. A rejected code closes the attempt and releases the active hold.
- Communication failure/timeout leaves the attempt open and does not mark it paid or failed. The result page must poll the persisted status; status lookup does not re-call ZarinPal.
- Duplicate callbacks are idempotent: a paid attempt returns success without re-finalizing. Concurrent callbacks are resolved by the booking repository lock and return an already-paid result; only one `PaymentReceived` history row is written.
- If verification succeeds after the booking stopped holding the slot, the attempt is marked `RequiresReconciliation` and the booking is not finalized. It never creates an overlapping booking.
- If the repository update loses the race but a stored paid attempt is found, the duplicate is treated as already verified; otherwise reconciliation is set and the hold released.

### 7.6 Public reference and redirect safety

- Every attempt gets a random `PublicReference`; this is the only payment value placed on the browser result URL.
- `PaymentSettings.TryBuildResultUrl` requires an absolute `http`/`https` configured result URL, rejects user-info, removes fragments, preserves an existing query string, and URL-encodes only `reference` and optional `error`.
- The callback never reads `redirect`, `returnUrl` or any client destination. API tests assert supplied evil destinations are ignored.
- A misconfigured result page returns HTTP 500 rather than exposing a JSON "payment result" that could be mistaken for success.
- Unknown authority also redirects to the result page with `error=invalid` (not a JSON 404), because the controller redirects after a failed handler.

### 7.7 Retry, expiry and late payment

- `RetryBookingPaymentHandler` is customer-only; booking must still be `AwaitingPayment` with a future hold; the latest attempt must not be `Paid` or `RequiresReconciliation`.
- A retry creates a **new** `Payment` with the booking's fee snapshot and the same hold expiry. Older attempts remain for audit.
- Expired attempt + booking hold → both closed; slot becomes bookable (`ExpiredHold_ReleasesTheSlotAndCannotBePaid`).
- A late verified payment for a released/cancelled booking → `RequiresReconciliation`; the slot is not double-booked (`LateVerifiedPayment_IsReconciledInsteadOfDoubleBooking`).
- There is no automated re-verification of open attempts and no admin reconciliation/refund workflow.

### 7.8 ZarinPal transport

[`ZarinPalGateway.cs`](../src/Infrastructure/Store.Infrastructure/Services/Payments/ZarinPalGateway.cs) calls REST API v4:

- `POST {BaseUrl}/pg/v4/payment/request.json`
- `POST {BaseUrl}/pg/v4/payment/verify.json`
- payment page `{BaseUrl}/pg/StartPay/{authority}`

It sends merchant id, amount, currency, description, callback and optional mobile/email. It never handles card data and does not log credentials or full bodies. A missing merchant id returns a failure/communication result rather than throwing.

All automated payment tests use [`FakeZarinPalGateway`](../tests/Store.Infrastructure.IntegrationTests/Payments/FakeZarinPalGateway.cs). The real HTTP transport, real sandbox merchant flow, callback reachability and production credentials are **not** exercised by the test suite.

---

## 8. Domain events and the transactional outbox

### 8.1 Event shape and registry

`BaseDomainEvent` implements MediatR `INotification`, has a stable `EventId` (`Guid.NewGuid()`) and `OccurredOn` UTC. [`DomainEventRegistry`](../src/Infrastructure/Store.Infrastructure/Services/DomainEvents/DomainEventRegistry.cs) is an explicit allowlist:

`booking.created`, `booking.payment-received`, `booking.payment-hold-released`, `booking.confirmed`, `booking.cancelled`, `booking.rescheduled`, `booking.completed`, `booking.no-show`, `payment.succeeded`, `payment.failed`, `payment.requires-reconciliation`, `message.sent`.

The database stores the registry **name**, not a CLR type name. Deserialization rejects anything not registered. [`DomainEventSerializer`](../src/Infrastructure/Store.Infrastructure/Services/DomainEvents/DomainEventSerializer.cs) uses System.Text.Json camelCase, non-indented.

### 8.2 Atomic persistence

`DataBaseContext.SaveChangesAsync` ([source](../src/Infrastructure/Store.Infrastructure/Persistence/Contexts/DataBaseContext.cs)):

1. Collects tracked `BaseEntity` instances with pending events. If none, performs a normal save.
2. If no transaction exists, begins one for the two saves; if a caller (the booking repository) already owns one, reuses it.
3. Saves business changes first (database-generated ids become available).
4. Assigns the new booking id to `BookingCreatedEvent` and the new message id to `MessageSentEvent` where they were zero.
5. Serializes each event, skips duplicate event ids already tracked, and adds `OutboxMessage` rows.
6. Saves the outbox rows in the same transaction.
7. Commits only if the context owns the transaction.
8. Clears the entity events only after the outbox write/commit. With a caller-owned transaction, clearing happens after the outbox save but before the caller's commit; the repository commits immediately afterwards, and a failed commit rolls back both business rows and outbox rows.

No event is dispatched inside the transaction. If serialization finds an unregistered event, it throws and the save/transaction fails, which is intentional.

### 8.3 Delivery sequence

```mermaid
sequenceDiagram
    autonumber
    participant H as Booking/message handler
    participant U as UnitOfWork
    participant C as DataBaseContext
    participant DB as SQL Server
    participant O as OutboxProcessor
    participant M as MediatR handlers
    participant N as Notifications table

    H->>U: SaveChangesAsync
    U->>C: SaveChangesAsync
    C->>DB: save business rows
    C->>DB: insert OutboxMessages (same transaction)
    C->>DB: commit (when context owns it)
    C-->>U: saved
    U->>O: ProcessPendingAsync (post-commit)
    O->>DB: atomic claim (UPDLOCK, READPAST)
    O->>M: Publish(deserialized event)
    M->>N: Add notifications to same scoped context
    O->>DB: save notifications + processed marker together
    O-->>U: processed count
```

`BookingRepository` also calls the outbox processor after committing its own reservation/update transaction. Thus events are delivered immediately after commit when possible, and Quartz is the safety net after a crash or failure.

### 8.4 Worker claim, retry and dead letter

[`OutboxProcessor`](../src/Infrastructure/Store.Infrastructure/Services/DomainEvents/OutboxProcessor.cs):

- Batch limit 100 per run.
- Claim SQL selects one due, unprocessed, non-dead-lettered row with `UPDLOCK, READPAST`, then atomically increments `Attempts` and sets `LockedUntilUtc = now + 2 minutes`. Two workers cannot claim the same row.
- A message older than its lock can be reclaimed.
- Handler failure is caught, the change tracker is cleared (discarding unsaved notifications), and the row is marked with `LastError`, a backoff `NextAttemptAtUtc` (2^attempt seconds, capped at 300), and `LockedUntilUtc = null`.
- On the 10th failed attempt it sets `DeadLetteredAtUtc`; dead-lettered rows are excluded from future claims. There is no automatic replay or admin endpoint.
- A unique violation (SQL 2601/2627) is treated as delivered **only if every notification the handlers attempted to add already exists** for the same `(SourceEventId, RecipientUserId)`. Otherwise it is recorded as a failure, so an impossible batch is not silently acknowledged.
- A failure to record the failure is logged; the claim lock expires and a later run retries.
- Requested cancellation is rethrown. This can happen after the business transaction committed; callers must not assume "cancelled" means "not persisted".

### 8.5 Idempotency

- `OutboxMessages.EventId` is unique; the same domain event cannot be inserted twice.
- `Notifications (SourceEventId, RecipientUserId)` is unique; replay of an event cannot create a duplicate notification for a recipient.
- The processor marks a message processed in the same `SaveChanges` as the notification rows. If a notification insert fails, neither the notification nor the processed marker commits.
- Re-delivering an already processed message is a no-op because the processor checks `ProcessedAtUtc`; duplicate claims are prevented by the SQL claim.

### 8.6 Quartz jobs

[`QuartzExtensions.cs`](../src/Infrastructure/Store.Infrastructure/DIExtentions/QuartzExtensions.cs) uses an **in-memory** Quartz store and a hosted service:

| Job | Interval | Purpose |
|---|---|---|
| `ProcessOutboxJob` | 10 seconds | Drains pending outbox messages, including messages left by a restart. `[DisallowConcurrentExecution]`. |
| `ExpirePaymentHoldsJob` | 1 minute | Releases expired payment holds. |
| `SendPromotionalEmailsJob` | 2 minutes | Existing unrelated marketing job; sends a fixed promotional email to the latest user batch. Not booking notification delivery. |

The scheduler is not clustered. Multiple API instances can each run schedules; outbox claiming is cross-instance safe, while the expiry job is retry-safe but not globally coordinated. The jobs must run somewhere in production, or pending events/holds are only handled when another unit-of-work save triggers immediate delivery.

### 8.7 Legacy dispatcher

`IDomainEventDispatcher` and `DomainEventDispatcher` still exist and have unit tests, but production `SaveChanges` no longer uses them. Do not reintroduce direct post-save `DispatchAsync` calls: that would bypass the outbox atomicity. The dispatcher is retained as legacy/test infrastructure only.

---

## 9. Notification system

### 9.1 Model and ownership

- `Notification` is a persistent in-app row for one recipient. It stores `Type`, `Title`, `Message`, optional `ReferenceType`/`ReferenceId`, `SourceEventId`, and `ReadAt`.
- Read state is derived from `ReadAt`; there is no separate `IsRead` column.
- The notification has no EF relationship to the recipient or the referenced business object. Ownership is enforced by querying `RecipientUserId` from `ICurrentUserService` on every handler.
- `NotificationType` is persisted as a string and exposed as a string. Current values: `BookingPaidAwaitingConfirmation`, `BookingPaidConfirmed`, `BookingConfirmed`, `BookingCancelled`, `BookingRescheduled`, `BookingCompleted`, `NewMessageReceived`.
- `(SourceEventId, RecipientUserId)` is unique. This is the replay idempotency key.

### 9.2 Event-to-notification mapping

[`BookingNotificationFactory.cs`](../src/Application/Store.Application/Commons/Notifications/BookingNotificationFactory.cs) and [`MessageNotificationFactory.cs`](../src/Application/Store.Application/Commons/Notifications/MessageNotificationFactory.cs) own recipient selection.

| Event | Recipient | Type | Notes |
|---|---|---|---|
| `BookingPaymentReceivedEvent` while booking is `Pending` | Provider | `BookingPaidAwaitingConfirmation` | The unpaid `BookingCreatedEvent` never notifies. |
| `BookingPaymentReceivedEvent` while booking is `Confirmed` | Provider + customer | `BookingPaidConfirmed` / `BookingConfirmed` | If one user is both sides, only one row is kept (provider-facing row wins deterministically). |
| `BookingPaymentReceivedEvent` for any other status | None | — | A reconciled late payment must not announce success. |
| `BookingConfirmedEvent` | Customer | `BookingConfirmed` | Provider-initiated confirmation. |
| `BookingCancelledEvent` | The party that did not make the change | `BookingCancelled` | System/no actor or an unrelated actor (for example admin) notifies both distinct parties. |
| `BookingRescheduledEvent` | The party that did not make the change | `BookingRescheduled` | Includes previous and new local time. |
| `BookingCompletedEvent` | Customer | `BookingCompleted` | |
| `BookingMarkedAsNoShowEvent` | None | — | No business policy has been defined for a no-show notification. |
| `BookingPaymentHoldReleasedEvent` | None | — | Expired/failed unpaid holds must never look like a successful booking. |
| `PaymentSucceededEvent`, `PaymentFailedEvent`, `PaymentRequiresReconciliationEvent` | None | — | No handlers; booking payment notifications are driven by the booking event. |
| `MessageSentEvent` | Other participant | `NewMessageReceived` | Sender is not notified. Preview is text-only, max 200 characters; attachment details/storage keys are not exposed. |

Messages display provider-local time from `ProviderTimeZoneId`; if that stored zone is unusable, the notification text explicitly labels the value `UTC` rather than silently pretending it is provider-local.

### 9.3 Deduplication and persistence

- Handlers (`BookingNotificationHandlers.cs`, `MessageSentNotificationHandler.cs`) query a small read-only projection and call `INotificationRepository.AddAsync` only. They do not call `SaveChanges` themselves.
- The outbox processor publishes the event, then saves the notification rows and the outbox processed marker in one `SaveChanges`/transaction. A handler failure discards the unsaved notifications.
- Unique `(SourceEventId, RecipientUserId)` makes redelivery safe. The processor's duplicate-unique exception path verifies that the expected rows already exist before treating the message as delivered.
- Tests cover: paid booking notifications, pending-confirmation provider-only notification, no notification for expired hold, duplicate callback, self-booking, replay, failed handler retry, dead letter, concurrent workers, per-recipient isolation and read state.

### 9.4 Queries and read state

[`NotificationRepository.cs`](../src/Infrastructure/Store.Infrastructure/Persistence/Repositories/Notifications/NotificationRepository.cs):

- List: recipient-scoped, optional `IsRead` filter, newest first by `CreatedAt` then `Id`, page/pageSize clamped 1–100.
- Unread count: recipient-scoped `ReadAt == null` count.
- Mark one read: lookup is scoped by `(id, recipientUserId)`; another user's row is reported `NotFound` rather than revealing existence. `Notification.MarkAsRead` keeps the first timestamp, so repeated marking is idempotent.
- Mark all: `ExecuteUpdate` only on the caller's unread rows, setting `ReadAt` and `UpdatedAt`; returns the changed count. Another user's rows are untouched.

### 9.5 Delivery channel

Notifications are **pull-based**: the client lists/counts them through the API. SignalR's `NotificationHub` and `SignalRNotificationService` are currently used only for `ForceLogout`; they do not push booking or message notifications. There is no email or SMS delivery for booking/message notifications. The existing `SendPromotionalEmailsJob` is unrelated.

---

## 10. Conversations, messages and attachments

### 10.1 Conversation creation

- Only the authenticated user (as customer) can start a direct conversation by provider slug through the customer endpoint. The provider is resolved from the profile; no participant ids are accepted from the client.
- A user cannot start a conversation with their own provider profile.
- Customer/provider is a unique pair. An existing conversation is returned with "Conversation already exists." A concurrent create that loses the unique-index race is caught, re-queried and returned.
- Creation inserts exactly two `ConversationParticipant` rows; each `LastReadAt` starts at the creation instant.
- There are no group, support or multi-provider conversations.

### 10.2 Participant access

Repositories scope reads by joining `ConversationParticipants` to the caller:

- conversation details require the caller to be a participant;
- message paging requires participation;
- attachment download requires participation plus the attachment's message conversation;
- send requires a participant lookup before `Conversation.AddMessage`.

A non-participant receives `NotFound`, not a resource-existence disclosure.

### 10.3 Messages

- A message is text, attachments, or both. Text is trimmed; empty with no attachments is rejected; max 2000 characters.
- Messages are inserted through `IMessageRepository`, not by loading and saving the whole conversation aggregate.
- Paging fetches newest-first in SQL (page 1 is the latest chunk), then reverses the page so each response is chronological. Total count is returned in `PagedResult`.
- Unread count = messages from other senders with `CreatedAt > participant.LastReadAt`. There are no per-message receipts.
- Mark-read advances `LastReadAt` only forward and returns the timestamp.
- Conversation list ordering is derived from `MAX(Message.CreatedAt)` (falling back to conversation creation time), not a stored "last activity" field.

### 10.4 Concurrent message sends: the original failure and fix

**Symptom:** two participants sending at the same time could produce `DbUpdateConcurrencyException` on the `Conversation` row; one send failed even though the messages were independent.

**Root cause:** the conversation row was being updated as part of every send (activity/last-message state), so two senders loaded the same `Conversation.RowVersion` and both tried to update it. The second update lost the optimistic concurrency check. Updating a shared parent row for independent child inserts creates a false conflict.

**Fix:** `Conversation.AddMessage` deliberately does not mutate the `Conversation`, does not touch participants, and only creates a `Message`. The message is inserted as its own row. Conversation ordering and last-message previews are derived by SQL from the `Messages` table.

**Why this is safe:** `Conversation.RowVersion` still protects real conversation-level changes (participants/read state where applicable), messages have their own ids, and the unique `(ConversationId, UserId)` participant constraint is unaffected. The read marker is a separate participant row update, not part of message send.

**Regression proof:** [`ConversationConcurrencyIntegrationTests.cs`](../tests/Store.Infrastructure.IntegrationTests/Conversations/ConversationConcurrencyIntegrationTests.cs) loads the same conversation/RowVersion in two contexts, gates both saves to overlap, and asserts both messages persist, conversation `UpdatedAt` and participant `LastReadAt` do not change, unread counts are correct, both notifications are created once, and replay creates no duplicates. HTTP-level overlap is also covered by `ConversationAttachmentApiTests.BothParticipantsCanSendOverHttpAtTheSameTime`.

### 10.5 Attachments

Attachments are implemented end to end.

| Concern | Actual implementation |
|---|---|
| Limits | Default 5 MiB per file, 4 files per message (`MessageAttachments` section); API multipart request size limit 30 MiB. |
| Accepted types | JPEG, PNG, WebP only, detected from magic bytes. Client filename/MIME is not trusted; SVG/executables rejected. |
| File name | Reduced to a display-only, path-free name; never used to build a storage path. |
| Storage | `IFileStorage` abstraction; `LocalFileStorage` writes a GUID key under `StoragePath` or `AppContext.BaseDirectory/message-attachments`. |
| Path safety | Only a plain file name key is accepted; separators, traversal and escapes outside the root are rejected. |
| Metadata | `MessageAttachment` stores storage key, original display name, detected content type and size. No physical path/public URL. |
| Download | Authorized participant only; handler reads storage and returns bytes; controller sets `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-store`. |

Upload validation happens before any file is written. If storage fails mid-batch, already written files are deleted. If the DB save fails, all written files are deleted. If cleanup itself fails, the error is logged and a key may be orphaned; there is no scheduled orphan sweeper.

### 10.6 Cancellation after commit

There is a subtle but important case: request cancellation can arrive while the outbox is delivering the message notification, **after** the message transaction has committed. The original generic cleanup deleted all uploaded files in the `catch`, leaving committed attachment rows pointing at missing objects.

The fix in [`SendMessageHandler`](../src/Application/Store.Application/Handlers/Conversations/MessageHandlers.cs):

1. Keep the created message reference.
2. On `OperationCanceledException`, if the message was not created or has no id, delete files.
3. If it has an id, query `IMessageRepository.ExistsAsync(message.Id, CancellationToken.None)`.
4. Delete files only when no persisted row exists. If the check fails or is uncertain, **keep** the files rather than create dangling metadata.
5. Re-throw the cancellation.

The regression test [`MessageSendCancellationIntegrationTests.cs`](../tests/Store.Infrastructure.IntegrationTests/Conversations/MessageSendCancellationIntegrationTests.cs) cancels during outbox delivery and asserts the message + attachment row and stored file both remain, with no deletion call.

### 10.7 Current messaging limitations

- No group conversations, typing indicators, delivery/read receipts per message, editing, deletion or reactions.
- Messages are text + images only; no arbitrary documents.
- Local disk storage is not shared across instances; multi-instance deployment needs a shared `IFileStorage` implementation or sticky storage.
- No scheduled cleanup of orphaned storage objects.

---

## 11. API endpoints and authorization

### 11.1 Conventions

- Versioned URL routes: `/api/v{version:apiVersion}/...`, currently v1 (some legacy identity controllers also expose/deprecate v2).
- Authenticated endpoints use JWT from the `access_token` cookie. `[AllowAnonymous]` is explicit on public endpoints.
- Authorization policies are `perm:{permissionName}` or `role:{roleName}`. Policy names are resolved dynamically; there is no static policy table to edit.
- Success responses are 200. Failures follow the result mapping in §2.3.
- Admin-prefixed provider/service/schedule endpoints are **not** administrator-only by route: the `User` role includes those permissions, and handlers scope data to the authenticated user's provider profile.

### 11.2 Public endpoints

| Method | Route | Auth | Purpose / parameters |
|---|---|---|---|
| GET | `/api/v1/public/service-providers/{slug}` | Anonymous | Active provider public profile. |
| GET | `/api/v1/public/service-providers/{slug}/services` | Anonymous | Public service list for the provider. |
| GET | `/api/v1/public/service-providers/{slug}/availability?serviceId=&date=` | Anonymous | Slots for one provider-local date and service; `date` is `DateOnly`. |
| GET | `/api/v1/payments/status/{reference}` | Anonymous | Authoritative payment-result projection by opaque public reference. No internal ids/authority. |
| GET | `/api/v1/payments/zarinpal/callback?authority=&status=` | Anonymous | ZarinPal browser return; verifies server-to-server and 302-redirects to the configured result page. |

### 11.3 Provider profile and services

All routes below are under `/api/v1/admin` and act on the current user's provider profile.

| Method | Route | Policy | Purpose |
|---|---|---|---|
| POST | `/ServiceProvider/CreateProfile` | `perm:serviceProvidersCreateProfile` | Create own profile (`slug`, `timeZoneId`, optional booking policy). |
| GET | `/ServiceProvider/GetMyProfile` | `perm:serviceProvidersGetProfile` | Own profile. |
| PUT | `/ServiceProvider/UpdateProfile` | `perm:serviceProvidersUpdateProfile` | Update time zone and booking policy. |
| POST | `/ServiceProvider/ActivateProfile` | `perm:serviceProvidersActivateProfile` | Allow new bookings; existing bookings untouched. |
| POST | `/ServiceProvider/DeactivateProfile` | `perm:serviceProvidersDeactivateProfile` | Stop new bookings; existing bookings untouched. |
| PUT | `/ServiceProvider/ChangeSlug` | `perm:serviceProvidersChangeSlug` | Change public slug; uniqueness enforced. |
| POST | `/Service/CreateService` | `perm:servicesCreateService` | Create service on own profile. |
| PUT | `/Service/UpdateService/{id}` | `perm:servicesUpdateService` | Update own service. |
| POST | `/Service/ActivateServiceById` | `perm:servicesActivateServiceById` | Activate own service. |
| POST | `/Service/DeactivateServiceById` | `perm:servicesDeactivateServiceById` | Deactivate own service; existing bookings keep snapshots. |
| GET | `/Service/GetAllServices?filter=&orderBy=&page=&pageSize=` | `perm:servicesGetAllServices` | Paged own services (Gridify). |
| GET | `/Service/GetServiceById/{id}` | `perm:servicesGetServiceById` | Own service. |

### 11.4 Scheduling

Base: `/api/v1/admin/WorkingSchedule`.

| Method | Route | Policy | Purpose |
|---|---|---|---|
| GET | `/GetMySchedule` | `perm:schedulesGetWorkingSchedule` | Weekly ranges for own schedule. |
| POST | `/AddWorkingTimeRange` | `perm:schedulesAddWorkingTimeRange` | Add `dayOfWeek`, `startTime`, `endTime`; overlap conflict. |
| PUT | `/UpdateWorkingTimeRange/{id}` | `perm:schedulesUpdateWorkingTimeRange` | Update own range; rejects if affected bookings exist. |
| POST | `/EnableWorkingTimeRangeById` | `perm:schedulesEnableWorkingTimeRangeById` | Enable own range; rejects overlap. |
| POST | `/DisableWorkingTimeRangeById` | `perm:schedulesDisableWorkingTimeRangeById` | Disable own range; rejects if affected bookings exist. |
| GET | `/GetExceptions?from=&to=` | `perm:schedulesGetScheduleExceptions` | Exceptions in a date range. |
| POST | `/SetException` | `perm:schedulesSetScheduleException` | Create/replace closure or custom hours for a date; rejects if bookings exist. |
| DELETE | `/RemoveException/{id}` | `perm:schedulesRemoveScheduleException` | Soft-delete own exception; weekly schedule applies again. |

### 11.5 Booking and booking lists

Customer base: `/api/v1/customer/bookings`.

| Method | Route | Policy | Purpose |
|---|---|---|---|
| POST | `/` | `perm:bookingsCreateBooking` | Create `AwaitingPayment` booking + ZarinPal redirect. Body: `providerSlug`, `serviceId`, `date`, `startTime`. |
| GET | `/` | `perm:bookingsGetCustomerBookings` | Own customer bookings. Query: `status`, `paymentStatus`, `from`, `to` (offset instants, end exclusive), `upcoming`, `page`, `pageSize`, `sortDirection`. |
| POST | `/{id}/confirm` | `perm:bookingsConfirmBooking` | Provider confirms a `Pending` booking. |
| POST | `/{id}/cancel` | `perm:bookingsCancelBooking` | Customer/provider cancels; customer cutoff applies. Optional reason. |
| POST | `/{id}/reschedule` | `perm:bookingsRescheduleBooking` | Customer/provider moves a non-terminal booking; body date/start/reason. |
| POST | `/{id}/complete` | `perm:bookingsCompleteBooking` | Provider completes a `Confirmed` booking. |
| POST | `/{id}/mark-no-show` | `perm:bookingsMarkBookingAsNoShow` | Provider marks a `Confirmed` booking no-show. |
| GET | `/{id}/history` | `perm:bookingsGetBookingHistory` | History; caller must own the booking. |

Provider bookings: `GET /api/v1/admin/ProviderBooking/GetProviderBookings` with policy `perm:bookingsGetProviderBookings`; query `status`, `fromDate`, `toDate`, `upcoming`, `page`, `pageSize`, `sortDirection`. Provider identity is the authenticated caller.

### 11.6 Payments

| Method | Route | Policy | Purpose |
|---|---|---|---|
| GET | `/api/v1/customer/bookings/{bookingId}/payment` | `perm:paymentsGetBookingPayment` | Latest attempt/status for an owned booking; includes authority/redirect for open attempts. |
| POST | `/api/v1/customer/bookings/{bookingId}/payment/retry` | `perm:paymentsRetryBookingPayment` | New attempt for a still-`AwaitingPayment` owned booking with a live hold. |

### 11.7 Admin platform fee

| Method | Route | Policy | Purpose |
|---|---|---|---|
| GET | `/api/v1/admin/platform-booking-fee` | `perm:platformBookingFeeGet` | Read fee amount/currency/update time. |
| PUT | `/api/v1/admin/platform-booking-fee` | `perm:platformBookingFeeUpdate` | Set amount/currency; validates ZarinPal constraints. Body: `amount`, `currency`. |

The seeded `User` role does not include these permissions; they are intended for `SuperAdmin`/an explicit role grant.

### 11.8 Notifications

Base: `/api/v1/customer/notifications`.

| Method | Route | Policy | Purpose |
|---|---|---|---|
| GET | `/` | `perm:notificationsGetMyNotifications` | Own notifications; `isRead`, `page`, `pageSize`; newest first. |
| GET | `/unread-count` | `perm:notificationsGetUnreadCount` | Own unread count. |
| POST | `/{id}/read` | `perm:notificationsMarkAsRead` | Mark an owned notification read (idempotent). |
| POST | `/read-all` | `perm:notificationsMarkAllAsRead` | Mark all own unread notifications read. |

### 11.9 Conversations, messages and attachments

Base: `/api/v1/customer/conversations`.

| Method | Route | Policy | Purpose |
|---|---|---|---|
| POST | `/` | `perm:conversationsCreateConversation` | Start/return direct conversation. Body: `providerSlug`. |
| GET | `/` | `perm:conversationsGetMyConversations` | Own conversations, paged. |
| GET | `/{id}` | `perm:conversationsGetConversationById` | Participant-only details. |
| POST | `/{id}/messages` | `perm:messagesSendMessage` | Send text message. Body: `content`. |
| POST | `/{id}/messages/attachments` | `perm:messagesSendMessage` | Multipart text + attachments; 30 MiB request limit. |
| GET | `/{id}/messages` | `perm:messagesGetConversationMessages` | Participant-only paging; page 1 is latest chunk, returned chronologically. |
| POST | `/{id}/read` | `perm:messagesMarkConversationAsRead` | Advance own read marker. |
| GET | `/{id}/unread-count` | `perm:messagesGetUnreadMessageCount` | Own unread count in conversation. |
| GET | `/attachments/{attachmentId}` | `perm:messagesDownloadAttachment` | Authorized participant download; private/no-store/nosniff. |

### 11.10 Ownership enforcement

| Resource | Enforcement |
|---|---|
| Booking lifecycle/history/payment | `BookingAccessService` loads booking + provider profile and checks customer or provider user id. Confirm/complete/no-show are provider-only; payment get/retry customer-only. |
| Customer booking list | Query always filtered by `ICurrentUserService.UserId`. |
| Provider booking list/services/schedule | Profile resolved by current user id; route ids are checked against that profile. |
| Notifications | Every query/mutation includes recipient user id; foreign ids become `NotFound`. |
| Conversations/messages/attachments | Participant join scopes every read/write/download. |
| Platform fee | Permission policy; no ownership dimension. |

### 11.11 Permission seeding and role assignment

[`RolePermissionSeeder.cs`](../src/Infrastructure/Store.Infrastructure/Persistence/Seeders/RolePermissionSeeder.cs):

- Defines `SuperAdmin` and `User` roles (creating them if missing).
- Inserts missing permission names from a static list; it does not delete or rename obsolete permissions.
- Grants **all** defined permissions to `SuperAdmin`.
- Grants a selected subset to `User` (provider, service, schedule, booking, payment, notification and conversation/message permissions).
- Assigns the `User` role to existing non-deleted users with no role.
- Assigns `SuperAdmin` to bootstrap user id `1` if that user exists.
- Refreshes the role/permission cache for both roles.

Operational consequence: adding a permission constant and a controller policy without adding it to `AllPermissionDefinitions` (and the desired role list) results in a route that no one can call. Existing deployments must run the seeder after deployment.

Known mismatch in the current seed list:

- `RoleController.RemoveRole` requires `perm:rolesRemoveRole`, but the seeder defines `rolesDeleteRole` instead. `rolesRemoveRole` is never granted, including to `SuperAdmin`.
- `PermissionController.AssignPermissionToRole` requires `perm:permissionsAssignPermissionToRole`, which is not defined/granted. There is a similarly named `permissionsAssignPermissionToUser` permission for the other action.

Treat these as unresolved authorization/seed issues; do not assume those admin routes are usable because the controller compiles.

### 11.12 Existing identity/admin endpoints (context only)

These older modules remain part of the API but are outside the booking feature contract. Their controllers are the source of truth for request bodies and exact action routes:

- [`AuthenticationController`](../src/Presentation/Store.WebApi/Controllers/Authentications/AuthenticationController.cs): register, captcha, password login, logout, refresh token; route base `/api/v1/admin/Authentication/{action}`; authentication policy rate limit.
- [`VerificationsController`](../src/Presentation/Store.WebApi/Controllers/Verifications/VerificationsController.cs): send/check verification code; `role:User` policy.
- [`UserController`](../src/Presentation/Store.WebApi/Controllers/Admins/UserController.cs), [`RoleController`](../src/Presentation/Store.WebApi/Controllers/Admins/RoleController.cs), [`PermissionController`](../src/Presentation/Store.WebApi/Controllers/Admins/PermissionController.cs), [`UserSessionsController`](../src/Presentation/Store.WebApi/Controllers/Admins/UserSessionsController.cs), [`ReportsController`](../src/Presentation/Store.WebApi/Controllers/Admins/ReportsController.cs): admin/identity CRUD, session management and PDF report. They use `perm:` policies from the seeder.

Do not add booking endpoints to these controllers; keep new booking work in the customer/admin feature controllers and follow the existing route/result conventions.

---

## 12. Problems, root causes and implemented fixes

### 12.1 Classification matrix

Status meanings: **Fixed + tested**, **Fixed but not sufficiently tested**, **Partially addressed**, **Still unresolved**, **Not applicable**.

| # | Area / symptom | Root cause | Why the old approach was insufficient | Implemented fix / current state | Evidence | Status |
|---|---|---|---|---|---|---|
| 1 | Fall-back slot lasted 90 minutes for a 60-minute service | Local end was calculated independently (or by adding duration to local start), crossing the repeated hour | Wall-clock addition is not elapsed time across DST | End instant is `StartUtc + duration`; local end is derived from `EndUtc` | `Calculate_DuringFallBack_KeepsElapsedDurationEqualToServiceDuration` | Fixed + tested |
| 2 | Local `EndTime` wrong after DST | Local end assumed offset of start | Offset can change during the slot | Convert `EndUtc` back through provider zone; return separate start/end offsets | `Calculate_DuringSpringForward_DerivesLocalEndTimeFromUtcInstant`, `...FallBack_DerivesLocalEndTimeAndOffsetsFromUtcInstants` | Fixed + tested |
| 3 | Invalid provider time zone silently behaved as UTC | Time-zone lookup returned a fallback/default | Silent fallback hides bad data and books at the wrong instant | Availability/create/reschedule/schedule-change paths fail explicitly; profile create/update validates the id | `Handle_WhenProviderTimeZoneIsInvalid_ReturnsError`, `ScheduleHandlerTimeZoneTests` | Fixed + tested |
| 4 | Spring-forward offered nonexistent local times | `TimeZoneInfo` conversion was not guarded | A made-up instant would be booked | `TryResolveUtc` returns false; calculator skips the slot; creation/reschedule reject it | `Calculate_DuringSpringForward_SkipsNonexistentLocalStarts` | Fixed + tested |
| 5 | Fall-back repeated hour double-booked | Both ambiguous offsets were accepted | Same local time maps to two instants | Ambiguous local time chooses the larger offset (earlier UTC) exactly once | `Calculate_DuringFallBack_UsesEarlierUtcInstantOnce` | Fixed + tested |
| 6 | Custom hours did not replace weekly schedule | Both sources were merged or weekly ranges remained active | Override semantics were wrong | Exception is exclusive: closed → none; open → only custom ranges | `Calculate_WithCustomHoursException_ReplacesWeeklySchedule` | Fixed + tested |
| 7 | Two customers booked the same slot | Pre-check only; both saw no overlap | `AnyAsync` is not atomic with the insert | Per-provider `sp_getapplock` + `SERIALIZABLE` + overlap re-check; booking + payment inserted together | `ConcurrentOverlappingBookings_StoresOnlyOne` | Fixed + tested |
| 8 | Concurrent reschedules overlapped | Same pre-check race | A normal unique index cannot express time-range non-overlap | Same provider lock/re-check in `TryUpdateIfAvailableAsync` | `ConcurrentReschedulesToTheSameSlot_OnlyOneSucceeds` | Fixed + tested |
| 9 | Slot not held while customer paid | There was no temporary reservation during the gateway round-trip | Two payers could reach the gateway for one slot | `AwaitingPayment` occupies while hold is live; booking+attempt committed before gateway call | `TwoCustomers_CannotReserveTheSameSlotWhilePaying` | Fixed + tested |
| 10 | Expired unpaid holds remained in stored state | No expiry sweep existed to close abandoned attempts/bookings | Stored state no longer matched which slots were actually bookable | Overlap query ignores expired holds immediately; Quartz releases stored state each minute | `ExpiredHold_ReleasesTheSlotAndCannotBePaid` | Fixed + tested |
| 11 | Late successful payment could double-book | Payment success applied even after hold release | Payment and slot validity were conflated | Verified payment whose booking is no longer `AwaitingPayment` becomes `RequiresReconciliation`; booking not finalized | `LateVerifiedPayment_IsReconciledInsteadOfDoubleBooking` | Fixed + tested (manual handling incomplete) |
| 12 | Callback parameters treated as proof | Browser query was trusted | Anyone could forge success | Callback only identifies attempt; server-to-server verify uses persisted amount/authority | `ZarinPalCallbackHandlerTests`, `CreateBooking_ReturnsRedirectAndPaymentStatusFollowsTheCallback` | Fixed + tested with fake gateway |
| 13 | Duplicate/parallel callback finalized twice | No idempotency or atomic finalization | Double history / conflicting status | Paid short-circuit, unique attempt data, provider lock + repository re-check | `DuplicateCallbacks_FinalizeTheBookingOnlyOnce`, `ConcurrentCallbacks_FinalizeTheBookingAtMostOnce` | Fixed + tested |
| 14 | Gateway timeout marked payment failed or lost | Transport error was treated as a definitive result | Customer may have paid; attempt was closed | Request timeout → attempt failed, hold retained for retry. Verify timeout → attempt stays open/pending | `FailedGatewayRequest_KeepsTheHoldAndRetryAddsAnAttempt`, `Handle_WhenTheGatewayIsUnreachable_KeepsTheAttemptOpen` | Fixed + tested |
| 15 | Callback could redirect anywhere | Destination came from request/unsafe config | Open redirect/phishing | Server-only configured result URL, absolute http(s), no credentials/fragments, only opaque reference/error | `PaymentSettingsTests`, `Callback_IgnoresClientSuppliedRedirectDestinations`, `Callback_WithInvalidResultPageConfiguration_ReturnsServerError` | Fixed + tested |
| 16 | Platform fee confused with service final price | The model had no explicit separation between a platform charge and the provider's eventual service price | `MinPrice`/`MaxPrice` could be mistaken for the platform charge, and the actual provider-collected amount cannot be derived | Platform fee snapshots only; service range remains advertised data; no final-price collection or refund | Payment flow + domain model | Clarified; final-price feature not implemented |
| 17 | Event handlers lost their work after commit | Events were dispatched post-commit and handler changes were separate/no retry | Crash/handler failure lost notifications | Events persisted as outbox rows in the same transaction; delivery after commit | `BookingAndOutboxMessageAreCommittedTogether`, `RolledBackBookingLeavesNoOutboxMessage` | Fixed + tested |
| 18 | Failed handler lost reaction permanently | No durable retry/dead-letter | One transient failure dropped notification | Attempts, backoff, lock, dead-letter, scheduled retry | `FailedHandler_IsRetriedAndDeliveredExactlyOnce`, `RepeatedFailure_IsDeadLetteredForInvestigation` | Fixed + tested |
| 19 | Replay duplicated notifications | No idempotency key | At-least-once delivery necessarily duplicates | Unique `(SourceEventId, RecipientUserId)` + processed marker in same save | `DuplicateProcessing_DoesNotCreateDuplicateNotifications` | Fixed + tested |
| 20 | Two outbox workers processed same message | Read-then-update race | Duplicate side effects | Atomic `UPDATE` claim with `UPDLOCK, READPAST` and lock expiry | `ConcurrentWorkers_ClaimEachMessageOnlyOnce` | Fixed + tested |
| 21 | Concurrent sends failed on conversation RowVersion | Each send updated shared Conversation row | False conflict on independent child inserts | `AddMessage` does not mutate Conversation; ordering derived from Messages | `BothParticipantsCanSendAtTheSameTimeWithoutAConversationConcurrencyError` | Fixed + tested |
| 22 | Cancellation after commit deleted attachment files | Catch treated cancellation as failed send | DB already committed; metadata became dangling | Check `ExistsAsync`; delete only when not persisted; otherwise keep files | `CancellationDuringOutboxDelivery_KeepsCommittedMessageAndAttachmentFiles` | Fixed + tested |
| 23 | Some seeded admin permissions do not match controller policies | Name drift (`rolesDeleteRole` vs `rolesRemoveRole`; missing `permissionsAssignPermissionToRole`) | Policy resolves but no role can hold it | Not fixed in source | Seeder/controller inspection | **Still unresolved** |
| 24 | `sp_getapplock` return code ignored | Raw `EXEC` result not checked | A lock timeout could continue without the app lock | `SERIALIZABLE` transaction remains backstop | Repository inspection | Partially addressed / known risk |
| 25 | Schedule reduction can race with booking creation | Schedule handlers do not take the provider app lock | Conflict checker sees only already-committed bookings | Not fixed; existing bookings are protected against schedule changes, new concurrent booking is not serialized with them | Code inspection | Partially addressed |
| 26 | A payment made at the gateway can remain unverified locally | No polling/reconciliation job; status endpoint only reads DB | A missed/failed callback leaves the attempt unresolved even if money moved | Late callback reconciles; otherwise manual/none | Code inspection | Partially addressed |
| 27 | Outbox rows are never purged | No retention job/config | Table grows indefinitely | None | Code inspection | Not implemented |
| 28 | In-app notifications are not pushed | SignalR only supports force logout; no notification push service | Clients must poll | Persistent API + unread count only | Code inspection | Not implemented |

### 12.2 Double-booking decision

The project deliberately uses the provider-scoped application lock plus `SERIALIZABLE`, not a database exclusion constraint (SQL Server does not provide PostgreSQL-style exclusion constraints). The lock is keyed by `bookings:provider:{ServiceProviderProfileId}` and is transaction-owned. Do not replace it with `AnyAsync` alone, a unique index on start time, or an in-memory lock; those do not work across requests/instances. Any new write that changes a booking interval must go through `TryAddIfAvailableAsync`/`TryUpdateIfAvailableAsync` or reproduce the same lock + serializable + re-check sequence.

### 12.3 Time-zone decision

No code path may silently substitute UTC for an invalid provider zone. `ProviderClock` requires an explicit `TimeZoneInfo`; `TryResolveTimeZone` returns false. The only explicit UTC rendering is notification text for an already-invalid stored zone, and it says `UTC`. Availability/booking reject instead.

### 12.4 Payment decision

Payment state and booking state are separate. A paid attempt does not automatically mean a confirmed booking: provider confirmation policy and slot availability still decide. This separation is why `PaymentSucceededEvent` does not create the booking notification; `BookingPaymentReceivedEvent` does, after the booking transition. 

### 12.5 Outbox decision

Use only the outbox path for post-commit reactions. The legacy `DomainEventDispatcher` is not wired into production saves. A new event must be registered, serialized, persisted and replayed; do not call a notification service directly from a handler as a substitute.

---

## 13. Testing strategy

### 13.1 Projects and frameworks

| Project | Type | Frameworks |
|---|---|---|
| `Store.Application.Tests` | Unit | xUnit, FluentAssertions, NSubstitute |
| `Store.Infrastructure.IntegrationTests` | SQL Server + HTTP integration | xUnit, FluentAssertions, NSubstitute, `Microsoft.AspNetCore.Mvc.Testing`, `Xunit.SkippableFact` |

There is no separate API test project. [`BookingApiFactory`](../tests/Store.Infrastructure.IntegrationTests/Api/BookingApiFactory.cs) boots the real `Program` with real routing, JWT, permission handlers, middleware and SQL Server, replacing only `IZarinPalGateway` and `IFileStorage` with fakes.

### 13.2 Commands

From the repository root (bash):

```bash
dotnet build StoreWebApi.sln

dotnet test tests/Store.Application.Tests/Store.Application.Tests.csproj

export BOOKING_TEST_CONNECTION="<SQL Server connection string to a disposable empty database>"
dotnet test tests/Store.Infrastructure.IntegrationTests/Store.Infrastructure.IntegrationTests.csproj
```

PowerShell equivalent for the environment variable:

```powershell
$env:BOOKING_TEST_CONNECTION = "<SQL Server connection string to a disposable empty database>"
```

Integration tests are `SkippableFact`s: without `BOOKING_TEST_CONNECTION` they are skipped, not passed. The test database is disposable and is migrated by the harness. **Never point this variable at the application/production database.** No credentials or real connection string belong in this document.

### 13.3 Verified results

Last verified run in this workspace (2026-11-17):

| Suite | Result |
|---|---|
| `dotnet build StoreWebApi.sln` | 0 errors |
| `Store.Application.Tests` | 220 passed |
| `Store.Infrastructure.IntegrationTests` (SQL Server available) | 137 passed |

These counts include theory cases; the number of test methods differs.

### 13.4 Test harness

[`BookingTestApplication`](../tests/Store.Infrastructure.IntegrationTests/Bookings/BookingTestApplication.cs):

- Builds the real DI graph, repositories, Unit of Work, audit interceptor, outbox and MediatR handlers against the disposable SQL database.
- Uses in-memory cache to avoid Redis dependency.
- Replaces `IZarinPalGateway` with `FakeZarinPalGateway` and `IFileStorage` with `FakeFileStorage`.
- Seeds provider/user/schedule/service through the real context; creates bookings through the real repository for concurrency tests.
- Uses switches to force notification failure, duplicate notifications, and cancellation during outbox delivery.
- Cleans up fixture rows by user/profile and removes stale `it-` providers from earlier failed runs.
- Test classes are serialized by [`AssemblyInfo.cs`](../tests/Store.Infrastructure.IntegrationTests/AssemblyInfo.cs) because they share one database and create their own concurrency scenarios.

`BookingApiFactory` issues real JWTs, writes the `access_token` cookie, seeds roles/sessions, and lets tests keep redirects disabled for callback assertions. It sets `Payment:ResultPageUrl`, `Payment:CallbackUrl`, JWT and cache configuration in memory/environment before the host is built.

### 13.5 What is covered

- Availability: normal schedules, split ranges, closed/custom exceptions, duration boundaries, spring-forward/fall-back, invalid time zone, notice/horizon, occupied slots.
- Booking: creation validation, lifecycle permissions, history, cancellation, reschedule, provider/customer lists, payments/fee snapshots, holds/expiry, late payment, duplicate/concurrent callbacks, fee/inactive service/provider.
- Concurrency: overlapping create, adjacent create, all overlap shapes, reschedule race, two customers during payment.
- Outbox: atomic booking+message, rollback, retry, dead letter, duplicate replay, concurrent claims, self-booking, per-recipient notifications, expired-hold silence.
- Messaging: duplicate conversation, concurrent creation, non-participant denial, paging/read state, notifications, validation, attachments, storage/DB failure cleanup, cancellation-after-commit, concurrent HTTP sends.
- API: auth/403/401, booking flows, fee authorization, callback redirect safety, public reference status, notification ownership/paging, conversation/attachment HTTP.

### 13.6 What is not verified

- Real ZarinPal sandbox/production network, real merchant credentials, real callback registration and IP/domain restrictions. All payment tests use the fake gateway.
- Real email/SMS delivery; booking notifications are in-app only.
- Quartz scheduler hosting under a real multi-instance deployment. The processor logic is tested directly, not the hosted timer.
- Full login/register/captcha/refresh/logout HTTP flow; API tests issue tokens directly through `ITokenService`.
- Stimulsoft PDF reports and other legacy identity handlers.
- Production database migration/seed execution and shared file storage.
- Browser UI rendering/accessibility; backend tests assert HTTP/JSON/file responses only.

Test cleanup deletes fixture bookings, users, conversations, messages and notifications, but does not remove every outbox row; a long-lived test database may accumulate outbox history.

---

## 14. Configuration and operational requirements

### 14.1 Required configuration keys

`appsettings.json` in the repository only contains logging/AllowedHosts; the following values come from environment variables, user secrets or deployment configuration. Do not commit secrets or copy production values into documentation.

| Key | Purpose | Default / notes |
|---|---|---|
| `ConnectionStrings:DefaultConnection` | SQL Server connection | Required. EF Core SQL Server provider. |
| `Cache:Provider` | `Memory` or `Redis` | Defaults to `Memory` in code. |
| `Redis:ConnectionString` | Redis connection when provider is Redis | Required only for Redis. |
| `Jwt:Secret` | Symmetric signing key | Required; never expose. |
| `Jwt:Issuer` | JWT issuer | Required. |
| `Jwt:Audience` | JWT audience | Required. |
| `Jwt:AccessTokenExpiryMinutes` | Access token lifetime | Required by settings. |
| `Jwt:RefreshTokenExpiryDays` | Refresh token lifetime | Required by settings. |
| `Payment:HoldMinutes` | Temporary booking hold duration | Default 15; creation enforces at least 1. |
| `Payment:CallbackUrl` | Public ZarinPal return URL | Must point at `/api/v1/payments/zarinpal/callback`; register the same domain at ZarinPal. |
| `Payment:ResultPageUrl` | Browser result page after callback | Absolute http(s), server-controlled. |
| `ZarinPal:BaseUrl` | Gateway base URL | Production/sandbox base; payment page derived from it. |
| `ZarinPal:MerchantId` | Merchant id | Required to call the gateway; secret. |
| `ZarinPal:TimeoutSeconds` | HTTP timeout | Default 15; client enforces at least 5. |
| `MessageAttachments:MaxFileSizeBytes` | Per-file limit | Default 5 MiB. |
| `MessageAttachments:MaxAttachmentsPerMessage` | Files per message | Default 4. |
| `MessageAttachments:StoragePath` | Root for local file storage | Default `AppContext.BaseDirectory/message-attachments`. |
| `SMTP:*` | Existing email options | Used by legacy/promotional email services; not booking notifications. |

`ZarinPalSettings` intentionally lives in Infrastructure so merchant credentials do not enter Application handlers. `PaymentSettings` has only hold/callback/result URL.

### 14.2 Database and migrations

- SQL Server is required; the booking concurrency tests use the real SQL provider, not EF InMemory.
- `InitializeDatabaseAsync()` applies migrations, runs seeders and warms cache **only when `ASPNETCORE_ENVIRONMENT=Development`** in [`Program.cs`](../src/Presentation/Store.WebApi/Program.cs). Production deployments must run migrations and seeders explicitly as part of release.
- Seeders run in order: `AdminUserSeeder` (bootstrap users only if no users exist), `RolePermissionSeeder`, `PlatformSettingsSeeder`.
- Bootstrap/dev users and their fixed development password are not production credentials. Replace/disable them and rotate any shared environment.
- The platform settings singleton is only created when missing; existing databases need the seeder/deployment step.

### 14.3 Background jobs

`AddInfrastructure` registers the in-memory Quartz scheduler and hosted service. Required runtime behavior:

- Run the API as a long-lived process (or otherwise host Quartz); otherwise expired holds are only ignored by queries and pending outbox rows from a restart are not drained.
- There is no distributed scheduler lock. Multiple instances may each run jobs; outbox claims are safe, expiry work is retry-oriented but not globally coordinated.
- Outbox settings are hard-coded: batch 100, max 10 attempts, 2-minute claim lock, exponential backoff capped at 5 minutes. There is no configuration or retention policy.

### 14.4 Deployment checklist

1. Configure SQL Server, JWT, cache, payment and file-storage settings outside source control.
2. Apply migrations and seed roles/permissions/platform settings; verify new permissions exist.
3. Configure a public HTTPS callback domain in `Payment:CallbackUrl` and in the ZarinPal merchant panel; configure `Payment:ResultPageUrl` to the front-end result page.
4. Use a real `ZarinPal:MerchantId` only in the deployment secret store; sandbox and production base URLs must match the merchant environment.
5. Ensure outbound HTTPS to ZarinPal is allowed and inbound callback traffic reaches the API. The application has no source-IP allowlist; if ZarinPal or operations require one, enforce it at the edge and account for health checks.
6. Run enough API instances/jobs deliberately; use Redis for active-session cache when running multiple instances, because the memory cache is per process.
7. Use shared durable file storage for attachments if more than one instance serves downloads; the default local-disk provider is process/disk-local.
8. Configure CORS for the real front-end origin. The checked-in policy allows only `http://localhost:4200`.
9. Keep Serilog/health/disk paths valid. Health checks currently reference Windows drives `C:\`/`D:\` and a 1 GB memory threshold; adjust for the host OS/deployment.
10. Do not expose Swagger/development seeding in production.

---

## 15. Known limitations and future work

### 15.1 Fully implemented

- Provider profile, services, weekly schedules, exceptions, provider-local availability and booking-policy enforcement.
- Booking creation, temporary holds, provider confirmation, cancellation, rescheduling, completion, no-show and history.
- SQL Server concurrency protection for create/reschedule/finalization; optimistic concurrency for normal updates.
- Fixed platform booking fee, snapshots, ZarinPal request/verify/callback, retries, expiry, late-payment reconciliation state, safe result redirect and public reference status.
- Transactional outbox, retry/dead-letter, idempotent notifications, in-app notification list/read APIs.
- Direct conversations, message paging/read state, image attachments, local storage and authorized downloads.

### 15.2 Partially implemented / operationally incomplete

| Area | Current state | Gap |
|---|---|---|
| Reconciliation | Payment can be marked `RequiresReconciliation` and event raised | No admin queue, resolution/refund/replay endpoint, or notification to operations |
| Verification outage | Attempt stays open on communication failure | No background re-verification; only another callback or manual action |
| `sp_getapplock` | Lock used with transaction owner | Return code/timeout not checked; serializable is the backstop |
| Schedule/booking race | Conflict checker protects existing bookings when shrinking availability | No shared provider lock with new booking creation |
| Outbox | Durable retry/dead-letter | No retention/cleanup, admin replay or metrics |
| Attachments | Local/storage abstraction + cleanup on request failure | No shared storage provider or orphan sweep |
| Real-time | SignalR force-logout only | Booking/message notifications require polling |
| Auth seed | Roles/permissions mostly seeded | Two policy/seed name mismatches block specific admin routes |

### 15.3 Not implemented / waiting for business decisions

- **Refund policy and refunds.** No refund entity, gateway refund call, or fee reversal.
- **Provider final service price.** Only `MinPrice`/`MaxPrice` exists; no completion-time final amount, collection, invoice or reporting. The platform cannot derive what the provider collected.
- **NoShow notification policy.** Event exists, notification deliberately undefined.
- **Customer time zone.** Only provider zones are configured; customer lists use offset-aware instants, notifications use provider local time.
- **SMS/email booking notifications.** No delivery abstractions wired for booking events.
- **Group/support conversations.** Model intentionally direct-only.
- **Additional payment reporting, settlement, fee per provider/branch, multi-provider or multi-branch.** Not modelled.
- **Admin operational UI/API for dead letters/reconciliation.** None.
- **Automatic completion/no-show.** Manual provider actions only.

### 15.4 Design constraints to keep

- The no-overlap guarantee is repository-level, not schema-level. New interval-writing features must reuse it.
- The platform fee and service price must remain separate concepts.
- A browser callback is never proof of payment; only persisted server verification is.
- UTC instants and provider-local wall-clock schedule values must not be mixed.
- An invalid time zone must fail, not fall back.
- Booking/service/fee snapshots are historical; do not update them to match current configuration.

---

## 16. Rules for future AI agents

### 16.1 Before writing code

1. Inspect the current implementation first. `architecture.md` is outdated; do not use it as evidence that tests/events/transactions are absent.
2. Search for an existing repository, handler pattern, validator, DTO, result helper and authorization policy before inventing one.
3. Read the nearest SQL/HTTP test, not just the handler, when the change touches time, money, concurrency or ownership.
4. Check whether an existing migration/schema already models the concept (for example, don't add a separate `BookingPrice` when the snapshot fields are already there).
5. Confirm the user actually requested the feature; do not add refunds, final-price collection, admin dashboards, real-time delivery or extra endpoints as "polish".

### 16.2 Architecture rules

- Keep business invariants in Domain entities/value objects; orchestration in Application handlers; persistence/transport in Infrastructure; HTTP concerns in controllers.
- Reuse `IUnitOfWork`, existing repositories, `ResultDTO`, FluentValidation, ownership services and `ICurrentUserService`. Do not inject `DataBaseContext` into handlers.
- Follow the existing request/handler/validator/DTO folder layout and primary-constructor style.
- A new repository contract must be added to `IUnitOfWork`/`UnitOfWork` if handlers use it; otherwise use the existing aggregate repository.
- Add a new abstraction only when there is a second real implementation or a clear boundary (for example `IFileStorage`, `IZarinPalGateway`).
- Preserve soft-delete filters and historical snapshots.

### 16.3 Booking and concurrency rules

- Never bypass `BookingRepository` for a write that can change provider time occupancy.
- Preserve the provider-scoped `sp_getapplock`, `SERIALIZABLE`, and overlap re-check sequence. Do not replace it with `AnyAsync`, an in-memory lock, or a unique start-time index.
- Any new status must define `OccupiesSchedule`, whether it is terminal, allowed transitions, history action and notification policy.
- Keep `AwaitingPayment` occupancy conditional on a live hold. Do not make expired holds block availability.
- Revalidate schedule, exception, policy, duration and occupancy during creation/reschedule; the public availability response is only a preview.
- Changes that shrink availability must consult `IProviderBookingConflictChecker` before changing schedules. Do not silently invalidate existing bookings.
- Normal lifecycle updates may use `RowVersion`/`TrySaveAsync`; interval changes need the provider lock path.

### 16.4 Time rules

- Store instants in UTC; store weekly/exception hours as provider-local wall-clock values.
- Always resolve the provider time zone explicitly with `ProviderClock.TryResolveTimeZone`.
- Never silently fall back to UTC for an invalid provider zone.
- For a slot, compute `EndUtc = StartUtc + serviceDuration`; derive local end from `EndUtc`, never by adding duration to local start.
- Invalid local times (spring-forward gap) are skipped/rejected. Ambiguous local times use the earlier UTC instant once.
- Do not use `DateTime.Now`, server-local time, `DateTimeOffset.Now` or implicit conversions for booking instants. Use `DateTime.UtcNow`/injected UTC now and `ProviderClock`.
- When changing availability math, run the DST tests and add a test for the specific transition assumed.

### 16.5 Payment rules

- Never trust callback `status`, authority parameters, client amount or a redirect parameter as proof.
- Verify server-to-server using the persisted attempt amount, currency and authority; persist authority/reference/public reference.
- Treat duplicate callbacks as idempotent. Do not create a second history/notification/booking transition.
- Do not mark a payment paid when verification is unknown; keep it open or reconcile later according to the existing state machine.
- Never apply a late payment over a released slot. Use `RequiresReconciliation` rather than overlapping the new occupant.
- Never change existing booking/payment fee snapshots when the admin fee changes.
- Do not confuse the platform booking fee with the provider's service final price.
- Do not add card data handling; ZarinPal hosts payment.

### 16.6 Event/outbox rules

- Use `BaseDomainEvent` and the explicit `DomainEventRegistry`; never serialize arbitrary CLR type names or resolve types from payload input.
- Persist events through `DataBaseContext.SaveChangesAsync`; do not dispatch directly from a handler or repository before commit.
- Notification handlers may only add rows; let the outbox processor save them with the processed marker.
- Preserve unique `(SourceEventId, RecipientUserId)` idempotency and outbox `EventId` uniqueness.
- Use the existing `OutboxProcessor`; do not create a parallel bus, background queue or duplicate retry loop.
- If adding an event type, register it and add serializer/deserializer tests; if it should notify, add the mapping and a replay test.
- Do not call external services from notification handlers without designing idempotency and failure/retry semantics.

### 16.7 Messaging/attachment rules

- Do not update the `Conversation` row when sending a message. Derive ordering/preview from `Messages`.
- Validate sender participation before creating a message; scope downloads to participants.
- Validate attachments before writing files; detect type from bytes, not filename/MIME; keep the storage key opaque.
- Preserve the cancellation-after-commit rule: query persistence with `CancellationToken.None`; delete files only when no committed row exists; keep files when uncertain.
- Do not store physical paths/public URLs or expose storage keys in notifications.

### 16.8 Authorization and data rules

- Resolve identity only from `ICurrentUserService`; never trust a client-supplied customer/provider/user id.
- Add a `perm:` policy and permission seed entry for new protected endpoints; run the seeder in deployment.
- Scope notification, conversation, message, attachment and booking queries by ownership. Return `NotFound` rather than revealing another user's resource.
- Preserve provider-only vs customer-only lifecycle checks in handlers, even when routes are shared.
- Do not weaken payment callback/public result behavior to make a test pass.
- Keep secrets out of source, docs, logs, DTOs and client-visible error messages.
- Do not use real production databases or credentials for tests. Use the disposable `BOOKING_TEST_CONNECTION` database and fakes.

### 16.9 Testing rules

- Unit-test pure calculator/factory/domain logic; SQL integration-test transactional/concurrency/outbox behavior; HTTP-test routing, policies, ownership and status mapping.
- Concurrency tests must use real SQL Server and overlapping tasks/gates, not EF InMemory.
- Do not add `[Fact]` to a SQL test that silently skips without the environment variable; use the existing `SkippableFact` convention.
- Never make a test pass by deleting unrelated rows, disabling filters globally, weakening assertions or swallowing exceptions.
- After changing booking, payment, outbox or messaging behavior, run the relevant unit and integration suites and report actual results.

---

## 17. Feature implementation checklist

### 17.1 New booking-adjacent feature

- [ ] Read the domain entity, handler, repository and closest tests.
- [ ] Decide whether existing snapshots/statuses/policies already express the requirement.
- [ ] Add domain state/invariant method, not public setters.
- [ ] Add history action and domain event only if the lifecycle changes.
- [ ] Add DTO/request/validator; keep client input minimal (no end time/fee/status).
- [ ] Add handler with ownership resolution and `ResultDTO` failures.
- [ ] Use `BookingRepository` for any interval write; preserve lock + serializable + overlap re-check.
- [ ] Add a migration only for real schema changes; update maps/indexes.
- [ ] Add/update permission seed and controller policy; confirm SuperAdmin/User grants.
- [ ] Add mapper/response fields without leaking internal ids where the route is public.
- [ ] Add unit tests and SQL/HTTP tests for the specific risk.
- [ ] Update this guide if architecture, statuses, events, endpoints or limitations change.

### 17.2 New payment behavior

- [ ] Identify the persisted amount/currency/authority source.
- [ ] Keep gateway calls outside DB transactions and after attempt persistence.
- [ ] Define idempotency for duplicate callbacks/retries.
- [ ] Define behavior for `Pending`, `Initiated`, `Paid`, `Failed`, `Expired`, `RequiresReconciliation`.
- [ ] Define hold behavior and late-payment behavior.
- [ ] Verify redirect destination is server-configured and safe.
- [ ] Add fake-gateway unit/SQL/API tests; state real ZarinPal remains unverified.
- [ ] Do not expose merchant credentials or gateway internals in public DTO/logs.

### 17.3 New notification/event

- [ ] Add stable registry name and type mapping.
- [ ] Raise event in the aggregate in the same unit of work as the business change.
- [ ] Add notification factory mapping and recipient rule.
- [ ] Rely on outbox persistence; do not save notifications in the handler.
- [ ] Ensure unique source-event/recipient idempotency.
- [ ] Add replay/retry/dead-letter and ownership tests.
- [ ] Document intentional non-notification cases (no-show, unpaid hold, reconciliation).

### 17.4 New API endpoint

- [ ] Choose public/customer/admin route matching existing conventions.
- [ ] Add `[Authorize(Policy = "perm:...")]` or explicit `[AllowAnonymous]`.
- [ ] Add validator for required ids/page limits/reasons.
- [ ] Resolve ownership in the handler, not just the route.
- [ ] Use `BaseController.Send`/`HandleResult`; do not hand-roll HTTP status mapping.
- [ ] Add API test for 401/403/ownership/validation and happy path.
- [ ] Update endpoint table and permission list here.

---

## 18. Verification record and areas not fully inspected

### 18.1 Verified against source

- Project references, composition roots and middleware order.
- All booking, availability, payment, outbox, notification, conversation/message/attachment domain entities, enums, value objects and EF maps.
- Booking creation/reschedule/cancel/confirm/complete/no-show handlers and access rules.
- `ProviderAvailabilityCalculator`, `ProviderClock`, booking-window and policy rules.
- `BookingRepository` lock/transaction/overlap/outbox behavior.
- ZarinPal request/verify transport, payment service, callback, retry, expiry, public reference and result URL rules.
- Outbox serializer/registry/dispatcher/processor, SaveChanges integration, Quartz registration and jobs.
- Notification factories, handlers, repository, read APIs, SignalR scope.
- Conversation/message repositories, send/download handlers, file validator/storage, concurrency/cancellation tests.
- Controller routes, policies, permission seed definitions, bootstrap settings and API error mapping.
- EF migrations/entity maps for keys, indexes, delete behavior and soft-delete filters.
- Test project files, harness/fakes, concurrency/outbox/payment/API tests and actual suite results.

### 18.2 Not fully inspected

- Individual legacy user/role/permission/session/verification/captcha/report handlers and their DTOs; only their controllers, policies, seeding and persistence were reviewed. Do not treat this guide as a complete identity-module specification.
- Stimulsoft PDF report internals and email/captcha provider implementations.
- Real ZarinPal sandbox/production behavior, merchant panel configuration and callback delivery; only the transport code and fake-gateway tests were verified.
- Multi-instance Quartz scheduling, Redis cache deployment, production file storage, reverse proxy/IP allowlisting and production migration execution.
- Browser/front-end result page behavior; only the API redirect/status contract was tested.

### 18.3 Documentation validation

- All source/test links in this document are relative paths from `agents/`.
- Mermaid diagrams use only node/relationship syntax supported by standard Mermaid renderers.
- No credentials, connection strings, merchant ids or personal data are included.
- Where the implementation is incomplete, the relevant section says so explicitly rather than presenting it as finished.
