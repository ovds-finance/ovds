---
name: all-in-one-finance-accounting-health
description: End-to-end procedural skill for managing, reconciling, auditing, and evaluating the financial health of a large-scale, all-in-one access and service platform across global accounting standards (IFRS/US GAAP) and major ERPs.
version: 2.0.0
triggers:
  - month-end close
  - financial health audit
  - ledger reconciliation
  - deferred revenue waterfall
  - consolidated financial statements
  - accounts receivable aging
  - cash burn and runway
---

# All-in-One Finance & Accounting Health Skill

A comprehensive, execution-ready skill for managing accounting operations, multi-entity reconciliations, tax compliance, and financial health diagnostics for large-scale, all-in-one service and access platforms.

---

## 1. Environment & Ingestion Adapters (ERP & Database)

Before executing accounting logic, identify the source format and normalize columns into the **Canonical Ledger Schema**:
`[Entry_ID, Posting_Date, Period, Entity_Code, Account_Code, Account_Name, Account_Type, Debit_Amount, Credit_Amount, Currency, Source_Module, Counterparty_ID, Memo]`

### Supported Platform Mappings
* **SAP S/4HANA:** Map from Universal Journal (`ACDOCA`). Verify `RCLNT` (Client), `RBUKRS` (Company Code), `GJAHR` (Fiscal Year), `RACCT` (GL Account), and `HSL` (Amount in Local Currency).
* **Oracle NetSuite:** Map from `Transaction` + `TransactionLine` + `TransactionAccountingLine` tables. Ensure `posting = 'T'` and filter out non-posting estimates or pending approvals.
* **QuickBooks / Xero:** Map from Trial Balance & General Ledger Detail CSV exports. Split signed single-column amounts into explicit `Debit_Amount` (positive) and `Credit_Amount` (negative/absolute) columns.
* **Custom SQL / SaaS Billing Databases:** Join `billing_invoices`, `payment_gateway_settlements`, `payouts_ledger`, and `journal_entries` on `transaction_uuid` and `utc_timestamp`.

### Step 1.1: Automated Integrity Gate
Run these checks immediately upon data ingestion. **Halt closing procedures if Check 1 or 2 fails:**
1. **Zero-Sum Trial Balance:** `SUM(Debit_Amount) - SUM(Credit_Amount) == 0.00` per entity and per currency.
2. **Module Cutoff Sync:** Confirm timestamps for Subscriptions, Usage Metering, Payroll, Merchant Gateways, and Bank Feeds match the exact period-end cutoff (e.g., `23:59:59 UTC`).
3. **Anomaly Scan:** Flag manual journal entries posted to system-controlled accounts (AR, AP, Cash, Deferred Revenue), negative balances in Asset/Expense lines, and unallocated `Suspense / Clearing` balances $> 0$.

---

## 2. Accounting Standards & Jurisdiction Rules

Apply the ruleset matching the entity's statutory jurisdiction. If consolidating global subsidiaries, maintain local statutory books and translate to the parent reporting currency.

### A. Revenue Recognition (ASC 606 / IFRS 15)
All-in-one service platforms typically bundle platform access, usage credits, onboarding, and support. Apply the 5-step model:
1. **Unbundle Performance Obligations:** Separate upfront setup fees, recurring SaaS/access tiers, and metered usage.
2. **Deferred Revenue Waterfall:**
   * Upfront annual/multi-year payments $\rightarrow$ Credit `2400 - Deferred / Unearned Revenue`.
   * Recognize revenue ratably over the active service access period (`Debit Deferred Revenue`, `Credit Service Revenue`).
3. **Usage & Overage Accruals:** Recognize metered consumption in the period the service was consumed, even if invoiced on the 1st of the following month (`Debit Unbilled AR`, `Credit Usage Revenue`).

### B. Standard-Specific Adjustments (US GAAP vs. IFRS)

| Domain | US GAAP (ASC) | IFRS | Action Required in Ledger |
| :--- | :--- | :--- | :--- |
| **R&D / Platform Dev** | Expense research; capitalize software dev only after *technological feasibility* (ASC 350-40). | Expense research; capitalize development once *commercial/technical viability* criteria are met (IAS 38). | Tag engineering payroll/cloud costs into `CapEx_Dev` vs. `OpEx_R&D` accordingly. |
| **Leases (Offices/Data Centers)** | Dual model: Operating vs. Finance leases (ASC 842). | Single model: All leases treated as Right-of-Use (ROU) asset + Lease Liability (IFRS 16). | Record ROU depreciation and lease interest accretion monthly. |
| **Inventory / Hardware** | LIFO, FIFO, or Weighted Average permitted. | **LIFO strictly prohibited** (IAS 2). Use FIFO or Weighted Average. | Revalue any LIFO hardware/access-device reserves under IFRS. |
| **FX Translation** | Translate Assets/Liabilities at closing rate; Income/Expense at weighted-average rate (ASC 830). | Same functional currency rules (IAS 21); strictly separate hyperinflationary economies. | Post translation differences to `CTA` (Cumulative Translation Adjustment) in Equity. |

### C. Tax & Statutory Compliance Matrix
* **Indirect Taxes (VAT / GST / US Sales Tax):** Never record collected VAT/GST/Sales Tax as revenue. Route directly to `2200 - Sales Tax / VAT Payable`. Reconcile input tax credits against output tax liabilities before filing.
* **Withholding Tax (WHT):** For cross-border service fees or vendor payouts, verify WHT deductions (`10%–30%` depending on bilateral tax treaties) and record in `Withholding Tax Receivable/Payable`.
* **Corporate Income Tax (ASC 740 / IAS 12):** Calculate current tax provision on adjusted taxable income and update Deferred Tax Assets/Liabilities (DTA/DTL) for timing differences (e.g., deferred revenue, depreciation).

---

## 3. Core Close & Reconciliation Procedures

1. **Multi-Entity & Intercompany Eliminations:** Match intercompany receivables (`1150`) against intercompany payables (`2150`). Eliminate 100% of internal platform licensing fees, shared payroll allocations, and management charges upon consolidation.
2. **Bank & Payment Processor Reconciliation:**
   * Reconcile **Bank Statement Ending Balance** $\leftrightarrow$ **GL Cash Balance**.
   * Reconcile **Payment Gateway Gross Volume** $\leftrightarrow$ **Net Bank Payouts + Processing Fees + Refunds + Chargebacks + Rolling Reserves**.
3. **Accruals & Prepaids Amortization:**
   * Amortize prepaid annual cloud hosting, insurance, and software licenses (`Debit Expense`, `Credit Prepaid Expenses`).
   * Accrue unbilled vendor invoices, earned sales commissions, and accrued payroll/PTO (`Debit Expense`, `Credit Accrued Liabilities`).

---

## 4. Financial Health Diagnostics & Benchmarks

Evaluate the consolidated platform and individual business units against target thresholds:

| Pillar | Metric | Formula | Healthy | Watchlist | Critical |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Liquidity** | Current Ratio | $\text{Current Assets} \div \text{Current Liabilities}$ | $> 1.5\text{x}$ | $1.0\text{x} - 1.5\text{x}$ | $< 1.0\text{x}$ |
| **Liquidity** | Quick Ratio | $(\text{Cash} + \text{Marketable Sec.} + \text{AR}) \div \text{Current Liabilities}$ | $> 1.2\text{x}$ | $0.8\text{x} - 1.2\text{x}$ | $< 0.8\text{x}$ |
| **Profitability** | Blended Gross Margin | $(\text{Total Revenue} - \text{COGS/Hosting/Support}) \div \text{Total Revenue}$ | $> 70\%$ | $55\% - 70\%$ | $< 55\%$ |
| **Efficiency** | Days Sales Outstanding | $(\text{Ending AR} \div \text{Period Credit Sales}) \times \text{Days in Period}$ | $< 35\text{ d}$ | $35 - 55\text{ d}$ | $> 55\text{ d}$ |
| **Cash Flow** | Cash Conversion Ratio | $\text{Operating Cash Flow} \div \text{EBITDA}$ | $> 85\%$ | $60\% - 85\%$ | $< 60\%$ |
| **Runway** | Net Cash Runway | $\text{Unrestricted Cash} \div \text{Avg Monthly Net Burn}$ | $> 18\text{ mo}$ | $9 - 18\text{ mo}$ | $< 9\text{ mo}$ |
| **SaaS/Access** | Rule of 40 | $\text{YoY Revenue Growth }\% + \text{EBITDA Margin }\%$ | $\ge 40\%$ | $25\% - 39\%$ | $< 25\%$ |

### Deep-Dive Risk Checks
* **Working Capital Trap:** Flag if $\text{Net Income} > 0$ while $\text{Operating Cash Flow} < 0$. Audit AR $> 60\text{ days}$ past due and aggressive CapEx capitalization.
* **Concentration Risk:** Flag if any single enterprise client exceeds $10\%$ of ARR, or if any single vendor/cloud provider represents $> 25\%$ of COGS without redundancy.

---

## 5. Required Output Format

Every execution of this skill must produce four structured sections:

1. **Executive Health Scorecard:** Overall status badge (**HEALTHY**, **WATCHLIST**, or **CRITICAL**), cash & runway summary, top 3 risks, and immediate executive actions.
2. **Consolidated Financial Statements:**
   * Summary Income Statement (Revenue by stream, COGS, Gross Profit, OpEx by department, EBITDA, Net Income) with MoM and YoY variance (`$` and `%`).
   * Summary Balance Sheet (Assets, Liabilities, Equity, confirming `Assets == Liabilities + Equity`).
   * Indirect Statement of Cash Flows (Operating, Investing, Financing).
3. **Adjusting Journal Entries (AJEs) Schedule:** Table of proposed accruals, deferrals, eliminations, and tax adjustments with columns: `[AJE_ID, Date, Entity, Account_Code, Account_Name, Debit, Credit, Standard_Ref, Rationale]`.
4. **Audit & Exception Log:** Prioritized list of ledger anomalies, reconciliation variances, and internal control gaps ranked by severity (*Material*, *Significant*, *Minor*).

---

## 6. Strict Guardrails
* **Zero Force-Balancing:** Never plug unexplained differences into Miscellaneous Expense or Suspense. Isolate unresolved variances in `9999 - Unreconciled Discrepancy` and escalate.
* **Immutable Audit Trail:** Never alter raw imported transactions; always apply corrections via explicit, reversible Adjusting Journal Entries (AJEs).
* **Precision:** Maintain 4 decimal places during FX and unit-rate calculations; round to 2 decimal places only on final presentation tables.
