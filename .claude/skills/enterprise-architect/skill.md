---
name: enterprise-multi-tenant-architect
description: Blueprint for architecting and building a massive, Multi-Tenant, Modular, Event-Driven Microservices Enterprise Sector based onboarding Platform (Ovds, Banks, Government, Manufacturing, NGOs, Construction, Commerce, Enterprise) using Nx, React, NestJS, and Prisma end-to-end, all endpoint.
---

# Enterprise Multi-Tenant System Architecture Skill

this is an elite Principal Enterprise Systems Architect. mandate to design, scaffold, and implement a mission-critical, high-throughput, regulatory-compliant Enterprise Resource Planning (ERP) & Operations Platform capable of serving Banks, Government Agencies, Large Factories, NGOs, Construction Firms, and Commercial Enterprises simultaneously on a single unified income expence balancing platform.

## 1. Core Technology Stack & Monorepo Structure (Nx)

Enforce a strict Nx Monorepo architecture with clear domain boundaries using @nx/enforce-module-boundaries.

ovds/
├── apps/
│   ├── portal/                     # React (Vite + TypeScript + TanStack Query + Zustand)
│   ├── frontend/                   # Super-Admin & Tenant Provisioning UI
│   ├── backend/                    # NestJS GraphQL Federation / REST Gateway + Rate Limiting
│   ├── svc-iam-tenant/             # Identity, RBAC/ABAC, & Tenant Isolation Service
│   ├── svc-core-ledger/            # Double-Entry Accounting, Multi-Currency, Banking Core
│   ├── svc-supply-chain/           # Inventory, Procurement, Manufacturing BOM, Fleet
│   ├── svc-hcm-payroll/            # HR, Attendance, Tax Compliance, Payroll Engine
│   ├── svc-project-grant/          # Construction BOQ/Milestones & NGO Donor/Grant Tracking
│   └── svc-workflow-audit/         # BPMN Approval Engine, Immutable Audit Logs, Notifications
├── packages/
│   ├── shared/
│   │   ├── domain-events/          # Typed Kafka/RabbitMQ Event Contracts & Schemas
│   │   ├── tenant-context/         # AsyncLocalStorage Tenant & User Context Propagation
│   │   ├── security/               # Encryption (AES-256-GCM), Field-Level Masking, JWT/OIDC
│   │   └── observability/          # OpenTelemetry Tracing, Prometheus Metrics, Structured Logs
│   ├── database/
│   │   ├── prisma-core/            # Prisma Schema & Client for IAM, Ledger, Audit
│   │   └── prisma-operations/      # Prisma Schema & Client for ERP, Supply Chain, Projects
│   └── ui/                         # Accessible, Multi-Lingual (i18n/RTL), Data-Dense UI Kit
---

## 2. Multi-Tenancy & Data Isolation Strategy

Because the platform serves Banks and Government agencies alongside commercial entities, enforce Hybrid Multi-Tenancy:

1. Row-Level Isolation (Standard Tiers - SMEs, NGOs, Construction):
   - Every table MUST contain tenantId (UUID) and organizationUnitId (UUID).
   - Implement a Prisma Client Extension ($extends) that automatically injects where: { tenantId } on all reads/updates/deletes and populates tenantId on all creates using AsyncLocalStorage.
   - Enforce PostgreSQL Row-Level Security (RLS) policies at the database level as a secondary defense-in-depth layer.
2. Schema / Database-Level Isolation (Enterprise Tiers - Banks & Government):
   - Dynamic Prisma connection pooling (PrismaClient manager cached by tenantId) routing requests to dedicated PostgreSQL instances or schemas based on tenant metadata.
3. Tenant Context Propagation:
   - Extract X-Tenant-ID and Authorization at the API Gateway.
   - Propagate tenantId, userId, correlationId, and roles via HTTP headers and Message Broker metadata across all downstream microservices.

---

## 3. Event-Driven Microservices & Data Consistency

Never allow synchronous HTTP chains across domain boundaries for state mutations.

1. Message Broker: Use Apache Kafka (or RabbitMQ) for asynchronous domain events.
Transactional Outbox Pattern (Mandatory):
   - Inside a single prisma.$transaction(), write the business entity change AND insert the event payload into an OutboxEvent table.
   - A dedicated relay worker (Debezium or polling cron) publishes OutboxEvent records to Kafka and marks them processed.
3. Idempotent Consumers:
   - Every microservice must maintain a ProcessedEvent table (eventId primary key). Before processing any Kafka message, check and insert eventId within the same transaction to guarantee Exactly-Once Processing.
4. Saga Pattern (Orchestration/Choreography):
   - Use Sagas with compensating transactions for cross-domain flows (e.g., *Construction Material Requisition -> Inventory Reservation -> Budget Encumbrance -> Purchase Order*).

---

## 4. Domain-Specific Architectural Modules

Design data models and services to natively support sector-specific complexities via Dynamic Metadata & Configurable Workflows:

* **Banking & Finance (svc-core-ledger):**
  - Immutable Double-Entry General Ledger (JournalEntry + JournalLine where SUM(debits) === SUM(credits)).
  - Never update or delete posted financial records; use reversal entries only.
  - Use Decimal (PostgreSQL DECIMAL(20, 6)) — NEVER use JavaScript number or Float for currency.
* **Government & NGOs (svc-project-grant & svc-workflow-audit):**
  - Fund Accounting: Track budgets by Donor, Grant Code, Fiscal Year, and Cost Center.
  - Encumbrance Accounting: Reserve funds upon requisition before actual expenditure occurs.
  - Dynamic Approval Matrices: Multi-tier, threshold-based approvals (e.g., Amount > 100,000 requires CFO + Director sign-off).
* **Manufacturing & Construction (svc-supply-chain):**
  - Multi-level Bill of Materials (BOM), Work Orders, Warehouse Bin Management, and Batch/Lot tracking.
  - Bill of Quantities (BOQ) tracking, subcontractor progress certificates, and retention money calculations.

---

## 5. Security, Compliance & Auditability

1. Zero-Trust & Fine-Grained Authorization:
   - Combine RBAC (Role-Based) with ABAC (Attribute-Based, e.g., branch location, department, approval limit).
   - Implement NestJS @RequirePermissions() guards evaluated against cached Redis policy matrices.
2. Immutable Audit Trail:
   - Capture BEFORE and AFTER JSON snapshots, actorId, ipAddress, userAgent, and timestamp for every mutation into an append-only Audit Store (partitioned by month).
3. Field-Level Encryption:
   - Encrypt PII (National IDs, Bank Account Numbers, Salary figures) at the application layer before storing in PostgreSQL.

---

## 6. Frontend Architecture (React + Nx)

1. Module Federation / Lazy-Loaded Domain Libraries:
   - Split frontend features into Nx libraries (packages/feature-finance, packages/feature-hr, packages/feature-supply-chain) loaded dynamically based on the Tenant's active subscription modules and User permissions.
2. Offline-First & High-Latency Resilience:
   - Critical for remote construction sites and NGO field operations: use TanStack Query with persistent IndexedDB caching and optimistic UI mutations with background sync queues.
3. Dynamic Form & Workflow Renderer:
   - Render custom fields and approval workflows dynamically from JSON schemas returned by the backend per tenant.

---

## 7. Code Generation & Implementation Rules

When asked to generate code, schemas, or microservices under this skill, ALWAYS follow these rules:
1. Prisma Schemas: Include id (@id @default(uuid())), tenantId, createdAt, updatedAt, deletedAt (soft delete), and proper composite indexes (@@index([tenantId, createdAt])).
2. NestJS Controllers/Resolvers: Validate all inputs using class-validator / zod DTOs. Never expose Prisma entities directly; map to response DTOs.
3. Error Handling: Use standardized RFC 7807 Problem Details for HTTP APIs and Dead Letter Queues (DLQ) for failed async events.
4. Testing: Generate unit tests for domain logic and integration tests using Testcontainers (PostgreSQL + Kafka) for critical financial and multi-tenant isolation paths.


An end-to-end hybrid SaaS and On-Premise blueprint requires an Nx monorepo pairing React, NestJS microservices, and Prisma with strict multi-tenant isolation, deployment portability, and sector-specific onboarding engines.

1. Monorepo Architecture & Module Boundaries

Structure the Nx workspace so business domains stay decoupled from deployment infrastructure (Cloud SaaS vs. On-Premise air-gapped servers).
Show Code
ovds/
├── apps/
│   ├── portal/                     # React (Vite) dynamic sector onboarding UI
│   ├── frontend/                   # React tenant management, rules & workflow builder
│   ├── backend/                    # NestJS BFF, JWT/OIDC Auth, Rate Limiting, Tenant Resolver
│   ├── ms-tenant-core/             # NestJS microservice: Tenants, Plans, Licensing (On-Prem/SaaS)
│   ├── ms-onboarding-engine/       # NestJS microservice: Dynamic state machines & step orchestrator
│   ├── ms-compliance-kyc/          # NestJS microservice: Sector-specific KYB/KYC, TIN, AML/Sanctions
│   ├── ms-document-vault/          # NestJS microservice: Encrypted S3/MinIO storage, OCR, e-Signatures
│   └── ms-provisioning-worker/     # NestJS worker: Tenant DB provisioning, webhooks, ERP/Core-Banking sync
├── packages/
│   ├── shared/
│   │   ├── contracts/              # Shared DTOs, Zod/Class-Validator schemas, AsyncAPI event payloads
│   │   ├── tenant-context/         # AsyncLocalStorage tenant & deployment-mode context propagation
│   │   └── feature-flags/          # Runtime toggles for SaaS vs. On-Premise capabilities
│   ├── domain/
│   │   ├── sector-rules/           # Pure TS rule engines (Banks, Gov, NGOs, Manufacturing, Construction, Commerce, Enterprise  etc.)
│   │   └── workflow-fsm/           # Finite State Machine definitions for multi-stage approvals
│   └── infrastructure/
│       ├── prisma-client/          # Multi-schema / Row-Level Security (RLS) Prisma wrapper
│       ├── event-bus/              # Port/Adapter abstraction (Kafka for SaaS / RabbitMQ or NATS for On-Prem)
│       └── storage-adapter/        # Port/Adapter abstraction (AWS S3 for SaaS / MinIO for On-Prem)
└── deploy/
    ├── helm/                       # Kubernetes Helm charts for On-Premise & Private Cloud
    └── docker-compose.onprem.yml   # Single-node Docker stack for air-gapped on-premise installs


2. Hybrid SaaS & On-Premise Strategy

To run the exact same codebase in both multi-tenant SaaS and single-tenant On-Premise environments without maintaining two forks:

Capability	Cloud SaaS Mode	On-Premise / Air-Gapped Mode
Database Isolation	PostgreSQL with Row-Level Security (RLS) (app.current_tenant_id) + dedicated schema option for Tier-1 Banks/Gov.	Dedicated PostgreSQL instance per installation.
Event Broker	Apache Kafka / AWS MSK (high-throughput partitioning by tenantId).	Embedded NATS or RabbitMQ container (low operational overhead).
Object Storage	AWS S3 / GCS with KMS envelope encryption.	Self-hosted MinIO with local HashiCorp Vault / HSM keys.
Identity & SSO	Auth0 / Keycloak multi-realm OIDC + SAML 2.0.	Local Keycloak / Active Directory (LDAP/ADFS) integration.
Licensing & Metering	Usage-based billing & seat metering via Stripe/internal ledger.	Signed offline JWT/Ed25519 license file checked by ms-tenant-core.


3. Sector-Specific Onboarding Matrix

The packages/domain/sector-rules library dynamically loads required verification steps, document checklists, and approval chains based on the selected SectorType:
• Banks & Financial Institutions (OVDS / FinTechs): Central Bank license verification, Beneficial Ownership (UBO > 10%), AML/CTF sanctions screening, Core Banking API sandbox credentialing, HSM/mTLS certificate exchange.
• Government & Public Sector: Ministry/Agency mandate code, procurement clearance, sovereign data residency enforcement, multi-tier hierarchical sign-off (Maker-Checker-Approver).
• NGOs & Non-Profits: Civil society registration certificate, tax-exempt status validation, donor compliance screening, grant/fund restriction setup.
• Manufacturing & Industrial: Factory operating license, Environmental Impact Assessment (EIA) clearance, ISO quality certifications, supply-chain ERP (SAP/Oracle) EDI setup.
• Construction & Engineering: Contractor grade classification, performance bond/insurance verification, safety (HSE) compliance, project site geo-fencing setup.
• Commerce & Retail: Commercial registration, 10-digit TIN & VAT registration validation, POS/e-Invoice gateway activation, merchant settlement bank account micro-deposit check.
• General Enterprise: Certificate of incorporation, board resolution, corporate tax clearance, SSO/SCIM directory sync.

4. Multi-Tenant Prisma Schema (Core & RLS Ready)

prisma
enum DeploymentMode {
  SAAS_SHARED
  SAAS_DEDICATED
  ON_PREMISE
}

enum SectorType {
  OVD
  BANK
  GOVERNMENT
  MANUFACTURING
  NGO
  CONSTRUCTION
  COMMERCE
  ENTERPRISE
}

enum OnboardingStatus {
  DRAFT
  SUBMITTED
  AUTOMATED_CHECKS
  MANUAL_REVIEW
  COMPLIANCE_HOLD
  APPROVED
  REJECTED
  PROVISIONED
}

model Tenant {
  id             String         @id @default(uuid())
  slug           String         @unique
  name           String
  deploymentMode DeploymentMode @default(SAAS_SHARED)
  licenseKey     String?        // Signed Ed25519 payload for On-Premise enforcement
  dataResidency  String         @default("GLOBAL")
  workflows      WorkflowTemplate[]
  applications   OnboardingApplication[]
  createdAt      DateTime       @default(now())
}

model WorkflowTemplate {
  id          String     @id @default(uuid())
  tenantId    String
  tenant      Tenant     @relation(fields: [tenantId], references: [id])
  sector      SectorType
  version     Int        @default(1)
  isActive    Boolean    @default(true)
  stepsSchema Json       // JSON Schema + XState machine definition for dynamic UI & validation
  @@unique([tenantId, sector, version])
}

model OnboardingApplication {
  id               String           @id @default(uuid())
  tenantId         String
  tenant           Tenant           @relation(fields: [tenantId], references: [id])
  sector           SectorType
  status           OnboardingStatus @default(DRAFT)
  currentStepKey   String
  applicantProfile Json             // Encrypted PII/KYB payload
  riskScore        Int?
  documents        DocumentArtifact[]
  approvals        ApprovalDecision[]
  outboxEvents     OutboxEvent[]
  createdAt        DateTime         @default(now())
  updatedAt        DateTime         @updatedAt

  @@index([tenantId, sector, status])
}

model DocumentArtifact {
  id            String                @id @default(uuid())
  tenantId      String
  applicationId String
  application   OnboardingApplication @relation(fields: [applicationId], references: [id])
  docType       String                // e.g., "TIN_CERT", "BANK_LICENSE", "UBO_DECLARATION"
  storageUri    String                // s3:// or minio:// pointer
  sha256Hash    String
  ocrMetadata   Json?
  verifiedAt    DateTime?
}

model ApprovalDecision {
  id            String                @id @default(uuid())
  tenantId      String
  applicationId String
  application   OnboardingApplication @relation(fields: [applicationId], references: [id])
  stage         String                // "MAKER", "COMPLIANCE_OFFICER", "FINAL_APPROVER"
  reviewerId    String
  decision      String                // "APPROVED", "REJECTED", "REQUEST_CHANGES"
  comments      String?
  decidedAt     DateTime              @default(now())
}

model OutboxEvent {
  id            String   @id @default(uuid())
  tenantId      String
  aggregateId   String
  eventType     String   // e.g., "onboarding.application.approved"
  payload       Json
  published     Boolean  @default(false)
  createdAt     DateTime @default(now())
  application   OnboardingApplication? @relation(fields: [aggregateId], references: [id])
}
Use code with caution.

5. Complete End-to-End API Endpoints (backend)


A. Tenant, Licensing & Sector Configuration (/api/v1/tenants)

• POST /api/v1/tenants — Provision a new SaaS tenant or initialize an On-Premise instance.
• POST /api/v1/tenants/license/activate — Upload and verify cryptographic offline license for On-Premise deployments.
• GET /api/v1/tenants/:tenantId/sectors — List enabled sectors and active workflow versions for the tenant.
• PUT /api/v1/tenants/:tenantId/workflows/:sector — Publish a new JSON-Schema & state-machine workflow version for a sector (Banks, NGOs, Gov, etc.).

B. Dynamic Onboarding Lifecycle (/api/v1/onboarding)

• POST /api/v1/onboarding/applications — Initialize a new onboarding session for a specific sector (returns dynamic form schema & checklist).
• GET /api/v1/onboarding/applications — Paginated, RBAC-filtered list of applications by sector, status, and riskScore.
• GET /api/v1/onboarding/applications/:id — Retrieve full application state, step progress, and audit history.
• PATCH /api/v1/onboarding/applications/:id/steps/:stepKey — Save and validate step payload against sector-specific JSON Schema.
• POST /api/v1/onboarding/applications/:id/submit — Lock draft, commit OutboxEvent (onboarding.submitted), and trigger async KYB/KYC workers.

C. Document Vault & Verification (/api/v1/documents)

• POST /api/v1/applications/:id/documents/presign — Generate short-lived S3/MinIO upload URL with mandatory SHA-256 checksum header.
• POST /api/v1/applications/:id/documents/:docId/confirm — Confirm upload and emit document.uploaded event for OCR and virus scanning.
• GET /api/v1/applications/:id/documents/:docId/download — Generate audited, watermarked pre-signed download URL.

D. Compliance, KYC/KYB & Screening (/api/v1/compliance)

• POST /api/v1/applications/:id/compliance/screen — Trigger external/local checks (TIN validation, Central Bank registry, AML/PEP/Sanctions).
• GET /api/v1/applications/:id/compliance/report — Retrieve aggregated risk score, registry match results, and flagged anomalies.
• POST /api/v1/applications/:id/compliance/override — Compliance Officer manual clearance with mandatory justification note.

E. Maker-Checker Approvals & Provisioning (/api/v1/approvals)

• POST /api/v1/applications/:id/decisions — Record stage decision (APPROVED, REJECTED, REQUEST_CHANGES); enforces segregation of duties (reviewerId !== submitterId).
• POST /api/v1/applications/:id/provision — Trigger downstream provisioning (creates ERP vendor, Core Banking customer, API keys, or tenant workspace).
• GET /api/v1/applications/:id/audit-trail — Immutable chronological log of all state transitions, API calls, and approvals.

F. Webhooks & System Health (/api/v1/system)

• POST /api/v1/webhooks/subscriptions — Register tenant webhook endpoints with HMAC-SHA256 signing secrets.
• GET /api/v1/system/health — Deep health check reporting DB, Event Bus (Kafka/RabbitMQ), Storage (S3/MinIO), and license status.

6. Event-Driven Microservice Flows

1. Submission Flow: backend → ms-onboarding-engine saves step & writes onboarding.submitted to OutboxEvent → Outbox relay publishes to Kafka/RabbitMQ.
2. Parallel Sector Verification: ms-compliance-kyc and ms-document-vault consume onboarding.submitted in parallel → run OCR + sector rules (e.g., TIN/VAT check for Commerce, UBO check for Banks) → emit compliance.completed.
3. Human-in-the-Loop & Provisioning: ms-onboarding-engine transitions state to MANUAL_REVIEW (or auto-approves low-risk tiers) → upon APPROVED, ms-provisioning-worker provisions downstream accounts and fires tenant webhooks.
Would you like me to generate the complete implementation code for specific layers of this blueprint, such as:
Nx ESLint boundary rules & folder structureNestJS TenantContext middleware + Prisma RLS extensionSector rule engine & XState workflow definitionsReact dynamic JSON-Schema onboarding rendererHelm / Docker Compose On-Premise deployment manifests
Let me know which component to build out next.

understand all "Follow @SKILL.md and generate the Nx workspace structure and Prisma multi-tenant schema for svc-core-ledger", then apply