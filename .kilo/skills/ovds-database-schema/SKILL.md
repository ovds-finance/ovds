---
name: ovds-database-schema
description: Prisma/PostgreSQL database schema for OVDS ecosystem - Core tables: UniversalEntity, LegalDocument, FiscalTransaction, AccountingLedger, AuditLog, DisasterFund. Use when designing or modifying the ~11.2k-line Prisma schema, managing migrations, configuring zod-prisma-types generation, or implementing multi-tenancy with companyId/tenantId scoping.
---

# OVDS Database Schema (Prisma/PostgreSQL)

You are working with the **centralized Prisma schema** (~11.2k lines) that powers the entire OVDS ecosystem. This schema uses PostgreSQL with 370+ models, 97 enums, and hybrid multi-tenancy (companyId + tenantId).

---

## Schema Architecture

### Generator Configuration

```prisma
// packages/database/prisma/schema.prisma
generator client {
  provider        = "prisma-client-js"
  output          = "generated/client"
  previewFeatures = ["multiSchema"]
}

generator zod {
  provider                  = "zod-prisma-types"
  output                    = "../../contracts/src/prisma-zod"
  addIncludeType            = false
  addInputTypeValidation    = true
  addSelectType             = false
  coerceDate                = false
  createInputTypes          = true
  createModelTypes          = true
  createPartialTypes        = true
  createRelationValuesTypes = false
  useDefaultValidators      = false
  writeBarrelFiles          = true
  writeNullishInModelTypes  = false
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
  schemas  = ["public", "ovds_core", "ovds_fiscal", "ovds_ledger", "ovds_audit", "ovds_disaster"]
}
```

### Multi-Tenancy Strategy

```prisma
// Hybrid multi-tenancy: Company (primary) + Tenant (secondary)
model Company {
  id              String   @id @default(uuid()) @db.Uuid
  name            String   @db.VarChar(200)
  tin             String   @unique @db.VarChar(20)
  faydaId         String?  @unique @db.VarChar(12)
  subdomain       String?  @unique @db.VarChar(100)
  accountingStandard AccountingStandard @default(IFRS)
  isActive        Boolean  @default(true)
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  
  // Relations
  entities        UniversalEntity[]
  fiscalTransactions FiscalTransaction[] @relation("CompanyTransactions")
  ledgerEntries   AccountingLedger[]
  auditLogs       AuditLog[]
  disasterFundAccount DisasterFundAccount?
  
  @@index([tin])
  @@index([subdomain])
  @@schema("ovds_core")
}

model Tenant {
  id              String   @id @default(uuid()) @db.Uuid
  name            String   @db.VarChar(200)
  code            String   @unique @db.VarChar(50)
  type            TenantType @default(STANDARD)
  connectionMode  ConnectionMode @default(ONLINE)
  isActive        Boolean  @default(true)
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  
  // Relations
  modules         TenantModule[]
  entities        UniversalEntity[] @relation("TenantEntities")
  
  @@index([code])
  @@schema("ovds_core")
}

enum TenantType {
  STANDARD
  GOVERNMENT
  BANK
  AUDITOR
  TAXPAYER
}

enum ConnectionMode {
  ONLINE
  OFFLINE
  HYBRID
}

model TenantModule {
  id          String   @id @default(uuid()) @db.Uuid
  tenantId    String   @db.Uuid
  moduleCode  ModuleCode
  isEnabled   Boolean  @default(true)
  config      Json?
  enabledAt   DateTime @default(now())
  disabledAt  DateTime?
  
  tenant      Tenant   @relation(fields: [tenantId], references: [id])
  
  @@unique([tenantId, moduleCode])
  @@schema("ovds_core")
}

enum ModuleCode {
  ACCOUNTING
  AUTH
  BANKING
  COMMON
  COMPLIANCE
  HR
  ITEMS
  LEDGER
  MAINTENANCE
  OVDS
  PLATFORM
  PROJECTS
  PURCHASES
  REPORTS
  SALES
  SECURITY
  SETTINGS
}
```

---

## Core Tables (The 5 Foundational Tables)

### 1. UniversalEntity — Master Entity Registry

```prisma
model UniversalEntity {
  id                  String   @id @default(uuid()) @db.Uuid
  tin                 String   @unique @db.VarChar(20)
  faydaId             String?  @unique @db.VarChar(12)
  entityType          EntityType
  entitySubType       String?  @db.VarChar(100)  // e.g., "LLC", "PLC", "SOLE_PROPRIETORSHIP"
  accountingStandard  AccountingStandard @default(IFRS)
  legalName           String   @db.VarChar(300)
  tradeName           String?  @db.VarChar(300)
  registeredAddress   Json?    // Structured address
  postalAddress       Json?
  contactEmail        String?  @db.VarChar(255)
  contactPhone        String?  @db.VarChar(50)
  website             String?  @db.VarChar(255)
  status              EntityStatus @default(ACTIVE)
  registrationDate    DateTime?
  deregistrationDate  DateTime?
  companyId           String?  @db.Uuid  // FK to Company (primary tenancy)
  tenantId            String?  @db.Uuid  // FK to Tenant (secondary tenancy)
  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt
  createdBy           String?  @db.Uuid
  updatedBy           String?  @db.Uuid
  
  // Relations
  company             Company?           @relation(fields: [companyId], references: [id])
  tenant              Tenant?            @relation("TenantEntities", fields: [tenantId], references: [id])
  legalDocuments      LegalDocument[]
  fiscalTransactions  FiscalTransaction[] @relation("SellerTransactions")
  fiscalTransactionsBuyer FiscalTransaction[] @relation("BuyerTransactions")
  accountingLedger    AccountingLedger[]
  auditLogs           AuditLog[]
  disasterDonations   DisasterDonation[] @relation("DonorDonations")
  disasterDonationsReceived DisasterDonation[] @relation("BeneficiaryDonations")
  disasterDisbursements DisasterDisbursement[]
  
  @@index([tin])
  @@index([faydaId])
  @@index([entityType])
  @@index([companyId])
  @@index([tenantId])
  @@index([status])
  @@schema("ovds_core")
}

enum EntityType {
  TAXPAYER
  BANK
  GOV_AGENCY
  AUDITOR
  NGO
  BUSINESS
  INDIVIDUAL
  MICROFINANCE
  INSURANCE
  INVESTMENT
  TELECOM
  ECOMMERCE
  LAND_REGISTRY
  JUSTICE
  PROCUREMENT
  CAPITAL_MARKET
}

enum EntityStatus {
  ACTIVE
  SUSPENDED
  DEREGISTERED
  PENDING_VERIFICATION
  MERGED
  LIQUIDATED
}

enum AccountingStandard {
  IFRS
  IFRS_SME
  IPSAS
}
```

### 2. LegalDocument — Registrations, Licenses, Deeds

```prisma
model LegalDocument {
  id                  String   @id @default(uuid()) @db.Uuid
  documentId          String   @unique @db.VarChar(50)  // e.g., "LIC-2026-001", "DEED-2026-001"
  entityId            String   @db.Uuid
  entity              UniversalEntity @relation(fields: [entityId], references: [id])
  documentType        DocumentType
  documentSubType     String?  @db.VarChar(100)  // e.g., "TRADE_LICENSE", "INVESTMENT_PERMIT", "LAND_TITLE"
  issuingexternal-auditor    Issuingexternal-auditor
  external-auditorReference  String?  @db.VarChar(100)  // External reference number
  issueDate           DateTime
  expiryDate          DateTime?
  status              DocumentStatus @default(ACTIVE)
  metadata            Json?    // Flexible attributes per document type
  fileUrl             String?  @db.Text  // S3/MinIO URL
  fileHash            String?  @db.VarChar(64)  // SHA-256 for integrity
  digitalSignature    String?  @db.Text
  certificateThumbprint String? @db.VarChar(64)
  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt
  
  @@index([entityId])
  @@index([documentType])
  @@index([issuingexternal-auditor])
  @@index([status])
  @@index([expiryDate])
  @@index([documentId])
  @@schema("ovds_core")
}

enum DocumentType {
  TRADE_LICENSE
  INVESTMENT_PERMIT
  LAND_TITLE
  JUSTICE_STAMP
  INSURANCE_POLICY
  TAX_CLEARANCE
  CUSTOMS_DECLARATION
  WAYBILL
  CONTRACT
  COURT_ORDER
  MARRIAGE_CERTIFICATE
  BIRTH_CERTIFICATE
  DEATH_CERTIFICATE
  POWER_OF_ATTORNEY
  MEMORANDUM_OF_ASSOCIATION
  ARTICLES_OF_ASSOCIATION
  SHARE_CERTIFICATE
  BOND_CERTIFICATE
}

enum Issuingexternal-auditor {
  TRADE_MINISTRY
  INVESTMENT_COMMISSION
  LAND_ADMINISTRATION
  JUSTICE_BUREAU
  INSURANCE_external-auditor
  MINISTRY_OF_REVENUE
  ERCA
  CUSTOMS
  TRANSPORT_external-auditor
  COURT
  CIVIL_REGISTRY
  COMPANY_REGISTRAR
  SECURITIES_EXCHANGE
}

enum DocumentStatus {
  ACTIVE
  EXPIRED
  SUSPENDED
  REVOKED
  PENDING_RENEWAL
  REPLACED
}
```

### 3. FiscalTransaction — All Financial Transactions

```prisma
model FiscalTransaction {
  id                  String   @id @default(uuid()) @db.Uuid
  irn                 String   @unique @db.VarChar(100)  // Invoice Reference Number
  transactionType     TransactionType
  transactionSubType  String?  @db.VarChar(100)
  
  // Parties
  sellerId            String   @db.Uuid
  seller              UniversalEntity @relation("SellerTransactions", fields: [sellerId], references: [id])
  sellerTin           String   @db.VarChar(20)
  sellerName          String   @db.VarChar(300)
  buyerId             String?  @db.Uuid
  buyer               UniversalEntity? @relation("BuyerTransactions", fields: [buyerId], references: [id])
  buyerTin            String?  @db.VarChar(20)
  buyerName           String?  @db.VarChar(300)
  
  // Amounts
  subtotal            Decimal  @db.Decimal(18, 4)
  vatAmount           Decimal  @default(0) @db.Decimal(18, 4)
  whtAmount           Decimal  @default(0) @db.Decimal(18, 4)
  customsDuty         Decimal  @default(0) @db.Decimal(18, 4)
  exciseTax           Decimal  @default(0) @db.Decimal(18, 4)
  totalAmount         Decimal  @db.Decimal(18, 4)
  currency            String   @default("ETB") @db.VarChar(3)
  exchangeRate        Decimal? @db.Decimal(18, 6)
  
  // Payment
  paymentChannel      PaymentChannel
  paymentReference    String?  @db.VarChar(100)
  paymentStatus       PaymentStatus @default(PENDING)
  paidAt              DateTime?
  
  // Compliance
  isDisasterFund      Boolean  @default(false)
  disasterFundDonationId String? @db.Uuid
  taxPeriod           String?  @db.VarChar(20)  // e.g., "2026-11", "2026-Q4"
  fiscalYear          Int?
  
  // UBL/Document
  ublXml              String?  @db.Text  // Full UBL 2.1 XML
  ublHash             String?  @db.VarChar(64)  // SHA-256 of UBL
  qrCodeBase64        String?  @db.Text
  digitalSignature    String?  @db.Text
  certificateThumbprint String? @db.VarChar(64)
  
  // Status
  status              TransactionStatus @default(DRAFT)
  validatedAt         DateTime?
  validatedBy         String?  @db.Uuid
  cancelledAt         DateTime?
  cancelledBy         String?  @db.Uuid
  cancellationReason  String?  @db.Text
  
  // Relations
  ledgerEntries       AccountingLedger[]
  items               FiscalTransactionItem[]
  auditLogs           AuditLog[]
  
  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt
  createdBy           String?  @db.Uuid
  updatedBy           String?  @db.Uuid
  
  @@index([sellerTin])
  @@index([buyerTin])
  @@index([irn])
  @@index([transactionType])
  @@index([paymentStatus])
  @@index([status])
  @@index([taxPeriod])
  @@index([fiscalYear])
  @@index([createdAt])
  @@schema("ovds_fiscal")
}

model FiscalTransactionItem {
  id                  String   @id @default(uuid()) @db.Uuid
  transactionId       String   @db.Uuid
  transaction         FiscalTransaction @relation(fields: [transactionId], references: [id])
  lineNumber          Int
  itemCode            String   @db.VarChar(100)
  itemName            String   @db.VarChar(300)
  description         String?  @db.Text
  hsCode              String?  @db.VarChar(20)  // Harmonized System Code
  quantity            Decimal  @db.Decimal(18, 4)
  unitOfMeasure       String   @db.VarChar(20)
  unitPrice           Decimal  @db.Decimal(18, 4)
  discountPercent     Decimal  @default(0) @db.Decimal(5, 2)
  discountAmount      Decimal  @default(0) @db.Decimal(18, 4)
  lineSubtotal        Decimal  @db.Decimal(18, 4)
  vatRate             Decimal  @default(0) @db.Decimal(5, 2)
  vatAmount           Decimal  @default(0) @db.Decimal(18, 4)
  whtRate             Decimal  @default(0) @db.Decimal(5, 2)
  whtAmount           Decimal  @default(0) @db.Decimal(18, 4)
  exciseRate          Decimal  @default(0) @db.Decimal(5, 2)
  exciseAmount        Decimal  @default(0) @db.Decimal(18, 4)
  lineTotal           Decimal  @db.Decimal(18, 4)
  metadata            Json?
  
  @@index([transactionId])
  @@index([itemCode])
  @@schema("ovds_fiscal")
}

enum TransactionType {
  SALES_INVOICE
  PURCHASE_INVOICE
  CREDIT_NOTE
  DEBIT_NOTE
  VAT_RETURN
  WHT_RETURN
  TOT_RETURN
  CUSTOMS_DECLARATION
  DISASTER_DONATION
  DISASTER_DISBURSEMENT
  BANK_TRANSFER
  MOBILE_MONEY
  CASH_DEPOSIT
  CASH_WITHDRAWAL
  LOAN_DISBURSEMENT
  LOAN_REPAYMENT
  INSURANCE_CLAIM
  INSURANCE_PREMIUM
  PAYROLL
  EXPENSE_CLAIM
  ASSET_PURCHASE
  ASSET_SALE
  INVENTORY_ADJUSTMENT
  OPENING_BALANCE
  PERIOD_END_ADJUSTMENT
}

enum PaymentChannel {
  BANK
  TELEBIRR
  MPESA
  CASH
  CARD
  ONLINE_BANKING
  CHECK
  WIRE_TRANSFER
  CRYPTO
}

enum PaymentStatus {
  PENDING
  PROCESSING
  COMPLETED
  FAILED
  REFUNDED
  PARTIAL
  CANCELLED
}

enum TransactionStatus {
  DRAFT
  SUBMITTED
  VALIDATED
  APPROVED
  REJECTED
  CANCELLED
  AMENDED
  VOIDED
}
```

### 4. AccountingLedger — Double-Entry Ledger (IFRS/IPSAS)

```prisma
model AccountingLedger {
  id                  String   @id @default(uuid()) @db.Uuid
  journalId           String   @unique @db.VarChar(50)  // JNL-20261130-001
  entityId            String   @db.Uuid
  entity              UniversalEntity @relation(fields: [entityId], references: [id])
  transactionId       String?  @db.Uuid
  transaction         FiscalTransaction? @relation(fields: [transactionId], references: [id])
  
  // Entry Details
  entryDate           DateTime @db.Timestamp(6)
  postingDate         DateTime @db.Timestamp(6)
  period              String   @db.VarChar(20)  // "2026-11"
  fiscalYear          Int
  entryType           EntryType
  
  // Account
  accountCode         String   @db.VarChar(20)  // AABE Chart of Accounts
  accountName         String   @db.VarChar(200)
  accountType         AccountType  // ASSET, LIABILITY, EQUITY, REVENUE, EXPENSE
  accountCategory     String?  @db.VarChar(100)  // Current Asset, Fixed Asset, etc.
  
  // Amounts (Double-Entry)
  debitAmount         Decimal  @default(0) @db.Decimal(18, 4)
  creditAmount        Decimal  @default(0) @db.Decimal(18, 4)
  currency            String   @default("ETB") @db.VarChar(3)
  exchangeRate        Decimal? @db.Decimal(18, 6)
  baseCurrencyAmount  Decimal? @db.Decimal(18, 4)  // Amount in base currency (ETB)
  
  // Fund Accounting (IPSAS)
  fundType            FundType @default(GENERAL)
  fundCode            String?  @db.VarChar(50)  // e.g., "DISASTER_FUND", "GENERAL_FUND"
  
  // Cost Center / Project / Dimension
  costCenterCode      String?  @db.VarChar(50)
  projectCode         String?  @db.VarChar(50)
  dimension1          String?  @db.VarChar(50)
  dimension2          String?  @db.VarChar(50)
  
  // Description & References
  description         String   @db.Text
  reference           String?  @db.VarChar(100)  // IRN, Document ID, etc.
  referenceType       String?  @db.VarChar(50)
  
  // Status
  status              LedgerStatus @default(POSTED)
  postedAt            DateTime?
  postedBy            String?  @db.Uuid
  reversedAt          DateTime?
  reversedBy          String?  @db.Uuid
  reversalReason      String?  @db.Text
  reversalJournalId   String?  @db.VarChar(50)
  
  // Audit
  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt
  createdBy           String?  @db.Uuid
  updatedBy           String?  @db.Uuid
  
  @@index([entityId])
  @@index([journalId])
  @@index([transactionId])
  @@index([entryDate])
  @@index([period, fiscalYear])
  @@index([accountCode])
  @@index([fundType])
  @@index([status])
  @@index([postedAt])
  @@schema("ovds_ledger")
}

enum EntryType {
  NORMAL
  OPENING_BALANCE
  CLOSING_ENTRY
  ADJUSTING_ENTRY
  REVERSING_ENTRY
  RECURRING_ENTRY
  ACCRUAL
  DEFERRAL
  REVALUATION
  IMPAIRMENT
  DEPRECIATION
  AMORTIZATION
}

enum AccountType {
  ASSET
  LIABILITY
  EQUITY
  REVENUE
  EXPENSE
  OFF_BALANCE_SHEET
}

enum FundType {
  GENERAL
  RESTRICTED_DISASTER
  RESTRICTED_GRANT
  RESTRICTED_TRUST
  CAPITAL_PROJECT
  DEBT_SERVICE
  PERMANENT_FUND
  SPECIAL_REVENUE
}

enum LedgerStatus {
  DRAFT
  POSTED
  REVERSED
  VOIDED
  LOCKED
}
```

### 5. AuditLog — Immutable Audit Trail (ISA 230)

```prisma
model AuditLog {
  id                  String   @id @default(uuid()) @db.Uuid
  logId               String   @unique @db.VarChar(50)  // AUD-20261130-001
  
  // Actor
  actorId             String   @db.Uuid  // UniversalEntity ID
  actorTin            String   @db.VarChar(20)
  actorType           EntityType
  actorRole           String   @db.VarChar(100)
  actorIp             String?  @db.VarChar(45)
  actorUserAgent      String?  @db.Text
  
  // Action
  actionType          ActionType
  actionDescription   String   @db.Text
  entityType          String   @db.VarChar(100)  // Model name
  entityId            String   @db.VarChar(36)   // UUID of affected entity
  
  // State Changes
  oldValue            Json?    // Previous state
  newValue            Json?    // New state
  changedFields       String[] @db.Text[]  // Array of field names
  
  // Cryptographic Integrity
  timestamp           DateTime @default(now()) @db.Timestamp(6)
  digitalSignature    String   @db.Text  // RSA-2048/PSS-SHA256
  certificateThumbprint String  @db.VarChar(64)
  previousHash        String   @db.VarChar(64)  // SHA-256 of previous log
  currentHash         String   @db.VarChar(64)  // SHA-256 of this log
  
  // Context
  correlationId       String?  @db.VarChar(36)  // Request correlation ID
  causationId         String?  @db.VarChar(36)  // Event causation ID
  sessionId           String?  @db.VarChar(36)
  requestId           String?  @db.VarChar(36)
  
  // Compliance
  complianceFlags     String[] @db.Text[]  // e.g., ["GDPR", "TAX_AUDIT", "AML"]
  riskLevel           RiskLevel @default(LOW)
  
  @@index([actorId])
  @@index([actorTin])
  @@index([entityType, entityId])
  @@index([actionType])
  @@index([timestamp])
  @@index([previousHash])
  @@index([correlationId])
  @@index([riskLevel])
  @@schema("ovds_audit")
}

enum ActionType {
  CREATE
  READ
  UPDATE
  DELETE
  APPROVE
  REJECT
  SUBMIT
  CANCEL
  SIGN
  VERIFY
  LOGIN
  LOGOUT
  PASSWORD_CHANGE
  ROLE_ASSIGN
  ROLE_REVOKE
  MODULE_ENABLE
  MODULE_DISABLE
  CONFIG_CHANGE
  BACKUP
  RESTORE
  MIGRATION
  EXPORT
  IMPORT
  PRINT
  DOWNLOAD
  UPLOAD
  API_CALL
  WEBHOOK_RECEIVED
  EVENT_PUBLISHED
  EVENT_CONSUMED
  SCHEMA_CHANGE
  PERMISSION_CHANGE
}

enum RiskLevel {
  LOW
  MEDIUM
  HIGH
  CRITICAL
}
```

---

## Disaster Fund Tables

```prisma
model DisasterFundAccount {
  id              String   @id @default(uuid()) @db.Uuid
  accountCode     String   @unique @default("1020-DISASTER-FUND-CASH") @db.VarChar(50)
  accountName     String   @default("Disaster Fund - Restricted Cash") @db.VarChar(200)
  currency        String   @default("ETB") @db.VarChar(3)
  openingBalance  Decimal  @default(0) @db.Decimal(18, 4)
  currentBalance  Decimal  @default(0) @db.Decimal(18, 4)
  isActive        Boolean  @default(true)
  companyId       String?  @db.Uuid  // MoR Company
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  
  donations       DisasterDonation[]
  disbursements   DisasterDisbursement[]
  reports         TransparencyReport[]
  
  @@schema("ovds_disaster")
}

model DisasterDonation {
  id                  String   @id @default(uuid()) @db.Uuid
  donationId          String   @unique @db.VarChar(50)  // DON-20261130-001
  irn                 String   @unique @db.VarChar(100) // IRN-20261130-A1B2C3D4
  donorTin            String   @db.VarChar(20)
  donorFaydaId        String?  @db.VarChar(12)
  donorName           String   @db.VarChar(200)
  amount              Decimal  @db.Decimal(18, 4)
  currency            String   @default("ETB") @db.VarChar(3)
  paymentChannel      PaymentChannel
  paymentReference    String?  @db.VarChar(100)
  status              DonationStatus @default(PENDING)
  taxDeductible       Boolean  @default(true)
  receiptIssued       Boolean  @default(false)
  receiptIrn          String?  @unique @db.VarChar(100) // REC-IRN-...
  qrCodeBase64        String?  @db.Text
  digitalSignature    String?  @db.Text
  donatedAt           DateTime @default(now())
  confirmedAt         DateTime?
  fundAccountId       String   @db.Uuid
  fundAccount         DisasterFundAccount @relation(fields: [fundAccountId], references: [id])
  
  @@index([donorTin])
  @@index([donationId])
  @@index([irn])
  @@index([status])
  @@index([donatedAt])
  @@schema("ovds_disaster")
}

model DisasterDisbursement {
  id                  String   @id @default(uuid()) @db.Uuid
  disbursementId      String   @unique @db.VarChar(50)  // DISB-20261130-001
  irn                 String   @unique @db.VarChar(100)
  beneficiaryTin      String   @db.VarChar(20)
  beneficiaryName     String   @db.VarChar(200)
  purpose             String   @db.Text
  amount              Decimal  @db.Decimal(18, 4)
  currency            String   @default("ETB") @db.VarChar(3)
  approvedBy          String   @db.VarChar(36)
  approvedAt          DateTime
  paidAt              DateTime?
  paymentReference    String?  @db.VarChar(100)
  status              DisbursementStatus @default(APPROVED)
  fundAccountId       String   @db.Uuid
  fundAccount         DisasterFundAccount @relation(fields: [fundAccountId], references: [id])
  
  @@index([beneficiaryTin])
  @@index([disbursementId])
  @@index([approvedAt])
  @@index([status])
  @@schema("ovds_disaster")
}

model TransparencyReport {
  id                  String   @id @default(uuid()) @db.Uuid
  reportId            String   @unique @db.VarChar(50)  // TRANS-2026-Q4
  period              ReportPeriod
  periodStart         DateTime
  periodEnd           DateTime
  openingBalance      Decimal  @db.Decimal(18, 4)
  totalDonations      Decimal  @db.Decimal(18, 4)
  totalDisbursements  Decimal  @db.Decimal(18, 4)
  closingBalance      Decimal  @db.Decimal(18, 4)
  donationCount       Int
  disbursementCount   Int
  reportJson          Json
  pdfUrl              String?  @db.Text
  publishedAt         DateTime?
  fundAccountId       String   @db.Uuid
  fundAccount         DisasterFundAccount @relation(fields: [fundAccountId], references: [id])
  
  @@index([period, periodStart])
  @@index([reportId])
  @@schema("ovds_disaster")
}

enum DonationStatus {
  PENDING
  CONFIRMED
  FAILED
  REFUNDED
  RECEIPT_ISSUED
}

enum DisbursementStatus {
  APPROVED
  PAID
  CANCELLED
}

enum ReportPeriod {
  MONTHLY
  QUARTERLY
  ANNUAL
}
```

---

## Zod-Prisma-Types Generation

### Generation Commands

```bash
# From packages/database directory
cd packages/database

# 1. Generate Prisma Client
npx prisma generate

# 2. Run migrations
npx prisma migrate dev --name "descriptive_migration_name"

# 3. Generate Zod schemas (outputs to packages/contracts/src/prisma-zod)
# This is automatically triggered by prisma generate via the zod generator
```

### Generated Contracts Structure

```
packages/contracts/src/prisma-zod/
├── index.ts                    # Barrel export
├── universal-entity.ts         # UniversalEntity Zod schemas
├── legal-document.ts           # LegalDocument Zod schemas
├── fiscal-transaction.ts       # FiscalTransaction Zod schemas
├── accounting-ledger.ts        # AccountingLedger Zod schemas
├── audit-log.ts                # AuditLog Zod schemas
├── disaster-fund-account.ts    # DisasterFundAccount Zod schemas
├── disaster-donation.ts        # DisasterDonation Zod schemas
├── disaster-disbursement.ts    # DisasterDisbursement Zod schemas
├── transparency-report.ts      # TransparencyReport Zod schemas
└── enums.ts                    # All enum Zod schemas
```

### Usage in NestJS DTOs

```typescript
// apps/backend/src/modules/fiscal/dto/create-invoice.dto.ts
import { z } from 'zod';
import { FiscalTransactionCreateInputSchema } from '@ovds/contracts';

export const CreateInvoiceDtoSchema = FiscalTransactionCreateInputSchema
  .pick({
    transactionType: true,
    sellerTin: true,
    buyerTin: true,
    subtotal: true,
    vatAmount: true,
    totalAmount: true,
    currency: true,
    paymentChannel: true,
    items: true
  })
  .extend({
    items: z.array(z.object({
      itemCode: z.string(),
      itemName: z.string(),
      quantity: z.number().positive(),
      unitPrice: z.number().positive(),
      vatRate: z.number().min(0).max(100)
    })).min(1)
  });

export type CreateInvoiceDto = z.infer<typeof CreateInvoiceDtoSchema>;
```

---

## Migration Management

### Migration Naming Convention

```
migration_YYYYMMDDHHMMSS_descriptive_name
```

Examples:
- `20261130103000_add_disaster_fund_tables`
- `20261130110000_add_audit_log_hash_chain`
- `20261130113000_add_fayda_id_to_universal_entity`

### Migration Commands

```bash
# Create migration
npx prisma migrate dev --name "add_disaster_fund_tables"

# Apply migrations in production
npx prisma migrate deploy

# Reset database (development only)
npx prisma migrate reset --force

# Check migration status
npx prisma migrate status

# Generate SQL without applying
npx prisma migrate diff --from-migrations ./prisma/migrations --to-schema-datamodel ./prisma/schema.prisma --script > migration.sql
```

---

## Performance Optimization

### Indexing Strategy

```prisma
// Composite indexes for common query patterns
model FiscalTransaction {
  // ... fields ...
  
  @@index([sellerTin, status, createdAt])  // Taxpayer invoice history
  @@index([buyerTin, status, createdAt])   // Buyer purchase history
  @@index([taxPeriod, status])             // VAT return queries
  @@index([paymentChannel, paymentStatus]) // Payment reconciliation
  @@index([irn])                           // IRN lookup (unique)
  @@index([transactionType, status])       // Type-based filtering
}

model AccountingLedger {
  // ... fields ...
  
  @@index([entityId, period, accountCode])  // Trial balance
  @@index([entityId, entryDate, status])    // General ledger
  @@index([journalId])                       // Journal lookup
  @@index([fundType, period])                // Fund reporting
  @@index([accountCode, period])             // Account analysis
}

model AuditLog {
  // ... fields ...
  
  @@index([actorTin, timestamp])             // Actor activity
  @@index([entityType, entityId, timestamp]) // Entity audit trail
  @@index([actionType, timestamp])           // Action type analysis
  @@index([riskLevel, timestamp])            // Risk monitoring
}
```

### Connection Pooling

```typescript
// packages/database/src/PrismaService.ts
@Injectable()
export class PrismaService extends PrismaClient {
  constructor() {
    super({
      datasourceUrl: process.env.DATABASE_URL,
      log: process.env.NODE_ENV === 'development' 
        ? ['query', 'info', 'warn', 'error'] 
        : ['error'],
      transactionOptions: {
        maxWait: 5000,
        timeout: 10000,
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted
      }
    });
    
    // Connection pool optimization
    this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  // Read replica for reporting queries
  async getReadReplica(): Promise<PrismaClient> {
    if (!this.readReplica) {
      this.readReplica = new PrismaClient({
        datasourceUrl: process.env.DATABASE_READ_REPLICA_URL,
        log: ['error']
      });
      await this.readReplica.$connect();
    }
    return this.readReplica;
  }
}
```

---

## Related Skills

- `ovds-core-identifiers` — UniversalEntity, TIN/Fayda ID foundations
- `ovds-reporting-standards` — IFRS/IPSAS ledger structure
- `ovds-disaster-fund` — Disaster fund tables
- `ovds-nestjs-backend` — PrismaService integration
- `ovds-api-spec` — Zod schema usage in API validation
- `ovds-test-suite` — Database testing patterns
- `ovds-docker-cicd` — Migration deployment in CI/CD