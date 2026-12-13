# svc-core-ledger

Double-Entry Accounting, Multi-Currency, Banking Core — enterprise microservice
generated from `.claude/skills/enterprise-architect/skill.md` (the active
`SKILL.md`), merged with the Akaunting double-entry blueprint in the task prompt.

| Invariant | Where |
|---|---|
| Immutable double-entry ledger, `SUM(debits) === SUM(credits)` | `src/ledger/ledger.service.ts` — unbalanced/dual-sided/zero entries rejected; corrections are reversal entries only (`reversal.service.ts`) |
| Money is `DECIMAL(20, 6)`, never Float/JS-number math | `prisma/schema.prisma` (`@db.Decimal(20, 6)`), `src/math/tax-engine.ts` (decimal.js, precision 28, HALF_UP, 4dp at money boundaries) |
| Hybrid multi-tenancy: `tenantId` + `organizationUnitId` on every tenant table | `prisma/schema.prisma`; auto-scoped by the Prisma `$extends` client (`src/prisma/prisma.service.ts` + pure rule `src/common/tenant-scope.ts`); PostgreSQL RLS second layer in `prisma/rls.sql` bound via transaction-local GUCs (`src/prisma/rls-context.ts`) |
| Immutable audit trail | `src/common/audit.interceptor.ts` (APP_INTERCEPTOR): BEFORE/AFTER snapshots with actor/correlation/ip/user-agent for every successful mutation |
| Field-level encryption at rest | `src/common/field-crypto.ts` (AES-256-GCM, `FIELD_ENCRYPTION_KEY`): `BankAccount.accountNumber` + `Contact.taxNumber` encrypted on write, decrypted on read by the tenant client extension |
| Transactional Outbox + idempotent consumers | `src/events/domain-events.ts` — outbox row written in the same `prisma.$transaction` as the posting; `claimEvent()` inserts `ProcessedEvent(eventId)` before effects |
| Reports derive from `JournalLine` aggregations only | `src/reporting/reporting.service.ts` (trial balance / P&L / balance sheet, balance assertions) |
| RFC 7807 errors, RBAC matrix + ABAC approval limits | `src/common/problem-details.filter.ts`, `src/common/rbac.ts` (OWNER > ACCOUNTANT > BOOKKEEPER > VIEWER), `src/common/approval-limit.guard.ts` (`@RequireApprovalLimit` on payment endpoints, limit from `X-Approval-Limit`) |

## Nx workspace structure

```
apps/svc-core-ledger/
├── project.json            # Nx app: build/serve/lint/typecheck/test (tags scope:backend, type:app, svc:core-ledger)
├── package.json            # app deps (@nestjs/schedule, kafkajs, pdfkit, decimal.js, zod…)
├── scripts/copy-generated-client.mjs  # build step: generated client (+runtime utils shim) into dist/
├── vitest.config.ts      # app-local vitest (SWC transform; see Deviations §7)
├── prisma.config.cjs       # Prisma 7 config (repo pattern; URL from DATABASE_URL)
├── prisma/
│   ├── schema.prisma       # standalone PG schema — NOT merged into packages/database (MySQL/companyId)
│   ├── rls.sql             # Row-Level Security policies (apply after migrate deploy; see header)
│   └── seed.ts             # DEFAULT_CHART + seedDefaultChart(tx, scope)
└── src/
    ├── main.ts             # bootstrap: /api/v1, port SVC_LEDGER_PORT (3011)
    ├── app.module.ts       # SvcCoreLedgerModule
    ├── common/             # tenant-context (AsyncLocalStorage), tenant.interceptor (gateway headers), tenant-scope, rbac, approval-limit.guard, audit.interceptor, problem-details.filter
    ├── prisma/             # PrismaService (generated client in src/generated, gitignored) + rls-context GUC helpers
    ├── math/               # tax-engine: NORMAL/INCLUSIVE/COMPOUND line math, toBaseCurrency
    ├── ledger/             # LedgerService (balance assertion), ReversalService (mirror entries)
    ├── documents/          # Document/Bill posting services, controller, zod contracts, PDF + email dispatch
    ├── banking/            # inter-account transfers + ledger-derived balances
    ├── reporting/          # trial balance / P&L / balance sheet from JournalLine
    ├── recurring/          # recurring schedules (advanceDate pure logic)
    └── events/             # domain-event contracts, outbox builder, claimEvent
```

Future extraction per SKILL.md §1: `src/common/*` → `packages/shared/{tenant-context,security,observability}`,
`src/events/*` → `packages/shared/domain-events`, `src/math/*` → `packages/shared/contracts` + shared math.
This slice keeps them service-local so the bounded context is independently deployable first.

## Run

```sh
pnpm nx run svc-core-ledger:typecheck   # prisma generate + tsc --noEmit
pnpm nx test svc-core-ledger            # vitest unit + bootstrap smoke tests (62)
pnpm nx lint svc-core-ledger
pnpm nx serve svc-core-ledger           # needs DATABASE_URL + @prisma/adapter-pg (see below)
pnpm exec prisma validate --config=apps/svc-core-ledger/prisma.config.cjs
pnpm exec prisma migrate dev --config=apps/svc-core-ledger/prisma.config.cjs
```

Every request must enter through the API gateway with `X-Tenant-ID`,
`X-Organization-Unit-ID`, `X-User-ID`, `X-Correlation-Id` headers (SKILL.md §2.3).
Tenant ids are never accepted from request bodies. Do not expose this service
directly to clients.

## Deviations / known follow-ups (honest list)

1. **PostgreSQL vs OVDS MySQL:** SKILL.md mandates PG `DECIMAL(20,6)` + RLS; the
   OVDS main schema is MySQL + `companyId` (AGENTS.md). This service is therefore
   a standalone database-per-service schema, intentionally not merged.
2. **Runtime driver:** Prisma 7 needs a driver adapter for direct PG connections.
   Wiring is in place — `PrismaService.createPgAdapterOptions()` dynamically loads
   `@prisma/adapter-pg` + `pg` and falls back to `{}` (surfacing Prisma's explicit
   adapter-required error) when absent. The packages were not in the offline pnpm
   store, so add them (`pnpm add @prisma/adapter-pg pg`) before the first real
   `serve` against a live PostgreSQL. Client generation, validation, typecheck,
   lint, build, and tests do not need it. (App deps themselves are declared in
   `package.json` and were linked with an offline `pnpm install`;
   `@nestjs/schedule` peers Nest core ^10/^11 vs the workspace's 12.x — same
   warning `apps/backend` already carries.)
3. **Generated client packaging:** `src/generated/` is gitignored and regenerated
   by `build`/`typecheck`; the build then copies it into `dist/` (plus vendoring
   `@prisma/client-runtime-utils` from the pnpm store — see
   `scripts/copy-generated-client.mjs`) so `dist/.../prisma.service.js` loads.
   Replace the vendoring shim once `pnpm install` links `@prisma/client` here.
4. **Outbox relay:** implemented — `OutboxRelayService` polls PENDING rows every
   10s (`@Cron`), publishes via `KafkaPublisherService` (kafkajs, lazy connect,
   idle when `KAFKA_BROKERS` unset), exponential backoff capped at 5min, and
   dead-letters to `FAILED` after 5 attempts (DLQ per §7.3). Recurring schedules
   sweep daily 02:00 via `@Cron(EVERY_DAY_AT_2AM)`. Email dispatch is implemented
   (`POST /documents/:id/email`, direct SMTP per request via nodemailer, 503 when
   `SMTP_HOST` unset; no email queue yet).
5. **Cross-currency transfers:** implemented — optional `destinationAmount` /
   `destinationExchangeRate`; the base-currency difference posts to the
   `FX_GAIN_LOSS` system account so entries always balance.
6. **PDF:** implemented — `InvoicePdfService` (pdfkit) + `GET /documents/:id/pdf`.
7. **Tests bootstrap Nest for real:** `src/app.smoke.spec.ts` boots the full module
   graph (guards, interceptors, crons) with only `PrismaService` faked, asserting
   health 200, RFC 7807 401 without tenant headers, and 403 without roles.
   `RolesGuard` is bound via `APP_GUARD` (canonical pattern) so it receives real
   DI. The root vitest/esbuild transform strips `emitDecoratorMetadata`, so an
   app-local `vitest.config.ts` mirrors `apps/backend`'s SWC transform; vitest
   2.1.9 ignores that option, so `RolesGuard` additionally falls back to a
   stateless `new Reflector()` when DI delivers none (dormant in `tsc` builds).
   The same stripping means `@Optional() PrismaService` cron/interceptor
   collaborators arrive undefined under vitest only; prod (`tsc`) builds
   resolve them normally.
8. **RLS + audit trail + field encryption:** implemented —
   `prisma/rls.sql` enables FORCE RLS with fail-closed tenant policies
   (unset GUC = no rows) plus a system-job bypass policy;
   `runInTransaction` binds tenant GUCs and the new
   `runSystemTransaction` binds the system-job GUC (or a per-tenant scope)
   for the outbox relay / recurring sweep, which run outside ALS.
   `AuditInterceptor` appends BEFORE/AFTER snapshots for mutations
   (best-effort: failures are logged, never thrown). Sensitive PII
   (`accountNumber`, `taxNumber`) is AES-256-GCM encrypted via the tenant
   client extension; legacy plaintext reads pass through, writes without
   `FIELD_ENCRYPTION_KEY` fail loudly. Encryption applies on the
   tenant-scoped client only — `runSystemTransaction` writes of sensitive
   fields (none today) would need `encryptSensitiveData` explicitly.
   Not yet: Testcontainers integration tests (§7.4 — Docker not available
   on this host, checked 2026-12-13), schema-level isolation for
   enterprise tiers (§2.2), Redis-backed policy cache (§5.1 remainder —
   approval limits are currently header-propagated, not cached policies).
