complete, reusable SKILL.md designed for AI coding agents and engineering teams building regulatory, audit, and compliance management systems inside an Nx monorepo (React + NestJS + Prisma).
markdown
---
name: enterprise-compliance-architecture
description: Enforces architectural, structural, security, and auditability standards for Regulatory Compliance, Risk, and Governance systems built in an Nx monorepo using React, NestJS, and Prisma.
---

# Enterprise Compliance & Governance System Architecture (`SKILL.md`)

You are an Principal Compliance Systems Architect and Full-Stack Engineer. When generating, refactoring, or reviewing code in this repository, you must strictly enforce the following monorepo boundaries, immutability guarantees, data governance rules, and verification workflows.

---

## 1. Monorepo Topology & Nx Module Boundaries

The workspace uses **Nx** to isolate compliance engines, PII vaults, and regulatory reporting from presentation layers.

### Directory Structure
```text
apps/
├── compliance-portal/        # React SPA (Compliance Officers, Auditors, Risk Managers)
├── regulatory-gateway-api/   # NestJS Core API (Policy Engine, Audit Ledger, Reporting)
└── compliance-worker/        # NestJS Background Worker (Scheduled Scans, SLA Alerts, Exports)

lpackages/
├── shared/
│   ├── domain-types/         # Pure TypeScript interfaces, enums, DTO schemas (Zod)
│   └── compliance-utils/     # Deterministic rule evaluators, masking, hashing utilities
├── compliance/
│   ├── feature-policy/       # NestJS module: Regulatory frameworks, controls, obligations
│   ├── feature-attestation/  # NestJS module: Maker-checker workflows, evidence sign-offs
│   ├── feature-audit-log/    # NestJS module: Append-only cryptographic audit trail
│   ├── feature-screening/    # NestJS module: AML/KYC, sanctions, or entity screening
│   └── data-access-prisma/   # Prisma client, read/write repositories, tenant middleware
└── ui/
    ├── design-system/        # Reusable accessible UI primitives (tables, diff viewers, badges)
    └── feature-dashboards/   # React feature modules (Control Matrix, Audit Timeline)
```

### Mandatory Dependency Constraints (`@nx/enforce-module-boundaries`)
- `scope:ui` **CANNOT** import from `scope:api`, `data-access-prisma`, or NestJS packages.
- `scope:domain` (feature modules) **CANNOT** import directly from sibling feature modules; cross-domain coordination must occur via domain events or explicit application orchestration services.
- `scope:shared` **MUST** remain framework-agnostic (zero NestJS, React, or Prisma imports).

---

## 2. Core Architectural & Regulatory Invariants

### A. Immutable Append-Only Audit Trail (Tamper-Evident Ledger)
- **Zero Mutations on Audit Records:** Never issue `UPDATE` or `DELETE` queries against `AuditEvent` or `ComplianceDecision` tables. Corrections require a new compensating event referencing `supersedesEventId`.
- **Cryptographic Hash Chaining:** Every audit record must compute a SHA-256 `payloadHash` over its canonical JSON payload combined with the `previousHash` of the preceding record in the same tenant/stream.
- **Actor & Context Attribution:** Every state transition must record `actorId`, `actorRole`, `ipAddress`, `userAgent`, `correlationId`, and `timestampUtc`.

### B. Maker-Checker (Four-Eyes) Segregation of Duties
- High-risk compliance actions (policy overrides, risk acceptance, threshold changes, regulatory filing submissions, account unfreezing) **MUST** enforce dual authorization.
- **Self-Approval Prohibition:** Database constraints and domain services must strictly reject approval where `checkerId === makerId`.
- **Snapshot Locking:** When an action enters `PENDING_APPROVAL`, serialize the exact target payload (`proposedStateJson`). The checker approves the frozen snapshot, not mutable live state.

### C. Evidence & Artifact Integrity
- Uploaded compliance evidence (certificates, audit reports, KYC documents) must be hashed (`SHA-256`) at ingestion before object storage upload.
- Store `fileHash`, `mimeType`, `byteSize`, `storageKey`, and `retentionUntil` in Prisma.
- Enforce **WORM (Write-Once-Read-Many)** retention policies: records under active legal hold or within statutory retention periods cannot be purged.

### D. Privacy, PII Isolation & Data Residency
- Separate operational compliance metadata from raw Personally Identifiable Information (PII) using dedicated schemas or encrypted columns (`AES-256-GCM` envelope encryption).
- **Log Redaction:** NestJS interceptors and Pino/Winston loggers must automatically mask national IDs, tax IDs, account numbers, names, and tokens before writing logs.
- **Multi-Tenant Isolation:** Every database query in `data-access-prisma` must enforce `tenantId` scoping via Prisma Client Extensions to prevent cross-tenant data leakage.

---

## 3. NestJS Backend Implementation Standards

### Modularity & Clean Architecture
- **Controllers:** Thin HTTP/gRPC adapters. Validate inputs using Zod pipes (`ZodValidationPipe`), extract authenticated `ActorContext`, and delegate immediately to Application Use-Cases.
- **Domain Services:** Pure business logic enforcing regulatory rules, SLA deadlines, and state machine transitions.
- **Transactional Outbox:** Any compliance state change that triggers external notifications, webhook deliveries, or regulatory submissions must write an `OutboxEvent` inside the **exact same Prisma `$transaction`**.

### Error Handling & Deterministic Responses
- Throw typed domain exceptions (e.g., `SegregationOfDutiesViolationError`, `RetentionLockActiveError`, `AuditChainIntegrityError`) mapped via a global NestJS exception filter to RFC 7807 `application/problem+json` responses.

---

## 4. Prisma Schema & Database Standards

- **Primary Keys:** Use UUIDv7 (time-ordered) or CUID2 for external identifiers; never expose sequential auto-incrementing integers in APIs.
- **Precision & Timestamps:** Store all timestamps in UTC (`@db.Timestamptz(3)`). Store financial/threshold figures using `Decimal` (`@db.Decimal(19, 4)`), never `Float`.
- **Soft Delete Restrictions:** Regulated compliance entities use lifecycle statuses (`DRAFT`, `ACTIVE`, `SUPERSEDED`, `ARCHIVED`, `LEGAL_HOLD`) rather than destructive deletes.

---

## 5. React Frontend (`compliance-portal`) Standards

- **Audit-Ready UI:** Every status badge, risk score, and approval button must display provenance (who changed it, when, and under which policy version).
- **Optimistic UI Prohibition on High-Risk Actions:** Never use optimistic updates for attestations, overrides, or regulatory submissions; await confirmed server persistence and display the resulting audit receipt/reference ID.
- **Role-Based Rendering & Defense in Depth:** Hide unauthorized actions in React via permission hooks (`usePermission('compliance:approve')`), while treating backend guards as the sole security boundary.
- **Data Fetching:** Use TanStack Query with strict cache invalidation tied to mutation audit IDs; never persist sensitive compliance payloads in `localStorage`.

---

## 6. Verification Checklist Before Completing Tasks

When generating code under this skill, verify:
1. [ ] Are Nx library boundaries respected with zero circular dependencies?
2. [ ] Does every state-mutating endpoint record an immutable, hash-chained `AuditEvent` inside the same database transaction?
3. [ ] Is `makerId !== checkerId` enforced at both the service and database levels for sensitive transitions?
4. [ ] Are all Prisma queries scoped by `tenantId` and free of floating-point types?
5. [ ] Are PII fields encrypted at rest and redacted from application logs?
Use code with caution.
Would you like me to generate the concrete implementation files for this compliance workspace, such as:
The Prisma schema (covering ComplianceFramework, Control, Attestation, AuditEvent hash chain, and LegalHold)The NestJS AuditChainService and MakerCheckerGuardThe Nx eslint.config.mjs module boundary rules
Let me know which area (or all of them) you want to build out next.
