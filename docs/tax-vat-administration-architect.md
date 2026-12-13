the expanded, production-ready SKILL.md incorporating Ethiopian Ministry of Revenues (MoR) / VAT Proclamation No. 1341/2024 rules, concrete Prisma schema boilerplate, and Nx ESLint module boundary rules.


name: tax-vat-administration-architect
description: Full-stack architectural, structural, and compliance standards for building an Ethiopian Tax & VAT Administration platform (Proclamation No. 1341/2024 & Directive No. 1142/2026) in an Nx monorepo using React, NestJS, and Prisma.


Tax & VAT Administration System — Architecture & Coding Skill


1. Domain Philosophy & Core Invariants

Tax and VAT administration is a high-compliance financial ledger system. Every architectural decision must enforce these non-negotiable invariants:
• Immutability of Posted Documents: Once a VAT return, tax assessment, payment receipt, or e-invoice(eims) is POSTED or FILED, it cannot be mutated or deleted. Corrections must happen via append-only Credit Notes, Debit Notes, or Amended Return records.
• Exact Decimal Arithmetic: Never use JavaScript number (float) for currency (ETB), tax rates, or quantities. Use Decimal in Prisma (DECIMAL(19, 4) for amounts, DECIMAL(7, 6) for tax rates) and decimal.js in TypeScript.
• Point-in-Time Tax Rules: Tax rates, exemptions, and thresholds change over time. Every transaction must bind to the exact TaxRuleVersion effective at its taxPointDate (time of supply), not the current system date.
• Complete Auditability: Every state transition and sensitive read must produce an immutable audit log entry capturing actorId, timestamp, ipAddress, previousState, newState, and reason.

2. Localized Tax & VAT Rules (Ethiopia — MoR / Proclamation No. 1341/2024)

When generating domain logic, validation schemas, or tax calculation engines, enforce Ethiopian statutory rules:
• TIN Format: Strictly a 10-digit numeric string (^\d{10}$), validated with check-digit verification.
• Registration Threshold: Mandatory VAT registration when annual taxable turnover exceeds ETB 2,000,000 (or voluntary registration below threshold).
• VAT Rates (Proclamation No. 1341/2024):
	• Standard Rate: 15% (0.150000) on domestic taxable supplies, taxable imports, remote/digital services, and reverse-charged supplies.
	• Zero-Rated (0%): Exports of goods/services and Schedule 1 zero-rated supplies (taxpayer charges 0% output VAT and retains full input VAT credit).
	• Exempt: Schedule 2 exempt supplies (no output VAT charged; input VAT incurred on exempt supplies is not recoverable and requires pro-rata apportionment for mixed supplies).
• VAT & Income Withholding Logic:
	• VAT Withholding (Article 62): Designated withholding agents (government bodies, state enterprises, designated large taxpayers) withhold VAT on taxable supplies above statutory thresholds and remit directly to MoR.
	• Income Tax Withholding: 3% on goods over ETB 20,000 and services over ETB 10,000 (or 30% punitive withholding if the supplier fails to provide a valid 10-digit TIN).
• E-Invoicing Compliance (Directive No. 1142/2026): Tax invoices, credit notes, and debit notes must support cryptographic signing, Invoice Reference Number (IRN) generation, and verifiable QR code payloads.
• Calendar & Filing Windows: Support dual Gregorian (GC) and Ethiopian Calendar (EC) display/period mapping. Monthly VAT returns are due by the last day of the following month.

3. Nx Monorepo Workspace Structure & Boundaries

Organize the workspace by domain and layer using Nx module boundary tags (scope:*, type:*).
Show Code
Download diagram SVG

Nx ESLint Boundary Configuration (eslint.config.mjs)

Enforce strict dependency direction so UI never touches Prisma and domain features remain decoupled:
javascript
// eslint.config.mjs (excerpt for @nx/enforce-module-boundaries)
{
  rules: {
    '@nx/enforce-module-boundaries': [
      'error',
      {
        enforceBuildableLibDependency: true,
        allow: [],
        depConstraints: [
          {
            sourceTag: 'type:app',
            onlyDependOnLpackagesWithTags: ['type:feature', 'type:ui', 'type:data-access', 'type:contracts', 'type:util'],
          },
          {
            sourceTag: 'type:feature',
            onlyDependOnLpackagesWithTags: ['type:data-access', 'type:ui', 'type:contracts', 'type:util', 'type:infrastructure'],
          },
          {
            sourceTag: 'type:ui',
            onlyDependOnLpackagesWithTags: ['type:ui', 'type:contracts', 'type:util'],
          },
          {
            sourceTag: 'type:data-access',
            onlyDependOnLpackagesWithTags: ['type:contracts', 'type:util'],
          },
          {
            sourceTag: 'type:contracts',
            onlyDependOnLpackagesWithTags: ['type:util'],
          },
          {
            sourceTag: 'scope:web',
            onlyDependOnLpackagesWithTags: ['scope:web', 'scope:shared'],
          },
          {
            sourceTag: 'scope:api',
            onlyDependOnLpackagesWithTags: ['scope:api', 'scope:shared'],
          },
        ],
      },
    ],
  },
}
Use code with caution.

4. Concrete Prisma Schema Boilerplate (schema.prisma)

prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum TaxpayerSegment {
  SMALL
  MEDIUM
  LARGE
}

enum SupplyTaxCategory {
  STANDARD_15
  ZERO_RATED
  EXEMPT
  REVERSE_CHARGE
}

enum ReturnStatus {
  DRAFT
  SUBMITTED
  UNDER_AUDIT
  ASSESSED
  PAID
  AMENDED
}

enum LedgerEntryType {
  DEBIT   // Increases taxpayer liability (assessed tax, penalty, interest)
  CREDIT  // Decreases taxpayer liability (payment, withholding credit, refund offset)
}

model Taxpayer {
  id                String          @id @default(uuid())
  tin               String          @unique @db.VarChar(10) // 10-digit Ethiopian TIN
  legalName         String
  tradeName         String?
  segment           TaxpayerSegment @default(SMALL)
  branchOfficeCode  String          // e.g., MOR-AA-EAST, MOR-HARARI
  vatRegistered     Boolean         @default(false)
  vatEffectiveDate  DateTime?
  isWithholdingAgent Boolean        @default(false)
  createdAt         DateTime        @default(now())
  updatedAt         DateTime        @updatedAt

  returns           VatReturn[]
  invoicesIssued    TaxInvoice[]    @relation("SupplierInvoices")
  invoicesReceived  TaxInvoice[]    @relation("BuyerInvoices")
  ledgerEntries     LedgerEntry[]
}

model TaxPeriod {
  id              String      @id @default(uuid())
  code            String      @unique // e.g., "2026-08" (GC) / "2018-12" (EC)
  ethiopianYear   Int
  ethiopianMonth  Int
  startDate       DateTime
  endDate         DateTime
  filingDeadline  DateTime
  returns         VatReturn[]
}

model TaxInvoice {
  id                String            @id @default(uuid())
  irn               String            @unique // Directive 1142/2026 Invoice Reference Number
  qrPayload         String
  supplierId        String
  supplier          Taxpayer          @relation("SupplierInvoices", fields: [supplierId], references: [id])
  buyerId           String?
  buyer             Taxpayer?         @relation("BuyerInvoices", fields: [buyerId], references: [id])
  buyerTinSnapshot  String?           @db.VarChar(10)
  taxPointDate      DateTime
  category          SupplyTaxCategory
  taxableAmount     Decimal           @db.Decimal(19, 4)
  vatRate           Decimal           @db.Decimal(7, 6) // 0.150000 or 0.000000
  vatAmount         Decimal           @db.Decimal(19, 4)
  withheldVatAmount Decimal           @default(0) @db.Decimal(19, 4)
  isCreditNote      Boolean           @default(false)
  originalInvoiceId String?
  createdAt         DateTime          @default(now()) // Immutable: no updatedAt or deletedAt

  @@index([supplierId, taxPointDate])
  @@index([buyerId, taxPointDate])
}

model VatReturn {
  id                  String       @id @default(uuid())
  idempotencyKey      String       @unique
  taxpayerId          String
  taxpayer            Taxpayer     @relation(fields: [taxpayerId], references: [id])
  taxPeriodId         String
  taxPeriod           TaxPeriod    @relation(fields: [taxPeriodId], references: [id])
Use code with caution.
status              ReturnStatus @default(DRAFT)
version             Int          @default(1) // Optimistic concurrency lock
// Proclamation 1341/2024 Core Calculation Boxes
taxableSales15      Decimal      @default(0) @db.Decimal(19, 4)
zeroRatedSales      Decimal      @default(0) @db.Decimal(19, 4)
exemptSales         Decimal      @default(0) @db.Decimal(19, 4)
outputVat           Decimal      @default(0) @db.Decimal(19, 4)
reverseChargeVat    Decimal      @default(0) @db.Decimal(19, 4)
deductibleInputVat  Decimal      @default(0) @db.Decimal(19, 4)
withheldVatCredit   Decimal      @default(0) @db.Decimal(19, 4)
carriedForwardCredit Decimal     @default(0) @db.Decimal(19, 4)
netVatPayable       Decimal      @default(0) @db.Decimal(19, 4) // Negative = excess credit
parentReturnId      String?      // Links amended return to original filed return
submittedAt         DateTime?
createdAt           DateTime     @default(now())
updatedAt           DateTime     @updatedAt
@@unique([taxpayerId, taxPeriodId, version])
}
model LedgerEntry {
id              String          @id @default(uuid())
taxpayerId      String
taxpayer        Taxpayer        @relation(fields: [taxpayerId], references: [id])
entryType       LedgerEntryType
referenceType   String          // "VAT_RETURN", "PAYMENT", "PENALTY", "INTEREST", "ASSESSMENT"
referenceId     String
amount          Decimal         @db.Decimal(19, 4)
runningBalance  Decimal         @db.Decimal(19, 4)
postedAt        DateTime        @default(now()) // Append-only immutable
@@index([taxpayerId, postedAt])
}
model OutboxEvent {
id            String    @id @default(uuid())
aggregateType String
aggregateId   String
eventType     String
payload       Json
processedAt   DateTime?
createdAt     DateTime  @default(now())
@@index([processedAt, createdAt])
}
model AuditLog {
id            String   @id @default(uuid())
actorId       String
actorRole     String
ipAddress     String
action        String   // e.g., "VAT_RETURN_SUBMITTED", "ASSESSMENT_APPROVED"
entityType    String
entityId      String
previousState Json?
newState      Json?
reason        String?
createdAt     DateTime @default(now())
@@index([entityType, entityId])
@@index([actorId, createdAt])
}

---

## 5. NestJS & React Implementation Rules

### NestJS Backend Standards
* **Atomic Transactions + Outbox:** Wrap return submission, ledger posting, `OutboxEvent` creation, and `AuditLog` insertion inside a single `prisma.$transaction(async (tx) => { ... })`.
* **Optimistic Locking:** When updating `DRAFT` returns, include `where: { id, version, status: 'DRAFT' }` and increment `version: { increment: 1 }`. Throw `ConflictException` if `count === 0`.
* **Tenant & Jurisdiction Guards:** Enforce `user.taxpayerId === params.taxpayerId` for portal endpoints, and enforce `officer.branchOfficeCode === taxpayer.branchOfficeCode` plus monetary approval ceilings for MoR admin officers.

### React Frontend Standards
* **Shared Zod Validation:** Import TIN regex (`^\d{10}$`), invoice validation, and VAT calculation schemas exclusively from `lpackages/shared/domain-contracts`.
* **String-Backed Decimal Inputs:** Never bind `<input type="number" />` to monetary fields. Store string representations (`"45000.00"`) in React Hook Form state and calculate live previews using `lpackages/shared/util-money`.
* **No Optimistic Mutations for Filings:** Disable optimistic cache updates on return filing, e-invoice signing, and payment submission; await explicit server confirmation before invalidating TanStack Query keys.

---

## 6. Code Generation Verification Checklist
Before finishing any task in this repository, verify:
1. **Precision:** Are all ETB amounts and tax rates typed as `Decimal` in Prisma and computed via `decimal.js`?
2. **Compliance:** Does VAT calculation enforce Proclamation No. 1341/2024 rules (15% standard, 0% zero-rated, exempt input disallowance, reverse charge, and withholding credits)?
3. **Immutability:** Are posted `TaxInvoice`, `LedgerEntry`, `AuditLog`, and `SUBMITTED` `VatReturn` records protected from `UPDATE`/`DELETE` mutations?
4. **Boundaries:** Does `nx lint` pass with zero `@nx/enforce-module-boundaries` violations?
</CreativeWritingPad>

<FollowUp>
If you'd like to continue building out the implementation artifacts, I can generate:
* The **NestJS `VatReturnService` transactional filing & ledger posting implementation** (`lpackages/api/feature-returns`)
* The **`util-money` & `domain-contracts` Zod + `decimal.js` calculation engine** (`lpackages/shared`)
* An **Nx workspace generator script** to scaffold this exact folder structure and tags automatically
</FollowUp>
