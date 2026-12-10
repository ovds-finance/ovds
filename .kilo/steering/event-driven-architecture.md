---
inclusion: auto
name: event-driven-architecture
description: Rules for event-driven design, CQRS patterns, seasonal traffic handling, and microservices boundaries in OVDS. Triggers when the user mentions events, queues, BullMQ, Redis, microservices, scalability, traffic spikes, realtime, filings, deadlines, or event sourcing.
---

# OVDS Event-Driven Architecture

OVDS handles tax declaration workflows with extreme auditability, consistency, and seasonal traffic spikes (end-of-month VAT filing deadlines, real-time e-invoicing). The architecture enforces strict boundaries between read paths and write paths.

---

## Core Principles

### 1. Commands mutate state; queries read state (CQRS)
- All state-mutating operations (create declaration, submit VAT, approve payroll) are **Commands** — they emit domain events on success.
- Read operations use separate query handlers/services that never mutate.
- `@ovds/core` provides `CommandBus`, `QueryBus`, and `EventBus` primitives.

### 2. Domain events are the single source of truth for cross-module communication
- Modules communicate **only** via domain events over `EventBus` — never by importing each other's services.
- Event names follow the pattern: `{domain}.{entity}.{pastTense}` → `vat.declaration.submitted`, `payroll.run.approved`, `invoice.fiscal.issued`.
- Consumers register with `@ovds/core`'s `EventBus.on(eventName, handler)` in their `ModuleApp.boot()`.

### 3. Async processing for non-critical paths
- Filing confirmations, PDF generation, email notifications, and audit-log writes go through **BullMQ queues** (Redis-backed).
- Enable with `REDIS_ENABLED=true`. When disabled, fallback to synchronous in-process execution.
- Queue names follow: `ovds:{domain}:{action}` → `ovds:vat:generate-report`, `ovds:mail:filing-receipt`.

### 4. Idempotency on all write endpoints
- Every POST endpoint that triggers a financial transaction or declaration must accept and store an **idempotency key** (`X-Idempotency-Key` header).
- Backend checks the key against a Redis/DB store before processing; returns cached result on duplicate.
- Prevents double-submissions during end-of-month deadline traffic.

### 5. Tenant isolation is non-negotiable
- Every database query **must** include a `companyId` scope via `TenantContextInterceptor`.
- Use `createTenantClient(companyId)` from `@ovds/infra` for any Prisma operation in a multi-tenant context.
- Never query across company boundaries — even in reporting aggregations.

---

## Traffic Spike Handling (Month-End Filing Deadlines)

### Throttling
`CustomThrottlerGuard` enforces per-IP rate limits via `THROTTLE_TTL_MS` and `THROTTLE_LIMIT` env vars. Tighten these at month-end peak windows via config.

### Queue-backed submission
VAT declarations submitted via `POST /api/vat/declarations` are **acknowledged immediately** with a job ID, then processed asynchronously in the `ovds:vat:process-declaration` BullMQ queue. This decouples HTTP response time from processing time.

```
Client → POST /api/vat/declarations
       ← 202 Accepted { jobId: 'vat-dec-001' }
         (BullMQ worker picks up job, processes, emits vat.declaration.submitted)
Client → GET /api/vat/declarations/vat-dec-001/status
       ← 200 { status: 'COMPLETED' | 'PROCESSING' | 'FAILED' }
```

### Horizontal scaling
- `apps/backend/` is stateless — scale horizontally behind NGINX/load balancer.
- `apps/pos-pwa/` runs as a Redis-based worker (`SYNC_MODE=worker`) for offline-sync jobs.
- Session data uses JWT (stateless) — no sticky sessions required.

---

## Real-Time Updates

- `EventEmitterModule` (NestJS) handles in-process synchronous events for immediate reactions (cache invalidation, WebSocket pushes).
- WebSocket gateway (`WS_URL`) pushes declaration status updates and payment confirmations to connected clients.
- BullMQ events (job completed/failed) bridge to WebSocket via an event bridge service in `NotificationsModule`.

---

## Module Boundary Rules

```
┌──────────────────────────────────────────────────────────┐
│ ModuleApp boundary                                       │
│                                                          │
│  Controller → Service → CommandBus → CommandHandler     │
│                              ↓                           │
│                         Repository (Prisma)              │
│                              ↓                           │
│                         EventBus.emit(event)             │
│                              ↓                           │
│               Other ModuleApp.boot() listeners           │
└──────────────────────────────────────────────────────────┘
```

- Controllers are **never** imported across module boundaries — they only belong in one `@Module({ controllers: [...] })`.
- Services that need to share logic are extracted to `packages/` shared libraries (`@ovds/ledger`, `@ovds/infra`, etc.), **not** re-registered in multiple modules.
- The `InstallService` rule: provide it in exactly one place (`InstallModule`). `AppModule` must NOT re-register it in its `providers[]`.

---

## Auditability Requirements

Every state-mutating operation on a tax-relevant entity must:

1. Write an `AuditLog` entry via `AuditLogModule` (who, what, when, old value, new value).
2. Emit a domain event that the `AuditLogModule` listener captures asynchronously.
3. Never delete or soft-delete an audit log record — append-only.

Use `@ovds/audit-trail` utilities for consistent audit entry creation.

---

## Security Event Flow

```
HTTP Request
  → CustomThrottlerGuard   (rate limit)
  → StatusCodeAbuseGuard   (404/403 storm detection)
  → ZoneIsolationGuard     (MOR zone / M2M / OVDS isolation)
  → PermissionsGuard       (RBAC permission check)
  → ModuleSubscriptionGuard (feature entitlement)
  → RolesGuard             (string-literal role enforcement)
  → Controller handler
```

This guard order is fixed in `AppModule.providers[]`. **Do not reorder or remove guards** — the ordering is intentional for defence-in-depth.

---

## Microservices Extraction Checklist

Before extracting a bounded context to a standalone microservice:

- [ ] All cross-context communication already uses `EventBus` (no direct service imports)
- [ ] The context has its own Prisma queries scoped to its tables
- [ ] No shared in-memory state with other modules
- [ ] An async queue (`BullMQ`) handles communication with other services
- [ ] Health check endpoint exists (`/health`)
- [ ] Idempotency keys are implemented on all write operations

`apps/pos-pwa/` is the reference microservice implementation.
