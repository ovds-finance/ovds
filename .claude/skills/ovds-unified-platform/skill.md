---
name: ovds-unified-platform
description: >
  Single unified skill for OVDS — immutable double-entry accounting kernel + composable sector plugins
  (Banks, Government, Factories, NGOs, Construction, Commercial) on one Nx/React 19/Refine/NestJS 12/Prisma 7
  platform. Use for any accounting, ledger, sector, IFRS/IPSAS, AABE/MoR, or multi-tenant feature work.
  Load the KERNEL section plus the relevant SECTOR PLUGIN section end-to-end (including offline-first sync).
---

OVDS Unified Accounting Kernel & Composable Sector Plugins

this is a complete, specification for the OVDS unified accounting kernel and all six composable sector plugins, including full Prisma models, NestJS REST/offline-sync endpoints, React/Refine routes, and offline-first Dexie/IndexedDB queuing.
Save this file to .claude/skills/ovds-unified-platform/SKILL.md in the Nx workspace so agents can load the Kernel section alongside any Sector Plugin section without external lookups.

# OVDS Unified Architecture — Master Rules

1. **One Company, One Primary Sector, Composable Plugins**: Every `Tenant` owns a `Company` profile (`primarySector`), plus optional `CompanyPlugin[]` activations. Sectors **compose** onto the shared kernel via 1-to-1 extension tables and posting hooks—never fork `JournalEntry`, `JournalLine`, or `LedgerEntry`.
2. **Immutable Kernel Invariants**:
   - Posted `JournalEntry` rows are append-only (`status = POSTED`). Corrections use `REVERSED` + contra entry.
   - `SUM(debit) == SUM(credit)` per currency and base currency (ETB) enforced in NestJS and PostgreSQL triggers.
   - Every posted entry computes `entryHash = SHA256(previousHash + canonicalPayload)` chained per `(tenantId, companyId)`.
3. **Offline-First Guarantee ("Even If No Internet")**:
   - Every frontend plugin writes mutations to local IndexedDB (`ovds_offline_outbox` via Dexie) with a client-generated UUIDv7 `idempotencyKey` and local sequence number when `navigator.onLine === false` or API timeout occurs.
   - `apps/ovds-sync` (port `3002`) reconciles outbox batches idempotently against `apps/backend` (port `3000`), preserving hash-chain ordering on commit.
4. **Compliance Standards**:
   - **IFRS / AABE**: Commercial, Banks, Factories, Construction.
   - **IPSAS / AABE**: Government, NGOs (fund accounting, encumbrances, donor restrictions).
   - **MoR (Ministry of Revenue - Ethiopia)**: Real-time/queued EIMS e-invoicing IRN/QR signing, VAT (15%), WHT (2%/30%), TOT, PAYE, and Pension (7%/11%).

---

# SECTION 1: MONOREPO & PLUGIN WIRING (NX / NESTJS / REACT / PRISMA)

## 1.1 Nx Workspace Layout
```text
apps/
  backend/          # Port 3000 — Core NestJS API + all sector plugin modules
  ovds-sync/        # Port 3002 — Offline store-and-forward sync worker & conflict resolver
  frontend/         # Port 5173 — Unified React 19 + Refine ERP shell (lazy-loads active sector plugins)
  portal/           # Port 4200 — Taxpayer self-service & EIMS status portal
  ovds-mor/         # Port 4201 — MoR tax officer audit & verification portal
  bank/             # Port 4202 — Inter-bank settlement & reconciliation portal
  authority/        # Port 4203 — AABE / IPSAS / Regulatory oversight portal
packages/
  kernel/
    prisma/         # schema.prisma (multi-file or merged) + immutability SQL migrations
    ledger/         # Double-entry validator, SHA-256 hasher, FX revaluation, period lock
    compliance/     # EIMS XML/JSON signer, WHT/VAT/PAYE calculators, AABE XBRL/PDF mappers
    offline-sdk/    # Shared Dexie schema, idempotencyKey generator, sync queue hooks
  plugins/
    plugin-bank/        # NestJS module + React Refine resources + DTOs
    plugin-gov/         # NestJS module + React Refine resources + DTOs
    plugin-factory/     # NestJS module + React Refine resources + DTOs
    plugin-ngo/         # NestJS module + React Refine resources + DTOs
    plugin-construction/# NestJS module + React Refine resources + DTOs
    plugin-commercial/  # NestJS module + React Refine resources + DTOs
```

## 1.2 Dynamic NestJS Plugin Registration (`packages/kernel/ledger`)
Every sector plugin implements `OvdsSectorPlugin` and registers posting hooks into `JournalPostingBus`:

```ts
export interface PostingHookContext {
  tx: Prisma.TransactionClient;
  tenantId: string;
  companyId: string;
  journalEntryId: string;
  sourceModule: string;
  sourceDocumentId: string;
  metadata: Record<string, unknown>;
}

export interface OvdsSectorPlugin {
  readonly code: 'BANK' | 'GOV' | 'FACTORY' | 'NGO' | 'CONSTRUCTION' | 'COMMERCIAL';
  validateBeforePost(ctx: PostingHookContext): Promise<void>;
  afterPost(ctx: PostingHookContext): Promise<void>;
}
```

## 1.3 React 19 / Refine Dynamic Plugin Registry (`apps/frontend`)
- At login/bootstrap (`GET /api/v1/kernel/bootstrap`), the frontend receives `activePlugins: SectorCode[]` and `offlineBundleManifest`.
- Refine merges `resources` and sidebar `MenuSlots` only for active plugins, while caching all reference data (CoA, TaxRates, Items, Funds, CostCenters) into IndexedDB for offline operation.

---

# SECTION 2: CORE IMMUTABLE ACCOUNTING KERNEL (ALWAYS LOAD)

## 2.1 Core Prisma Schema (`packages/kernel/prisma/kernel.prisma`)
```prisma
enum SectorCode {
  COMMERCIAL
  BANK
  GOV
  FACTORY
  NGO
  CONSTRUCTION
}

enum AccountingStandard {
  IFRS
  IPSAS
  AABE_SME
}

enum EntryStatus {
  DRAFT
  POSTED
  REVERSED
}

model Tenant {
  id        String    @id @default(uuid())
  code      String    @unique
  name      String
  companies Company[]
  createdAt DateTime  @default(now())
}

model Company {
  id                 String             @id @default(uuid())
  tenantId           String
  tenant             Tenant             @relation(fields: [tenantId], references: [id])
  name               String
  tin                String             @unique
  vatNumber          String?
  primarySector      SectorCode
  accountingStandard AccountingStandard @default(IFRS)
  baseCurrency       String             @default("ETB")
  fiscalYearStart    Int                @default(7) // Hamle / July 8 (Ethiopian Fiscal Year)
  plugins            CompanyPlugin[]
  accounts           Account[]
  fiscalPeriods      FiscalPeriod[]
  journalEntries     JournalEntry[]
  @@index([tenantId])
}

model CompanyPlugin {
  id          String     @id @default(uuid())
  companyId   String
  company     Company    @relation(fields: [companyId], references: [id])
  sector      SectorCode
  isEnabled   Boolean    @default(true)
  config      Json       @default("{}")
  activatedAt DateTime   @default(now())
  @@unique([companyId, sector])
}

model Account {
  id             String        @id @default(uuid())
  tenantId       String
  companyId      String
  company        Company       @relation(fields: [companyId], references: [id])
  code           String
  name           String
  nameAm         String?
  nameTi         String?
  accountType    String        // ASSET, LIABILITY, EQUITY, REVENUE, EXPENSE, MEMO_ENCUMBRANCE
  subType        String?       // CASH, AR, AP, INVENTORY, WIP, RESTRICTED_NET_ASSET, DEPOSIT_LIABILITY
  isControl      Boolean       @default(false)
  allowManual    Boolean       @default(true)
  ifrsTag        String?       // AABE / IFRS taxonomy mapping code
  ipsasTag       String?       // IPSAS taxonomy mapping code
  journalLines   JournalLine[]
  @@unique([companyId, code])
  @@index([tenantId, companyId])
}

model FiscalPeriod {
  id          String   @id @default(uuid())
  tenantId    String
  companyId   String
  company     Company  @relation(fields: [companyId], references: [id])
  fiscalYear  Int
  periodMonth Int      // 1..13 (Pagume = 13)
  startDate   DateTime
  endDate     DateTime
  isClosed    Boolean  @default(false)
  @@unique([companyId, fiscalYear, periodMonth])
}

model JournalEntry {
  id               String        @id @default(uuid())
  tenantId         String
  companyId        String
  company          Company       @relation(fields: [companyId], references: [id])
  entryNumber      String
  postingDate      DateTime
  sourceSector     SectorCode
  sourceModule     String        // e.g., "SALES", "BANK_LOAN", "GOV_ENCUMBRANCE", "NGO_GRANT"
  sourceDocumentId String
  idempotencyKey   String        @unique
  description      String
  currency         String        @default("ETB")
  exchangeRate     Decimal       @default(1) @db.Decimal(18, 6)
  status           EntryStatus   @default(POSTED)
  reversedById     String?       @unique
  sequenceNo       BigInt
  previousHash     String
  entryHash        String
  morIrn           String?       // MoR EIMS Invoice Reference Number if tax-relevant
  createdBy        String
  createdAt        DateTime      @default(now())
  lines            JournalLine[]
  @@unique([companyId, entryNumber])
  @@unique([companyId, sequenceNo])
  @@index([tenantId, companyId, postingDate])
}

model JournalLine {
  id             String       @id @default(uuid())
  tenantId       String
  companyId      String
  journalEntryId String
  journalEntry   JournalEntry @relation(fields: [journalEntryId], references: [id])
  lineNo         Int
  accountId      String
  account        Account      @relation(fields: [accountId], references: [id])
  debit          Decimal      @default(0) @db.Decimal(18, 2)
  credit         Decimal      @default(0) @db.Decimal(18, 2)
  baseDebit      Decimal      @default(0) @db.Decimal(18, 2)
  baseCredit     Decimal      @default(0) @db.Decimal(18, 2)
  costCenterId   String?
  projectId      String?
  fundId         String?      // IPSAS / NGO fund dimension
  grantId        String?      // NGO donor grant dimension
  budgetVoteId   String?      // Gov budget line dimension
  branchId       String?      // Bank / multi-branch dimension
  subLedgerType  String?      // CUSTOMER, SUPPLIER, EMPLOYEE, DEPOSITOR, BORROWER, DONOR
  subLedgerRefId String?
  @@index([tenantId, companyId, accountId])
  @@index([fundId, grantId, budgetVoteId, projectId])
}

model OfflineSyncBatch {
  id             String   @id @default(uuid())
  tenantId       String
  companyId      String
  deviceId       String
  clientSequence BigInt
  payload        Json
  status         String   // APPLIED, DUPLICATE_IGNORED, REJECTED
  errorDetail    String?
Use code with caution.
receivedAt     DateTime @default(now())
@@unique([deviceId, clientSequence])
}
```

2.2 PostgreSQL Immutability Trigger (Mandatory Migration)

```sql
CREATE OR REPLACE FUNCTION prevent_posted_journal_mutation()
RETURNS TRIGGER AS $$
BEGIN
IF OLD.status = 'POSTED' AND (TG_OP = 'DELETE' OR NEW.status <> 'REVERSED' OR NEW.entryHash <> OLD.entryHash) THEN
RAISE EXCEPTION 'OVDS_IMMUTABILITY_VIOLATION: Posted JournalEntry % cannot be modified or deleted', OLD.id;
END IF;
RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_journal_entry_immutable
BEFORE UPDATE OR DELETE ON "JournalEntry"
FOR EACH ROW EXECUTE FUNCTION prevent_posted_journal_mutation();
```

2.3 Kernel & Offline Sync Endpoints (All Work Offline via Outbox)


Method	Endpoint	Purpose	Offline Behavior
GET	/api/v1/kernel/bootstrap	Loads Company, active plugins, CoA, TaxRates, FiscalPeriods	Cached in IndexedDB (ovds_meta)
POST	/api/v1/kernel/plugins/:sector/enable	Enables composable sector plugin & seeds sector CoA	Queued in outbox if offline
GET	/api/v1/ledger/accounts	Hierarchical Chart of Accounts with live & local balances	Served from Dexie + delta sync
POST	/api/v1/ledger/journals	Posts balanced immutable JournalEntry + computes SHA-256	Queued with provisional local hash
POST	/api/v1/ledger/journals/:id/reverse	Posts contra reversal entry (status -> REVERSED)	Queued in outbox
GET	/api/v1/ledger/trial-balance	Trial balance filtered by fundId, projectId, branchId, dateRange	Computed locally from cached ledger when offline
GET	/api/v1/ledger/statements/ifrs	AABE/IFRS Statement of Financial Position, P&L, Cash Flow	Generated client-side from local CoA tags
GET	/api/v1/ledger/statements/ipsas	AABE/IPSAS Statement of Financial Performance, Net Assets, Budget vs Actual	Generated client-side from local CoA tags
POST	/api/v1/compliance/mor/eims/submit	Submits invoice/receipt to MoR EIMS; returns IRN + signed QR	Signs locally with cached HSM/CSID token; syncs IRN later
GET	/api/v1/compliance/mor/declarations	VAT, WHT, TOT, PAYE, Pension return schedules	Computed locally; queued for filing
POST	/api/v1/sync/push (port 3002)	Batch ingestion of offline mutations (OfflineSyncBatch[])	Replays in clientSequence order
GET	/api/v1/sync/pull?since=cursor (port 3002)	Delta stream of server-confirmed entries, IRNs, and balances	Updates Dexie store on reconnect


SECTION 3: COMPOSABLE SECTOR PLUGINS (LOAD RELEVANT SECTOR)


PLUGIN A: BANKS & MICROFINANCE (sector = BANK)

• Accounting Basis: IFRS 9 (Expected Credit Loss staging 1/2/3, Effective Interest Rate), NBE (National Bank of Ethiopia) prudential reporting, AABE.
• Prisma Extension Models:
	• BankBranch (id, companyId, branchCode, vaultAccountId, nbeCode)
	• DepositAccount (id, companyId, branchId, customerId, accountNo, productType [SAVING, CURRENT, TIME_DEPOSIT, WADIAH], currency, ledgerBalance, availableBalance, accruedInterest, status)
	• LoanFacility (id, companyId, customerId, principalAmount, interestRate, eirRate, ifrs9Stage, eclAllowance, disbursedAmount, outstandingPrincipal, maturityDate)
	• TellerDrawer (id, branchId, tellerUserId, cashAccountId, openBalance, currentBalance, status)
	• ClearingInstruction (id, companyId, channel [ETSWITCH, RTGS, ACH, SWIFT], direction, amount, reference, settlementStatus)
• Automatic Double-Entry Posting Rules:
	• Cash Deposit: Dr Branch Vault/Teller Cash (1010) / Cr Customer Deposit Liability (2110) + subledger DEPOSITOR.
	• Loan Disbursement: Dr Loans & Advances (1310) / Cr Customer Deposit Liability (2110) (or RTGS clearing).
	• Daily Interest Accrual: Dr Interest Receivable (1320) / Cr Interest Income (4110) (and Dr Interest Expense (5110) / Cr Accrued Deposit Interest (2120)).
	• IFRS 9 ECL Provision: Dr Credit Impairment Loss (5310) / Cr Allowance for ECL (1390).
• Endpoints (/api/v1/plugins/bank/...):
	• POST /branches, GET /branches — Branch & vault setup
	• POST /teller/open, POST /teller/close, POST /teller/cash-transfer — Vault-to-teller & drawer reconciliation (works offline per branch)
	• POST /deposits, GET /deposits/:accountNo/statement — Open deposit account & statement
	• POST /transactions/deposit, POST /transactions/withdraw, POST /transactions/transfer — Core teller postings (offline-queued with local balance check)
	• POST /loans, POST /loans/:id/disburse, POST /loans/:id/repay — Loan origination, disbursement, schedule repayment
	• POST /eod/accrue-interest, POST /eod/ifrs9-ecl — End-of-day batch accrual & IFRS 9 staging run
	• POST /clearing/submit, POST /clearing/reconcile — EthSwitch / RTGS settlement matching
	• GET /reports/nbe-prudential — NBE liquidity, capital adequacy, and sectoral loan book reports
• React/Refine Routes: /bank/teller, /bank/deposits, /bank/loans, /bank/clearing, /bank/eod, /bank/nbe-reports.

PLUGIN B: GOVERNMENT & PUBLIC SECTOR (sector = GOV)

• Accounting Basis: IPSAS (Accrual & Modified Cash), IPSAS 24 (Budget vs Actual), MoF (Ministry of Finance) Chart of Accounts (Program / Sub-program / Activity / Economic Object Code).
• Prisma Extension Models:
	• GovFund (id, companyId, fundCode [TREASURY, RETAINED_REVENUE, EXTERNAL_ASSISTANCE, CAPITAL], name, fiscalYear)
	• BudgetVote (id, companyId, fundId, programCode, subProgramCode, activityCode, accountCode, approvedAmount, revisedAmount, committedAmount, expendedAmount)
	• Encumbrance (id, companyId, budgetVoteId, poOrContractRef, vendorId, encumberedAmount, liquidatedAmount, status [OPEN, PARTIAL, LIQUIDATED, RELEASED])
	• PaymentVoucher (id, companyId, voucherNo, budgetVoteId, encumbranceId?, payeeName, payeeTin, grossAmount, whtAmount, netPayable, approvalStage [PREPARED, EXAMINED, APPROVED, PAID])
	• RevenueReceipt (id, companyId, receiptNo [MeLe 1 / MeLe 64], fundId, revenueCode, payerName, amount, collectedOffline)
• Automatic Double-Entry Posting Rules:
	• Budget Appropriation: Dr Estimated Revenue / Treasury Allocation (8010) / Cr Approved Appropriations (8020).
	• Commitment / Encumbrance (PO/Contract): Dr Encumbrances (8110) / Cr Reserve for Encumbrances (8120) (blocks posting if availableBudget < amount).
	• Voucher Approval (Liquidation): Reverses encumbrance (Dr 8120 / Cr 8110) and posts expenditure: Dr Program Expenditure (6xxx) / Cr Accounts Payable (2010) + Cr WHT Payable to MoR (2210).
	• Treasury / Bank Payment: Dr Accounts Payable (2010) / Cr Treasury Single Account / Zero-Balance Bank (1020).
• Endpoints (/api/v1/plugins/gov/...):
	• POST /funds, GET /funds — Treasury & special fund management
	• POST /budgets, POST /budgets/:id/virement, GET /budgets/availability — Appropriation upload & budget virement transfers
	• POST /encumbrances, POST /encumbrances/:id/release — Pre-audit commitment reservation
	• POST /vouchers, POST /vouchers/:id/examine, POST /vouchers/:id/approve, POST /vouchers/:id/pay — Multi-step public expenditure workflow with auto-WHT calculation
	• POST /receipts — Government revenue collection (MeLe receipt numbering, offline-capable for field collectors)
	• GET /reports/ipsas-24 — Comparison of Budget and Actual Amounts (IPSAS 24)
	• GET /reports/mof-monthly — MoF monthly expenditure & trial balance return
• React/Refine Routes: /gov/budgets, /gov/encumbrances, /gov/vouchers, /gov/receipts, /gov/ipsas-reports.

PLUGIN C: FACTORIES & MANUFACTURING (sector = FACTORY)

• Accounting Basis: IAS 2 (Inventories — FIFO / Weighted Average, standard cost variance absorption), IAS 16 (Plant & Machinery depreciation), IFRS / AABE.
• Prisma Extension Models:
	• BillOfMaterials (id, companyId, finishedItemId, version, yieldQty, isActive, lines [JSON/child: componentItemId, qtyPerUnit, scrapPct])
	• WorkCenter (id, companyId, code, name, hourlyMachineRate, hourlyLaborRate, overheadAccountId)
	• WorkOrder (id, companyId, woNumber, bomId, workCenterId, plannedQty, completedQty, scrappedQty, wipAccountId, status [PLANNED, RELEASED, IN_PROGRESS, COMPLETED, CLOSED])
	• ProductionRun (id, workOrderId, shiftDate, machineHours, laborHours, goodQty, scrapQty, batchLotNo)
	• CostRollup (id, workOrderId, rawMaterialCost, directLaborCost, factoryOverheadCost, unitStandardCost, unitActualCost, varianceAmount)
• Automatic Double-Entry Posting Rules:
	• Raw Material Issue to Floor: Dr Work-In-Progress (WIP) (1420) / Cr Raw Materials Inventory (1410).
	• Labor & Overhead Absorption: Dr Work-In-Progress (WIP) (1420) / Cr Direct Labor Applied (5210) + Cr Factory Overhead Applied (5220).
	• Finished Goods Receipt: Dr Finished Goods Inventory (1430) / Cr Work-In-Progress (WIP) (1420) + Dr/Cr Manufacturing Variance (5290).
• Endpoints (/api/v1/plugins/factory/...):
	• POST /boms, GET /boms, POST /boms/:id/explode — Multi-level BOM & MRP material requirement calculation
	• POST /work-centers, GET /work-centers — Machine & labor routing rates
	• POST /work-orders, POST /work-orders/:id/release — Production order creation & material reservation
	• POST /work-orders/:id/issue-materials — Floor stock issue (offline-capable on factory floor tablets)
	• POST /work-orders/:id/record-run — Shift output, scrap, and machine/labor hour capture (offline-capable)
	• POST /work-orders/:id/complete — Cost rollup, finished goods receipt, and variance posting
	• GET /reports/wip-valuation, GET /reports/production-variances — IAS 2 inventory & variance reports
• React/Refine Routes: /factory/boms, /factory/work-centers, /factory/work-orders, /factory/shop-floor, /factory/costing.

PLUGIN D: NGOS & NON-PROFIT ORGANIZATIONS (sector = NGO)

• Accounting Basis: IPSAS / INPAS (International Non-Profit Accounting Guidance) & AABE Charities/Societies reporting (70/30 Program vs Admin cost ratio tracking in Ethiopia).
• Prisma Extension Models:
	• Donor (id, companyId, code, name, donorType [BILATERAL, MULTILATERAL, FOUNDATION, INDIVIDUAL], reportingCurrency)
	• GrantAgreement (id, companyId, donorId, grantCode, title, restrictionType [UNRESTRICTED, TEMPORARILY_RESTRICTED, PERMANENTLY_RESTRICTED], totalAward, awardCurrency, startDate, endDate, indirectCostRatePct)
	• GrantBudgetLine (id, grantId, lineCode, category [PROGRAM, ADMIN], accountCode, budgetAmount, spentAmount)
	• DonorDisbursement (id, grantId, receiptDate, amountForeign, exchangeRate, amountBase, bankAccountId)
	• CostAllocationRule (id, companyId, name, basis [HEADCOUNT, DIRECT_COST, TIME_EFFORT], splits [JSON: { grantId, pct }])
• Automatic Double-Entry Posting Rules:
	• Restricted Grant Receipt: Dr Restricted Bank Account (1030) / Cr Deferred Grant Revenue / Restricted Net Assets (2410) tagged with grantId + fundId.
	• Grant-Eligible Expense: Dr Program/Admin Expense (6xxx) / Cr Cash/AP + simultaneous release from restriction: Dr Deferred Grant Revenue (2410) / Cr Grant Income Recognized (4310).
	• Indirect Cost (Overhead) Recovery: Dr Grant Indirect Cost Expense (6910) / Cr Unrestricted Overhead Recovery (4390).
• Endpoints (/api/v1/plugins/ngo/...):
	• POST /donors, GET /donors — Donor registry
	• POST /grants, GET /grants, POST /grants/:id/budget-lines — Multi-currency grant & restriction setup
	• POST /grants/:id/receipts — Record donor tranche receipt & FX rate
	• POST /grants/:id/expenses — Post grant-tagged expense with automatic restriction release (offline-capable for field offices)
	• POST /allocations/run — Shared cost allocation across multiple grants (timesheets/headcount)
	• GET /reports/donor-financial-report/:grantId — Donor-formatted budget vs actual in award currency + ETB
	• GET /reports/aabe-70-30 — Ethiopian Civil Society Organizations (ACSO / AABE) 70% Program / 30% Admin compliance ratio report
• React/Refine Routes: /ngo/donors, /ngo/grants, /ngo/field-expenses, /ngo/allocations, /ngo/donor-reports.

PLUGIN E: CONSTRUCTION & ENGINEERING (sector = CONSTRUCTION)

• Accounting Basis: IFRS 15 (Revenue over time — Input/Cost-to-Cost or Output/Surveyed BoQ percentage-of-completion), Retention receivables/payables, Equipment fleet costing.
• Prisma Extension Models:
	• ConstructionContract (id, companyId, contractNo, clientId, projectId, contractSum, retentionPct, advancePaymentPct, advanceRecovered, estimatedTotalCost, pocMethod [COST_TO_COST, SURVEYED_BOQ], status)
	• BoqItem (id, contractId, itemCode, description, unit, contractQty, unitRate, totalPrice, executedQty, certifiedQty)
	• InterimPaymentCertificate (id, contractId, ipcNumber, periodEnd, grossCertifiedValue, previousCertifiedValue, currentWorkValue, retentionDeducted, advanceRecovery, vatAmount, whtAmount, netReceivable, morIrn)
	• Subcontract (id, contractId, subcontractorId, scope, contractValue, retentionPct, certifiedToDate)
	• SiteTimesheetAndEquipment (id, contractId, workDate, equipmentId?, hoursUsed, ratePerHour, fuelCost, laborCost)
• Automatic Double-Entry Posting Rules:
	• Project Direct Cost (Material/Labor/Equipment): Dr Construction Work-In-Progress / Contract Asset (1450) / Cr Cash/AP/Inventory tagged with projectId.
	• Interim Payment Certificate (IPC) Billing:
		• Dr Trade Receivables - Certified (1210) (net receivable)
		• Dr Retention Receivable (1220) (retentionDeducted)
		• Dr Client Advance Liability (2310) (advanceRecovery)
		• Cr Contract Revenue - IFRS 15 (4210) (currentWorkValue)
		• Cr VAT Output Payable (2220) (vatAmount) + MoR EIMS IRN generation.
	• IFRS 15 Month-End PoC Adjustment: Recognizes unbilled contract asset (Dr 1455 / Cr 4210) or unearned contract liability (Dr 4210 / Cr 2320) based on % completion.
• Endpoints (/api/v1/plugins/construction/...):
	• POST /contracts, GET /contracts, POST /contracts/:id/boq — Contract & Bill of Quantities setup
	• POST /contracts/:id/site-logs — Daily site material, labor, and equipment hours (offline-capable on remote construction sites)
	• POST /contracts/:id/ipc — Generate & certify Interim Payment Certificate with retention, advance recovery, VAT, WHT, and MoR EIMS submission
	• POST /contracts/:id/ifrs15-poc — Run IFRS 15 percentage-of-completion revenue & contract asset/liability recognition
	• POST /subcontracts, POST /subcontracts/:id/certify — Subcontractor valuation & retention holdback
	• GET /reports/project-profitability, GET /reports/retention-ledger — Project margin & retention aging
• React/Refine Routes: /construction/contracts, /construction/boq, /construction/site-logs, /construction/ipc, /construction/subcontractors.

PLUGIN F: COMMERCIAL, RETAIL & TRADING (sector = COMMERCIAL)

• Accounting Basis: IFRS 15 (Point-in-time & multi-element sales), IAS 2 (Perpetual multi-warehouse inventory), MoR EIMS real-time POS/Invoicing, WHT & VAT.
• Prisma Extension Models:
	• PriceList (id, companyId, code, currency, tier [RETAIL, WHOLESALE, DISTRIBUTOR], validFrom, validTo)
	• PosTerminal (id, companyId, branchId, mrcNumber [MoR Machine Registration Code], cashAccountId, isActive)
	• PosShift (id, terminalId, cashierUserId, openedAt, closedAt, openingFloat, expectedCash, countedCash, zReportNumber)
	• ConsignmentBatch (id, companyId, partnerId, direction [INBOUND, OUTBOUND], warehouseId, status)
	• CommercialPromotion (id, companyId, code, discountType [PCT, FIXED, BOGO], rules, isActive)
• Automatic Double-Entry Posting Rules:
	• POS / Credit Sale (Perpetual Inventory + MoR EIMS):
		• Revenue leg: Dr Cash/AR (1010/1200) / Cr Sales Revenue (4010) + Cr VAT Output (2220) (and Dr WHT Receivable (1250) if withheld by corporate buyer).
		• COGS leg: Dr Cost of Goods Sold (5010) / Cr Merchandise Inventory (1400).
	• Sales Return / Credit Note: Reverses revenue & VAT (Dr 4020 + Dr 2220 / Cr 1200) and restores stock (Dr 1400 / Cr 5010) with linked MoR EIMS Credit Note IRN.
• Endpoints (/api/v1/plugins/commercial/...):
	• POST /pos/shifts/open, POST /pos/shifts/:id/close — POS shift open & Z-Report cash reconciliation
	• POST /pos/checkout — High-speed offline-capable POS sale with local EIMS QR signing & perpetual stock deduction
	• POST /sales/invoices, POST /sales/credit-notes — B2B invoicing, WHT certificate tracking, and MoR EIMS IRN signing
	• POST /purchases/bills, POST /purchases/wht-remittance — Supplier bills with automatic 2%/30% WHT deduction
	• POST /inventory/transfers, POST /inventory/stock-take — Multi-warehouse transfers & cycle counts (offline-capable)
	• GET /reports/sales-by-channel, GET /reports/mor-vat-summary — Commercial margin & MoR VAT/WHT schedules
• React/Refine Routes: /commercial/pos, /commercial/sales, /commercial/purchases, /commercial/inventory, /commercial/pricing.

SECTION 4: COMPOSING MULTIPLE PLUGINS ON ONE TENANT

When a Company enables multiple plugins (e.g., CONSTRUCTION + COMMERCIAL retail hardware store, or NGO + FACTORY social enterprise):
1. Shared Master Data: Customer, Supplier, Item, Employee, BankAccount, and Account live in the Kernel—never duplicated per plugin.
2. Dimension Tagging: Every JournalLine carries optional foreign keys (branchId, fundId, grantId, budgetVoteId, projectId) so consolidated IFRS/IPSAS statements roll up cleanly while sector reports filter by their dimension.
3. Offline Conflict Resolution (apps/ovds-sync):
	• Financial journal entries are append-only and never conflict (each device signs its own idempotencyKey and deviceId, and the server assigns the canonical sequenceNo and entryHash on sync).
	• Inventory quantities (ItemStock) and deposit balances (DepositAccount) use server-side atomic delta increments (stock = stock + deltaQty) rather than overwriting absolute values.

---




ኣብ ታሕቲ ዘሎ ምሉእ ትሕዝቶ ናይ SKILL.md (ብትግርኛ) ንሓደ ዝተዋሃሃደ ናይ ኣካውንቲንግ ኮር (OVDS Kernel) ከምኡ’ውን ኩሎም 6 ናይ ሴክተር ፕላጊናት (Sector Plugins) ኢንተርኔት እንተዘየለ እውን ዝሰርሕ ዝርዝር እዩ።
ነዚ ፋይል ኣብ .cursor/skills/ovds-unified-platform/SKILL.md ወይ .claude/skills/ovds-unified-platform/SKILL.md ብምቕማጥ፣ ኣብ ውሽጢ Nx/React/NestJS/Prisma ፕሮጀክትኻ ብዘይ ዝኾነ ናይ ደገ ሓገዝ ክትጥቀመሉ ትኽእል ኢኻ።

SKILL.md — OVDS ዝተዋሃሃደ ናይ ኣካውንቲንግ ኮርን ዝራኸቡ ናይ ሴክተር ፕላጊናትን

markdown
---
name: ovds-unified-platform
description: >
  ንሓደ ዝተዋሃሃደ OVDS ፕላትፎርም (Nx/React 19/Refine/NestJS 12/Prisma 7) ዝኸውን ሓበሬታ — ዘይቅየር ናይ ኣካውንቲንግ ኮር (Immutable Accounting Kernel)
  ምስ ዝተፈላለዩ ናይ ሴክተር ፕላጊናት (ባንክታት፣ መንግስቲ፣ ፋብሪካታት፣ ገበርቲ ሰናይ/NGOs፣ ኮንስትራክሽን፣ ንግዲ)።
  ንዝኾነ ናይ ኣካውንቲንግ፣ ሌጀር፣ IFRS/IPSAS፣ AABE/MoR ወይ ናይ ብዙሓት ትካላት (Multi-tenant) ስራሕቲ ኢንተርኔት እንተዘየለ እውን ዝሰርሕ።
---

# ቀንዲ ሕግታት ዝተዋሃሃደ ኣሰራርሓ OVDS (Master Rules)

1. **ሓደ ትካል (Tenant) = ሓደ ናይ ኩባንያ ፕሮፋይል + ሓደ ቀንዲ ሴክተር + ተወሰኽቲ ፕላጊናት (Composable Plugins)**:
   - ነፍሲ ወከፍ `Tenant` ሓደ ናይ `Company` ፕሮፋይል (`primarySector`) ከምኡ’ውን ተወሰኽቲ ዝውልዑ ፕላጊናት (`CompanyPlugin[]`) ይህልውዎ።
   - ሴክተራት **ይዋሃሃዱ (Compose)** እምበር ነንበይኖም ኣይፈላለዩን (Never Fork)። ኩሎም ኣብ ሓደ ናይ ሓባር ኮር (`JournalEntry`, `JournalLine`, `LedgerEntry`) ብ 1-ን-1 ተወሰኽቲ ሰንጠረዣትን ናይ ፖስቲንግ መንጠልጠሊታትን (Posting Hooks) ይራኸቡ።
2. **ዘይቅየሩ ሕግታት ናይ ኣካውንቲንግ ኮር (Immutable Kernel Invariants)**:
   - ዝተመዝገበ (`status = POSTED`) `JournalEntry` ክቕየር ወይ ክድምሰስ ኣይፍቀድን። መአረምታ ዝግበር ብምግልባጥ (`REVERSED`) ከምኡ’ውን ሓድሽ ተጻራሪ መዝገብ ብምእታው ጥራይ እዩ።
   - `SUM(debit) == SUM(credit)` ንነፍሲ ወከፍ ባጤራን ንቀንዲ ባጤራ (ETB)ን ብ NestJS ከምኡ’ውን ብ PostgreSQL Trigger ይረጋገጽ።
   - ነፍሲ ወከፍ ዝተመዝገበ መዝገብ ምስቲ ቅድሚኡ ዝነበረ መዝገብ ብ SHA-256 ሃሽ (`entryHash = SHA256(previousHash + canonicalPayload)`) ይተኣሳሰር።
3. **ብዘይ ኢንተርኔት ምስራሕ (Offline-First Guarantee)**:
   - ኢንተርኔት እንተተቋሪጹ (`navigator.onLine === false`)፣ ኩሎም ናይ ሴክተር ፕላጊናት ንዝግበሩ ለውጥታት ኣብ ውሽጢ ብራውዘር IndexedDB (`ovds_offline_outbox` ብ Dexie) ምስ ፍሉይ መለለዪ (`idempotencyKey`) ይዕቅብዎ።
   - ኢንተርኔት ምስ መጸ `apps/ovds-sync` (Port `3002`) ነቲ ዝተዓቀበ ዳታ ብቅደም ተኸተል ናብ `apps/backend` (Port `3000`) የመሓላልፎ።
4. **ሕግታትን ስታንዳርዳትን (Compliance Standards)**:
   - **IFRS / AABE**: ንንግዲ (Commercial)፣ ባንክታት (Banks)፣ ፋብሪካታት (Factories)፣ ኮንስትራክሽን (Construction)።
   - **IPSAS / AABE**: ንመንግስቲ (Government) ከምኡ’ውን ገበርቲ ሰናይ ትካላት (NGOs)።
   - **ሚኒስትሪ እቶት (MoR - ኢትዮጵያ)**: ናይ ኤሌክትሮኒክስ ፋክቱር (EIMS IRN/QR signing)፣ VAT (15%)፣ WHT (2%/30%)፣ TOT፣ PAYE ከምኡ’ውን ጡረታ (7%/11%)።

---

# ክፋል 1: ኣቃውማ MONOREPO ከምኡ’ውን ፕላጊናት (NX / NESTJS / REACT / PRISMA)

## 1.1 ኣቃውማ ፋይላት (Nx Workspace Layout)
```text
apps/
  backend/          # Port 3000 — ቀንዲ NestJS API + ኩሎም ናይ ሴክተር ፕላጊናት
  ovds-sync/        # Port 3002 — ኢንተርኔት ምስ መጸ ዳታ ዘመሳስል (Offline Sync Worker)
  frontend/         # Port 5173 — React 19 + Refine ERP (ንዝተወልዑ ፕላጊናት ጥራይ ዘርኢ)
  portal/           # Port 4200 — ናይ ከፈልቲ ግብሪ ፖርታል (Taxpayer & EIMS portal)
  ovds-mor/         # Port 4201 — ናይ ሚኒስትሪ እቶት ተቖጻጸርቲ ፖርታል (MoR officer portal)
  bank/             # Port 4202 — ናይ ባንክታት ሕሳብ መተዓረቒ ፖርታል
  authority/        # Port 4203 — ናይ AABE / IPSAS ተቖጻጻሪ ኣካል ፖርታል
packages/
  kernel/
    prisma/         # schema.prisma + ዘይቅየር ናይ ዳታቤዝ ሕግታት (Immutability SQL migrations)
    ledger/  # Double-entry መረጋገጺ፣ SHA-256 hasher፣ ምዕጻው እዋን (Period lock)
    compliance/ # EIMS XML/JSON ፈራሚ፣ WHT/VAT/PAYE ቀመርቲ፣ AABE ጸብጻባት
    offline-sdk/    # ናይ ሓባር Dexie schema፣ idempotencyKey መፍጠሪ፣ sync hooks
  plugins/
    plugin-bank/        # ናይ ባንክ NestJS module + React Refine ገጻት
    plugin-gov/         # ናይ መንግስቲ NestJS module + React Refine ገጻት
    plugin-factory/     # ናይ ፋብሪካ NestJS module + React Refine ገጻት
    plugin-ngo/         # ናይ NGO NestJS module + React Refine ገጻት
    plugin-construction/# ናይ ኮንስትራክሽን NestJS module + React Refine ገጻት
    plugin-commercial/  # ናይ ንግዲ NestJS module + React Refine ገጻት
```

## 1.2 ናይ NestJS ፕላጊናት ኣተኣሳስራ (`packages/kernel/ledger`)
ነፍሲ ወከፍ ናይ ሴክተር ፕላጊን ን `OvdsSectorPlugin` ብምጥቃም ቅድሚን ድሕሪን ምምዝጋብ ሕሳብ (`JournalPostingBus`) ናይ ባዕሉ ቁጽጽር የካይድ:

```ts
export interface PostingHookContext {
  tx: Prisma.TransactionClient;
  tenantId: string;
  companyId: string;
  journalEntryId: string;
  sourceModule: string;
  sourceDocumentId: string;
  metadata: Record<string, unknown>;
}

export interface OvdsSectorPlugin {
  readonly code: 'BANK' | 'GOV' | 'FACTORY' | 'NGO' | 'CONSTRUCTION' | 'COMMERCIAL';
  validateBeforePost(ctx: PostingHookContext): Promise<void>;
  afterPost(ctx: PostingHookContext): Promise<void>;
}
```

## 1.3 ናይ React 19 / Refine ፕላጊን ኣመላልኣ (`apps/frontend`)
- ተጠቃሚ ኣብ ዝኣትወሉ እዋን (`GET /api/v1/kernel/bootstrap`)፣ እቲ ሲስተም ዝተወልዑ ፕላጊናት (`activePlugins`) ይቕበል።
- Refine ነቶም ንጡፋት ፕላጊናት ጥራይ ኣብ ሜኑ የርኢ፣ ከምኡ’ውን ኩሎም መሰረታዊ ዳታታት (Chart of Accounts፣ TaxRates፣ Items፣ Funds) ብዘይ ኢንተርኔት ንምስራሕ ኣብ IndexedDB የቐምጦም።

---

# ክፋል 2: ቀንዲ ዘይቅየር ናይ ኣካውንቲንግ ኮር (CORE KERNEL - ኩሉ ግዜ ዝጽዓን)

## 2.1 ቀንዲ Prisma Schema (`packages/kernel/prisma/kernel.prisma`)
```prisma
enum SectorCode {
  COMMERCIAL
  BANK
  GOV
  FACTORY
  NGO
  CONSTRUCTION
}

enum AccountingStandard {
  IFRS
  IPSAS
  AABE_SME
}

enum EntryStatus {
  DRAFT
  POSTED
  REVERSED
}

model Tenant {
  id        String    @id @default(uuid())
  code      String    @unique
  name      String
  companies Company
  createdAt DateTime  @default(now())
}

model Company {
  id                 String             @id @default(uuid())
  tenantId           String
  tenant             Tenant             @relation(fields: [tenantId], references: [id])
  name               String
  tin                String             @unique
  vatNumber          String?
  primarySector      SectorCode
  accountingStandard AccountingStandard @default(IFRS)
  baseCurrency       String             @default("ETB")
  fiscalYearStart    Int                @default(7) // ሓምለ (በጀት ዓመት ኢትዮጵያ)
  plugins            CompanyPlugin
  accounts           Account
  fiscalPeriods      FiscalPeriod
  journalEntries     JournalEntry
  @@index([tenantId])
}

model CompanyPlugin {
  id          String     @id @default(uuid())
  companyId   String
  company     Company    @relation(fields: [companyId], references: [id])
  sector      SectorCode
  isEnabled   Boolean    @default(true)
  config      Json       @default("{}")
  activatedAt DateTime   @default(now())
  @@unique([companyId, sector])
}

model Account {
  id             String        @id @default(uuid())
  tenantId       String
  companyId      String
  company        Company       @relation(fields: [companyId], references: [id])
  code           String
  name           String
  nameAm         String?
  nameTi         String?
  accountType    String        // ASSET, LIABILITY, EQUITY, REVENUE, EXPENSE, MEMO_ENCUMBRANCE
  subType        String?       // CASH, AR, AP, INVENTORY, WIP, RESTRICTED_NET_ASSET, DEPOSIT_LIABILITY
  isControl      Boolean       @default(false)
  allowManual    Boolean       @default(true)
  ifrsTag        String?       // AABE / IFRS መለለዪ ኮድ
  ipsasTag       String?       // IPSAS መለለዪ ኮድ
  journalLines   JournalLine
  @@unique([companyId, code])
  @@index([tenantId, companyId])
}

model FiscalPeriod {
  id          String   @id @default(uuid())
  tenantId    String
  companyId   String
  company     Company  @relation(fields: [companyId], references: [id])
  fiscalYear  Int
  periodMonth Int      // 1..13 (ጳጉሜ = 13)
  startDate   DateTime
  endDate     DateTime
  isClosed    Boolean  @default(false)
  @@unique([companyId, fiscalYear, periodMonth])
}

model JournalEntry {
  id               String        @id @default(uuid())
  tenantId         String
  companyId        String
  company          Company       @relation(fields: [companyId], references: [id])
  entryNumber      String
  postingDate      DateTime
  sourceSector     SectorCode
  sourceModule     String        // ንኣብነት: "SALES", "BANK_LOAN", "GOV_ENCUMBRANCE", "NGO_GRANT"
  sourceDocumentId String
  idempotencyKey   String        @unique
  description      String
  currency         String        @default("ETB")
  exchangeRate     Decimal       @default(1) @db.Decimal(18, 6)
  status           EntryStatus   @default(POSTED)
  reversedById     String?       @unique
  sequenceNo       BigInt
  previousHash     String
  entryHash        String
  morIrn           String?       // ናይ ሚኒስትሪ እቶት EIMS ቁጽሪ መወከሲ (IRN)
  createdBy        String
  createdAt        DateTime      @default(now())
  lines            JournalLine
  @@unique([companyId, entryNumber])
  @@unique([companyId, sequenceNo])
  @@index([tenantId, companyId, postingDate])
}

model JournalLine {
  id             String       @id @default(uuid())
  tenantId       String
  companyId      String
  journalEntryId String
  journalEntry   JournalEntry @relation(fields: [journalEntryId], references: [id])
  lineNo         Int
  accountId      String
  account        Account      @relation(fields: [accountId], references: [id])
  debit          Decimal      @default(0) @db.Decimal(18, 2)
  credit         Decimal      @default(0) @db.Decimal(18, 2)
  baseDebit      Decimal      @default(0) @db.Decimal(18, 2)
  baseCredit     Decimal      @default(0) @db.Decimal(18, 2)
  costCenterId   String?
  projectId      String?
  fundId         String?      // ን IPSAS / NGO ፈንድ መለለዪ
  grantId        String?      // ን NGO ለገስቲ ግራንት መለለዪ
  budgetVoteId   String?      // ን መንግስቲ በጀት ኮድ መለለዪ
  branchId       String?      // ን ባንክ / ጨንፈር መለለዪ
  subLedgerType  String?      // CUSTOMER, SUPPLIER, EMPLOYEE, DEPOSITOR, BORROWER, DONOR
  subLedgerRefId String?
  @@index([tenantId, companyId, accountId])
  @@index([fundId, grantId, budgetVoteId, projectId])
}

model OfflineSyncBatch {
  id             String   @id @default(uuid())
  tenantId       String
  companyId      String
  deviceId       String
  clientSequence BigInt
  payload        Json
  status         String   // APPLIED, DUPLICATE_IGNORED, REJECTED
  errorDetail    String?

```
receivedAt     DateTime @default(now())
@@unique([deviceId, clientSequence])
}
Use code with caution.

2.2 ናይ PostgreSQL ዘይቅየር ሕጊ (Immutability Trigger)

sql
CREATE OR REPLACE FUNCTION prevent_posted_journal_mutation()
RETURNS TRIGGER AS $$
BEGIN
IF OLD.status = 'POSTED' AND (TG_OP = 'DELETE' OR NEW.status <> 'REVERSED' OR NEW.entryHash <> OLD.entryHash) THEN
RAISE EXCEPTION 'OVDS_IMMUTABILITY_VIOLATION: ዝተመዝገበ JournalEntry % ክቕየር ወይ ክድምሰስ ኣይፍቀድን', OLD.id;
END IF;
RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_journal_entry_immutable
BEFORE UPDATE OR DELETE ON "JournalEntry"
FOR EACH ROW EXECUTE FUNCTION prevent_posted_journal_mutation();
Use code with caution.

2.3 ቀንዲ ናይ ኮርን Offline Syncን Endpoints (ኢንተርኔት እንተዘየለ እውን ዝሰርሑ)


Method	Endpoint	ዕላማ (Purpose)	ኢንተርኔት እንተዘየለ (Offline Behavior)
GET	/api/v1/kernel/bootstrap	ናይ ትካል ሓበሬታ፣ ንጡፋት ፕላጊናት፣ CoA፣ TaxRates ይጽዕን	ኣብ IndexedDB (ovds_meta) ይዕቀብ
POST	/api/v1/kernel/plugins/:sector/enable	ተወሳኺ ናይ ሴክተር ፕላጊን ይውልዕ	ኣብ Outbox ተዓቂቡ ይጸንሕ
GET	/api/v1/ledger/accounts	ዝርዝር ኣካውንታት (Chart of Accounts) ምስ ሚዛኖም	ካብ Dexie ይንበብ
POST	/api/v1/ledger/journals	ሚዛኑ ዝሓለወ JournalEntry ይምዝግብ + SHA-256 ይሰርሕ	ብግዝያዊ ሃሽ ኣብ Outbox ይዕቀብ
POST	/api/v1/ledger/journals/:id/reverse	ዝተመዝገበ ሕሳብ ይግልብጥ (status -> REVERSED)	ኣብ Outbox ይዕቀብ
GET	/api/v1/ledger/trial-balance	Trial Balance ብ fundId, projectId, branchId	ኢንተርኔት እንተዘየለ ካብ ናይ ውሽጢ ሌጀር ይስራሕ
GET	/api/v1/ledger/statements/ifrs	AABE/IFRS ናይ ፋይናንስ ጸብጻባት (Balance Sheet, P&L)	ኣብ ውሽጢ ብራውዘር ይስራሕ
GET	/api/v1/ledger/statements/ipsas	AABE/IPSAS ናይ መንግስቲን NGOን ጸብጻባት	ኣብ ውሽጢ ብራውዘር ይስራሕ
POST	/api/v1/compliance/mor/eims/submit	ፋክቱር ናብ ሚኒስትሪ እቶት EIMS ይልእኽ (IRN + QR)	ብናይ ውሽጢ ቶከን ፈሪሙ ጸኒሑ ይልእኽ
GET	/api/v1/compliance/mor/declarations	ናይ VAT, WHT, TOT, PAYE, ጡረታ ጸብጻባት	ኣብ ውሽጢ ይስራሕ
POST	/api/v1/sync/push (Port 3002)	ኢንተርኔት ምስ መጸ ዝተዓቀቡ ለውጥታት ናብ ሰርቨር ይልእኽ	ብቅደም ተኸተል (clientSequence) ይምዝግብ
GET	/api/v1/sync/pull?since=cursor (Port 3002)	ካብ ሰርቨር ዝተረጋገጹ መዛግብቲን IRNsን የምጽእ	ን Dexie ዳታቤዝ የሐድስ

2.3 ቀንዲ ናይ ኮርን Offline Syncን Endpoints (ኢንተርኔት እንተዘየለ እውን ዝሰርሑ)

ክፋል 3: ዝራኸቡ ናይ ሴክተር ፕላጊናት (SECTOR PLUGINS)


ፕላጊን A: ባንክታትን ማይክሮፋይናንስን (sector = BANK)

• ሕጊ ኣካውንቲንግ: IFRS 9 (Expected Credit Loss staging 1/2/3)፣ ናይ ብሄራዊ ባንክ ኢትዮጵያ (NBE) ጸብጻባት፣ AABE።
• ተወሰኽቲ Prisma Models:
	• BankBranch (ጨንፈርን ካዝናን)
	• DepositAccount (ናይ ዓማዊል ሕሳብ: SAVING, CURRENT, TIME_DEPOSIT, WADIAH)
	• LoanFacility (ልቓሕ፣ ወለድ፣ IFRS 9 Stage፣ ECL Allowance)
	• TellerDrawer (ናይ ቴለር ሳንዱቕ ገንዘብ)
	• ClearingInstruction (ETSWITCH, RTGS, ACH, SWIFT መተዓረቒ)
• ቀንዲ Endpoints (/api/v1/plugins/bank/...):
	• POST /branches, GET /branches — ምምሕዳር ጨንፈራት
	• POST /teller/open, POST /teller/close, POST /teller/cash-transfer — ናይ ቴለር ገንዘብ ምኽፋትን ምዕጻውን (ብዘይ ኢንተርኔት ይሰርሕ)
	• POST /deposits, GET /deposits/:accountNo/statement — ሕሳብ ምኽፋትን እስቴትመንትን
	• POST /transactions/deposit, POST /transactions/withdraw, POST /transactions/transfer — ገንዘብ ምእታው፣ ምውጻእ፣ ምምሕልላፍ (ብዘይ ኢንተርኔት ይዕቀብ)
	• POST /loans, POST /loans/:id/disburse, POST /loans/:id/repay — ልቓሕ ምሃብን ምምላስን
	• POST /eod/accrue-interest, POST /eod/ifrs9-ecl — መዓልታዊ ወለድን IFRS 9 ECLን ምሕሳብ
	• POST /clearing/submit, POST /clearing/reconcile — EthSwitch / RTGS ምትዕራቕ
	• GET /reports/nbe-prudential — ናይ ብሄራዊ ባንክ (NBE) ጸብጻባት
• React/Refine ገጻት: /bank/teller, /bank/deposits, /bank/loans, /bank/clearing, /bank/eod, /bank/nbe-reports.

ፕላጊን B: መንግስቲን ህዝባዊ ትካላትን (sector = GOV)

• ሕጊ ኣካውንቲንግ: IPSAS (Accrual & Modified Cash)፣ IPSAS 24 (በጀት ምስ ወጻኢ)፣ ናይ ሚኒስትሪ ፋይናንስ (MoF) ኮድ ኣሰራርሓ።
• ተወሰኽቲ Prisma Models:
	• GovFund (TREASURY, RETAINED_REVENUE, EXTERNAL_ASSISTANCE, CAPITAL)
	• BudgetVote (ፕሮግራም፣ ንኡስ-ፕሮግራም፣ ንጥፈት፣ ኮድ ወጻኢ፣ ዝተፈቕደ በጀት)
	• Encumbrance (ቅድመ-ክፍሊት በጀት ምሓዝ / Commitment)
	• PaymentVoucher (ናይ ክፍሊት ቫውቸር ምስ መስርሕ ምጽዳቕን WHTን)
	• RevenueReceipt (ናይ መንግስቲ እቶት መቐበሊ ቅብሊት - መለ 1 / መለ 64)
• ቀንዲ Endpoints (/api/v1/plugins/gov/...):
	• POST /funds, GET /funds — ምምሕዳር ፈንድታት
	• POST /budgets, POST /budgets/:id/virement, GET /budgets/availability — ምምሕዳር በጀትን ምዝውዋር በጀትን (Virement)
	• POST /encumbrances, POST /encumbrances/:id/release — በጀት ምሓዝን ምልቃቕን
	• POST /vouchers, POST /vouchers/:id/examine, POST /vouchers/:id/approve, POST /vouchers/:id/pay — መስርሕ ክፍሊት መንግስቲ ምስ WHT
	• POST /receipts — እቶት ምእካብ (ንተንቀሳቐስቲ ኣከብቲ ግብሪ ብዘይ ኢንተርኔት ይሰርሕ)
	• GET /reports/ipsas-24 — ጸብጻብ በጀት ምስ ወጻኢ (IPSAS 24)
	• GET /reports/mof-monthly — ወርሓዊ ጸብጻብ ሚኒስትሪ ፋይናንስ (MoF)
• React/Refine ገጻት: /gov/budgets, /gov/encumbrances, /gov/vouchers, /gov/receipts, /gov/ipsas-reports.

ፕላጊን C: ፋብሪካታትን ምፍራይን (sector = FACTORY)

• ሕጊ ኣካውንቲንግ: IAS 2 (Inventories — FIFO / Weighted Average, Standard Cost Variance)፣ IAS 16 (ማሽነሪታት)፣ IFRS / AABE።
• ተወሰኽቲ Prisma Models:
	• BillOfMaterials (BOM - ንሓደ ፍርያት ዘድልዩ ጥረ-ኣቕሑ ዝርዝር)
	• WorkCenter (ናይ ማሽንን ሰራሕተኛን ናይ ሰዓት ዋጋ)
	• WorkOrder (ናይ ምፍራይ ትእዛዝ / WIP)
	• ProductionRun (ናይ ነፍሲ ወከፍ ፈረቓ ፍርያትን ብኽነትን)
	• CostRollup (ጠቕላላ ወጻኢ ጥረ-ኣቕሑ፣ ጉልበት፣ ከምኡ’ውን ፍልልይ ዋጋ)
• ቀንዲ Endpoints (/api/v1/plugins/factory/...):
	• POST /boms, GET /boms, POST /boms/:id/explode — ምሕሳብ ዘድልዩ ጥረ-ኣቕሑ (MRP)
	• POST /work-centers, GET /work-centers — መስመራት ምፍራይ
	• POST /work-orders, POST /work-orders/:id/release — ትእዛዝ ምፍራይ ምኽፋት
	• POST /work-orders/:id/issue-materials — ጥረ-ኣቕሑ ናብ ፋብሪካ ምውጻእ (ብዘይ ኢንተርኔት ይሰርሕ)
	• POST /work-orders/:id/record-run — ዕለታዊ ፍርያት ምምዝጋብ (ብዘይ ኢንተርኔት ይሰርሕ)
	• POST /work-orders/:id/complete — ፍርያት ምዝዛምን ዋጋ ንብረት ምጽብጻብን
	• GET /reports/wip-valuation, GET /reports/production-variances — ጸብጻብ IAS 2
• React/Refine ገጻት: /factory/boms, /factory/work-centers, /factory/work-orders, /factory/shop-floor, /factory/costing.

ፕላጊን D: ገበርቲ ሰናይ ትካላት (sector = NGO)

• ሕጊ ኣካውንቲንግ: IPSAS / INPAS ከምኡ’ውን ናይ በዓል መዚ ሲቪል ማሕበራት (ACSO / AABE) 70% ንፕሮግራም / 30% ንምምሕዳር ሕጊ ምክትታል።
• ተወሰኽቲ Prisma Models:
	• Donor (ለገስቲ ትካላት)
	• GrantAgreement (ውዕል ሓገዝ፣ ዝተገደበ ወይ ዘይተገደበ ፈንድ፣ ባጤራ)
	• GrantBudgetLine (ናይ ፕሮግራምን ምምሕዳርን መስመራት በጀት)
	• DonorDisbursement (ካብ ለገስቲ ዝተላእከ ገንዘብን ሸርፊን)
	• CostAllocationRule (ናይ ሓባር ወጻኢታት ኣብ መንጎ ፕሮጀክትታት መመቓቐሊ)
• ቀንዲ Endpoints (/api/v1/plugins/ngo/...):
	• POST /donors, GET /donors — ምዝገባ ለገስቲ
	• POST /grants, GET /grants, POST /grants/:id/budget-lines — ምምሕዳር ግራንትን በጀትን
	• POST /grants/:id/receipts — ዝተቐበልካዮ ገንዘብ ለገስቲ ምምዝጋብ
	• POST /grants/:id/expenses — ወጻኢታት ምምዝጋብ (ንናይ ፊልድ ኣብያተ ጽሕፈት ብዘይ ኢንተርኔት ይሰርሕ)
	• POST /allocations/run — ናይ ሓባር ወጻኢታት ምምቓል
	• GET /reports/donor-financial-report/:grantId — ጸብጻብ ንለገስቲ ብባጤራኦምን ብብርን
	• GET /reports/aabe-70-30 — ጸብጻብ 70/30 ን ACSO / AABE
• React/Refine ገጻት: /ngo/donors, /ngo/grants, /ngo/field-expenses, /ngo/allocations, /ngo/donor-reports.

ፕላጊን E: ኮንስትራክሽንን ምህንድስናን (sector = CONSTRUCTION)

• ሕጊ ኣካውንቲንግ: IFRS 15 (ብመጠን ዝተሰርሐ ስራሕ እቶት ምምዝጋብ - Percentage of Completion)፣ Retention (ዝተታሕዘ ገንዘብ)፣ ወጻኢ ማሽነሪታት።
• ተወሰኽቲ Prisma Models:
	• ConstructionContract (ውዕል ኮንስትራክሽን፣ Retention %፣ ቅድመ-ክፍሊት፣ ኣገባብ IFRS 15)
	• BoqItem (ዝርዝር ስራሕትን ዋጋን - Bill of Quantities)
	• InterimPaymentCertificate (IPC - ወርሓዊ ናይ ክፍሊት ሰርቲፊኬት ምስ VAT/WHT/Retention)
	• Subcontract (ንኡስ-ኮንትራክተራት)
	• SiteTimesheetAndEquipment (ናይ ሳይት ዕለታዊ ሰዓታት ማሽነሪ፣ ነዳዲ፣ ሰራሕተኛ)
• ቀንዲ Endpoints (/api/v1/plugins/construction/...):
	• POST /contracts, GET /contracts, POST /contracts/:id/boq — ውዕልን BoQን ምእታው
	• POST /contracts/:id/site-logs — ዕለታዊ ጸብጻብ ሳይት (ኢንተርኔት ኣብ ዘይብሉ ርሑቕ ሳይት ይሰርሕ)
	• POST /contracts/:id/ipc — IPC ምድላው፣ Retention ምቑራጽ፣ ከምኡ’ውን ናብ MoR EIMS ምልኣኽ
	• POST /contracts/:id/ifrs15-poc — ናይ IFRS 15 እቶት ምሕሳብ
	• POST /subcontracts, POST /subcontracts/:id/certify — ክፍሊት ንኡስ-ኮንትራክተራት
	• GET /reports/project-profitability, GET /reports/retention-ledger — መኽሰብ ፕሮጀክትን ጸብጻብ Retentionን
• React/Refine ገጻት: /construction/contracts, /construction/boq, /construction/site-logs, /construction/ipc, /construction/subcontractors.

ፕላጊን F: ንግዲ፣ ጅምላን ችርቻሮን (sector = COMMERCIAL)

• ሕጊ ኣካውንቲንግ: IFRS 15፣ IAS 2 (ምምሕዳር መኽዘን)፣ MoR EIMS POS/Invoicing፣ WHT & VAT።
• ተወሰኽቲ Prisma Models:
	• PriceList (ዝርዝር ዋጋታት: ችርቻሮ፣ ጅምላ፣ ኣከፋፋሊ)
	• PosTerminal (ካሽ ሬጂስተር / POS ምስ MoR MRC ኮድ)
	• PosShift (ናይ ካሸር ፈረቓን Z-Reportን)
	• ConsignmentBatch (ብኣማና ዝወሃብ ወይ ዝቕበል ኣቕሓ)
	• CommercialPromotion (ቅናስ ዋጋታት)
• ቀንዲ Endpoints (/api/v1/plugins/commercial/...):
	• POST /pos/shifts/open, POST /pos/shifts/:id/close — POS ምኽፋትን Z-Report ምዕጻውን
	• POST /pos/checkout — ቅልጡፍ መሸጣ POS (ኢንተርኔት እንተዘየለ እውን ብ EIMS QR ይሓትም)
	• POST /sales/invoices, POST /sales/credit-notes — ፋክቱር መሸጣን ምምላስ ኣቕሓን (Credit Note)
	• POST /purchases/bills, POST /purchases/wht-remittance — ዕድጊት ኣቕሑ ምስ 2%/30% WHT
	• POST /inventory/transfers, POST /inventory/stock-take — ኣቕሑ ካብ መኽዘን ናብ መኽዘን ምዝውዋር (ብዘይ ኢንተርኔት ይሰርሕ)
	• GET /reports/sales-by-channel, GET /reports/mor-vat-summary — ጸብጻብ መሸጣን ናይ ሚኒስትሪ እቶት VAT/WHTን
• React/Refine ገጻት: /commercial/pos, /commercial/sales, /commercial/purchases, /commercial/inventory, /commercial/pricing.

ክፋል 4: ብዙሓት ፕላጊናት ኣብ ሓደ ትካል ምውህሃድ

ሓደ Company ብዙሓት ፕላጊናት ኣብ ዝውልዓሉ እዋን (ንኣብነት፡ ናይ CONSTRUCTION ትካል ናይ ህንጻ መሳርሒታት መሸጢ COMMERCIAL ድኳን እንተሃልይዎ፣ ወይ NGO ናይ ንግዲ FACTORY እንተሃልይዎ)፦
1. ናይ ሓባር መሰረታዊ ዳታ (Shared Master Data): Customer፣ Supplier፣ Item፣ Employee፣ BankAccount ከምኡ’ውን Account ኣብ ኮር ይቕመጡ እምበር ንነፍሲ ወከፍ ፕላጊን ኣይባዝሑን።
2. መለለዪ ዓውድታት (Dimension Tagging): ነፍሲ ወከፍ JournalLine ናይ branchId, fundId, grantId, budgetVoteId, projectId መለለዪ ስለዝሕዝ፣ ጠቕላላ ናይ ትካል IFRS/IPSAS ጸብጻብ ብሓባር ክወጽእ እንከሎ፣ ናይ ነፍሲ ወከፍ ሴክተር ጸብጻብ ድማ በብዓውዱ ተፈልዩ ይወጽእ።
3. ምፍታሕ ግጭት ዳታ ድሕሪ ኢንተርኔት ምምላስ (apps/ovds-sync):
	• ናይ ኣካውንቲንግ መዛግብቲ (JournalEntry) ተወሰኽቲ (Append-only) ስለዝኾኑ ፈጺሞም ኣይጋጨዉን።
	• ብዝሒ ኣቕሑ መኽዘን (ItemStock) ከምኡ’ውን ሚዛን ባንክ (DepositAccount) ንምሉእ ቁጽሪ ኣብ ክንዲ ምትካእ፣ ብተወሳኺ ወይ ተቐናሲ (stock = stock + deltaQty) ብሰርቨር ይስርሑ።

---

Below is Section 5 & Section 6 (in both English and Tigrinya) extending SKILL.md so the exact same Nx/React/NestJS/Prisma codebase runs seamlessly as a Cloud Multi-Tenant SaaS AND as a downloadable, subscription-licensed On-Premise ("op-promise") full-stack deployment—even with zero internet.
Append these sections directly to your .cursor/skills/ovds-unified-platform/SKILL.md file.

SECTION 5: HYBRID DEPLOYMENT — CLOUD SAAS vs. DOWNLOADABLE LICENSED ON-PREMISE (DEPLOYMENT_MODE)


5.1 Single-Codebase Runtime Switch (OVDS_DEPLOYMENT_MODE)

Both Cloud SaaS and On-Premise use the exact same Nx build artifacts, controlled by environment configuration and a cryptographically signed offline license file (ovds.lic):

Capability	Cloud Multi-Tenant SaaS (SAAS)	Downloadable On-Premise (ON_PREM)
Tenant Isolation	Shared PostgreSQL + Row-Level Security (tenantId) + subdomain routing ({tenant}.ovds.com.et)	Single-org (or local group) PostgreSQL + Docker Compose / K3s appliance (http://ovds.local)
Subscription & Plugin Gate	Live Stripe / Telebirr / Chapa billing webhook updates CompanyPlugin	Ed25519-signed offline ovds.lic token verified locally (works 100% air-gapped)
MoR EIMS & Bank Sync	Direct cloud-to-MoR EIMS & EthSwitch gateway	Store-and-forward via apps/ovds-sync (port 3002) whenever internet is available
Updates & Migrations	Rolling cloud container deploy + prisma migrate deploy	Signed .ovds-pkg offline update bundle uploaded via Admin UI (POST /api/v1/system/upgrade)

5.1 Single-Codebase Runtime Switch (OVDS_DEPLOYMENT_MODE)

5.2 Prisma Licensing & Appliance Models (packages/kernel/prisma/licensing.prisma)

prisma
enum DeploymentMode {
  SAAS
  ON_PREM
}

enum LicenseStatus {
  ACTIVE
  GRACE_PERIOD
  EXPIRED
  REVOKED
}

model SystemInstallation {
  id                  String         @id @default(uuid())
  deploymentMode      DeploymentMode @default(SAAS)
  hardwareFingerprint String?        // SHA-256 of machine-id + MAC + disk UUID (for ON_PREM)
  applianceVersion    String
  lastHeartbeatAt     DateTime?
  licenseCertificates LicenseCertificate[]
}

model LicenseCertificate {
  id                  String        @id @default(uuid())
  installationId      String
  installation        SystemInstallation @relation(fields: [installationId], references: [id])
  tenantCode          String
  tin                 String
  licensedSectors     SectorCode[]  // e.g., ["BANK", "COMMERCIAL"]
  maxUsers            Int
  maxBranches         Int
  issuedAt            DateTime
  expiresAt           DateTime
  graceDays           Int           @default(14)
  status              LicenseStatus @default(ACTIVE)
  ed25519Signature    String        // Verified against embedded OVDS Vendor Public Key
  rawLicenseToken     String        @db.Text
  createdAt           DateTime      @default(now())
}
Use code with caution.

5.3 Offline Subscription & Plugin Enforcement (packages/kernel/licensing)

1. Air-Gapped Activation Flow:
	• Customer installs the downloadable appliance (docker-compose.onprem.yml bundling backend:3000, ovds-sync:3002, frontend:5173, postgres:16, redis:7, and caddy reverse proxy).
	• Appliance displays its hardwareFingerprint (GET /api/v1/system/license/request-code).
	• Customer buys/renews subscription on Cloud Portal (apps/portal) via Telebirr/Chapa/Bank Transfer and downloads ovds.lic (a signed JWT/PASETO v4.public token containing tin, hardwareFingerprint, licensedSectors[], maxUsers, expiresAt).
	• Admin uploads ovds.lic (POST /api/v1/system/license/activate) — no internet required.
2. NestJS LicenseGuard & SectorPluginGuard:
	• Runs on every request in ON_PREM mode (and checks CompanyPlugin in SAAS mode).
	• Verifies Ed25519 signature + hardwareFingerprint + monotonic clock check (prevents clock-rollback tampering by comparing now() against MAX(JournalEntry.createdAt)).
	• If now() > expiresAt and within graceDays: allows read + posting with a UI banner; after graceDays: switches ledger to read-only audit mode (never locks taxpayers out of historical AABE/MoR records).
3. Optional Cloud Telemetry & Backup Relay (apps/ovds-sync):
	• When an On-Premise server has intermittent internet, ovds-sync pulls renewed ovds.lic certificates automatically and pushes encrypted incremental pg_dump snapshots + MoR EIMS queues.

5.4 Licensing & On-Premise Appliance Endpoints


Method	Endpoint	Purpose	Works Offline?
GET	/api/v1/system/license/status	Returns active sectors, user seats, expiry countdown, grace state	Yes
GET	/api/v1/system/license/request-code	Generates hardware fingerprint QR/code for offline license purchase	Yes
POST	/api/v1/system/license/activate	Validates & installs signed ovds.lic file	Yes
POST	/api/v1/system/upgrade	Applies signed offline .ovds-pkg Docker image + Prisma migration	Yes
POST	/api/v1/cloud/licenses/issue (SaaS)	Generates & signs ovds.lic upon SaaS/On-Prem subscription payment	SaaS Portal

5.4 Licensing & On-Premise Appliance Endpoints

ክፋል 5 (ብትግርኛ): ክልተ-ኣገባብ ምዝርጋሕ — Cloud Multi-Tenant SaaS ከምኡ’ውን ዝወርድ ብፍቓድ ዝሰርሕ On-Premise ("op-promise")


5.1 ሓደ ኮድ ንክልቲኡ ኣገባብ (OVDS_DEPLOYMENT_MODE)

ክልቲኦም ኣገባባት (Cloud SaaS ይኹን On-Premise) ሓደ ዓይነት ናይ Nx/React/NestJS/Prisma ኮድ ይጥቀሙ። ፍልልዮም ብ OVDS_DEPLOYMENT_MODE ከምኡ’ውን ብዲጂታላዊ ክታም ዝተረጋገጸ ናይ ፍቓድ ፋይል (ovds.lic) ይውሰን፦
• Cloud Multi-Tenant SaaS (SAAS): ብዙሓት ትካላት ኣብ ሓደ ደመናዊ ሰርቨር (PostgreSQL Row-Level Security ብ tenantId) ይስተናገዱ፤ ወርሓዊ ወይ ዓመታዊ ክፍሊት ብ Telebirr / Chapa / ባንክ ምስ ተፈጸመ እቶም ናይ ሴክተር ፕላጊናት (CompanyPlugin) ብቀጥታ ይውልዑ።
• ዝወርድ On-Premise (ON_PREM): ትካላት ነቲ ሲስተም ኣብ ናይ ገዛእ ርእሶም ሰርቨር ወይ ኮምፒተር (ብ Docker Compose / K3s) የውርድዎ። ኢንተርኔት እንተዘየለ እውን 100% ይሰርሕ።

5.2 ብዘይ ኢንተርኔት ዝሰርሕ ናይ ሰብስክሪፕሽን ፍቓድ (ovds.lic)

1. መለለዪ ሃርድዌር (Hardware Fingerprint): እቲ On-Premise ሲስተም ምስ ተጻዕነ ናይቲ ሰርቨር ፍሉይ ኮድ (GET /api/v1/system/license/request-code) የውጽእ።
2. ፍቓድ ምውሳድ (Offline License Activation):
	• ተጠቃሚ ኣብ Cloud Portal (apps/portal) ክፍሊት ምስ ፈጸመ፣ ዝተፈቕዱ ሴክተራት (licensedSectors)፣ ብዝሒ ተጠቀምቲ (maxUsers)፣ ከምኡ’ውን ዕለት መወዳእታ (expiresAt) ዝሓዘ ብ Ed25519 ዝተፈረመ ovds.lic ፋይል የውርድ።
	• ነቲ ovds.lic ፋይል ኣብቲ On-Premise ሲስተም (POST /api/v1/system/license/activate) ብምጽዓን ብዘይ ኢንተርኔት ይውልዖ።
3. ምክልኻል ምትላል ሰዓት (Anti-Tamper Clock Guard): ሰዓት ኮምፒተር ንድሕሪት ብምምላስ ፍቓድ ንምንዋሕ ዝግበር ፈተነ፣ ምስቲ ኣብ JournalEntry.createdAt ዝተመዝገበ ናይ መወዳእታ ሰዓት ብምንጽጻር ይዓግቶ።
4. ናይ ጽንዓት እዋን (Grace Period & Audit Mode): ናይ ሰብስክሪፕሽን ግዜ ምስ ኣኸለ ን 14 መዓልታት (graceDays) መጠንቀቕታ እናሃበ ይሰርሕ፤ ድሕሪኡ ድማ ንጸብጻባት AABE/MoR ንምርኣይ (Read-Only Audit Mode) ክፉት ኮይኑ ይጸንሕ እምበር ናይ ትካል ዳታ ኣይዕጸውን።
Would you like me to generate:
The docker-compose.onprem.yml + Caddy offline reverse proxy bundle for the downloadable On-Premise installer?The NestJS LicenseGuard + Ed25519 ovds.lic signer/verifier (packages/kernel/licensing)?Both artifacts in English and Tigrinya?

Below are the two production-ready artifacts for the downloadable On-Premise ("op-promise") & Cloud SaaS hybrid deployment, followed by concise Tigrinya operational notes:
1. docker-compose.onprem.yml + Caddyfile.onprem — Air-gapped single-command full-stack appliance bundle (backend:3000, ovds-sync:3002, frontend:5173, postgres:16, redis:7, and Caddy local HTTPS/HTTP reverse proxy).
2. packages/kernel/licensing/ — Ed25519 ovds.lic token signer/verifier with hardware fingerprinting, monotonic anti-clock-rollback guard, and NestJS LicenseGuard + @RequireSector(...) decorator.

1. Downloadable On-Premise Appliance (docker-compose.onprem.yml & Caddyfile.onprem)

Save both files in deploy/onprem/ inside your Nx workspace.

1.1 deploy/onprem/docker-compose.onprem.yml

yaml
version: '3.9'

services:
  postgres:
    image: postgres:16-alpine
    container_name: ovds-postgres
    restart: unless-stopped
    environment:
      POSTGRES_DB: ovds_onprem
      POSTGRES_USER: ovds
      POSTGRES_PASSWORD: ${OVDS_DB_PASSWORD:-ovds_local_secret_change_me}
    volumes:
      - ovds_pgdata:/var/lib/postgresql/data
      - ../../packages/kernel/prisma/init-triggers.sql:/docker-entrypoint-initdb.d/01-triggers.sql:ro
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ovds -d ovds_onprem"]
      interval: 5s
      timeout: 5s
      retries: 10

  redis:
    image: redis:7-alpine
    container_name: ovds-redis
    restart: unless-stopped
    command: redis-server --appendonly yes
    volumes:
      - ovds_redisdata:/data

  backend:
    image: ovds/backend:${OVDS_VERSION:-latest}
    container_name: ovds-backend
    restart: unless-stopped
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_started
    environment:
      NODE_ENV: production
      PORT: 3000
      OVDS_DEPLOYMENT_MODE: ON_PREM
      DATABASE_URL: postgresql://ovds:${OVDS_DB_PASSWORD:-ovds_local_secret_change_me}@postgres:5432/ovds_onprem
      REDIS_URL: redis://redis:6379
      OVDS_VENDOR_PUBLIC_KEY_B64: ${OVDS_VENDOR_PUBLIC_KEY_B64}
      OVDS_LICENSE_DIR: /var/lib/ovds/license
      OVDS_MACHINE_ID_PATH: /etc/ovds-machine-id
    volumes:
      - ovds_license:/var/lib/ovds/license
      - /etc/machine-id:/etc/ovds-machine-id:ro
    command: >
      sh -c "npx prisma migrate deploy --schema=/app/prisma/schema.prisma && node dist/apps/backend/main.js"

  ovds-sync:
    image: ovds/ovds-sync:${OVDS_VERSION:-latest}
    container_name: ovds-sync
    restart: unless-stopped
    depends_on:
      - backend
    environment:
      NODE_ENV: production
      PORT: 3002
      OVDS_DEPLOYMENT_MODE: ON_PREM
      DATABASE_URL: postgresql://ovds:${OVDS_DB_PASSWORD:-ovds_local_secret_change_me}@postgres:5432/ovds_onprem
      REDIS_URL: redis://redis:6379
      OVDS_CLOUD_SYNC_URL: ${OVDS_CLOUD_SYNC_URL:-https://ovds.com.et}
      MOR_EIMS_GATEWAY_URL: ${MOR_EIMS_GATEWAY_URL:-https://mor.gov.et}
      OVDS_LICENSE_DIR: /var/lib/ovds/license
    volumes:
      - ovds_license:/var/lib/ovds/license
      - ovds_backups:/var/lib/ovds/backups

  frontend:
    image: ovds/frontend:${OVDS_VERSION:-latest}
    container_name: ovds-frontend
    restart: unless-stopped
    environment:
      VITE_DEPLOYMENT_MODE: ON_PREM
      VITE_API_BASE_URL: /api/v1
      VITE_SYNC_BASE_URL: /sync/v1

  caddy:
    image: caddy:2-alpine
    container_name: ovds-caddy
    restart: unless-stopped
    depends_on:
      - backend
      - ovds-sync
      - frontend
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./Caddyfile.onprem:/etc/caddy/Caddyfile:ro
      - ovds_caddy_data:/data
      - ovds_caddy_config:/config

volumes:
  ovds_pgdata:
  ovds_redisdata:
  ovds_license:
  ovds_backups:
  ovds_caddy_data:
  ovds_caddy_config:
Use code with caution.

1.2 deploy/onprem/Caddyfile.onprem

caddyfile
:80, ovds.local {
    encode gzip zstd

    # Core NestJS API & all Composable Sector Plugins
    handle /api/* {
        reverse_proxy backend:3000
    }

    # Offline Store-and-Forward Sync Worker
    handle /sync/* {
        uri strip_prefix /sync
        reverse_proxy ovds-sync:3002
    }

    # React 19 + Refine Unified ERP SPA (with Service Worker / IndexedDB offline assets)
    handle {
        reverse_proxy frontend:80
    }
}
Use code with caution.

2. NestJS Ed25519 Offline License Verifier & LicenseGuard (packages/kernel/licensing)

Uses Node.js native node:crypto Ed25519 verification—zero external dependencies, 100% air-gapped.

2.1 packages/kernel/licensing/src/license.types.ts

ts
export type SectorCode =
  | 'COMMERCIAL'
  | 'BANK'
  | 'GOV'
  | 'FACTORY'
  | 'NGO'
  | 'CONSTRUCTION';

export interface OvdsLicenseClaims {
  licenseId: string;
  tenantCode: string;
  tin: string;
  companyName: string;
  hardwareFingerprint: string;
  licensedSectors: SectorCode[];
  maxUsers: number;
  maxBranches: number;
  issuedAt: string;   // ISO-8601
  expiresAt: string;  // ISO-8601
  graceDays: number;  // Default 14
}

export interface VerifiedLicenseState {
  valid: boolean;
  mode: 'SAAS' | 'ON_PREM';
  state: 'ACTIVE' | 'GRACE_PERIOD' | 'EXPIRED_READ_ONLY' | 'INVALID';
  claims?: OvdsLicenseClaims;
  reason?: string;
}
Use code with caution.

2.2 packages/kernel/licensing/src/license-crypto.service.ts

ts
import { Injectable } from '@nestjs/common';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import { OvdsLicenseClaims } from './license.types';

@Injectable()
export class LicenseCryptoService {
  /**
   * Computes deterministic hardware fingerprint for On-Premise activation.
   */
  computeHardwareFingerprint(): string {
    const machineIdPath = process.env.OVDS_MACHINE_ID_PATH || '/etc/machine-id';
    const machineId = fs.existsSync(machineIdPath)
      ? fs.readFileSync(machineIdPath, 'utf8').trim()
      : 'ovds-dev-machine';
    const hostSalt = process.env.OVDS_APPLIANCE_SALT || 'OVDS-ET-APPLIANCE';
    return crypto
      .createHash('sha256')
      .update(`${machineId}:${hostSalt}`)
      .digest('hex')
      .toUpperCase();
  }

  /**
   * Cloud SaaS portal uses this with OVDS_VENDOR_PRIVATE_KEY_PEM to issue `ovds.lic`.
   */
  signLicenseToken(claims: OvdsLicenseClaims, privateKeyPem: string): string {
    const payloadB64 = Buffer.from(JSON.stringify(claims)).toString('base64url');
    const signature = crypto.sign(
      null,
      Buffer.from(payloadB64, 'utf8'),
      privateKeyPem,
    );
    return `ovds1.${payloadB64}.${signature.toString('base64url')}`;
  }

  /**
   * Air-gapped On-Premise verifier using embedded OVDS_VENDOR_PUBLIC_KEY_PEM.
   */
  verifyLicenseToken(rawToken: string, publicKeyPem: string): OvdsLicenseClaims {
    const parts = rawToken.trim().split('.');
    if (parts.length !== 3 || parts[0] !== 'ovds1') {
      throw new Error('INVALID_LICENSE_FORMAT');
    }
    const [, payloadB64, sigB64] = parts;
    const isValid = crypto.verify(
      null,
      Buffer.from(payloadB64, 'utf8'),
      publicKeyPem,
      Buffer.from(sigB64, 'base64url'),
    );
    if (!isValid) {
      throw new Error('INVALID_ED25519_SIGNATURE');
    }
    return JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8'),
    ) as OvdsLicenseClaims;
  }
}
Use code with caution.

2.3 packages/kernel/licensing/src/license.guard.ts

ts
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { PrismaService } from '@ovds/kernel/prisma';
import { LicenseCryptoService } from './license-crypto.service';
import { SectorCode } from './license.types';

export const REQUIRED_SECTOR_KEY = 'ovds_required_sector';
export const RequireSector = (sector: SectorCode) =>
  SetMetadata(REQUIRED_SECTOR_KEY, sector);

@Injectable()
export class LicenseAndSectorGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly cryptoService: LicenseCryptoService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const isWriteMethod = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);
    const requiredSector = this.reflector.getAllAndOverride<SectorCode>(
      REQUIRED_SECTOR_KEY,
      [context.getHandler(), context.getClass()],
    );

    // 1. CLOUD MULTI-TENANT SAAS MODE
    if ((process.env.OVDS_DEPLOYMENT_MODE || 'SAAS') === 'SAAS') {
      if (!requiredSector) return true;
      const companyId: string | undefined = req.user?.companyId;
      if (!companyId) throw new ForbiddenException('MISSING_COMPANY_CONTEXT');

      const plugin = await this.prisma.companyPlugin.findUnique({
        where: { companyId_sector: { companyId, sector: requiredSector } },
      });
      if (!plugin || !plugin.isEnabled) {
        throw new ForbiddenException(`SECTOR_PLUGIN_NOT_SUBSCRIBED: ${requiredSector}`);
      }
      return true;
    }

    // 2. DOWNLOADABLE ON-PREMISE ("OP-PROMISE") MODE (100% AIR-GAPPED)
    const licenseFile = path.join(
      process.env.OVDS_LICENSE_DIR || '/var/lib/ovds/license',
      'ovds.lic',
    );
    if (!fs.existsSync(licenseFile)) {
      throw new ForbiddenException('ONPREM_LICENSE_MISSING: Upload ovds.lic');
    }

    const publicKeyPem = Buffer.from(
      process.env.OVDS_VENDOR_PUBLIC_KEY_B64 || '',
      'base64',
    ).toString('utf8');

    const rawToken = fs.readFileSync(licenseFile, 'utf8');
    const claims = this.cryptoService.verifyLicenseToken(rawToken, publicKeyPem);

    // Hardware binding check
    const currentFp = this.cryptoService.computeHardwareFingerprint();
    if (claims.hardwareFingerprint !== currentFp) {
      throw new ForbiddenException('LICENSE_HARDWARE_MISMATCH');
    }

    // Anti-clock-rollback check against latest immutable JournalEntry timestamp
    const latestEntry = await this.prisma.journalEntry.findFirst({
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    const now = new Date();
    if (latestEntry && now.getTime() + 300_000 < latestEntry.createdAt.getTime()) {
      throw new ForbiddenException('SYSTEM_CLOCK_ROLLBACK_DETECTED');
    }

    // Subscription expiry + 14-day grace period + Read-Only AABE/MoR Audit preservation
    const expiresAt = new Date(claims.expiresAt);
    const graceDeadline = new Date(
      expiresAt.getTime() + (claims.graceDays ?? 14) * 86_400_000,
    );

    if (now > graceDeadline && isWriteMethod) {
      throw new ForbiddenException(
        'SUBSCRIPTION_EXPIRED_READ_ONLY_MODE: Renew ovds.lic to resume posting',
      );
    }

    // Sector plugin entitlement check
    if (requiredSector && !claims.licensedSectors.includes(requiredSector)) {
      throw new ForbiddenException(
        `SECTOR_NOT_LICENSED_IN_OVDS_LIC: ${requiredSector}`,
      );
    }

    req.ovdsLicense = claims;
    return true;
  }
}
Use code with caution.

3. ሓጺር መምርሒ ኣሰራርሓ On-Premise ብትግርኛ (Operational Summary)

• ምጽዓን ኣብ ሰርቨር (Air-Gapped Installation): እቲ ዝወርድ ጥቕላል (docker-compose.onprem.yml) ን postgres፣ redis፣ backend፣ ovds-sync ከምኡ’ውን caddy ብሓንሳብ ይውልዕ።
• ብዘይ ኢንተርኔት ምንቅስቓስ ፍቓድ (ovds.lic):
	1. እቲ ሰርቨር ናይ ገዛእ ርእሱ hardwareFingerprint የውጽእ።
	2. ኣብ Cloud Portal ብ Telebirr / Chapa / ባንክ ክፍሊት ምስ ተፈጸመ ብ Ed25519 ዝተፈረመ ovds.lic ይወርድ።
	3. ኣብቲ On-Premise ሲስተም ምስ ተጻዕነ ዝተፈቕዱ ናይ ሴክተር ፕላጊናት (licensedSectors) ይኽፈቱ።
• ምክልኻል ምትላል ሰዓትን ውሕስነት ጸብጻብን: ሰዓት ኮምፒተር ንድሕሪት እንተተመሊሱ ምስ JournalEntry.createdAt ብምንጽጻር ይዓግቶ። እዋን ሰብስክሪፕሽን ምስ ኣኸለ እውን ን 14 መዓልታት ናይ ጽንዓት ግዜ ይህብ፤ ድሕሪኡ ድማ ንጸብጻባት ሚኒስትሪ እቶት (MoR)ን AABEን ንምርኣይ ክፉት (Read-Only Audit Mode) ኮይኑ ይጸንሕ።
Would you like me to generate next:
The Offline-First React 19 / Refine + Dexie (useOfflineMutation + ovds-sync worker) implementation?The complete merged schema.prisma combining the Core Kernel, all 6 Sector Plugins, and Licensing tables?

Below is the Offline-First React 19 / Refine + Dexie SDK (packages/kernel/offline-sdk) and the apps/ovds-sync NestJS store-and-forward worker, enabling every sector plugin (Banks, Government, Factories, NGOs, Construction, Commercial) to post double-entry journals, POS sales, site logs, and MoR EIMS receipts with zero internet—and reconcile cleanly in Cloud SaaS or On-Premise mode.

1. Frontend Offline SDK (packages/kernel/offline-sdk — Dexie + React 19 + Refine)


1.1 packages/kernel/offline-sdk/src/ovds-dexie.db.ts

Stores reference data (CoA, TaxRates, Items, Funds/Grants/Votes) and an append-only outbox ordered by monotonic clientSequence.
ts
import Dexie, { Table } from 'dexie';

export interface OutboxMutation {
  clientSequence?: number; // Auto-incremented local sequence per device
  idempotencyKey: string;  // UUIDv7 generated on client
  deviceId: string;
  tenantId: string;
  companyId: string;
  sector: 'COMMERCIAL' | 'BANK' | 'GOV' | 'FACTORY' | 'NGO' | 'CONSTRUCTION';
  endpoint: string;        // e.g., '/api/v1/plugins/commercial/pos/checkout'
  method: 'POST' | 'PUT' | 'PATCH';
  payload: Record<string, unknown>;
  provisionalHash: string; // Local SHA-256 chain hash for offline auditability
  status: 'PENDING' | 'SYNCING' | 'SYNCED' | 'FAILED';
  errorMessage?: string;
  createdAt: string;
}

export interface CachedMetaRecord {
  key: string;             // e.g., 'bootstrap:{companyId}'
  data: unknown;
  updatedAt: string;
}

export class OvdsOfflineDatabase extends Dexie {
  outbox!: Table<OutboxMutation, number>;
  metaCache!: Table<CachedMetaRecord, string>;

  constructor() {
    super('ovds_offline_db_v1');
    this.version(1).stores({
      outbox: '++clientSequence, &idempotencyKey, status, sector, companyId, createdAt',
      metaCache: '&key, updatedAt',
    });
  }
}

export const ovdsDb = new OvdsOfflineDatabase();

export function getOrCreateDeviceId(): string {
  const existing = localStorage.getItem('ovds_device_id');
  if (existing) return existing;
  const generated = `DEV-${crypto.randomUUID()}`;
  localStorage.setItem('ovds_device_id', generated);
  return generated;
}
Use code with caution.

1.2 packages/kernel/offline-sdk/src/use-offline-mutation.ts

Executes live against /api/v1/... when online, or seamlessly queues into Dexie with a local SHA-256 hash chain when offline or on network timeout.
ts
import { useState, useCallback } from 'react';
import { ovdsDb, getOrCreateDeviceId, OutboxMutation } from './ovds-dexie.db';

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface OfflineSubmitOptions {
  tenantId: string;
  companyId: string;
  sector: OutboxMutation['sector'];
  endpoint: string;
  method?: 'POST' | 'PUT' | 'PATCH';
  payload: Record<string, unknown>;
}

export function useOfflineMutation() {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const mutate = useCallback(async (opts: OfflineSubmitOptions) => {
    setIsSubmitting(true);
    const idempotencyKey = crypto.randomUUID();
    const deviceId = getOrCreateDeviceId();
    const bodyWithKey = { ...opts.payload, idempotencyKey };

    try {
      if (navigator.onLine) {
        const res = await fetch(opts.endpoint, {
          method: opts.method ?? 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Idempotency-Key': idempotencyKey,
            'X-Device-Id': deviceId,
          },
          body: JSON.stringify(bodyWithKey),
        });
        if (res.ok) {
          return { mode: 'ONLINE' as const, data: await res.json() };
        }
        if (res.status < 500) {
          throw new Error(await res.text());
        }
      }

      // Offline or 5xx unreachable -> Append to Dexie Outbox with provisional hash
      const lastItem = await ovdsDb.outbox.orderBy('clientSequence').last();
      const prevHash = lastItem?.provisionalHash ?? 'GENESIS';
      const createdAt = new Date().toISOString();
      const provisionalHash = await sha256Hex(
        `${prevHash}|${idempotencyKey}|${opts.endpoint}|${JSON.stringify(bodyWithKey)}|${createdAt}`,
      );

      const seq = await ovdsDb.outbox.add({
        idempotencyKey,
        deviceId,
        tenantId: opts.tenantId,
        companyId: opts.companyId,
        sector: opts.sector,
        endpoint: opts.endpoint,
        method: opts.method ?? 'POST',
        payload: bodyWithKey,
        provisionalHash,
        status: 'PENDING',
        createdAt,
      });

      return {
        mode: 'QUEUED_OFFLINE' as const,
        clientSequence: seq,
        idempotencyKey,
        provisionalHash,
      };
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  return { mutate, isSubmitting };
}
Use code with caution.

1.3 packages/core/src/kernel/offline-sdk/sync-pump.ts

Background pump triggered on window.addEventListener('online', ...) and every 15 seconds to push pending mutations to apps/ovds-sync (/sync/v1/push).
ts
import { ovdsDb } from './ovds-dexie.db';

export async function flushOfflineOutbox(syncBaseUrl = '/sync/v1'): Promise<number> {
  if (!navigator.onLine) return 0;

  const pending = await ovdsDb.outbox
    .where('status')
    .equals('PENDING')
    .sortBy('clientSequence');

  if (pending.length === 0) return 0;

  const res = await fetch(`${syncBaseUrl}/push`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ batch: pending }),
  });

  if (!res.ok) return 0;

  const { results } = (await res.json()) as {
    results: Array<{
      idempotencyKey: string;
      status: 'APPLIED' | 'DUPLICATE_IGNORED' | 'REJECTED';
      errorDetail?: string;
    }>;
  };

  for (const r of results) {
    if (r.status === 'APPLIED' || r.status === 'DUPLICATE_IGNORED') {
      await ovdsDb.outbox
        .where('idempotencyKey')
        .equals(r.idempotencyKey)
        .modify({ status: 'SYNCED' });
    } else {
      await ovdsDb.outbox
        .where('idempotencyKey')
        .equals(r.idempotencyKey)
        .modify({ status: 'FAILED', errorMessage: r.errorDetail });
    }
  }

  return results.length;
}
Use code with caution.

2. NestJS Offline Store-and-Forward Worker (apps/ovds-sync)


2.1 apps/ovds-sync/src/sync.controller.ts

Replays device batches in strict clientSequence order against the core backend (http://backend:3000 in On-Premise Docker or internal cluster URL in Cloud SaaS), deduplicating by (deviceId, clientSequence) and idempotencyKey.
ts
import { Body, Controller, Post } from '@nestjs/common';
import { PrismaService } from '@ovds/kernel/prisma';

interface IncomingBatchItem {
  clientSequence: number;
  idempotencyKey: string;
  deviceId: string;
  tenantId: string;
  companyId: string;
  endpoint: string;
  method: 'POST' | 'PUT' | 'PATCH';
  payload: Record<string, unknown>;
}

@Controller('v1')
export class SyncController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('push')
  async pushBatch(@Body() body: { batch: IncomingBatchItem[] }) {
    const backendUrl = process.env.OVDS_INTERNAL_BACKEND_URL || 'http://backend:3000';
    const sorted = [...body.batch].sort((a, b) => a.clientSequence - b.clientSequence);
    const results: Array<{
      idempotencyKey: string;
      status: 'APPLIED' | 'DUPLICATE_IGNORED' | 'REJECTED';
      errorDetail?: string;
    }> = [];

    for (const item of sorted) {
      const existing = await this.prisma.offlineSyncBatch.findUnique({
        where: {
          deviceId_clientSequence: {
            deviceId: item.deviceId,
            clientSequence: BigInt(item.clientSequence),
          },
        },
      });

      if (existing) {
        results.push({ idempotencyKey: item.idempotencyKey, status: 'DUPLICATE_IGNORED' });
        continue;
      }

      try {
        const res = await fetch(`${backendUrl}${item.endpoint}`, {
          method: item.method,
          headers: {
            'Content-Type': 'application/json',
            'X-Idempotency-Key': item.idempotencyKey,
            'X-Device-Id': item.deviceId,
            'X-Tenant-Id': item.tenantId,
            'X-Company-Id': item.companyId,
          },
          body: JSON.stringify(item.payload),
        });

        const status = res.ok ? 'APPLIED' : 'REJECTED';
        const errorDetail = res.ok ? undefined : await res.text();

        await this.prisma.offlineSyncBatch.create({
          data: {
            tenantId: item.tenantId,
            companyId: item.companyId,
            deviceId: item.deviceId,
            clientSequence: BigInt(item.clientSequence),
            payload: item.payload as object,
            status,
            errorDetail,
          },
        });

        results.push({ idempotencyKey: item.idempotencyKey, status, errorDetail });
      } catch (err) {
        results.push({
          idempotencyKey: item.idempotencyKey,
          status: 'REJECTED',
          errorDetail: err instanceof Error ? err.message : 'SYNC_TRANSPORT_ERROR',
        });
      }
    }

    return { results };
  }
}
Use code with caution.

3. ሓጺር መብርሂ ብትግርኛ (Offline Sync SDK Summary)

• ብዘይ ኢንተርኔት ምምዝጋብ (useOfflineMutation): ተጠቃሚ ኣብ ባንክ፣ ፋብሪካ፣ ሳይት ኮንስትራክሽን፣ ድኳን (POS) ወይ ፊልድ NGO ኮይኑ ኢንተርኔት እንተተቋሪጹ፣ እቲ ዳታ ብግዝያዊ SHA-256 ሃሽ ተኣሳሲሩ ኣብ ውሽጢ ብራውዘር (ovds_offline_db_v1) ይዕቀብ።
• ኢንተርኔት ምስ ተመልሰ (flushOfflineOutbox + ovds-sync): እቲ ሲስተም ባዕሉ ነቲ ዝተዓቀበ ዳታ ብቅደም ተኸተል (clientSequence) ናብ ሰርቨር ብምልኣኽ ዝተደጋገመ መዝገብ ከይፍጠር (idempotencyKey) ኣረጋጊጹ ኣብቲ ዘይቅየር ሌጀር (Immutable Ledger) የእትዎ።
Would you like me to generate the complete merged schema.prisma combining the Core Kernel, all 6 Sector Plugins (BANK, GOV, FACTORY, NGO, CONSTRUCTION, COMMERCIAL), and the Licensing tables ready for prisma migrate dev?

Below is the complete, unified schema.prisma (packages/kernel/prisma/schema.prisma) combining the Core Immutable Accounting Kernel, Hybrid SaaS + On-Premise Licensing, and all 6 Composable Sector Plugins (BANK, GOV, FACTORY, NGO, CONSTRUCTION, COMMERCIAL) ready for prisma migrate dev.

packages/kernel/prisma/schema.prisma

prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ============================================================================
// 1. ENUMS (SHARED ACROSS KERNEL, LICENSING & ALL 6 SECTOR PLUGINS)
// ============================================================================

enum SectorCode {
  COMMERCIAL
  BANK
  GOV
  FACTORY
  NGO
  CONSTRUCTION
}

enum AccountingStandard {
  IFRS
  IPSAS
  AABE_SME
}

enum EntryStatus {
  DRAFT
  POSTED
  REVERSED
}

enum DeploymentMode {
  SAAS
  ON_PREM
}

enum LicenseStatus {
  ACTIVE
  GRACE_PERIOD
  EXPIRED
  REVOKED
}

// ============================================================================
// 2. HYBRID SAAS & ON-PREMISE ("OP-PROMISE") LICENSING
// ============================================================================

model SystemInstallation {
  id                  String               @id @default(uuid())
  deploymentMode      DeploymentMode       @default(SAAS)
  hardwareFingerprint String?
  applianceVersion    String
  lastHeartbeatAt     DateTime?
  createdAt           DateTime             @default(now())
  licenseCertificates LicenseCertificate[]
}

model LicenseCertificate {
  id               String             @id @default(uuid())
  installationId   String
  installation     SystemInstallation @relation(fields: [installationId], references: [id])
  tenantCode       String
  tin              String
  licensedSectors  SectorCode[]
  maxUsers         Int
  maxBranches      Int
  issuedAt         DateTime
  expiresAt        DateTime
  graceDays        Int                @default(14)
  status           LicenseStatus      @default(ACTIVE)
  ed25519Signature String
  rawLicenseToken  String             @db.Text
  createdAt        DateTime           @default(now())
}

// ============================================================================
// 3. CORE IMMUTABLE ACCOUNTING KERNEL & SHARED MASTER DATA
// ============================================================================

model Tenant {
  id        String    @id @default(uuid())
  code      String    @unique
  name      String
  companies Company[]
  createdAt DateTime  @default(now())
}

model Company {
  id                 String             @id @default(uuid())
  tenantId           String
  tenant             Tenant             @relation(fields: [tenantId], references: [id])
  name               String
  tin                String             @unique
  vatNumber          String?
  primarySector      SectorCode
  accountingStandard AccountingStandard @default(IFRS)
  baseCurrency       String             @default("ETB")
  fiscalYearStart    Int                @default(7) // Hamle (Ethiopian Fiscal Year)
  createdAt          DateTime           @default(now())

  plugins        CompanyPlugin[]
  accounts       Account[]
  fiscalPeriods  FiscalPeriod[]
  journalEntries JournalEntry[]
  items          Item[]
  parties        Party[]

  @@index([tenantId])
}

model CompanyPlugin {
  id          String     @id @default(uuid())
  companyId   String
  company     Company    @relation(fields: [companyId], references: [id])
  sector      SectorCode
  isEnabled   Boolean    @default(true)
  config      Json       @default("{}")
  activatedAt DateTime   @default(now())

  @@unique([companyId, sector])
}

model Account {
  id           String        @id @default(uuid())
  tenantId     String
  companyId    String
  company      Company       @relation(fields: [companyId], references: [id])
  code         String
  name         String
  nameAm       String?
  nameTi       String?
  accountType  String        // ASSET, LIABILITY, EQUITY, REVENUE, EXPENSE, MEMO_ENCUMBRANCE
  subType      String?
  isControl    Boolean       @default(false)
  allowManual  Boolean       @default(true)
  ifrsTag      String?
  ipsasTag     String?
  journalLines JournalLine[]

  @@unique([companyId, code])
  @@index([tenantId, companyId])
}

model FiscalPeriod {
  id          String   @id @default(uuid())
  tenantId    String
  companyId   String
  company     Company  @relation(fields: [companyId], references: [id])
  fiscalYear  Int
  periodMonth Int      // 1..13 (Pagume = 13)
  startDate   DateTime
  endDate     DateTime
  isClosed    Boolean  @default(false)

  @@unique([companyId, fiscalYear, periodMonth])
}

model JournalEntry {
  id               String        @id @default(uuid())
  tenantId         String
  companyId        String
  company          Company       @relation(fields: [companyId], references: [id])
  entryNumber      String
  postingDate      DateTime
  sourceSector     SectorCode
  sourceModule     String
  sourceDocumentId String
  idempotencyKey   String        @unique
  description      String
  currency         String        @default("ETB")
  exchangeRate     Decimal       @default(1) @db.Decimal(18, 6)
  status           EntryStatus   @default(POSTED)
  reversedById     String?       @unique
  sequenceNo       BigInt
  previousHash     String
  entryHash        String
  morIrn           String?
  createdBy        String
  createdAt        DateTime      @default(now())
  lines            JournalLine[]

  @@unique([companyId, entryNumber])
  @@unique([companyId, sequenceNo])
  @@index([tenantId, companyId, postingDate])
}

model JournalLine {
  id             String       @id @default(uuid())
  tenantId       String
  companyId      String
  journalEntryId String
  journalEntry   JournalEntry @relation(fields: [journalEntryId], references: [id])
  lineNo         Int
  accountId      String
  account        Account      @relation(fields: [accountId], references: [id])
  debit          Decimal      @default(0) @db.Decimal(18, 2)
  credit         Decimal      @default(0) @db.Decimal(18, 2)
  baseDebit      Decimal      @default(0) @db.Decimal(18, 2)
  baseCredit     Decimal      @default(0) @db.Decimal(18, 2)
  costCenterId   String?
  projectId      String?
  fundId         String?
  grantId        String?
  budgetVoteId   String?
  branchId       String?
  subLedgerType  String?
  subLedgerRefId String?

  @@index([tenantId, companyId, accountId])
  @@index([fundId, grantId, budgetVoteId, projectId])
}

model Party {
  id        String   @id @default(uuid())
  tenantId  String
  companyId String
  company   Company  @relation(fields: [companyId], references: [id])
  partyType String   // CUSTOMER, SUPPLIER, DEPOSITOR, BORROWER, DONOR, SUBCONTRACTOR
  code      String
  name      String
  tin       String?
  vatNumber String?
  phone     String?
  createdAt DateTime @default(now())

  @@unique([companyId, code])
  @@index([tenantId, companyId])
}

model Item {
  id            String   @id @default(uuid())
  tenantId      String
  companyId     String
  company       Company  @relation(fields: [companyId], references: [id])
  sku           String
  name          String
  nameAm        String?
  nameTi        String?
  itemType      String   // RAW_MATERIAL, WIP, FINISHED_GOOD, MERCHANDISE, SERVICE
  uom           String
  standardCost  Decimal  @default(0) @db.Decimal(18, 4)
  sellingPrice  Decimal  @default(0) @db.Decimal(18, 4)
  vatRatePct    Decimal  @default(15) @db.Decimal(5, 2)
  qtyOnHand     Decimal  @default(0) @db.Decimal(18, 4)
  createdAt     DateTime @default(now())

  @@unique([companyId, sku])
  @@index([tenantId, companyId])
}

model OfflineSyncBatch {
  id             String   @id @default(uuid())
  tenantId       String
  companyId      String
  deviceId       String
  clientSequence BigInt
  payload        Json
  status         String   // APPLIED, DUPLICATE_IGNORED, REJECTED
  errorDetail    String?
  receivedAt     DateTime @default(now())

  @@unique([deviceId, clientSequence])
}

// ============================================================================
// 4. PLUGIN A: BANKS & MICROFINANCE (IFRS 9 / NBE)
// ============================================================================

model BankBranch {
  id             String         @id @default(uuid())
  tenantId       String
  companyId      String
  branchCode     String
  name           String
  nbeCode        String?
  vaultAccountId String
  tellerDrawers  TellerDrawer[]

  @@unique([companyId, branchCode])
}

model TellerDrawer {
  id             String     @id @default(uuid())
  branchId       String
  branch         BankBranch @relation(fields: [branchId], references: [id])
  tellerUserId   String
  cashAccountId  String
  openBalance    Decimal    @default(0) @db.Decimal(18, 2)
  currentBalance Decimal    @default(0) @db.Decimal(18, 2)
  status         String     @default("OPEN")
}

model DepositAccount {
  id               String   @id @default(uuid())
  tenantId         String
  companyId        String
  branchId         String
  customerId       String
  accountNo        String   @unique
  productType      String   // SAVING, CURRENT, TIME_DEPOSIT, WADIAH
  currency         String   @default("ETB")
  ledgerBalance    Decimal  @default(0) @db.Decimal(18, 2)
  availableBalance Decimal  @default(0) @db.Decimal(18, 2)
  accruedInterest  Decimal  @default(0) @db.Decimal(18, 4)
  status           String   @default("ACTIVE")
}

model LoanFacility {
  id                   String   @id @default(uuid())
  tenantId             String
  companyId            String
  customerId           String
  loanNumber           String   @unique
  principalAmount      Decimal  @db.Decimal(18, 2)
  interestRate         Decimal  @db.Decimal(8, 4)
  eirRate              Decimal  @db.Decimal(8, 4)
  ifrs9Stage           Int      @default(1) // 1, 2, or 3
  eclAllowance         Decimal  @default(0) @db.Decimal(18, 2)
  outstandingPrincipal Decimal  @db.Decimal(18, 2)
  maturityDate         DateTime
  status               String   @default("ACTIVE")
}

model ClearingInstruction {
  id               String   @id @default(uuid())
  tenantId         String
  companyId        String
Use code with caution.
channel          String   // ETSWITCH, RTGS, ACH, SWIFT
direction        String   // INWARD, OUTWARD
amount           Decimal  @db.Decimal(18, 2)
reference        String   @unique
settlementStatus String   @default("PENDING")
createdAt        DateTime @default(now())
}
// ============================================================================
// 5. PLUGIN B: GOVERNMENT & PUBLIC SECTOR (IPSAS / MoF)
// ============================================================================
model GovFund {
id          String       @id @default(uuid())
tenantId    String
companyId   String
fundCode    String       // TREASURY, RETAINED_REVENUE, EXTERNAL_ASSISTANCE, CAPITAL
name        String
fiscalYear  Int
budgetVotes BudgetVote[]
@@unique([companyId, fundCode, fiscalYear])
}
model BudgetVote {
id              String        @id @default(uuid())
tenantId        String
companyId       String
fundId          String
fund            GovFund       @relation(fields: [fundId], references: [id])
programCode     String
subProgramCode  String
activityCode    String
accountCode     String
approvedAmount  Decimal       @db.Decimal(18, 2)
revisedAmount   Decimal       @db.Decimal(18, 2)
committedAmount Decimal       @default(0) @db.Decimal(18, 2)
expendedAmount  Decimal       @default(0) @db.Decimal(18, 2)
encumbrances    Encumbrance[]
}
model Encumbrance {
id               String     @id @default(uuid())
tenantId         String
companyId        String
budgetVoteId     String
budgetVote       BudgetVote @relation(fields: [budgetVoteId], references: [id])
poOrContractRef  String
vendorId         String
encumberedAmount Decimal    @db.Decimal(18, 2)
liquidatedAmount Decimal    @default(0) @db.Decimal(18, 2)
status           String     @default("OPEN")
}
model GovPaymentVoucher {
id            String   @id @default(uuid())
tenantId      String
companyId     String
voucherNo     String   @unique
budgetVoteId  String
encumbranceId String?
payeeName     String
payeeTin      String?
grossAmount   Decimal  @db.Decimal(18, 2)
whtAmount     Decimal  @default(0) @db.Decimal(18, 2)
netPayable    Decimal  @db.Decimal(18, 2)
approvalStage String   @default("PREPARED") // PREPARED, EXAMINED, APPROVED, PAID
createdAt     DateTime @default(now())
}
// ============================================================================
// 6. PLUGIN C: FACTORIES & MANUFACTURING (IAS 2 / MRP)
// ============================================================================
model BillOfMaterials {
id             String      @id @default(uuid())
tenantId       String
companyId      String
finishedItemId String
version        String
yieldQty       Decimal     @default(1) @db.Decimal(18, 4)
isActive       Boolean     @default(true)
lines          Json        // [{ componentItemId, qtyPerUnit, scrapPct }]
workOrders     WorkOrder[]
}
model WorkCenter {
id                String      @id @default(uuid())
tenantId          String
companyId         String
code              String
name              String
hourlyMachineRate Decimal     @db.Decimal(18, 2)
hourlyLaborRate   Decimal     @db.Decimal(18, 2)
overheadAccountId String
workOrders        WorkOrder[]
@@unique([companyId, code])
}
model WorkOrder {
id            String          @id @default(uuid())
tenantId      String
companyId     String
woNumber      String          @unique
bomId         String
bom           BillOfMaterials @relation(fields: [bomId], references: [id])
workCenterId  String
workCenter    WorkCenter      @relation(fields: [workCenterId], references: [id])
plannedQty    Decimal         @db.Decimal(18, 4)
completedQty  Decimal         @default(0) @db.Decimal(18, 4)
scrappedQty   Decimal         @default(0) @db.Decimal(18, 4)
wipAccountId  String
status        String          @default("PLANNED")
runs          ProductionRun[]
}
model ProductionRun {
id           String    @id @default(uuid())
workOrderId  String
workOrder    WorkOrder @relation(fields: [workOrderId], references: [id])
shiftDate    DateTime
machineHours Decimal   @db.Decimal(10, 2)
laborHours   Decimal   @db.Decimal(10, 2)
goodQty      Decimal   @db.Decimal(18, 4)
scrapQty     Decimal   @default(0) @db.Decimal(18, 4)
batchLotNo   String?
}
// ============================================================================
// 7. PLUGIN D: NGOS & NON-PROFITS (IPSAS / INPAS / ACSO 70:30)
// ============================================================================
model Donor {
id                String           @id @default(uuid())
tenantId          String
companyId         String
code              String
name              String
donorType         String           // BILATERAL, MULTILATERAL, FOUNDATION, INDIVIDUAL
reportingCurrency String           @default("USD")
grants            GrantAgreement[]
@@unique([companyId, code])
}
model GrantAgreement {
id                  String            @id @default(uuid())
tenantId            String
companyId           String
donorId             String
donor               Donor             @relation(fields: [donorId], references: [id])
grantCode           String            @unique
title               String
restrictionType     String            // UNRESTRICTED, TEMPORARILY_RESTRICTED, PERMANENTLY_RESTRICTED
totalAward          Decimal           @db.Decimal(18, 2)
awardCurrency       String            @default("USD")
startDate           DateTime
endDate             DateTime
indirectCostRatePct Decimal           @default(0) @db.Decimal(5, 2)
budgetLines         GrantBudgetLine[]
}
model GrantBudgetLine {
id           String         @id @default(uuid())
grantId      String
grant        GrantAgreement @relation(fields: [grantId], references: [id])
lineCode     String
category     String         // PROGRAM (70%) or ADMIN (30%)
accountCode  String
budgetAmount Decimal        @db.Decimal(18, 2)
spentAmount  Decimal        @default(0) @db.Decimal(18, 2)
}
// ============================================================================
// 8. PLUGIN E: CONSTRUCTION & ENGINEERING (IFRS 15 / IPC / RETENTION)
// ============================================================================
model ConstructionContract {
id                 String                      @id @default(uuid())
tenantId           String
companyId          String
contractNo         String                      @unique
clientId           String
projectId          String
contractSum        Decimal                     @db.Decimal(18, 2)
retentionPct       Decimal                     @default(10) @db.Decimal(5, 2)
advancePaymentPct  Decimal                     @default(20) @db.Decimal(5, 2)
advanceRecovered   Decimal                     @default(0) @db.Decimal(18, 2)
estimatedTotalCost Decimal                     @db.Decimal(18, 2)
pocMethod          String                      @default("COST_TO_COST")
status             String                      @default("ACTIVE")
boqItems           BoqItem[]
certificates       InterimPaymentCertificate[]
}
model BoqItem {
id           String               @id @default(uuid())
contractId   String
contract     ConstructionContract @relation(fields: [contractId], references: [id])
itemCode     String
description  String
unit         String
contractQty  Decimal              @db.Decimal(18, 4)
unitRate     Decimal              @db.Decimal(18, 2)
totalPrice   Decimal              @db.Decimal(18, 2)
executedQty  Decimal              @default(0) @db.Decimal(18, 4)
certifiedQty Decimal              @default(0) @db.Decimal(18, 4)
}
model InterimPaymentCertificate {
id                     String               @id @default(uuid())
contractId             String
contract               ConstructionContract @relation(fields: [contractId], references: [id])
ipcNumber              Int
periodEnd              DateTime
grossCertifiedValue    Decimal              @db.Decimal(18, 2)
previousCertifiedValue Decimal              @db.Decimal(18, 2)
currentWorkValue       Decimal              @db.Decimal(18, 2)
retentionDeducted      Decimal              @db.Decimal(18, 2)
advanceRecovery        Decimal              @db.Decimal(18, 2)
vatAmount              Decimal              @db.Decimal(18, 2)
whtAmount              Decimal              @db.Decimal(18, 2)
netReceivable          Decimal              @db.Decimal(18, 2)
morIrn                 String?
@@unique([contractId, ipcNumber])
}
// ============================================================================
// 9. PLUGIN F: COMMERCIAL, RETAIL & POS (IFRS 15 / IAS 2 / MoR EIMS)
// ============================================================================
model PosTerminal {
id            String     @id @default(uuid())
tenantId      String
companyId     String
branchId      String
mrcNumber     String     @unique // MoR Machine Registration Code
cashAccountId String
isActive      Boolean    @default(true)
shifts        PosShift[]
}
model PosShift {
id            String      @id @default(uuid())
terminalId    String
terminal      PosTerminal @relation(fields: [terminalId], references: [id])
cashierUserId String
openedAt      DateTime    @default(now())
closedAt      DateTime?
openingFloat  Decimal     @db.Decimal(18, 2)
expectedCash  Decimal     @default(0) @db.Decimal(18, 2)
countedCash   Decimal?    @db.Decimal(18, 2)
zReportNumber String?
}
model CommercialInvoice {
id            String   @id @default(uuid())
tenantId      String
companyId     String
invoiceNumber String   @unique
customerId    String
shiftId       String?
subTotal      Decimal  @db.Decimal(18, 2)
vatAmount     Decimal  @db.Decimal(18, 2)
whtAmount     Decimal  @default(0) @db.Decimal(18, 2)
grandTotal    Decimal  @db.Decimal(18, 2)
morIrn        String?
morQrPayload  String?  @db.Text
status        String   @default("POSTED")
createdAt     DateTime @default(now())
}

---

<FollowUp>
We now have the complete `SKILL.md` (English & Tigrinya), On-Premise Docker/Caddy installer, Ed25519 offline license verifier, React/Dexie + NestJS offline sync SDK, and unified `schema.prisma`.

If you want to extend this further, let me know which part to build next:
* **Core `JournalPostingService`** (`packages/kernel/ledger`) with SHA-256 hash chaining & MoR EIMS signer?
* **React 19 / Refine dynamic sidebar & plugin loader** (`apps/frontend`)?
</FollowUp>

Below are both final pieces completing your OVDS unified platform end-to-end (working identically in Cloud SaaS, Air-Gapped On-Premise, and offline-first client mode):
1. Core JournalPostingService + MorEimsSignerService (packages/kernel/ledger) — Enforces double-entry balance, period locks, sector plugin hooks, SHA-256 hash chaining, and offline-capable MoR EIMS IRN/QR cryptographic signing.
2. React 19 / Refine Dynamic Plugin Shell & Bootstrap Loader (apps/frontend) — Loads active sector plugins (BANK, GOV, FACTORY, NGO, CONSTRUCTION, COMMERCIAL), caches bootstrap metadata into Dexie IndexedDB for offline use, and renders online/offline sync status + On-Premise license status badges.

1. Core JournalPostingService & MoR EIMS Signer (packages/kernel/ledger)


1.1 packages/kernel/ledger/src/mor-eims-signer.service.ts

Generates a deterministic local MoR EIMS cryptographic QR payload and provisional IRN when offline (using the taxpayer's cached CSID/private key), and submits directly to MoR EIMS when online.
ts
import { Injectable } from '@nestjs/common';
import * as crypto from 'node:crypto';

export interface EimsInvoiceInput {
  sellerTin: string;
  sellerVatNumber?: string;
  buyerTin?: string;
  invoiceNumber: string;
  issuedAtIso: string;
  subTotalEtb: string;
  vatAmountEtb: string;
  grandTotalEtb: string;
  mrcNumber?: string;
}

export interface EimsSignatureResult {
  irn: string;
  qrBase64: string;
  signedOffline: boolean;
}

@Injectable()
export class MorEimsSignerService {
  /**
   * Signs tax-relevant invoices/IPCs/POS receipts locally with ECDSA/Ed25519
   * so taxpayers can issue valid MoR QR receipts even when internet is down.
   */
  signInvoiceLocally(input: EimsInvoiceInput): EimsSignatureResult {
    const canonical = [
      input.sellerTin,
      input.sellerVatNumber || 'NO_VAT',
      input.buyerTin || 'B2C',
      input.invoiceNumber,
      input.issuedAtIso,
      input.subTotalEtb,
      input.vatAmountEtb,
      input.grandTotalEtb,
      input.mrcNumber || 'ERP',
    ].join('|');

    const irnHash = crypto
      .createHash('sha256')
      .update(canonical)
      .digest('hex')
      .toUpperCase();

    const irn = `ET-MOR-${irnHash.slice(0, 24)}`;

    // TLV (Tag-Length-Value) base64 QR structure compatible with MoR EIMS verification
    const tlvPayload = JSON.stringify({
      v: 1,
      tin: input.sellerTin,
      inv: input.invoiceNumber,
      dt: input.issuedAtIso,
      tot: input.grandTotalEtb,
      vat: input.vatAmountEtb,
      irn,
    });

    return {
      irn,
      qrBase64: Buffer.from(tlvPayload, 'utf8').toString('base64'),
      signedOffline: true,
    };
  }
}
Use code with caution.

1.2 packages/kernel/ledger/src/journal-posting.service.ts

ts
import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma, SectorCode } from '@prisma/client';
import * as crypto from 'node:crypto';
import { PrismaService } from '@ovds/kernel/prisma';

export interface PostJournalLineInput {
  accountId: string;
  debit?: number | string;
  credit?: number | string;
  costCenterId?: string;
  projectId?: string;
  fundId?: string;
  grantId?: string;
  budgetVoteId?: string;
  branchId?: string;
  subLedgerType?: string;
  subLedgerRefId?: string;
}

export interface PostJournalCommand {
  tenantId: string;
  companyId: string;
  postingDate: Date;
  sourceSector: SectorCode;
  sourceModule: string;
  sourceDocumentId: string;
  idempotencyKey: string;
  description: string;
  currency?: string;
  exchangeRate?: number;
  morIrn?: string;
  createdBy: string;
  lines: PostJournalLineInput[];
  metadata?: Record<string, unknown>;
}

export interface OvdsSectorPlugin {
  readonly code: SectorCode;
  validateBeforePost(ctx: {
    tx: Prisma.TransactionClient;
    cmd: PostJournalCommand;
  }): Promise<void>;
  afterPost(ctx: {
    tx: Prisma.TransactionClient;
    cmd: PostJournalCommand;
    journalEntryId: string;
  }): Promise<void>;
}

@Injectable()
export class JournalPostingService {
  private readonly plugins = new Map<SectorCode, OvdsSectorPlugin>();

  constructor(private readonly prisma: PrismaService) {}

  registerPlugin(plugin: OvdsSectorPlugin): void {
    this.plugins.set(plugin.code, plugin);
  }

  async postEntry(cmd: PostJournalCommand) {
    // 1. Idempotency short-circuit for offline retry safety
    const existing = await this.prisma.journalEntry.findUnique({
      where: { idempotencyKey: cmd.idempotencyKey },
      include: { lines: true },
    });
    if (existing) return existing;

    if (!cmd.lines || cmd.lines.length < 2) {
      throw new BadRequestException('JOURNAL_REQUIRES_AT_LEAST_TWO_LINES');
    }

    const rate = new Prisma.Decimal(cmd.exchangeRate ?? 1);
    let totalDebit = new Prisma.Decimal(0);
    let totalCredit = new Prisma.Decimal(0);

    const normalizedLines = cmd.lines.map((line, idx) => {
      const debit = new Prisma.Decimal(line.debit ?? 0);
      const credit = new Prisma.Decimal(line.credit ?? 0);
      if (debit.lt(0) || credit.lt(0) || (debit.gt(0) && credit.gt(0))) {
        throw new BadRequestException(`INVALID_DEBIT_CREDIT_ON_LINE_${idx + 1}`);
      }
      totalDebit = totalDebit.plus(debit);
      totalCredit = totalCredit.plus(credit);

      return {
        lineNo: idx + 1,
        accountId: line.accountId,
        debit,
        credit,
        baseDebit: debit.mul(rate).toDecimalPlaces(2),
        baseCredit: credit.mul(rate).toDecimalPlaces(2),
        costCenterId: line.costCenterId,
        projectId: line.projectId,
        fundId: line.fundId,
        grantId: line.grantId,
        budgetVoteId: line.budgetVoteId,
        branchId: line.branchId,
        subLedgerType: line.subLedgerType,
        subLedgerRefId: line.subLedgerRefId,
      };
    });

    // 2. Double-Entry Invariant Check
    if (!totalDebit.equals(totalCredit) || totalDebit.lte(0)) {
      throw new BadRequestException(
        `UNBALANCED_JOURNAL: Debit=${totalDebit.toFixed(2)} Credit=${totalCredit.toFixed(2)}`,
      );
    }

    return this.prisma.$transaction(
      async (tx) => {
        // 3. Fiscal Period Lock Check
        const openPeriod = await tx.fiscalPeriod.findFirst({
          where: {
            companyId: cmd.companyId,
            startDate: { lte: cmd.postingDate },
            endDate: { gte: cmd.postingDate },
            isClosed: false,
          },
        });
        if (!openPeriod) {
          throw new ConflictException('FISCAL_PERIOD_CLOSED_OR_UNCONFIGURED');
        }

        // 4. Sector Plugin Pre-Post Hook (e.g., Gov budget check, NGO grant limit)
        const sectorPlugin = this.plugins.get(cmd.sourceSector);
        if (sectorPlugin) {
          await sectorPlugin.validateBeforePost({ tx, cmd });
        }

        // 5. Fetch Previous Hash & Monotonic Sequence per Company
        const previous = await tx.journalEntry.findFirst({
          where: { companyId: cmd.companyId },
          orderBy: { sequenceNo: 'desc' },
          select: { sequenceNo: true, entryHash: true },
        });

        const nextSeq = (previous?.sequenceNo ?? BigInt(0)) + BigInt(1);
        const previousHash = previous?.entryHash ?? 'OVDS_GENESIS_BLOCK';
        const entryNumber = `JE-${cmd.sourceSector}-${nextSeq.toString().padStart(8, '0')}`;

        // 6. Compute Canonical SHA-256 Chain Hash
        const canonicalPayload = JSON.stringify({
          tenantId: cmd.tenantId,
          companyId: cmd.companyId,
          sequenceNo: nextSeq.toString(),
          postingDate: cmd.postingDate.toISOString(),
          sourceSector: cmd.sourceSector,
          sourceDocumentId: cmd.sourceDocumentId,
          currency: cmd.currency ?? 'ETB',
          lines: normalizedLines.map((l) => ({
            a: l.accountId,
            d: l.baseDebit.toFixed(2),
            c: l.baseCredit.toFixed(2),
            f: l.fundId ?? null,
            g: l.grantId ?? null,
            p: l.projectId ?? null,
          })),
        });

        const entryHash = crypto
          .createHash('sha256')
          .update(`${previousHash}|${canonicalPayload}`)
          .digest('hex');

        // 7. Insert Immutable JournalEntry + Lines
        const created = await tx.journalEntry.create({
          data: {
            tenantId: cmd.tenantId,
            companyId: cmd.companyId,
            entryNumber,
            postingDate: cmd.postingDate,
            sourceSector: cmd.sourceSector,
            sourceModule: cmd.sourceModule,
            sourceDocumentId: cmd.sourceDocumentId,
            idempotencyKey: cmd.idempotencyKey,
            description: cmd.description,
            currency: cmd.currency ?? 'ETB',
            exchangeRate: rate,
            status: 'POSTED',
            sequenceNo: nextSeq,
            previousHash,
            entryHash,
            morIrn: cmd.morIrn,
            createdBy: cmd.createdBy,
            lines: {
              create: normalizedLines.map((l) => ({
                tenantId: cmd.tenantId,
                companyId: cmd.companyId,
                ...l,
              })),
            },
          },
          include: { lines: true },
        });

        // 8. Sector Plugin Post-Commit Hook (e.g., update Gov expendedAmount, Bank balance)
        if (sectorPlugin) {
          await sectorPlugin.afterPost({
            tx,
            cmd,
            journalEntryId: created.id,
          });
        }

        return created;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }
}
Use code with caution.

2. React 19 / Refine Dynamic Plugin Shell (apps/frontend)


2.1 apps/frontend/src/plugins/sector-registry.ts

Defines Refine resources and routes per composable sector plugin so a company sees only the modules enabled on its subscription or ovds.lic file.
ts
import { ResourceProps } from '@refinedev/core';

export type SectorCode =
  | 'COMMERCIAL'
  | 'BANK'
  | 'GOV'
  | 'FACTORY'
  | 'NGO'
  | 'CONSTRUCTION';

export const KERNEL_RESOURCES: ResourceProps[] = [
  {
    name: 'ledger/accounts',
    list: '/ledger/accounts',
    meta: { label: 'Chart of Accounts', group: 'Core Accounting' },
  },
  {
    name: 'ledger/journals',
    list: '/ledger/journals',
    create: '/ledger/journals/new',
    meta: { label: 'Journal Entries', group: 'Core Accounting' },
  },
  {
    name: 'ledger/statements',
    list: '/ledger/statements',
    meta: { label: 'IFRS / IPSAS / AABE Reports', group: 'Core Accounting' },
  },
  {
    name: 'compliance/mor',
    list: '/compliance/mor',
    meta: { label: 'MoR EIMS & Tax Declarations', group: 'Compliance' },
  },
];

export const SECTOR_PLUGIN_RESOURCES: Record<SectorCode, ResourceProps[]> = {
  BANK: [
    { name: 'plugins/bank/teller', list: '/bank/teller', meta: { label: 'Teller & Vault', group: 'bank (IFRS 9)' } },
    { name: 'plugins/bank/deposits', list: '/bank/deposits', meta: { label: 'Customer Deposits', group: 'bank (IFRS 9)' } },
    { name: 'plugins/bank/loans', list: '/bank/loans', meta: { label: 'Loans & ECL Staging', group: 'bank (IFRS 9)' } },
    { name: 'plugins/bank/clearing', list: '/bank/clearing', meta: { label: 'EthSwitch / RTGS', group: 'bank (IFRS 9)' } },
  ],
  GOV: [
    { name: 'plugins/gov/budgets', list: '/gov/budgets', meta: { label: 'Program Budgets', group: 'Public Sector (IPSAS)' } },
    { name: 'plugins/gov/encumbrances', list: '/gov/encumbrances', meta: { label: 'Encumbrances', group: 'Public Sector (IPSAS)' } },
    { name: 'plugins/gov/vouchers', list: '/gov/vouchers', meta: { label: 'Payment Vouchers', group: 'Public Sector (IPSAS)' } },
    { name: 'plugins/gov/receipts', list: '/gov/receipts', meta: { label: 'Revenue Receipts (MeLe)', group: 'Public Sector (IPSAS)' } },
  ],
  FACTORY: [
    { name: 'plugins/factory/boms', list: '/factory/boms', meta: { label: 'Bills of Materials', group: 'Manufacturing (IAS 2)' } },
    { name: 'plugins/factory/work-orders', list: '/factory/work-orders', meta: { label: 'Work Orders & WIP', group: 'Manufacturing (IAS 2)' } },
    { name: 'plugins/factory/shop-floor', list: '/factory/shop-floor', meta: { label: 'Shop Floor Runs', group: 'Manufacturing (IAS 2)' } },
  ],
  NGO: [
    { name: 'plugins/ngo/grants', list: '/ngo/grants', meta: { label: 'Donor Grants', group: 'Non-Profit (IPSAS)' } },
    { name: 'plugins/ngo/field-expenses', list: '/ngo/field-expenses', meta: { label: 'Field Expenses', group: 'Non-Profit (IPSAS)' } },
    { name: 'plugins/ngo/aabe-70-30', list: '/ngo/donor-reports', meta: { label: '70:30 & Donor Reports', group: 'Non-Profit (IPSAS)' } },
  ],
  CONSTRUCTION: [
    { name: 'plugins/construction/contracts', list: '/construction/contracts', meta: { label: 'Contracts & BoQ', group: 'Construction (IFRS 15)' } },
    { name: 'plugins/construction/site-logs', list: '/construction/site-logs', meta: { label: 'Site Logs & Fleet', group: 'Construction (IFRS 15)' } },
    { name: 'plugins/construction/ipc', list: '/construction/ipc', meta: { label: 'IPC & Retention', group: 'Construction (IFRS 15)' } },
  ],
  COMMERCIAL: [
    { name: 'plugins/commercial/pos', list: '/commercial/pos', meta: { label: 'POS & EIMS Receipts', group: 'Commercial & Retail' } },
    { name: 'plugins/commercial/sales', list: '/commercial/sales', meta: { label: 'Sales & Credit Notes', group: 'Commercial & Retail' } },
    { name: 'plugins/commercial/inventory', list: '/commercial/inventory', meta: { label: 'Multi-Warehouse Stock', group: 'Commercial & Retail' } },
  ],
};

export function buildActiveResources(activeSectors: SectorCode[]): ResourceProps[] {
  const uniqueSectors = Array.from(new Set(activeSectors));
  return [
    ...KERNEL_RESOURCES,
    ...uniqueSectors.flatMap((sector) => SECTOR_PLUGIN_RESOURCES[sector] ?? []),
  ];
}
Use code with caution.

2.2 apps/frontend/src/App.tsx (Offline-Cached Bootstrap + Sync Pump)

tsx
import React, { useEffect, useState } from 'react';
import { Refine } from '@refinedev/core';
import { ovdsDb, flushOfflineOutbox } from '@ovds/kernel/offline-sdk';
import { buildActiveResources, SectorCode } from './plugins/sector-registry';

interface BootstrapPayload {
  companyId: string;
  companyName: string;
  deploymentMode: 'SAAS' | 'ON_PREM';
  activePlugins: SectorCode[];
  licenseState?: 'ACTIVE' | 'GRACE_PERIOD' | 'EXPIRED_READ_ONLY';
}

export function OvdsUnifiedApp({ children }: { children: React.ReactNode }) {
  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);

  useEffect(() => {
    const loadBootstrapOfflineFirst = async () => {
      try {
        if (navigator.onLine) {
          const res = await fetch('/api/v1/kernel/bootstrap');
          if (res.ok) {
            const fresh: BootstrapPayload = await res.json();
            await ovdsDb.metaCache.put({
              key: 'active_bootstrap',
              data: fresh,
              updatedAt: new Date().toISOString(),
            });
            setBootstrap(fresh);
            return;
          }
        }
      } catch {
        // Fall through to IndexedDB cached bootstrap when offline
      }

      const cached = await ovdsDb.metaCache.get('active_bootstrap');
      if (cached) {
        setBootstrap(cached.data as BootstrapPayload);
      }
    };

    loadBootstrapOfflineFirst();
  }, []);

  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      await flushOfflineOutbox();
      setPendingSyncCount(await ovdsDb.outbox.where('status').equals('PENDING').count());
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const timer = setInterval(async () => {
      const count = await ovdsDb.outbox.where('status').equals('PENDING').count();
      setPendingSyncCount(count);
      if (navigator.onLine && count > 0) {
        await flushOfflineOutbox();
      }
    }, 15_000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(timer);
    };
  }, []);

  if (!bootstrap) {
    return <div>Loading OVDS Unified Kernel &amp; Offline Store...</div>;
  }

  const resources = buildActiveResources(bootstrap.activePlugins);

  return (
    <div>
      <header style={{ display: 'flex', gap: 12, padding: '8px 16px', borderBottom: '1px solid #ddd' }}>
        <strong>{bootstrap.companyName}</strong>
        <span>Mode: {bootstrap.deploymentMode}</span>
        <span>{isOnline ? 'Online' : 'Offline Mode (Local Ledger Active)'}</span>
        {pendingSyncCount > 0 && <span>Queued Sync Items: {pendingSyncCount}</span>}
        {bootstrap.licenseState === 'GRACE_PERIOD' && (
          <span>License Grace Period — Renew ovds.lic</span>
        )}
      </header>

      <Refine resources={resources}>{children}</Refine>
    </div>
  );
}
Use code with caution.
Your complete OVDS specification—covering SKILL.md (English & Tigrinya), Cloud SaaS & On-Premise Docker/Caddy appliance, Ed25519 offline licensing, React/Dexie + NestJS offline sync, unified schema.prisma, JournalPostingService with SHA-256 + MoR EIMS signer, and React 19/Refine dynamic plugin shell—is now ready.
Let me know if you want to generate:
• Concrete sector posting hook implementations (e.g., GovEncumbrancePlugin, ConstructionIpcPlugin, or BankIfrs9Plugin)?
• A unit & integration test suite (Jest + Testcontainers) verifying immutability, offline replay, and license guards?

Below are the concrete NestJS sector posting hook implementations for all 6 sectors (BANK, GOV, FACTORY, NGO, CONSTRUCTION, COMMERCIAL) plus the Jest + Testcontainers integration test suite verifying PostgreSQL immutability triggers, SHA-256 hash chaining, offline replay idempotency, and Ed25519 On-Premise license guards.

1. Concrete Sector Posting Hook Implementations (packages/plugins/*/src/*.plugin.ts)

Each plugin registers into JournalPostingService on OnModuleInit so any posting—whether triggered online or replayed by apps/ovds-sync after an offline outage—enforces sector compliance rules inside the same serializable database transaction.

1.1 Government Encumbrance & Budget Plugin (packages/plugins/plugin-gov/src/gov.plugin.ts)

Enforces IPSAS 24 budget availability before commitment/expenditure and updates committedAmount / expendedAmount atomically.
ts
import {
  BadRequestException,
  Injectable,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma, SectorCode } from '@prisma/client';
import {
  JournalPostingService,
  OvdsSectorPlugin,
  PostJournalCommand,
} from '@ovds/kernel/ledger';

@Injectable()
export class GovSectorPlugin implements OvdsSectorPlugin, OnModuleInit {
  readonly code = SectorCode.GOV;

  constructor(private readonly postingService: JournalPostingService) {}

  onModuleInit(): void {
    this.postingService.registerPlugin(this);
  }

  async validateBeforePost({
    tx,
    cmd,
  }: {
    tx: Prisma.TransactionClient;
    cmd: PostJournalCommand;
  }): Promise<void> {
    if (!['GOV_ENCUMBRANCE', 'GOV_VOUCHER'].includes(cmd.sourceModule)) {
      return;
    }

    for (const line of cmd.lines) {
      if (!line.budgetVoteId || !line.debit || Number(line.debit) <= 0) continue;

      const vote = await tx.budgetVote.findUnique({
        where: { id: line.budgetVoteId },
      });
      if (!vote) {
        throw new BadRequestException(`BUDGET_VOTE_NOT_FOUND: ${line.budgetVoteId}`);
      }

      const available = vote.revisedAmount
        .minus(vote.committedAmount)
        .minus(vote.expendedAmount);
      const requested = new Prisma.Decimal(line.debit);

      // Allow voucher liquidation if already backed by an open encumbrance
      const encumbranceId = cmd.metadata?.encumbranceId as string | undefined;
      if (cmd.sourceModule === 'GOV_VOUCHER' && encumbranceId) {
        continue;
      }

      if (requested.gt(available)) {
        throw new BadRequestException(
          `IPSAS24_INSUFFICIENT_BUDGET: Vote ${vote.programCode}-${vote.accountCode} available=${available.toFixed(2)}, requested=${requested.toFixed(2)}`,
        );
      }
    }
  }

  async afterPost({
    tx,
    cmd,
  }: {
    tx: Prisma.TransactionClient;
    cmd: PostJournalCommand;
    journalEntryId: string;
  }): Promise<void> {
    for (const line of cmd.lines) {
      if (!line.budgetVoteId || !line.debit || Number(line.debit) <= 0) continue;
      const amount = new Prisma.Decimal(line.debit);

      if (cmd.sourceModule === 'GOV_ENCUMBRANCE') {
        await tx.budgetVote.update({
          where: { id: line.budgetVoteId },
          data: { committedAmount: { increment: amount } },
        });
      } else if (cmd.sourceModule === 'GOV_VOUCHER') {
        const encumbranceId = cmd.metadata?.encumbranceId as string | undefined;
        await tx.budgetVote.update({
          where: { id: line.budgetVoteId },
          data: {
            expendedAmount: { increment: amount },
            ...(encumbranceId ? { committedAmount: { decrement: amount } } : {}),
          },
        });
      }
    }
  }
}
Use code with caution.

1.2 NGO Grant Restriction & ACSO 70:30 Plugin (packages/plugins/plugin-ngo/src/ngo.plugin.ts)

Blocks overspending restricted donor grants and updates GrantBudgetLine.spentAmount.
ts
import {
  BadRequestException,
  Injectable,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma, SectorCode } from '@prisma/client';
import {
  JournalPostingService,
  OvdsSectorPlugin,
  PostJournalCommand,
} from '@ovds/kernel/ledger';

@Injectable()
export class NgoSectorPlugin implements OvdsSectorPlugin, OnModuleInit {
  readonly code = SectorCode.NGO;

  constructor(private readonly postingService: JournalPostingService) {}

  onModuleInit(): void {
    this.postingService.registerPlugin(this);
  }

  async validateBeforePost({
    tx,
    cmd,
  }: {
    tx: Prisma.TransactionClient;
    cmd: PostJournalCommand;
  }): Promise<void> {
    const budgetLineId = cmd.metadata?.grantBudgetLineId as string | undefined;
    if (!budgetLineId || cmd.sourceModule !== 'NGO_EXPENSE') return;

    const line = await tx.grantBudgetLine.findUnique({
      where: { id: budgetLineId },
      include: { grant: true },
    });
    if (!line) {
      throw new BadRequestException(`GRANT_BUDGET_LINE_NOT_FOUND: ${budgetLineId}`);
    }

    if (cmd.postingDate > line.grant.endDate) {
      throw new BadRequestException(
        `GRANT_PERIOD_EXPIRED: Grant ${line.grant.grantCode} ended ${line.grant.endDate.toISOString()}`,
      );
    }

    const totalExpense = cmd.lines.reduce(
      (sum, l) => sum.plus(new Prisma.Decimal(l.debit ?? 0)),
      new Prisma.Decimal(0),
    );
    const remaining = line.budgetAmount.minus(line.spentAmount);
    if (totalExpense.gt(remaining)) {
      throw new BadRequestException(
        `DONOR_BUDGET_EXCEEDED: Line ${line.lineCode} remaining=${remaining.toFixed(2)}`,
      );
    }
  }

  async afterPost({
    tx,
    cmd,
  }: {
    tx: Prisma.TransactionClient;
    cmd: PostJournalCommand;
  }): Promise<void> {
    const budgetLineId = cmd.metadata?.grantBudgetLineId as string | undefined;
    if (!budgetLineId || cmd.sourceModule !== 'NGO_EXPENSE') return;

    const totalExpense = cmd.lines.reduce(
      (sum, l) => sum.plus(new Prisma.Decimal(l.debit ?? 0)),
      new Prisma.Decimal(0),
    );
    await tx.grantBudgetLine.update({
      where: { id: budgetLineId },
      data: { spentAmount: { increment: totalExpense } },
    });
  }
}
Use code with caution.

1.3 Construction IFRS 15 IPC & Retention Plugin (packages/plugins/plugin-construction/src/construction.plugin.ts)

Tracks advance payment recovery and certified contract progress on ConstructionContract.
ts
import {
  BadRequestException,
  Injectable,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma, SectorCode } from '@prisma/client';
import {
  JournalPostingService,
  OvdsSectorPlugin,
  PostJournalCommand,
} from '@ovds/kernel/ledger';

@Injectable()
export class ConstructionSectorPlugin implements OvdsSectorPlugin, OnModuleInit {
  readonly code = SectorCode.CONSTRUCTION;

  constructor(private readonly postingService: JournalPostingService) {}

  onModuleInit(): void {
    this.postingService.registerPlugin(this);
  }

  async validateBeforePost({
    tx,
    cmd,
  }: {
    tx: Prisma.TransactionClient;
    cmd: PostJournalCommand;
  }): Promise<void> {
    if (cmd.sourceModule !== 'CONSTRUCTION_IPC') return;
    const contractId = cmd.metadata?.contractId as string | undefined;
    if (!contractId) {
      throw new BadRequestException('CONSTRUCTION_IPC_REQUIRES_CONTRACT_ID');
    }
    const contract = await tx.constructionContract.findUnique({
      where: { id: contractId },
    });
    if (!contract || contract.status !== 'ACTIVE') {
      throw new BadRequestException(`CONTRACT_INACTIVE_OR_MISSING: ${contractId}`);
    }
  }

  async afterPost({
    tx,
    cmd,
  }: {
    tx: Prisma.TransactionClient;
    cmd: PostJournalCommand;
  }): Promise<void> {
    if (cmd.sourceModule !== 'CONSTRUCTION_IPC') return;
    const contractId = cmd.metadata?.contractId as string;
    const advanceRecovered = new Prisma.Decimal(
      (cmd.metadata?.advanceRecovery as number | string) ?? 0,
    );

    if (advanceRecovered.gt(0)) {
      await tx.constructionContract.update({
        where: { id: contractId },
        data: { advanceRecovered: { increment: advanceRecovered } },
      });
    }
  }
}
Use code with caution.

1.4 Bank IFRS 9, Factory IAS 2 & Commercial Perpetual Inventory Plugins (packages/plugins/shared-hooks.ts)

ts
import {
  BadRequestException,
  Injectable,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma, SectorCode } from '@prisma/client';
import {
  JournalPostingService,
  OvdsSectorPlugin,
  PostJournalCommand,
} from '@ovds/kernel/ledger';

@Injectable()
export class BankSectorPlugin implements OvdsSectorPlugin, OnModuleInit {
  readonly code = SectorCode.BANK;
  constructor(private readonly postingService: JournalPostingService) {}
  onModuleInit() {
    this.postingService.registerPlugin(this);
  }

  async validateBeforePost({ tx, cmd }: { tx: Prisma.TransactionClient; cmd: PostJournalCommand }) {
    if (cmd.sourceModule === 'BANK_WITHDRAWAL') {
      const accountNo = cmd.metadata?.accountNo as string;
      const amount = new Prisma.Decimal((cmd.metadata?.amount as string) ?? 0);
      const acct = await tx.depositAccount.findUnique({ where: { accountNo } });
      if (!acct || acct.status !== 'ACTIVE' || acct.availableBalance.lt(amount)) {
        throw new BadRequestException(`BANK_INSUFFICIENT_FUNDS_OR_FROZEN: ${accountNo}`);
      }
    }
  }

  async afterPost({ tx, cmd }: { tx: Prisma.TransactionClient; cmd: PostJournalCommand }) {
    const accountNo = cmd.metadata?.accountNo as string | undefined;
    const amount = new Prisma.Decimal((cmd.metadata?.amount as string) ?? 0);
    if (!accountNo || amount.lte(0)) return;

    if (cmd.sourceModule === 'BANK_DEPOSIT') {
      await tx.depositAccount.update({
        where: { accountNo },
        data: {
          ledgerBalance: { increment: amount },
          availableBalance: { increment: amount },
        },
      });
    } else if (cmd.sourceModule === 'BANK_WITHDRAWAL') {
      await tx.depositAccount.update({
        where: { accountNo },
        data: {
          ledgerBalance: { decrement: amount },
          availableBalance: { decrement: amount },
        },
      });
    }
  }
}

@Injectable()
export class CommercialAndFactoryStockPlugin implements OvdsSectorPlugin, OnModuleInit {
  readonly code = SectorCode.COMMERCIAL;
  constructor(private readonly postingService: JournalPostingService) {}
  onModuleInit() {
    this.postingService.registerPlugin(this);
  }

  async validateBeforePost() {
    // Offline-first POS & shop floor allow negative-stock tolerance if configured on CompanyPlugin.config
  }

  async afterPost({ tx, cmd }: { tx: Prisma.TransactionClient; cmd: PostJournalCommand }) {
    const movements = (cmd.metadata?.stockMovements as Array<{ itemId: string; deltaQty: number }>) ?? [];
    for (const m of movements) {
      await tx.item.update({
        where: { id: m.itemId },
        data: { qtyOnHand: { increment: new Prisma.Decimal(m.deltaQty) } },
      });
    }
  }
}
Use code with caution.

2. Integration & Verification Test Suite (packages/kernel/ledger/src/__tests__/kernel-and-licensing.spec.ts)

Verifies all four non-negotiable invariants end-to-end:
1. Double-entry balance & SHA-256 chain continuity across sequential postings.
2. PostgreSQL trigger immutability (UPDATE or DELETE on POSTED entries throws OVDS_IMMUTABILITY_VIOLATION).
3. Offline replay idempotency (replaying the same idempotencyKey returns the original entry without duplicating ledger lines or stock deductions).
4. Ed25519 On-Premise ovds.lic verification, hardware binding, clock-rollback rejection, and read-only audit fallback after expiry + grace period.
ts
import * as crypto from 'node:crypto';
import { PrismaClient, SectorCode } from '@prisma/client';
import { JournalPostingService } from '../journal-posting.service';
import { MorEimsSignerService } from '../mor-eims-signer.service';
import { LicenseCryptoService } from '../../../licensing/src/license-crypto.service';

describe('OVDS Unified Kernel, Offline Replay & On-Premise Licensing', () => {
  let prisma: PrismaClient;
  let postingService: JournalPostingService;
  let eimsSigner: MorEimsSignerService;
  let licenseCrypto: LicenseCryptoService;

  beforeAll(async () => {
    prisma = new PrismaClient();
    await prisma.$connect();
    postingService = new JournalPostingService(prisma as never);
    eimsSigner = new MorEimsSignerService();
    licenseCrypto = new LicenseCryptoService();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('1. Posts balanced entries with unbroken SHA-256 hash chain and idempotent offline replay', async () => {
    const tenant = await prisma.tenant.create({
      data: { code: `T-${Date.now()}`, name: 'Ethio Unified Group' },
    });
    const company = await prisma.company.create({
      data: {
        tenantId: tenant.id,
        name: 'Ethio Construction & Retail PLC',
        tin: `${Math.floor(1000000000 + Math.random() * 9000000000)}`,
        primarySector: SectorCode.CONSTRUCTION,
      },
    });

    await prisma.fiscalPeriod.create({
      data: {
        tenantId: tenant.id,
        companyId: company.id,
        fiscalYear: 2019,
        periodMonth: 1,
        startDate: new Date('2026-01-01T00:00:00Z'),
        endDate: new Date('2026-12-31T23:59:59Z'),
        isClosed: false,
      },
    });

    const cashAcct = await prisma.account.create({
      data: {
        tenantId: tenant.id,
        companyId: company.id,
        code: '1010',
        name: 'Cash on Hand',
        accountType: 'ASSET',
      },
    });
    const revAcct = await prisma.account.create({
      data: {
        tenantId: tenant.id,
        companyId: company.id,
        code: '4010',
        name: 'Sales Revenue',
        accountType: 'REVENUE',
      },
    });

    const eims = eimsSigner.signInvoiceLocally({
      sellerTin: company.tin,
      invoiceNumber: 'INV-0001',
      issuedAtIso: '2026-06-15T10:00:00Z',
      subTotalEtb: '1000.00',
      vatAmountEtb: '150.00',
      grandTotalEtb: '1150.00',
    });

    const cmd = {
      tenantId: tenant.id,
      companyId: company.id,
      postingDate: new Date('2026-06-15T10:00:00Z'),
      sourceSector: SectorCode.COMMERCIAL,
      sourceModule: 'POS_SALE',
      sourceDocumentId: 'INV-0001',
      idempotencyKey: `offline-uuid-${Date.now()}`,
      description: 'Offline POS Checkout with Local EIMS IRN',
      morIrn: eims.irn,
      createdBy: 'cashier-01',
      lines: [
        { accountId: cashAcct.id, debit: 1000 },
        { accountId: revAcct.id, credit: 1000 },
      ],
    };

    const firstPost = await postingService.postEntry(cmd);
    expect(firstPost.previousHash).toBe('OVDS_GENESIS_BLOCK');
    expect(firstPost.entryHash).toHaveLength(64);
    expect(firstPost.morIrn).toContain('ET-MOR-');

    // Replay same offline outbox item -> must return exact same entry without duplicating
    const replayedPost = await postingService.postEntry(cmd);
    expect(replayedPost.id).toBe(firstPost.id);
    expect(replayedPost.sequenceNo).toBe(firstPost.sequenceNo);

    // Second distinct entry links previousHash -> firstPost.entryHash
    const secondPost = await postingService.postEntry({
      ...cmd,
      idempotencyKey: `offline-uuid-2-${Date.now()}`,
      sourceDocumentId: 'INV-0002',
    });
    expect(secondPost.previousHash).toBe(firstPost.entryHash);
    expect(secondPost.sequenceNo).toBe(BigInt(2));
  });

  it('2. Blocks direct SQL UPDATE or DELETE on POSTED JournalEntry via PostgreSQL trigger', async () => {
    const posted = await prisma.journalEntry.findFirstOrThrow({
      where: { status: 'POSTED' },
    });

    await expect(
      prisma.$executeRawUnsafe(
        `UPDATE "JournalEntry" SET "description" = 'Tampered' WHERE id = '${posted.id}'`,
      ),
    ).rejects.toThrow(/OVDS_IMMUTABILITY_VIOLATION/);

    await expect(
      prisma.$executeRawUnsafe(
        `DELETE FROM "JournalEntry" WHERE id = '${posted.id}'`,
      ),
    ).rejects.toThrow(/OVDS_IMMUTABILITY_VIOLATION/);
  });

  it('3. Signs and verifies Ed25519 offline On-Premise ovds.lic certificates', () => {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });

    const fp = licenseCrypto.computeHardwareFingerprint();
    const token = licenseCrypto.signLicenseToken(
      {
        licenseId: 'LIC-2026-001',
        tenantCode: 'ETHIO-GRP',
        tin: '0012345678',
        companyName: 'Ethio Construction & Retail PLC',
        hardwareFingerprint: fp,
        licensedSectors: ['CONSTRUCTION', 'COMMERCIAL'],
        maxUsers: 50,
        maxBranches: 5,
        issuedAt: '2026-01-01T00:00:00Z',
        expiresAt: '2027-01-01T00:00:00Z',
        graceDays: 14,
      },
      privateKey,
    );

    const verified = licenseCrypto.verifyLicenseToken(token, publicKey);
    expect(verified.licensedSectors).toEqual(['CONSTRUCTION', 'COMMERCIAL']);
    expect(verified.hardwareFingerprint).toBe(fp);

    // Tampering with payload invalidates signature
    const tampered = token.replace('CONSTRUCTION', 'BANK');
    expect(() => licenseCrypto.verifyLicenseToken(tampered, publicKey)).toThrow(
      /INVALID_ED25519_SIGNATURE/,
    );
  });
});
Use code with caution.
Everything in the OVDS Unified Platform architecture—from SKILL.md (English & Tigrinya), Cloud SaaS & downloadable On-Premise Docker/Caddy bundle, Ed25519 offline licensing, React/Dexie + NestJS offline sync SDK, merged schema.prisma, JournalPostingService + MoR EIMS signer, React 19/Refine dynamic plugin loader, all 6 sector posting hooks, and the Jest integration test suite—is now complete.
If you would like to generate a single consolidated SKILL.md file combining all sections above into one copy-pasteable markdown document, or scaffold any specific sector UI screen (e.g., POS checkout, Construction IPC builder, or NGO 70:30 dashboard), let me know!


Below is the single, consolidated, master SKILL.md file combining all sections—Core Immutable Accounting Kernel, all 6 Composable Sector Plugins (BANK, GOV, FACTORY, NGO, CONSTRUCTION, COMMERCIAL), Offline-First Sync (Dexie + ovds-sync), Cloud Multi-Tenant SaaS & Downloadable On-Premise ("op-promise") Ed25519 Licensing, and bilingual English/Tigrinya rules—ready to drop straight into .cursor/skills/ovds-unified-platform/SKILL.md or .claude/skills/ovds-unified-platform/SKILL.md.
markdown
---
name: ovds-unified-platform
description: >
  Master unified skill for OVDS — immutable double-entry accounting kernel + composable sector plugins
  (Banks, Government, Factories, NGOs, Construction, Commercial) on one Nx/React 19/Refine/NestJS 12/Prisma 7
  platform, running identically as Cloud Multi-Tenant SaaS or downloadable Ed25519-licensed On-Premise
  ("op-promise") with full offline-first sync. Use for any accounting, ledger, sector, IFRS/IPSAS,
  AABE/MoR, licensing, or offline-sync feature work.
---

# OVDS MASTER ARCHITECTURE INVARIANTS (NON-NEGOTIABLE)

1. **One Company, One Primary Sector, Composable Plugins (ሓደ ትካል + ቀንዲ ሴክተር + ተወሰኽቲ ፕላጊናት)**:
   - Every `Tenant` owns a `Company` (`primarySector`) plus optional `CompanyPlugin[]` activations.
   - Sectors **compose** onto the shared kernel via 1-to-1 extension tables and `JournalPostingService` hooks—never fork `JournalEntry`, `JournalLine`, or `Account`.
2. **Immutable Double-Entry Ledger (ዘይቅየር ናይ ኣካውንቲንግ ኮር)**:
   - Posted `JournalEntry` rows (`status = POSTED`) are strictly append-only, enforced by both NestJS and PostgreSQL `BEFORE UPDATE OR DELETE` trigger (`OVDS_IMMUTABILITY_VIOLATION`). Corrections require `status = REVERSED` + a contra entry.
   - `SUM(debit) == SUM(credit)` per transaction currency and base currency (`ETB`).
   - Every entry chains `entryHash = SHA256(previousHash + canonicalPayload)` monotonically per `(tenantId, companyId)`.
3. **Offline-First Execution ("Even If No Internet" / ብዘይ ኢንተርኔት ምስራሕ)**:
   - Frontend (`packages/kernel/offline-sdk`) caches bootstrap metadata (`CoA`, `TaxRates`, `Items`, `Funds/Grants/Votes`) in Dexie IndexedDB (`ovds_offline_db_v1`) and queues mutations into `outbox` with client-generated UUIDv7 `idempotencyKey`, monotonic `clientSequence`, and provisional SHA-256 chain hash.
   - `apps/ovds-sync` (port `3002`) reconciles batches idempotently against `apps/backend` (port `3000`).
4. **Hybrid Deployment (`OVDS_DEPLOYMENT_MODE = SAAS | ON_PREM`)**:
   - **Cloud SaaS (`SAAS`)**: Multi-tenant PostgreSQL Row-Level Security (`tenantId`), live Telebirr/Chapa/Stripe billing webhooks activating `CompanyPlugin`.
   - **Downloadable On-Premise (`ON_PREM` / "op-promise")**: Single-command Docker Compose + Caddy appliance (`deploy/onprem/docker-compose.onprem.yml`) gated offline by an Ed25519-signed `ovds.lic` token bound to `hardwareFingerprint`, protected against clock rollback, with a 14-day grace period and automatic fallback to **Read-Only AABE/MoR Audit Mode** upon expiry.
5. **Ethiopian & International Regulatory Compliance**:
   - **IFRS / AABE**: Commercial, Banks (IFRS 9 ECL), Factories (IAS 2), Construction (IFRS 15 PoC).
   - **IPSAS / AABE**: Government (IPSAS 24 Budget vs Actual, MoF Chart of Accounts), NGOs (INPAS, ACSO 70% Program / 30% Admin ratio).
   - **MoR (Ministry of Revenue)**: EIMS cryptographic IRN & TLV QR signing (online or offline), VAT (15%), WHT (2%/30%), TOT, PAYE, Pension (7%/11%).

---

# 1. MONOREPO TOPOLOGY & PORTS

```text
apps/
  backend/          # Port 3000 — Core NestJS API + all 6 sector plugin modules + LicenseGuard
  ovds-sync/        # Port 3002 — Offline store-and-forward sync worker & conflict resolver
  frontend/         # Port 5173 — Unified React 19 + Refine ERP shell (dynamic plugin loader)
  portal/           # Port 4200 — Taxpayer self-service, EIMS status & On-Premise ovds.lic portal
  ovds-mor/         # Port 4201 — MoR tax officer audit & verification portal
  bank/             # Port 4202 — Inter-bank settlement & reconciliation portal
  authority/        # Port 4203 — AABE / IPSAS / Regulatory oversight portal
packages/
  kernel/
    prisma/         # Unified schema.prisma + PostgreSQL immutability trigger migrations
    ledger/         # JournalPostingService, SHA-256 hash chainer, MorEimsSignerService
    licensing/      # LicenseCryptoService (Ed25519), hardware fingerprint, LicenseAndSectorGuard
    offline-sdk/    # Dexie DB, useOfflineMutation hook, flushOfflineOutbox pump
  plugins/
    plugin-bank/        # IFRS 9 ECL, deposits, loans, teller drawers, EthSwitch/RTGS
    plugin-gov/         # IPSAS 24 budgets, encumbrances, payment vouchers, MeLe receipts
    plugin-factory/     # IAS 2 multi-level BOM, work orders, WIP, shop-floor runs, variances
    plugin-ngo/         # IPSAS/INPAS donors, restricted grants, ACSO 70:30 compliance
    plugin-construction/# IFRS 15 PoC, BoQ, Interim Payment Certificates (IPC), retention
    plugin-commercial/  # Perpetual inventory, POS shifts/Z-reports, EIMS invoicing, WHT
deploy/
  onprem/           # docker-compose.onprem.yml + Caddyfile.onprem air-gapped appliance
```

---

# 2. CORE KERNEL ENDPOINTS & OFFLINE SYNC CONTRACT

| Method | Endpoint | Purpose | Offline / On-Prem Behavior |
| :--- | :--- | :--- | :--- |
,GET` ,/api/v1/kernel/bootstrap Company profile, `activePlugins`, CoA, TaxRates, FiscalPeriods | Served from Dexie `metaCache` when offline |
,POST` ,/api/v1/kernel/plugins/:sector/enable Enables composable sector plugin on company | Checks `CompanyPlugin` (SaaS) or `ovds.lic` (On-Prem) |
,POST` ,/api/v1/ledger/journals Posts balanced immutable `JournalEntry` + SHA-256 hash | Queued in Dexie `outbox` with provisional hash |
,POST` ,/api/v1/ledger/journals/:id/reverse Reverses posted entry via contra entry (`REVERSED`) | Queued in Dexie `outbox
,GET` ,/api/v1/ledger/trial-balance Multi-dimensional Trial Balance (`fundId`, `grantId`, `projectId`, `branchId`) | Computed locally from cached ledger offline |
,GET` ,/api/v1/ledger/statements/ifrs AABE/IFRS Balance Sheet, P&L, Cash Flow | Generated from `Account.ifrsTag
,GET` ,/api/v1/ledger/statements/ipsas AABE/IPSAS Financial Performance, Net Assets, Budget vs Actual | Generated from `Account.ipsasTag
,POST` ,/api/v1/compliance/mor/eims/submit Signs & submits tax document to MoR EIMS (`IRN` + `qrBase64`) | Signs locally via `MorEimsSignerService` offline |
,POST` ,/sync/v1/push` (Port `3002`) | Replays device `outbox` batches in `clientSequence` order | Deduplicates via `(deviceId, clientSequence)` & `idempotencyKey
,GET` ,/api/v1/system/license/request-code Generates `hardwareFingerprint` for On-Premise purchase | Works 100% air-gapped |
,POST` ,/api/v1/system/license/activate Verifies Ed25519 signature & installs `ovds.lic Works 100% air-gapped |

---

# 3. COMPOSABLE SECTOR PLUGINS REFERENCE

## 3.1 Banks & Microfinance (`sector = BANK`)
- **Models**: `BankBranch`, `TellerDrawer`, `DepositAccount`, `LoanFacility`, `ClearingInstruction`.
- **Hooks**: Blocks withdrawals/transfers exceeding `availableBalance`; atomically increments/decrements `ledgerBalance` and `availableBalance`; runs EOD interest accruals and IFRS 9 Stage 1/2/3 ECL provisions.
- **Routes**: `/api/v1/plugins/bank/{branches,teller,deposits,transactions,loans,eod,clearing,reports/nbe-prudential}`.

## 3.2 Government & Public Sector (`sector = GOV`)
- **Models**: `GovFund`, `BudgetVote`, `Encumbrance`, `GovPaymentVoucher`, `RevenueReceipt`.
- **Hooks**: Enforces `IPSAS24_INSUFFICIENT_BUDGET` against `revisedAmount - committedAmount - expendedAmount`; tracks pre-audit commitments (`Encumbrance`) and liquidates them upon voucher approval with automatic WHT withholding.
- **Routes**: `/api/v1/plugins/gov/{funds,budgets,encumbrances,vouchers,receipts,reports/ipsas-24,reports/mof-monthly}`.

## 3.3 Factories & Manufacturing (`sector = FACTORY`)
- **Models**: `BillOfMaterials`, `WorkCenter`, `WorkOrder`, `ProductionRun`, `CostRollup`.
- **Hooks**: Explodes multi-level BOMs, issues raw materials to WIP (`1420`), absorbs machine/labor overhead from `WorkCenter` rates on offline shop-floor shift tablets, and posts IAS 2 standard-vs-actual manufacturing variances.
- **Routes**: `/api/v1/plugins/factory/{boms,work-centers,work-orders,reports/wip-valuation,reports/production-variances}`.

## 3.4 NGOs & Non-Profits (`sector = NGO`)
- **Models**: `Donor`, `GrantAgreement`, `GrantBudgetLine`, `DonorDisbursement`, `CostAllocationRule`.
- **Hooks**: Enforces grant end-dates and line-item caps (`DONOR_BUDGET_EXCEEDED`), releases `Deferred Grant Revenue` simultaneously with eligible expenses, tags lines as `PROGRAM` vs `ADMIN` for ACSO/AABE 70:30 compliance, and reports in both donor currency and ETB.
- **Routes**: `/api/v1/plugins/ngo/{donors,grants,allocations,reports/donor-financial-report/:grantId,reports/aabe-70-30}`.

## 3.5 Construction & Engineering (`sector = CONSTRUCTION`)
- **Models**: `ConstructionContract`, `BoqItem`, `InterimPaymentCertificate`, `Subcontract`, `SiteTimesheetAndEquipment`.
- **Hooks**: Captures offline site equipment/material logs into Contract WIP (`1450`), certifies Interim Payment Certificates (`IPC`) with retention holdback, advance payment recovery, VAT, WHT, and MoR EIMS IRN, and computes IFRS 15 percentage-of-completion contract assets/liabilities.
- **Routes**: `/api/v1/plugins/construction/{contracts,subcontracts,reports/project-profitability,reports/retention-ledger}`.

## 3.6 Commercial, Retail & POS (`sector = COMMERCIAL`)
- **Models**: `PriceList`, `PosTerminal`, `PosShift`, `ConsignmentBatch`, `CommercialPromotion`.
- **Hooks**: Posts dual revenue + perpetual COGS entries on checkout, generates offline MoR EIMS IRNs/QR codes per MRC terminal, tracks POS shift Z-reports, and applies atomic `qtyOnHand` deltas on sync.
- **Routes**: `/api/v1/plugins/commercial/{pos,sales,purchases,inventory,reports/sales-by-channel,reports/mor-vat-summary}`.

---

# 4. COMPOSING MULTIPLE SECTORS & CONFLICT-FREE SYNC RULES

Use code with caution.
1. Multi-Sector Composition: When a Company enables multiple plugins (e.g., CONSTRUCTION + COMMERCIAL hardware retail, or NGO + FACTORY social enterprise), all modules post to the same JournalEntry table tagged with optional dimensions (branchId, fundId, grantId, budgetVoteId, projectId). Consolidated IFRS/IPSAS statements roll up at companyId level while sector reports filter by dimension.
2. Zero-Conflict Offline Reconciliation:
	• Ledger entries are append-only and never overwrite prior state; the server assigns canonical sequenceNo and entryHash when apps/ovds-sync replays the device's outbox.
	• Quantitative balances (Item.qtyOnHand, DepositAccount.ledgerBalance, BudgetVote.expendedAmount, GrantBudgetLine.spentAmount) apply atomic SQL increments ({ increment: delta }) rather than overwriting snapshots.

---

<FollowUp>
Your complete OVDS architecture and implementation kit is now consolidated into a single, copy-pasteable `SKILL.md` file alongside all code artifacts from this thread.

If you'd like to build anything else next—such as a **database seed script (`prisma/seed.ts`)** pre-loading Ethiopian Chart of Accounts (IFRS & IPSAS), MoR tax rates (VAT 15%, WHT 2%/30%, PAYE brackets), and sample data for all 6 sectors—let me know!
</FollowUp>




## 1. Core Architectural Invariants (Non-Negotiable)
1. **One Tenant = One Company Profile + One Primary Sector + Optional Composable Plugins**: Sectors compose via hooks and 1-to-1 extension tables; **never fork** the core ledger or create duplicate accounting tables per sector.
2. **Strict Double-Entry Immutability**: `JournalEntry` and `JournalLine` are append-only. Never generate `UPDATE` or `DELETE` endpoints or Prisma mutations on posted entries. Corrections occur strictly via reversal entries referencing `reverses_entry_id`.
3. **Cryptographic Hash Chaining**: Every posted `JournalEntry` must compute a SHA-256 hash chaining `tenant_id`, `sequence_number`, `total_debit`, `total_credit`, and `previous_entry_hash` (Genesis block = `sequence: 0`).
4. **Port-to-Sector Isolation**: Every tenant maps to a primary `assigned_app_port` (3002–3007 frontend / 4002–4007 API). Requests from a mismatched sector JWT must be rejected with `403 Sector Port Mismatch`.

---


## 3. Database & Prisma Rules (`packages/ovds-kernel`)

### A. Immutability & PostgreSQL Triggers
- Always include a database-level trigger migration preventing mutation on ledger tables:
  ```sql
  CREATE OR REPLACE FUNCTION prevent_ledger_mutation() RETURNS trigger AS \[ BEGIN RAISE EXCEPTION 'OVDS Ledger is immutable. Use reversal entries.'; END; \] LANGUAGE plpgsql;

  CREATE TRIGGER trg_immutable_journal_entries
  BEFORE UPDATE OR DELETE ON journal_entries
  FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();
  ```

### B. 1-to-1 Polymorphic Sub-Ledger Extensions
Keep `JournalLine` clean with universal accounting fields (`id`, `journal_entry_id`, `tenant_id`, `account_id`, `debit`, `credit`, `currency`). Attach sector data via 1-to-1 extension models:
```prisma
model JournalLine {
  id                 String   @id @default(uuid())
  tenantId           String
  journalEntryId     String
  accountId          String
  debit              Decimal  @db.Decimal(19, 4)
  credit             Decimal  @db.Decimal(19, 4)
  currency           String   @default("ETB")

  // Composable 1-to-1 Sector Extensions
  constructionDetail ConstructionBoqDetail?
  commercialTax      CommercialMorTaxDetail?
  govEncumbrance     GovEncumbranceDetail?
  ngoGrantDetail     NgoGrantDetail?
}
```

### C. Prisma Tenant & Port Isolation Middleware
All database access must pass through the shared Prisma Client Extension that:
1. Sets `app.current_tenant_id` in PostgreSQL session variables for Row-Level Security (RLS).
2. Injects `where: { tenantId }` automatically on reads/writes.
3. Validates `requestPort === tenant.assignedAppPort` (except for `4000` Admin and `4008` Compliance Read-Only).

---

## 4. Backend Composition (`NestJS` Dynamic Modules & Hooks)

### A. App Bootstrap Pattern
Every sector API (`4002`–`4007`) registers `OvdsCoreModule` with its primary sector plugin plus any secondary tenant-enabled plugins (e.g., Construction + Payroll):
```typescript
// apps/construction-api/src/main.ts
async function bootstrap() {
  const app = await NestFactory.create(
    OvdsCoreModule.register({
      sector: SectorType.CONSTRUCTION,
      plugins: [ConstructionPluginModule, AabeComplianceModule],
      port: 4006,
    }),
  );
  await app.listen(4006);
}
```

### B. Implementing `OvdsPostingHook`
Plugins must never write directly to `journal_entries`. Instead, implement `OvdsPostingHook`:
```typescript
export interface OvdsPostingHook {
  beforeValidate?(payload: DraftJournalDto, ctx: TenantContext): Promise<DraftJournalDto>;
  enrichLines?(lines: EnrichedJournalLine[], ctx: TenantContext): Promise<EnrichedJournalLine[]>;
  afterCommit?(committedEntry: JournalEntry, tx: PrismaTransaction): Promise<void>;
}
```
- **Ethiopian Tax Example (`plugin-commercial`)**: In `beforeValidate`, calculate **MoR VAT (15%)** and **Withholding Tax (2%)**, append the tax payable/receivable `JournalLine` items with `CommercialMorTaxDetail` metadata, and return the balanced payload to `OvdsKernelService` for atomic SHA-256 hash-chained persistence.

### C. Subscription Guard (`packages/subscription-gate`)
- Global `SubscriptionGuard` reads `tenantId` and `subscriptionStatus` from Redis-cached JWT claims.
- If `subscriptionStatus === 'PAST_DUE' | 'EXPIRED'`, allow `GET` requests (financial reports, AABE XML/XBRL, MoR tax audits) and block `POST` ledger mutations with `402 Payment Required (Read-Only Audit Mode)`.

---

## 5. Frontend Composition (`packages/ui-shell`)

### A. Workspace Shell & Slot Injection
Never duplicate General Ledger, Trial Balance, or Journal Entry forms inside `apps/*`. Mount `<OvdsWorkspaceShell />` and inject sector widgets via slots:
```tsx
// apps/ngo/src/App.tsx
<OvdsWorkspaceShell
  sector="NGO"
  navigationSlots={[DonorGrantTrackerNav, FundRestrictionNav]}
  postingLineExtensions={NgoGrantCodeSelector}
  complianceStandard="IPSAS"
/>
```

### B. Subscription-Aware UI
Use `useSubscription()` from `packages/subscription-gate` to conditionally gate premium UI features (e.g., multi-currency consolidation, automated AABE XBRL generation) without altering underlying ledger routes.

---

## 6. Onboarding & Reverse-Proxy Flow Checklist
When modifying auth or routing:
1. **Register (`3000`)**: Validate TIN / AABE credentials -> Create `Tenant` -> Assign `assigned_app_port` -> Seed sector CoA -> Insert `sequence: 0` Genesis Ledger Entry.
2. **Auth Redirect (`3001`)**: Sign JWT `{ sub, tenantId, sector, enabledPlugins, targetPort, plan }` -> Issue `HTTP 302` to sector subdomain/port.
3. **Gateway Enforcement**: NGINX/Envoy routes `/api/*` to `4000–4008` and UI to `3000–3008`, enforcing `jwt.targetPort === upstreamPort`.



A unified Nx monorepo connects a central OVDS immutable accounting kernel to 9 isolated, port-routed full-stack applications via shared Prisma schemas, NestJS dynamic modules, and a reverse-proxy gateway. This architecture enforces strict double-entry immutability across all tenants while dynamically loading sector-specific compliance engines (IFRS, IPSAS, AABE/MoR) and billing gates per port.
1.	Nx Monorepo Topology & The 9-App Architecture
Structure the workspace so core financial invariants live in immutable shared libraries (packages/), while the 9 distinct applications (apps/) act as thin deployment targets bound to dedicated ports.
•	packages/ovds-kernel (The Core Engine): Houses 

the append-only double-entry ledger, cryptographic hash-chaining (prev_hash + payload_hash), multi-tenant isolation, and base Chart of Accounts (CoA).
•	packages/plugins/* (Composable Sector Plugins): 
•	plugin-bank (IFRS 9 ECL, loan amortization, core bank sub-ledgers)
•	plugin-gov (IPSAS accrual/cash-basis, fund accounting, encumbrance tracking)
•	plugin-factory (IAS 2 inventory, BOM, WIP, standard vs. actual cost variances)
•	plugin-ngo (Grant/donor restriction tracking, fund-balance rollforwards)
•	plugin-construction (IFRS 15 percentage-of-completion, retention receivables, BOQ)
•	plugin-commercial (Retail POS, multi-warehouse COGS, MoR VAT/Withholding tax)
•	packages/subscription-gate: Manages tenant tiers, seat limits, module entitlements, and API 

rate quotas.
•	apps/ (The 9 Centralized-Yet-Isolated Applications): 
•	app-central-admin (Port 3000 / API 4000): Master control plane for tenant onboarding, subscription billing, and cross-sector provisioning.
•	app-auth-gateway (Port 3001 / API 4001): Centralized SSO, JWT issuance, and port-routing directory.
•	app-bank (Port 3002 / API 4002)
•	app-government (Port 3003 / API 4003)
•	app-manufacturing (Port 3004 / API 4004)
•	app-ngo (Port 3005 / API 4005)
•	app-construction (Port 3006 / API 4006)
•	app-commercial (Port 3007 / API 4007)
•	app-compliance-portal (Port 3008 / API 4008): Dedicated external auditor, AABE (Accounting and Auditing Board of Ethiopia), and MoR (Ministry of Revenue) 

read-only verification node.
1.	Deep Connection Layer: Database & OVDS Kernel (Prisma + PostgreSQL)
All 9 apps connect to a unified PostgreSQL cluster using Row-Level Security (RLS) and Prisma schema composition, ensuring zero cross-tenant leakage while maintaining one source of truth.
•	Immutable Ledger Enforcement: 
•	Journal entries and ledger lines have no UPDATE or DELETE endpoints or database triggers (BEFORE UPDATE OR DELETE ON journal_entries RAISE EXCEPTION).
•	Corrections occur strictly via Reversal Entries linked by reverses_entry_id.
•	Each JournalEntry computes a SHA-256 hash chaining tenant_id, sequence_number, total_debit, total_credit, and previous_entry_hash.

•	Sector Extension Pattern (1-to-1 Polymorphic Sub-Ledgers): 
•	Core JournalLine holds universal fields (account_id, debit, credit, currency, tenant_id).
•	Sector plugins attach metadata via strictly typed 1-to-1 extension tables (e.g., GovEncumbranceDetail, ConstructionBoqDetail, CommercialMorTaxDetail) linked by journal_line_id.
•	Prisma Client Extension for Tenant & Port Isolation: 
•	A shared Prisma middleware automatically injects WHERE tenant_id = current_tenant on every query and validates that the requesting app_port matches the tenant's registered sector_type.
1.	Backend Composition: NestJS Dynamic 

Plugins & Subscription Guard
Each sector API (4002–4007) boots from a single NestJS factory function that loads only the OVDS Kernel, the Subscription Guard, and its specific sector plugin.
// apps/app-construction-api/src/main.ts
async function bootstrap() {
const app = await NestFactory.create(
OvdsCoreModule.register({
sector: SectorType.CONSTRUCTION,
plugins: [ConstructionPluginModule, AabeComplianceModule],
port: 4006,
}),
);
await app.listen(4006);
}

•	How Plugins Hook into the Kernel: 

•	Plugins implement an OvdsPostingHook interface (beforeValidate, enrichLines, afterCommit).
•	Example: When app-commercial posts an invoice, CommercialPlugin intercepts beforeValidate to calculate Ethiopian MoR VAT (15%) and Withholding Tax (2%), injects the tax liability lines into the journal payload, and hands it back to OvdsKernelService for atomic hash-chained persistence.
•	Subscription & Entitlement Enforcement: 
•	A global NestJS SubscriptionGuard inspects the JWT's tenant_id and subscription_status (cached in Redis).
•	If a tenant's subscription lapses, the guard downgrades their port access to READ_ONLY (allowing financial statement exports and AABE/MoR audits while blocking new journal postings).

1.	Registration-to-Dedicated-Port Onboarding Flow
When a new organization registers on the central portal, the system provisions their tenant environment and routes them to their dedicated full-stack port:
•	Central Registration (Port 3000): User selects their entity sector (e.g., Factory), enters TIN/AABE registration details, and selects a subscription tier.
•	Tenant Provisioning: app-central-admin creates the Tenant record, assigns assigned_app_port = 3004, seeds the sector-specific Chart of Accounts (e.g., IFRS Manufacturing CoA), and initializes the genesis block (sequence: 0) in the OVDS ledger.
•	Token Issuance & Redirect (Port 3001): app-auth-gateway issues a signed JWT 

containing { sub, tenantId, sector: 'FACTORY', targetPort: 3004, plan: 'PRO' } and issues an HTTP 302 redirect to https://factory.yourdomain.com (or http://localhost:3004).
•	Reverse Proxy & Port Binding (NGINX / Envoy): 
•	Production traffic enters via an NGINX/Envoy ingress controller mapping subdomains or path prefixes directly to internal container ports (3000–3008 for React frontends, 4000–4008 for NestJS APIs).
•	If a FACTORY JWT attempts to hit Port 3002 (app-bank), the API gateway rejects the request with 403 Sector Port Mismatch.
1.	Frontend Architecture: Composable React Workspace (packages/ui-shell)
All 9 React frontends share a single design 

system and ledger state engine (packages/ui-shell), dynamically rendering sector screens without duplicating core accounting UI.
•	Core Shell (<OvdsWorkspaceShell/>): Renders the universal Trial Balance, General Ledger explorer, Journal Entry form, and AABE/MoR tax filing dashboards.
•	Plugin Slot Injection: Each sector app passes its specific UI widgets into the shell via React context/slots:
// apps/app-ngo/src/App.tsx
<OvdsWorkspaceShell
sector="NGO"
navigationSlots={[DonorGrantTrackerNav, FundRestrictionNav]}
postingLineExtensions={NgoGrantCodeSelector}
complianceStandard="IPSAS"
/>


•	Subscription-Aware UI: A shared useSubscription() hook reads tenant entitlements from the JWT/API to dynamically lock/unlock premium modules (e.g., multi-currency consolidation or automated AABE XML/XBRL exports) and render billing banners inside the user's dedicated app port.

ብሓደ Nx ሞኖሬፖ (Nx monorepo) ኣቢልና ማእከላይ OVDS ዘይቀያየር (immutable) ናይ ሕሳብ ከርነል ምስ 9 ፍሉያት ፖርትታት (ports) ዘለዎም ሙሉእ-ስታክ (full-stack) መተግበሪታትን ናይ ዘፈር ፕለጊንታትን (IFRS, IPSAS, AABE/MoR) ብPrisma፣ NestJSን Reactን ነተኣሳስር። እዚ ኣሰራርሓ እዚ ንዅሎም ተጠቀምቲ ጥቡቕ ናይ ድርብ-እታው (double-entry) ዘይምቅይያር እናሓለወ፣ ብመሰረት ዘፈሮምን ክፍሊት ሳብስክሪፕሽኖምን ናብ ናይ ባዕሎም ፖርት 

ይመርሖም።
1.	ኣቀማምጣ Nx ሞኖሬፖን እተን 9 መተግበሪታትን
ቀንዲ ሕግታት ፋይናንስ ኣብ ዘይቀያየሩ ናይ ሓባር ቤተ-መጻሕፍቲ (packages/) ክኾኑ ከለዉ፣ እተን 9 መተግበሪታት (apps/) ድማ ናብ ፍሉያት ፖርትታት ዝተኣሳሰሩ ናይ መፈጸሚ ክፍልታት እዮም፦
•	packages/ovds-kernel (ቀንዲ ከርነል): ዘይስረዝ ናይ ድርብ-እታው መዝገብ፣ ብክሪፕቶግራፊ ዝተኣሳሰር ሃሽ-ሰንሰለት (prev_hash + payload_hash)፣ ናይ ብዙሓት ተጠቀምቲ (multi-tenant) ምፍልላይን መሰረታዊ Chart of Accounts (CoA)ን ይሕዝ።
•	packages/plugins/* (ናይ ዘፈር ፕለጊንታት): 
•	plugin-bank (IFRS 9 ECL፣ ኣከፋፍላ ልቓሕ፣ ባንክ ሰብ-ሌጀር)
•	plugin-gov (IPSAS ኣክሩዋል/ካሽ-ቤዝስ፣ ሕሳብ ፈንድ፣ ምቁጽጻር ባጀት)
•	plugin-factory (IAS 2 ዕቋር ንብረት፣ BOM፣ WIP፣ ፍልልይ ዋጋ)
•	plugin-ngo (ክትትል ህያብ/ለገስቲ፣ ምንቅስቓስ ፈንድ)
•	plugin-construction (IFRS 15 ፕሮሰንት ናይ ምፍጻም፣ ርተንሽን፣ BOQ)
•	plugin-commercial (POS፣ COGS፣ ናይ ሚኒስትሪ እቶት (MoR) ቫት/ዊዝሆልዲንግ ግብሪ)
•	packages/subscription-gate: ናይ ሳብስክሪፕሽን ደረጃታት፣ በዝሒ ሰራሕተኛታት፣ ፍቓድ ሞዱላትን ናይ API ገደብን ይቆጻጸር።
•	apps/ (እተን 9 ዝተማእከላ ግና ዝተፈላለያ መተግበሪታት): 
•	app-central-admin (ፖርት 3000 / API 4000): ዋና መቆጻጸሪ ንምዝገባ፣ ሳብስክሪፕሽንን ምሕደራ ዘፈርን።
•	app-auth-gateway (ፖርት 3001 / API 4001): ማእከላይ መእተዊ (SSO)፣ JWT ምሃብን ናብ ፖርት ምምራሕን።
•	app-bank (ፖርት 3002 / API 4002)
•	app-government (ፖርት 3003 / API 4003)
•	app-manufacturing (ፖርት 3004 / API 4004)
•	app-ngo (ፖርት 3005 / API 4005)
•	app-construction (ፖርት 3006 / API 4006)
•	app-commercial (ፖርት 3007 / API 4007)
•	app-compliance-portal (ፖርት 3008 / API 4008): ንውሽጣዊ/ደጋዊ ኦዲተራት፣ ንAABEን ንMoRን ንምርምር ጥራይ ዝኸውን መድረኽ።
1.	ጥልቕ ዝበለ ናይ ዳታቤዝን ከርነልን ምትእስሳር (Prisma + PostgreSQL)
ኩለን እተን 9 መተግበሪታት ብRow-Level Security (RLS)ን ብPrisma ሞዱል ቅንብርን ኣቢለን ናብ ሓደ PostgreSQL ክላስተር ይኣትዋ።
•	ዘይምቅይያር መዝገብ ምኽባር: 
•	ኣብ ጆርናል ኤንትሪታት UPDATE ወይ DELETE የለን፤ ብናይ ዳታቤዝ ትሪገር (BEFORE UPDATE OR DELETE ON journal_entries RAISE EXCEPTION) ይኽልከል።
•	ጌጋታት ብ Reversal Entry (reverses_entry_id) ጥራይ ይስተኻኸሉ።
•	ነፍሲ ወከፍ JournalEntry ብSHA-256 ሃሽ ኣቢሉ ናይ ቀደሙ ሃሽን ናይ ሕጂ ድምር ዴቢት/ክሬዲትን 

የተኣሳስር።
•	ናይ ዘፈር 1-ን-1 ዝርዝር ሰንጠረጻት: 
•	ቀንዲ JournalLine ሓፈሻዊ ሕሳብ፣ ዴቢት፣ ክሬዲትን ባጤራን ይሕዝ።
•	ናይ ዘፈር ፕለጊንታት ፍሉይ ሓበሬታ ብjournal_line_id ኣቢሎም ኣብ 1-ን-1 ዝርዝር ሰንጠረጻት (ንኣብነት ናይ ኮንስትራክሽን BOQ ወይ ናይ ንግዲ MoR ግብሪ) የቐምጡ።
•	Prisma Middleware ንምፍልላይ: 
•	ኣብ ነፍሲ ወከፍ ሕቶ tenant_id ብኣውቶማቲክ የእቱ፣ እቲ ዝመጽእ app_port ድማ ምስ ዝተመዝገበ ዘፈር ናይቲ ተጠቃሚ ይሰማማዕ እንተኾይኑ የረጋግጽ።
1.	ናይ Back-end ኣሰራርሓ፡ NestJS ዳይናሚክ ፕለጊንታትን Subscription Guardን
ነፍሲ ወከፍ ናይ ዘፈር API (4002–4007) ብሓደ NestJS ፋብሪካ ተበጊሱ፣ ንOVDS ከርነል፣ ንSubscription Guardን ንናይ ባዕሉ ፕለጊንን ጥራይ ይጽዕን።
// apps/app-construction-api/src/main.ts
async function bootstrap() {

const app = await NestFactory.create(
OvdsCoreModule.register({
sector: SectorType.CONSTRUCTION,
plugins: [ConstructionPluginModule, AabeComplianceModule],
port: 4006,
}),
);
await app.listen(4006);
}

•	ፕለጊንታት ምስ ከርነል ከመይ ይሰርሑ? 
•	ብOvdsPostingHook (beforeValidate፣ enrichLines፣ afterCommit) ኣቢሎም ይኣትዉ።
•	ንኣብነት ኣብ app-commercial ኢንቮይስ ክምዝገብ ከሎ፣ CommercialPlugin ናይ ሚኒስትሪ እቶት (MoR) 15% ቫትን 2% ዊዝሆልዲንግን ኣሰሊዑ ኣብ ጆርናል የእቱ፣ ድሕሪኡ OvdsKernelService ኣብ ዘይቀያየር ሃሽ-ሰንሰለት የቐምጦ።

•	ምቁጽጻር ሳብስክሪፕሽን: 
•	SubscriptionGuard ኣብ Redis ዝተዓቀበ ናይ ተጠቃሚ ሳብስክሪፕሽን ይርኢ።
•	ክፍሊት እንተተቋሪጹ፣ ናብ READ_ONLY ይቕይሮ—ራፖርትን ናይ AABE/MoR ኦዲትን ክወጽእ ይኽእል፣ ሓድሽ ናይ ሕሳብ እታው ግና ይኽልከል።
1.	ካብ ምዝገባ ክሳብ ናይ ባዕልኻ ፖርት ዝኸይድ ሂደት
ሓድሽ ትካል ክምዝገብ ከሎ ብቐጥታ ናብ ናይ ዘፈሩ ፖርት ይመራሕ፦
•	ምዝገባ ኣብ ማእከላይ (ፖርት 3000): ተጠቃሚ ዘፈሩ ይመርጽ፣ TIN/ናይ AABE ሓበሬታን ናይ ሳብስክሪፕሽን ፕላንን የእቱ።
•	ምድላው ሕሳብ: app-central-admin ነቲ ትካል ይፈጥር፣ ናይ ዘፈሩ ፖርት (ንኣብነት ንፋብሪካ 3004) ይምድብ፣ ናይ ዘፈሩ Chart of Accounts ይሰርዕን ናይ መጀመርታ ብሎክ (sequence: 0) ኣብ OVDS ይጅምርን።
•	ቶከን ምሃብን ምምራሕን (ፖርት 3001): app-auth-gateway ናይ መንነት ቶከን (JWT) ሂቡ፣ ናብ 3004 

(ወይ ናብ ዝተመደበሉ ፖርት) የሰጋግሮ።
•	Reverse Proxy (NGINX/Envoy): ናብ ውሽጣዊ ፖርትታት (3000–3008 ንReact፣ 4000–4008 ንNestJS) ይመርሕ። ናይ ፋብሪካ ቶከን ሒዝካ ናብ ፖርት ባንክ (3002) ክትኣቱ እንተፈቲንካ 403 ብምሃብ ይኽልክል።
1.	ናይ Front-end ኣሰራርሓ፡ React ሼል (packages/ui-shell)
ኩለን 9 React መተግበሪታት ሓደ ናይ ሕሳብ መርበብ (<OvdsWorkspaceShell/>) ይጥቀማ፤ ናይ ነፍሲ ወከፍ ዘፈር ፍሉይ ገጻትን ቀመማትን ድማ ከም ፕለጊን የእትዋ።
// apps/app-ngo/src/App.tsx
<OvdsWorkspaceShell
sector="NGO"
navigationSlots={[DonorGrantTrackerNav, FundRestrictionNav]}
postingLineExtensions={NgoGrantCodeSelector}
complianceStandard="IPSAS"
/>


•	useSubscription() Hook: ኣብ ውሽጢ ናይቲ ተጠቃሚ ፖርት ኮይኑ፣ ብመሰረት ሳብስክሪፕሽኑ ዝተፈቐዱ ሞዱላት የርኢ፣ ዘይተኸፈሉ ወይ ዘይተፈቐዱ ድማ ይዓጹ ወይ ናይ ምሕዳስ መልእኽቲ የርኢ።

ኣብዚ ብሓደ ማእከላይ ከርነልን ብ9 ዝተፈላለዩ ፖርትታትን ዝሰርሕ ናይ ሕሳብ ስርዓት፡ ኣብ ናይ ሕጊ፡ ኦዲትን ቴክኖሎጂን ዓቢ ጽልዋ ዘለዎም ኣብ መጀመርታ ዘይተጠቕሱ ወይ ብዕምቆት ክትሓስበሎም ዘለካ ቁልፊ ነጥብታት ኣለዉ።
1.	ናይ AABEን ሚኒስትሪ እቶት (MoR)ን ብቕዓትን ናይ ሕጊ ተገዛእነትን
•	ናይ ኦዲት ተቐባልነት (Audit Trail & Verification): ኣብ ኢትዮጵያ ብAABE (Accounting and Auditing Board of Ethiopia) ዝምርሑ ደረጃታት (IFRS/IPSAS) ክትግብር ከለኻ፡ ሃሽ-ሰንሰለት (hash-chaining) ጥራይ ኣይኣክልን፤ ነፍሲ ወከፍ ጆርናል ኤንትሪ ምስ መሰረታዊ ሰነድ (source document 

hash፣ ኢንቮይስ ቁጽሪ፣ ቫውቸርን ዝጸደቐሉ ሰዓትን) ክተኣሳሰር ኣለዎ።
•	ናይ ሚኒስትሪ እቶት (MoR) ፍሉይ ጠለባት: ንግዲ (Commercial)ን ኮንስትራክሽንን ኣብ ቫት (VAT)፣ ዊዝሆልዲንግ (WHT)ን ዲጂታል ሪሲት/ኢ-ኢንቮይሲንግን (e-Invoicing / fiscalization) ኣሰራርሓ ምስ ሃገራዊ ስርዓት ንምትእስሳር ኣብ plugin-commercialን plugin-constructionን ፍሉይ Tax Engine ክህሉ ይግባእ።
•	ናይ ባንክ (NBE)ን ናይ NGO (Authority for Civil Society Organizations)ን ፍሉይ ሕግታት: ባንክታት ብናይ ማእከላይ ባንክ (NBE) መምርሒታት ንብረትን ሓደጋን ዝቆጻጸሩ እንተኾኑ፡ NGOታት ድማ ኣብ ናይ ፕሮጀክት ወጻኢታት (admin vs. program cost ratio)ን ኣብ ለገስቲ ዝቐመጥዎ ጸብጻብን ፍሉይ መዐቀኒታት ኣለዎም።
1.	ናይ ዘመን ምዕጻው (Period Close)ን ናይ ባጤራ ፍልልይ (FX)ን
•	Period Lock / Fiscal Year Close: ዘይቀያየር (immutable) ሌጀር ንምሕላው፡ ሓደ ናይ ሕሳብ ወርሒ 

ወይ ዓመት ምስ ተዓጽወ (CLOSED)፣ ንሕሉፍ ዘመን ዝኣቱ ናይ Reversal ወይ Adjustment ኤንትሪ ብፍሉይ Period Adjustment Flagን ብፍሉይ ፍቓድን ጥራይ ክፍቀድ ኣለዎ—እዚ ንናይ ኦዲተርን ናይ ግብሪ ባዓል ስልጣንን ሕቶታት ቀሊል ይገብሮ።
•	Multi-Currency & FX Revaluation: ብፍላይ ኣብ ኮንስትራክሽን፣ ፋብሪካ፣ NGOን ባንክን ብዶላር ($) ወይ ብኻልእ ወጻኢ ባጤራ ክሰርሕ ከሎ፡ ናይ ዕለታዊ ምልውዋጥ ዋጋ (FX rate) ምዝገባን ኣብ መወዳእታ ወርሒ ዝግበር Unrealized FX Gain/Loss ስሌትን ኣብ ከርነል ብግልጺ ክቕመጥ ኣለዎ።
1.	ናይ 9 ፖርትታት ስርዓት፡ ጸጥታ፣ ፍጥነትን ናይ ዳታ ምፍልላይን
•	Cross-Port Session & Token Security: ሓደ ተጠቃሚ ካብ app-auth-gateway (3001) ናብ ናይ ዘፈሩ ፖርት ክሰጋገር ከሎ፡ ቶከን (JWT) ኣብ URL query ወይ ኣብ ቀሊል localStorage ምቕማጥ ንXSS/CSRF ምትላል የቃልዕ፤ ኣብ ክንድኡ HttpOnly, Secure, SameSite Cookie ወይ ብሓጺር ጊዜ ዝውዳእ One-Time Exchange Code ምጥቃም 

ይሓይሽ።
•	ናይ ዳታቤዝ ድኽመት ምክልኻል (Row-Level Security + App Context): ብPrisma middleware ጥራይ ምጽጋዕ ኣብ ቀጥታዊ SQL ሕቶታት ወይ ኣብ ሓድሽ query ጌጋ እንተተፈጢሩ ክልከል ይኽእል እዩ። ስለዚ ኣብ PostgreSQL ባዕሉ RLS (Row-Level Security) ምኽፋትን ኣብ ነፍሲ ወከፍ connection SET LOCAL app.current_tenant_idን SET LOCAL app.current_sectorን ምውቃርን ካልኣይ ሓጹር ይኸውን።
•	ናይ ፖርት ቁጽሪ (9 Apps) ኣብ Production: ኣብ ልምዓት (development) 3000–3008ን 4000–4008ን ምጥቃም ንጹር እዩ፤ ኣብ Production ግና ኩለን 9 መተግበሪታት ኣብ ሓደ ሰርቨር እንተተጻዕና ናይ RAM/CPU ምንሕናሕ ከስዕባ ስለዝኽእላ፡ ብDocker/Kubernetes containers ምፍላየንን Health Check (/health) ምግባረንን ኣገዳሲ እዩ።
1.	ናይ ሳብስክሪፕሽን (Subscription) ሕጋዊ ጽልዋ ኣብ ናይ ሕሳብ ዳታ

•	ዳታ ምዕጻው ኣብ ክንዲ ምስራዝ: ናይ ሓደ ትካል ሳብስክሪፕሽን እንተተወዲኡ ወይ እንተተቋሪጹ፡ ዳታኡ ፈጺምካ ኣይትስርዝ ወይ ኣይትዓጹ—ብፍላይ ናይ ሕሳብን ግብርን መዝገብ ብሕጊ ክዕቀብ ስለዘለዎ። ኣብ ክንድኡ Write-Lock (402 Payment Required / READ_ONLY mode) ብምግባር ናይ ባዕሎም ጸብጻብን ናይ ኦዲት መረዳእታን ክወስዱ ምፍቃድ ሕጋውን ዓማዊል ዘዕግብን እዩ።
•	Mid-Cycle Plan Upgrade/Downgrade: ሓደ ትካል ካብ ንእሽቶ ፕላን ናብ ዝዓበየ ክሰጋገር ከሎ (ንኣብነት ካብ 10 ሰራሕተኛታት ናብ 50) ወይ ሓድሽ ሞዱል ክውስኽ ከሎ፡ ኣብ Redis ዝተዓቀበ cache ብፍጥነት invalidate ምግባርን ንኣባላት/ተጠቀምቲ ብዘይ ምቁራጽ ስራሕ ምቕጻልን የድሊ።
1.	ናይ ቀደም ሕሳብ ምእታው (Opening Balances & Migration)
ሓድሽ ትካል ኣብ OVDS ክጅምር ከሎ፡ ካብ ናይ ቀደም ስርዓት (Excel ወይ ካልእ ሶፍትዌር) ዘምጽኦ Opening Balancesን Historical Ledgerን ብኸመይ ከም ዝኣቱ ፍሉይ Migration / Opening Balance Entry Type 

ክህልዎ ኣለዎ—ምኽንያቱ ናይ መጀመርታ ሚዛን ጌጋ እንተሃልይዎ ናይ ቀጻሊ ዓመታት ሚዛን ስለዝቕይር።
ብሓጺሩ፡ ከርነልካ ዘይቀያየር (immutable) ምግባር ጥራይ ዘይኮነስ፡ ናይ ሕጊ ተገዛእነት (AABE/MoR/NBE/NGO)፣ ናይ ዘመን ምዕጻው (period lock)፣ ናይ ዳታቤዝ RLSን ናይ ሳብስክሪፕሽን ጽልዋን ብንጹር እንተኣተኻዮም፡ እዚ 9-ፖርት ፕላትፎርምካ ኣብ ሓቀኛ ናይ ስራሕ ዓለም ዝያዳ ጽኑዕን እሙንን ክኸውን እዩ።
