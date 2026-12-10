---
name: ovds-reporting-standards
description: Global reporting standards for OVDS ecosystem - IFRS/IFRS for SMEs (private sector), IPSAS (public sector), ISA (auditing), ISO 20022 (banking/payments), UBL 2.1 (e-invoicing). Use when implementing financial reporting, tax compliance, audit trails, payment messaging, or e-invoice generation for any of the 13+ ecosystem actors.
---

# OVDS Global Reporting Standards

You are implementing the **five mandatory global reporting standards** that govern all financial, tax, audit, and payment operations across the OVDS ecosystem. Every actor must comply based on their entity type and regulatory mandate.

---

## Standards Matrix

| Actor Category | Primary Standard | Scope | Compliance Level |
|----------------|------------------|-------|------------------|
| **Businesses, Banks, Investments, Microfinance** | **IFRS / IFRS for SMEs** | Financial statements (Balance Sheet, Income Statement, Cash Flow, Equity Changes) | Mandatory — Full IFRS for listed/large; IFRS for SMEs eligible |
| **Government Entities (MoR, ERCA, Land, Justice)** | **IPSAS** | Public sector financial reporting — budget execution, sovereign assets, transparency | Mandatory — Accrual basis IPSAS |
| **External Auditors** | **ISA** | Audit planning, execution, reporting, quality control | Mandatory — ISA 200-800 series |
| **Banks, E-Commerce, Payment Gateways** | **ISO 20022 + PCI-DSS** | Payment messaging (pain.001, pacs.008), card data security | Mandatory — Real-time gross settlement compatible |
| **Tax external-auditor, E-Invoicing, Customs** | **UBL 2.1** | Electronic invoices, credit/debit notes, waybills, customs declarations | Mandatory — MoR/ERCA mandated format |

---

## 1. IFRS / IFRS for SMEs Implementation

### Applicable Entities
- Private companies (Taxpayer, Business, Bank, Insurance, Microfinance)
- Investment entities (ECMA-regulated)
- Non-governmental organizations (NGOs) with commercial activities

### Required Financial Statements

```typescript
interface IFRSFinancialStatements {
  // Statement of Financial Position (Balance Sheet)
  statementOfFinancialPosition: {
    assets: {
      current: AssetBreakdown;
      nonCurrent: AssetBreakdown;
    };
    liabilities: {
      current: LiabilityBreakdown;
      nonCurrent: LiabilityBreakdown;
    };
    equity: EquityBreakdown;
  };

  // Statement of Profit or Loss and Other Comprehensive Income
  statementOfProfitOrLoss: {
    revenue: RevenueBreakdown;
    costOfSales: number;
    grossProfit: number;
    operatingExpenses: ExpenseBreakdown;
    financeIncome: number;
    financeCosts: number;
    profitBeforeTax: number;
    taxExpense: number;
    profitForPeriod: number;
    otherComprehensiveIncome: OCIBreakdown;
    totalComprehensiveIncome: number;
  };

  // Statement of Cash Flows (Direct Method Preferred)
  statementOfCashFlows: {
    operating: CashFlowSection;
    investing: CashFlowSection;
    financing: CashFlowSection;
    netChange: number;
    cashAtBeginning: number;
    cashAtEnd: number;
  };

  // Statement of Changes in Equity
  statementOfChangesInEquity: EquityMovement[];

  // Notes to Financial Statements (Critical)
  notes: IFRSNotes;
}

interface IFRSNotes {
  // Mandatory disclosures per IAS 1
  basisOfPreparation: string;
  significantAccountingPolicies: AccountingPolicy[];
  criticalJudgements: Judgement[];
  keyEstimationUncertainties: EstimationUncertainty[];
  
  // Financial instruments (IFRS 9)
  financialInstruments: {
    classification: ClassificationTable;
    impairment: ECLModel; // Expected Credit Loss
    hedgeAccounting?: HedgeAccounting;
  };
  
  // Revenue (IFRS 15)
  revenueRecognition: {
    contractsWithCustomers: Contract[];
    performanceObligations: PerformanceObligation[];
    transactionPriceAllocation: Allocation[];
  };
  
  // Leases (IFRS 16)
  leases: LeaseDisclosure[];
  
  // Related parties (IAS 24)
  relatedPartyTransactions: RelatedPartyTransaction[];
  
  // Tax (IAS 12)
  incomeTax: {
    currentTax: number;
    deferredTax: DeferredTaxBreakdown;
    taxReconciliation: TaxReconciliation;
  };
}
```

### IFRS for SMEs Simplifications
- No segment reporting (IFRS 8)
- No earnings per share (IAS 33)
- Simplified financial instrument classification (cost/amortized cost only)
- No interim reporting requirement
- Reduced disclosure requirements (~30% fewer notes)

### Implementation in OVDS

```typescript
// packages/tax-engine/src/ifrs/IFRSReportingEngine.ts
@Injectable()
export class IFRSReportingEngine {
  constructor(
    private ledger: LedgerEngineService,
    private prisma: PrismaClient
  ) {}

  async generateFinancialStatements(
    entityId: string,
    period: Period,
    standard: 'IFRS' | 'IFRS_SME' = 'IFRS'
  ): Promise<IFRSFinancialStatements> {
    // 1. Extract trial balance from ledger
    const trialBalance = await this.ledger.getTrialBalance(entityId, period);
    
    // 2. Map chart of accounts to IFRS line items (AABE CoA mapping)
    const mapped = this.mapToIFRS(trialBalance, standard);
    
    // 3. Apply IFRS adjustments (accruals, deferrals, impairments, fair value)
    const adjusted = await this.applyIFRSAdjustments(mapped, entityId, period);
    
    // 4. Generate statements with notes
    return this.buildStatements(adjusted, entityId, period, standard);
  }

  private mapToIFRS(trialBalance: TrialBalance, standard: string): MappedAccounts {
    // AABE Chart of Accounts → IFRS taxonomy mapping
    const mapping = standard === 'IFRS' ? IFRS_TAXONOMY_FULL : IFRS_TAXONOMY_SME;
    return trialBalance.accounts.map(acc => ({
      ...acc,
      ifrsLineItem: mapping[acc.accountCode] || 'UNMAPPED'
    }));
  }
}
```

---

## 2. IPSAS Implementation (Public Sector)

### Applicable Entities
- Ministry of Revenue (MoR)
- Ethiopian Revenues & Customs external-auditor (ERCA)
- Land Administration
- Bureau of Justice
- Public Procurement external-auditor (PPA)
- Disaster Fund (Restricted Fund Accounting)

### Key IPSAS Standards for OVDS

| IPSAS | OVDS Application |
|-------|------------------|
| **IPSAS 1** | Presentation of Financial Statements (MoR/ERCA annual reports) |
| **IPSAS 9** | Revenue from Exchange Transactions (tax revenue, fees, fines) |
| **IPSAS 23** | Revenue from Non-Exchange Transactions (grants, donations to Disaster Fund) |
| **IPSAS 17** | Property, Plant & Equipment (government assets, land registry) |
| **IPSAS 19** | Provisions, Contingent Liabilities (pending litigation, tax disputes) |
| **IPSAS 21** | Impairment of Non-Cash-Generating Assets (public infrastructure) |
| **IPSAS 28-30** | Financial Instruments (sovereign debt, treasury operations) |
| **IPSAS 39** | Employee Benefits (civil service pensions) |

### Disaster Fund - Restricted Fund Accounting (IPSAS 23)

```typescript
// packages/ledger/src/ipsas/DisasterFundLedger.ts
@Injectable()
export class DisasterFundLedger {
  // Restricted Fund / Trust Account per IPSAS 23
  async recordDonation(donation: DisasterDonation): Promise<JournalEntry> {
    const entry = this.ledger.createEntry({
      description: `Disaster Fund Donation - ${donation.donorTin}`,
      lines: [
        // Debit: Cash/Bank (Restricted Fund Asset)
        { accountCode: '1020-DISASTER-FUND-CASH', debit: donation.amount, fundType: 'RESTRICTED_DISASTER' },
        // Credit: Donation Revenue (Non-Exchange Revenue - IPSAS 23)
        { accountCode: '4010-DISASTER-DONATION-REVENUE', credit: donation.amount, fundType: 'RESTRICTED_DISASTER' }
      ],
      metadata: {
        source: 'DISASTER_FUND',
        donorTin: donation.donorTin,
        donationId: donation.donationId,
        taxDeductible: true,
        irn: donation.irn
      }
    });

    // Generate tax-deductible receipt with IRN
    await this.generateTaxReceipt(donation);
    
    return this.ledger.post(entry);
  }

  async generateTransparencyReport(period: Period): Promise<DisasterFundReport> {
    // IPSAS 1 + 23: Full disclosure of restricted fund movements
    const movements = await this.ledger.getFundMovements('RESTRICTED_DISASTER', period);
    const balance = await this.ledger.getFundBalance('RESTRICTED_DISASTER');
    
    return {
      period,
      openingBalance: balance.opening,
      donationsReceived: movements.donations,
      disbursements: movements.disbursements,
      closingBalance: balance.closing,
      fundUtilization: await this.getUtilizationBreakdown(period),
      auditTrail: await this.getAuditTrail(period)
    };
  }
}
```

---

## 3. ISA Implementation (Auditing Standards)

### Applicable Actors
- **External Auditors** (Big 4, local firms)
- **AABE** (Capital Market external-auditor - oversight)
- **Internal Audit** (MoR, ERCA, Banks)

### ISA Standards Mapping to OVDS

| ISA | OVDS Audit Procedure |
|-----|----------------------|
| **ISA 200** | Overall objectives — reasonable assurance on IFRS/IPSAS financial statements |
| **ISA 210** | Agreeing terms — engagement letter with entity TIN, scope, reporting framework |
| **ISA 230** | Audit documentation — immutable audit trail via `AuditLog` with `previousHash` chain |
| **ISA 240** | Fraud detection — journal entry testing via `LedgerEngineService`, unusual transactions |
| **ISA 315** | Risk assessment — entity TIN/Fayda verification, business process understanding |
| **ISA 330** | Responses to assessed risks — substantive testing of VAT invoices (IRN verification) |
| **ISA 500** | Audit evidence — digital signatures, QR code validation, blockchain audit trail |
| **ISA 501** | Specific considerations — inventory (items module), bank confirmations (ISO 20022) |
| **ISA 505** | External confirmations — bank balances via ISO 20022 `camt.053` |
| **ISA 560** | Subsequent events — period lock via `FiscalPeriod` entity |
| **ISA 700** | Auditor's report — unqualified/qualified/adverse opinion with key audit matters |
| **ISA 701** | Key audit matters — tax revenue recognition, disaster fund restriction, VAT compliance |

### Audit Evidence Package (Automated)

```typescript
interface AuditEvidencePackage {
  engagement: {
    entityTin: string;
    entityName: string;
    period: Period;
    framework: 'IFRS' | 'IPSAS';
    auditorTin: string;
  };
  
  // ISA 230 - Immutable documentation
  auditTrail: {
    logEntries: AuditLogEntry[];      // From AuditLog table with hash chain
    integrityVerified: boolean;       // Chain verification result
  };
  
  // ISA 330 - Substantive testing
  substantiveTests: {
    vatInvoices: VATInvoiceTest[];    // IRN verification, QR code validation
    bankReconciliations: BankRecTest[]; // ISO 20022 statement matching
    taxFilings: TaxFilingTest[];      // VAT/WHT/TOT filing completeness
    disasterFund: DisasterFundTest[]; // Restricted fund compliance
  };
  
  // ISA 500 - Digital evidence
  digitalEvidence: {
    signedInvoices: SignedInvoice[];  // RSA-signed with IRN
    certificates: X509Certificate[];  // Actor certificates
    timestamps: RFC3161Timestamp[];   // Trusted timestamps
  };
  
  // ISA 700 - Conclusion
  opinion: 'UNQUALIFIED' | 'QUALIFIED' | 'ADVERSE' | 'DISCLAIMER';
  keyAuditMatters: KeyAuditMatter[];
  auditorSignature: string;           // Digital signature
  reportDate: Date;
}
```

---

## 4. ISO 20022 Implementation (Banking & Payments)

### Applicable Actors
- **Banks** (Commercial, Development, Microfinance)
- **Payment Gateways** (Telebirr, M-Pesa, CBE)
- **E-Commerce** (Digital payment integration)
- **ERCA** (Customs duty payments)
- **Disaster Fund** (Donation receipts)

### Message Types for OVDS

| Message | ISO 20022 ID | OVDS Use Case |
|---------|--------------|---------------|
| **Customer Credit Transfer Initiation** | `pain.001.001.09` | Taxpayer VAT payment, Disaster Fund donation |
| **Financial Institution Credit Transfer** | `pacs.008.001.08` | Interbank settlement, MoR treasury operations |
| **Payment Status Report** | `pain.002.001.10` | Payment confirmation to taxpayer portal |
| **Bank-to-Customer Statement** | `camt.053.001.08` | Daily bank statements for reconciliation |
| **Bank-to-Customer Debit/Credit Notification** | `camt.054.001.08` | Real-time transaction alerts |
| **Resolution of Investigation** | `camt.029.001.09` | Failed payment resolution |
| **Foreign Exchange Trade Confirmation** | `fxtr.001.001.04` | FX rates for import/export VAT |

### Payment Message Structure (pain.001)

```xml
<!-- ISO 20022 pain.001.001.09 - VAT Payment Example -->
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.001.001.09">
  <CstmrCdtTrfInitn>
    <GrpHdr>
      <MsgId>OVDS-VAT-20261130-001</MsgId>
      <CreDtTm>2026-11-30T10:30:00Z</CreDtTm>
      <NbOfTxs>1</NbOfTxs>
      <CtrlSum>15000.00</CtrlSum>
      <InitgPty>
        <Id>
          <OrgId>
            <Othr>
              <Id>ET-12345678-9</Id>  <!-- TIN -->
              <SchmeNm><Cd>TIN</Cd></SchmeNm>
            </Othr>
          </OrgId>
        </Id>
      </InitgPty>
    </GrpHdr>
    <PmtInf>
      <PmtInfId>VAT-PAYMENT-202611</PmtInfId>
      <PmtMtd>TRF</PmtMtd>
      <ReqdExctnDt>2026-11-30</ReqdExctnDt>
      <Dbtr>
        <Nm>Taxpayer Company PLC</Nm>
        <Id><OrgId><Othr><Id>ET-12345678-9</Id></Othr></OrgId></Id>
      </Dbtr>
      <DbtrAcct>
        <Id><Othr><Id>1000234567890</Id></Othr></Id>  <!-- Bank Account -->
      </DbtrAcct>
      <DbtrAgt>
        <FinInstnId><BICFI>CBEETAA</BICFI></FinInstnId>  <!-- Commercial Bank of Ethiopia -->
      </DbtrAgt>
      <CdtTrfTxInf>
        <PmtId>
          <InstrId>VAT-INSTR-001</InstrId>
          <EndToEndId>IRN-20261130-A1B2C3D4</EndToEndId>  <!-- IRN as end-to-end ID -->
        </PmtId>
        <Amt><InstdAmt Ccy="ETB">15000.00</InstdAmt></Amt>
        <CdtrAgt>
          <FinInstnId><BICFI>MORETET</BICFI></FinInstnId>  <!-- MoR Treasury -->
        </CdtrAgt>
        <Cdtr>
          <Nm>Ministry of Revenue</Nm>
          <Id><OrgId><Othr><Id>ET-00000001-0</Id></Othr></OrgId></Id>
        </Cdtr>
        <CdtrAcct>
          <Id><Othr><Id>MOR-VAT-COLLECTION</Id></Othr></Id>
        </CdtrAcct>
        <RmtInf>
          <Ustrd>VAT Payment - Period 2026-11 - IRN: IRN-20261130-A1B2C3D4</Ustrd>
        </RmtInf>
      </CdtTrfTxInf>
    </PmtInf>
  </CstmrCdtTrfInitn>
</Document>
```

---

## 5. UBL 2.1 Implementation (E-Invoicing)

### Applicable Actors
- **MoR / ERCA** (Mandatory e-invoicing)
- **All Taxpayers** (B2B, B2G, B2C invoicing)
- **E-Commerce** (Digital receipts)
- **Banks** (Payment reconciliation)
- **Customs** (Import/export declarations)

### UBL 2.1 Document Types for OVDS

| Document Type | UBL 2.1 ID | OVDS Use |
|---------------|------------|----------|
| **Invoice** | `Invoice-2.1` | Standard VAT invoice (B2B, B2G) |
| **Credit Note** | `CreditNote-2.1` | Sales returns, discounts |
| **Debit Note** | `DebitNote-2.1` | Purchase returns, additional charges |
| **Self-Billed Invoice** | `SelfBilledInvoice-2.1` | ERCA customs declarations |
| **Waybill** | `DespatchAdvice-2.1` | E-Waybill for transport/logistics |
| **Application Response** | `ApplicationResponse-2.1` | MoR/ERCA acknowledgment |

### UBL 2.1 Invoice Structure (Ethiopia Localization)

```xml
<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2"
         xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2">
  
  <!-- Extensions for Ethiopia-specific requirements -->
  <ext:UBLExtensions>
    <ext:UBLExtension>
      <ext:ExtensionContent>
        <eth:EthiopiaExtensions xmlns:eth="urn:ethiopia:tax:ubl:extensions">
          <eth:IRN>IRN-20261130-A1B2C3D4</eth:IRN>
          <eth:QRCode>BASE64_QR_PAYLOAD</eth:QRCode>
          <eth:DigitalSignature>RSA_SIGNATURE</eth:DigitalSignature>
          <eth:FiscalDeviceID>FD-ADDIS-001</eth:FiscalDeviceID>
        </eth:EthiopiaExtensions>
      </ext:ExtensionContent>
    </ext:UBLExtension>
  </ext:UBLExtensions>

  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:ethiopia:tax:1.0</cbc:CustomizationID>
  <cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>
  
  <cbc:ID>INV-20261130-001</cbc:ID>
  <cbc:IssueDate>2026-11-30</cbc:IssueDate>
  <cbc:IssueTime>10:30:00</cbc:IssueTime>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>  <!-- 380 = Commercial Invoice -->
  <cbc:DocumentCurrencyCode>ETB</cbc:DocumentCurrencyCode>
  <cbc:TaxCurrencyCode>ETB</cbc:TaxCurrencyCode>
  
  <!-- Supplier (Seller) -->
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyIdentification>
        <cbc:ID schemeID="TIN">ET-12345678-9</cbc:ID>
      </cac:PartyIdentification>
      <cac:PartyIdentification>
        <cbc:ID schemeID="FAYDA">123456789012</cbc:ID>
      </cac:PartyIdentification>
      <cac:PartyName>
        <cbc:Name>Seller Company PLC</cbc:Name>
      </cac:PartyName>
      <cac:PostalAddress>
        <cbc:CityName>Addis Ababa</cbc:CityName>
        <cbc:CountryIdentificationCode>ET</cbc:CountryIdentificationCode>
      </cac:PostalAddress>
      <cac:PartyTaxScheme>
        <cbc:CompanyID>ET-12345678-9</cbc:CompanyID>
        <cac:TaxScheme>
          <cbc:ID>VAT</cbc:ID>
        </cac:TaxScheme>
      </cac:PartyTaxScheme>
    </cac:Party>
  </cac:AccountingSupplierParty>
  
  <!-- Customer (Buyer) -->
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PartyIdentification>
        <cbc:ID schemeID="TIN">ET-98765432-1</cbc:ID>
      </cac:PartyIdentification>
      <cac:PartyName>
        <cbc:Name>Buyer Company PLC</cbc:Name>
      </cac:PartyName>
    </cac:Party>
  </cac:AccountingCustomerParty>
  
  <!-- Tax Total -->
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="ETB">2250.00</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="ETB">12750.00</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="ETB">2250.00</cbc:TaxAmount>
      <cbc:Percent>15.00</cbc:Percent>
      <cac:TaxCategory>
        <cbc:ID>S</cbc:ID>  <!-- Standard Rate -->
        <cac:TaxScheme>
          <cbc:ID>VAT</cbc:ID>
        </cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  
  <!-- Legal Monetary Total -->
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="ETB">12750.00</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="ETB">12750.00</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="ETB">15000.00</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="ETB">15000.00</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
  
  <!-- Invoice Lines -->
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:InvoicedQuantity unitCode="EA">10</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="ETB">12750.00</cbc:LineExtensionAmount>
    <cac:Item>
      <cbc:Name>Laptop Computer</cbc:Name>
      <cac:ClassifiedTaxCategory>
        <cbc:ID>S</cbc:ID>
        <cbc:Percent>15.00</cbc:Percent>
        <cac:TaxScheme>
          <cbc:ID>VAT</cbc:ID>
        </cac:TaxScheme>
      </cac:ClassifiedTaxCategory>
    </cac:Item>
    <cac:Price>
      <cbc:PriceAmount currencyID="ETB">1275.00</cbc:PriceAmount>
    </cac:Price>
  </cac:InvoiceLine>
</Invoice>
```

---

## Cross-Standard Integration Rules

### 1. IFRS ↔ IPSAS Boundary
- **Private entities** (Taxpayer, Bank, Insurance) → **IFRS**
- **Government entities** (MoR, ERCA, Land, Justice) → **IPSAS**
- **Disaster Fund** → **IPSAS 23** (Restricted Fund) but consolidated in MoR **IPSAS 1** statements
- **NGOs** → **IFRS** if commercial; **IPSAS** if purely public benefit

### 2. Tax Engine → Reporting Standards
```typescript
// packages/tax-engine/src/reporting/StandardSelector.ts
export function selectReportingStandard(entity: UniversalEntity): ReportingStandard {
  switch (entity.entityType) {
    case EntityType.GOV_AGENCY:
      return 'IPSAS';
    case EntityType.BANK:
    case EntityType.BUSINESS:
    case EntityType.TAXPAYER:
      return entity.accountingStandard === AccountingStandard.IFRS_SME ? 'IFRS_SME' : 'IFRS';
    case EntityType.NGO:
      return entity.hasCommercialActivity ? 'IFRS' : 'IPSAS';
    default:
      return 'IFRS';
  }
}
```

### 3. UBL 2.1 ↔ IFRS/IPSAS Data Flow
- UBL Invoice → Tax Engine (VAT calculation) → Ledger (Journal Entry) → IFRS/IPSAS Financial Statements
- IRN links UBL document to Ledger entry to Audit Log (full traceability)

### 4. ISO 20022 ↔ Ledger Reconciliation
- Bank statement (`camt.053`) → Auto-reconciliation engine → Matched ledger entries → Audit trail

---

## Compliance Validation Checklist

When implementing any financial feature:

- [ ] Entity's `accountingStandard` field determines IFRS vs IPSAS vs IFRS_SME
- [ ] VAT invoices generate UBL 2.1 XML with Ethiopia extensions (IRN, QR, Digital Signature)
- [ ] Payment initiations use ISO 20022 `pain.001` with IRN as `EndToEndId`
- [ ] Bank reconciliations consume `camt.053` statements
- [ ] Audit trails follow ISA 230 (immutable, hashed chain)
- [ ] Disaster Fund uses IPSAS 23 restricted fund accounting
- [ ] Financial statements include all mandatory note disclosures
- [ ] Cross-standard mappings validated (AABE CoA → IFRS/IPSAS taxonomy)

---

## Related Skills

- `ovds-core-identifiers` — TIN/Fayda ID, IRN, Digital Signature foundations
- `ovds-tax-engine` — VAT/WHT/TOT calculation feeding into reporting
- `ovds-ledger` — Double-entry ledger engine for IFRS/IPSAS posting
- `ovds-aabe-validation` — AABE compliance checking for IFRS/IPSAS
- `ovds-nestjs-backend` — API endpoints for report generation
- `ovds-database-schema` — Prisma models for financial statements