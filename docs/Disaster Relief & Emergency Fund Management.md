Below is a production-grade SKILL.md designed for AI coding agents working inside an Nx monorepo using React, NestJS, and Prisma. It enforces strict financial ledger integrity, emergency disbursement workflows, donor transparency, and multi-agency disaster coordination.
markdown
---
name: disaster-fund-architecture
description: Enforces architectural, structural, domain, and audit compliance standards for a Disaster Relief & Emergency Fund Management System built in an Nx monorepo (React, NestJS, Prisma). Apply when generating features, schemas, API endpoints, ledgers, or UI workflows for disaster declarations, donor pledges, fund allocations, beneficiary verification, or emergency disbursements.
---

# Disaster Relief & Emergency Fund Management — Architectural & Structural Skill

## 1. System Architecture & Nx Workspace Topology

All code resides in a strictly modular Nx monorepo. Enforce dependency constraints via `@nx/enforce-module-boundaries` so financial ledger logic, beneficiary PII, and emergency workflows remain cleanly decoupled.

```text
apps/
├── relief-portal/              # React SPA (Donor Portal, Agency Ops, Field Disbursement)
├── field-offline-pwa/          # React PWA (Offline-first field registration & voucher redemption)
└── fund-core-api/              # NestJS REST/GraphQL API & Event Orchestrator
packages/
├── shared/
│   ├── kernel/                 # Base Domain Events, Result<T, E>, Idempotency utilities
│   ├── ui-kit/                 # Accessible design system components (WCAG AA, high-contrast field mode)
│   └── contracts/              # Shared DTOs, Zod schemas, OpenAPI types
├── domain/
│   ├── disaster-events/        # Disaster declarations, geographic zones, severity tiers, appeals
│   ├── fund-ledger/            # Double-entry fund accounting, restricted vs. unrestricted pools
│   ├── donor-pledges/          # Donor profiles, pledges, payment gateway webhooks, tax receipts
│   ├── beneficiary-registry/   # Household registration, deduplication, vulnerability scoring, PII vault
│   ├── disbursement-engine/    # Aid packages, e-vouchers, mobile money/bank payouts, reconciliation
│   └── audit-compliance/       # Immutable audit logs, anti-fraud checks, donor transparency reports
└── infrastructure/
    ├── prisma-client/          # Prisma schema, migrations, read-replica routing, soft-delete middleware
    └── messaging/              # Outbox pattern, BullMQ/Kafka workers for async payouts & SMS alerts
```

### Nx Module Boundary Rules
- `scope:domain` libraries **cannot** import from `scope:app` or other `scope:domain` libraries directly; cross-domain orchestration happens via domain events (`packages/shared/kernel`) or application-layer facades.
- `scope:ui` (React) **cannot** import `@prisma/client` or NestJS decorators.
- Only `domain:beneficiary-registry` may access unmasked Beneficiary PII tables. Other domains reference `beneficiaryId` (UUIDv7) only.

---

## 2. Core Financial & Domain Invariants

1. **Zero Floating-Point Math**:
   - Store all monetary figures in minor units (`BigInt` cents/santim) or fixed-point `Decimal(19, 4)` in PostgreSQL/Prisma.
   - Use `decimal.js` or integer arithmetic in TypeScript. Never use native JS `number` for currency calculations.
2. **Restricted vs. Unrestricted Fund Segregation (Fund Accounting)**:
   - Every incoming donation or grant belongs to a specific `FundPool` (`UNRESTRICTED`, `DISASTER_SPECIFIC`, `SECTOR_RESTRICTED` such as Medical, Shelter, Food, or `GEO_RESTRICTED`).
   - Outgoing disbursements **must** validate that the source `FundPool` restrictions match the target disaster, sector, and geographic zone before committing.
   - Overhead/administrative fee deductions must be explicitly recorded as separate double-entry ledger lines capped by pool-specific rules.
3. **Immutable Double-Entry Ledger**:
   - Never update a `LedgerEntry` or `Disbursement` amount after posting. Corrections require a `REVERSAL` entry referencing `originalEntryId` and an authorized audit reason.
   - Every ledger transaction must balance (`SUM(debits) === SUM(credits)` per currency).
4. **Idempotency & Concurrency Control**:
   - All donation webhooks, pledge confirmations, and payout triggers require an `idempotencyKey` (`UUIDv4`) stored with a unique database constraint.
   - Use pessimistic row locking (`SELECT ... FOR UPDATE`) or optimistic concurrency (`version` field) when reserving funds from a `FundPool` to prevent overdrafts during rapid emergency surges.
5. **Beneficiary Deduplication & Fraud Prevention**:
   - Enforce household-level deduplication using hashed national IDs / biometric tokens / phone numbers (`SHA-256` + pepper) before approving aid.
   - Enforce cooling-off periods and maximum aid caps per household per disaster event.

---

## 3. Prisma Schema Standards (`packages/infrastructure/prisma-client`)

- **Primary Keys**: Use `@id @default(uuid(7))` for time-ordered, index-friendly identifiers.
- **Temporal & Multi-Currency Support**: Store timestamps in UTC (`DateTime @db.Timestamptz(3)`). Store explicit ISO-4217 `currencyCode` (`ETB`, `USD`, `EUR`, etc.) on every monetary record alongside exchange rate snapshots (`fxRateToBase`) at transaction time.
- **Auditability**: Include `createdAt`, `updatedAt`, `createdBy`, and `correlationId` on all state-mutating models. Never hard-delete financial or beneficiary records.

### Canonical Core Models
```prisma
enum FundRestrictionType {
  UNRESTRICTED
  DISASTER_SPECIFIC
  SECTOR_RESTRICTED
  GEO_RESTRICTED
}

enum DisbursementStatus {
  DRAFT
  PENDING_APPROVAL
  APPROVED
  QUEUED_FOR_PAYOUT
  DISBURSED
  FAILED
  REVERSED
}

model DisasterEvent {
  id              String   @id @default(uuid(7))
  code            String   @unique // e.g., "FLOOD-2026-HR-01"
  name            String
  severityLevel   Int      // 1 (Localized) to 5 (National Catastrophe)
  affectedRegions Json     // GeoJSON or administrative region codes
  status          String   // ACTIVE, RECOVERY, CLOSED
  declaredAt      DateTime @db.Timestamptz(3)
  closedAt        DateTime? @db.Timestamptz(3)
  fundPools       FundPool[]
  createdAt       DateTime @db.Timestamptz(3) @default(now())
  updatedAt       DateTime @db.Timestamptz(3) @updatedAt
}

model FundPool {
  id                String              @id @default(uuid(7))
  disasterEventId   String?
  disasterEvent     DisasterEvent?      @relation(fields: [disasterEventId], references: [id])
  name              String
  restrictionType   FundRestrictionType
  restrictedSector  String?             // WASH, SHELTER, FOOD, HEALTH, CASH
  currencyCode      String              @db.VarChar(3)
  availableBalance  Decimal             @db.Decimal(19, 4)
  reservedBalance   Decimal             @db.Decimal(19, 4)
  adminFeeCapBps    Int                 @default(500) // Max admin fee in basis points (e.g., 500 = 5.00%)
  version           Int                 @default(0) // Optimistic lock
  ledgerEntries     LedgerEntry[]
  createdAt         DateTime            @db.Timestamptz(3) @default(now())
  updatedAt         DateTime            @db.Timestamptz(3) @updatedAt
}

model LedgerEntry {
  id              String   @id @default(uuid(7))
  transactionId   String   // Groups balanced debit/credit legs
  fundPoolId      String
  fundPool        FundPool @relation(fields: [fundPoolId], references: [id])
  entryType       String   // DEBIT | CREDIT
  category        String   // DONATION_IN, ALLOCATION_RESERVE, DISBURSEMENT_OUT, ADMIN_FEE, REVERSAL
  amount          Decimal  @db.Decimal(19, 4)
  currencyCode    String   @db.VarChar(3)
  referenceType   String   // PLEDGE, DISBURSEMENT, ADJUSTMENT
  referenceId     String
  idempotencyKey  String   @unique
  postedAt        DateTime @db.Timestamptz(3) @default(now())
  postedBy        String
}
```

---

## 4. NestJS Backend Architecture (`apps/fund-core-api`)

- **Layered CQRS / Clean Architecture**:
  - `Controllers`: Validate input via `ZodValidationPipe`, enforce RBAC/ABAC guards, extract `X-Idempotency-Key` and `X-Correlation-Id`.
  - `Command Handlers`: Execute business invariants inside `prisma.$transaction()` with `IsolationLevel.Serializable` or explicit row locks for balance mutations.
  - `Domain Events & Outbox`: Persist domain events (`FundAllocatedEvent`, `DisbursementApprovedEvent`) in an `OutboxMessage` table within the same DB transaction so payment workers and SMS/email receipt generators never miss an event.
- **Approval Workflows (Maker-Checker)**:
  - Disbursements above configurable severity/amount thresholds require multi-signature approval (`MAKER` != `CHECKER`).
  - Emergency "Fast-Track" mode (activated only during `severityLevel >= 4`) allows pre-authorized batch disbursements with mandatory post-disbursement audit flagging within 48 hours.
- **Payment & Rail Adapters**:
  - Abstract payout rails behind an `IPayoutProvider` interface supporting Mobile Money (e.g., Telebirr, M-Pesa), Bank Transfers (RTGS/ACH), and Offline Cryptographic QR Vouchers for areas with degraded connectivity.

---

## 5. React Frontend Architecture (`apps/relief-portal` & `apps/field-offline-pwa`)

- **Feature-Sliced Design**: Organize UI modules by domain (`features/disaster-dashboard`, `features/donor-checkout`, `features/beneficiary-intake`, `features/disbursement-batch`).
- **State & Data Synchronization**:
  - Use **TanStack Query** for server state with strict cache invalidation on ledger mutations.
  - For `field-offline-pwa`, use **IndexedDB (Dexie.js)** + background sync queues so field officers can register households and issue signed offline aid vouchers without internet connectivity, reconciling conflicts upon reconnection.
- **Real-Time Donor Transparency**:
  - Provide public, anonymized fund-tracking views showing total pledged vs. received vs. disbursed funds broken down by disaster event, sector, and geographic region—backed by aggregated read-models, never raw transactional queries.
- **Security & PII Masking**:
Use code with caution.
• Mask national IDs, phone numbers, and bank/mobile-money accounts by default in React tables (***-***-4821), requiring explicit permissioned reveal actions that write to the audit log.

<FollowUp>
If you'd like to expand this `SKILL.md` into concrete implementation files, let me know which part to generate next:
* **Full Prisma Schema** (including Beneficiary PII vault, Aid Packages, Payment Webhooks, and Outbox models)
* **NestJS Double-Entry Ledger & Fund Reservation Service** (with pessimistic locking and idempotency)
* **Offline-First Field PWA Sync Architecture** (for degraded-network beneficiary registration and QR voucher redemption)
* **Local Regulatory & Payment Rail Adapters** (e.g., Ethiopian Disaster Risk Management Commission reporting, ETB/Telebirr/CBE Birr integration)
</FollowUp>
