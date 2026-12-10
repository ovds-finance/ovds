---
name: ovds-aabe-validation
description: AABE (Addis Ababa Stock Exchange) & External Auditor validation engine for OVDS - IFRS/IPSAS compliance checking, restricted disaster fund validation, auditor opinion generation, XBRL filing validation, capital market compliance. Use when implementing compliance validation for listed entities, audit automation, regulatory reporting, or capital market rule enforcement.
---

# OVDS AABE & External Auditor Validation Engine

You are implementing the **compliance validation engine** for the Addis Ababa Stock Exchange (AABE) and external auditors — enforcing IFRS/IPSAS compliance, restricted fund accounting (Disaster Fund), and automated audit procedures per ISA standards.

---

## AABE Compliance Framework

### Regulatory Scope
- **Listed Companies**: Full IFRS compliance mandatory
- **SMEs on Alternative Market**: IFRS for SMEs eligible
- **Government Entities**: IPSAS compliance (MoR, ERCA, etc.)
- **Banks/Financial Institutions**: IFRS 9, IFRS 17, Basel III
- **Insurance Companies**: IFRS 17 (Insurance Contracts)

### AABE Rule Categories

| Category | Standards | Validation Frequency |
|----------|-----------|---------------------|
| **Financial Statements** | IAS 1, IAS 7, IAS 8, IAS 10, IAS 24, IFRS 15, IFRS 16 | Quarterly / Annual |
| **Financial Instruments** | IFRS 9 (Classification, Impairment, Hedge Accounting) | Quarterly |
| **Revenue Recognition** | IFRS 15 (5-step model) | Quarterly |
| **Leases** | IFRS 16 | Annual |
| **Consolidation** | IFRS 10, IFRS 11, IFRS 12 | Annual |
| **Fair Value** | IFRS 13 | Quarterly |
| **Insurance** | IFRS 17 | Annual |
| **Public Sector** | IPSAS 1, 9, 17, 19, 23, 28-30 | Annual |
| **Disaster Fund** | IPSAS 23 (Restricted Fund) | Monthly / Quarterly |
| **Capital Adequacy** | Basel III / NBE Directives | Quarterly |

---

## Validation Engine Architecture

```
packages/compliance/
├── src/
│   ├── validators/
│   │   ├── IfrsValidator.ts
│   │   ├── IpsasValidator.ts
│   │   ├── AabeValidator.ts
│   │   ├── DisasterFundValidator.ts
│   │   └── XbrlValidator.ts
│   ├── rules/
│   │   ├── ifrs/
│   │   │   ├── IAS1_Presentation.ts
│   │   │   ├── IAS7_CashFlow.ts
│   │   │   ├── IAS8_AccountingPolicies.ts
│   │   │   ├── IAS10_EventsAfterReporting.ts
│   │   │   ├── IAS16_PropertyPlantEquipment.ts
│   │   │   ├── IAS24_RelatedPartyDisclosures.ts
│   │   │   ├── IAS36_ImpairmentOfAssets.ts
│   │   │   ├── IAS37_ProvisionsContingentLiabilities.ts
│   │   │   ├── IFRS9_FinancialInstruments.ts
│   │   │   ├── IFRS15_RevenueFromContracts.ts
│   │   │   ├── IFRS16_Leases.ts
│   │   │   └── IFRS17_InsuranceContracts.ts
│   │   ├── ipsas/
│   │   │   ├── IPSAS1_Presentation.ts
│   │   │   ├── IPSAS9_RevenueFromExchange.ts
│   │   │   ├── IPSAS17_PropertyPlantEquipment.ts
│   │   │   ├── IPSAS19_Provisions.ts
│   │   │   ├── IPSAS23_NonExchangeRevenue.ts
│   │   │   └── IPSAS28_30_FinancialInstruments.ts
│   │   └── disaster-fund/
│   │       ├── IPSAS23_RestrictedFund.ts
│   │       └── TaxDeductibility.ts
│   ├── engine/
│   │   ├── ValidationEngine.ts
│   │   ├── RuleRegistry.ts
│   │   ├── ResultAggregator.ts
│   │   └── ReportGenerator.ts
│   └── audit/
│       ├── AuditProcedureEngine.ts
│       ├── SubstantiveTesting.ts
│       ├── AnalyticalProcedures.ts
│       └── AuditOpinionGenerator.ts
```

---

## Core Validation Engine

```typescript
// packages/compliance/src/engine/ValidationEngine.ts
@Injectable()
export class ValidationEngine {
  constructor(
    private ruleRegistry: RuleRegistry,
    private resultAggregator: ResultAggregator,
    private reportGenerator: ReportGenerator,
    private prisma: PrismaService
  ) {}

  async validateFinancialStatements(
    request: ValidationRequest
  ): Promise<ValidationResult> {
    const { entityId, period, framework, statements } = request;

    // 1. Get applicable rules
    const rules = await this.ruleRegistry.getRules(framework, entityId);
    
    // 2. Run all rules in parallel
    const ruleResults = await Promise.all(
      rules.map(rule => this.executeRule(rule, statements, entityId, period))
    );

    // 3. Aggregate results
    const aggregated = this.resultAggregator.aggregate(ruleResults);
    
    // 4. Generate report
    const report = await this.reportGenerator.generate({
      entityId,
      period,
      framework,
      ruleResults,
      aggregated,
      statements
    });

    // 5. Persist validation result
    await this.persistValidation({
      entityId,
      period,
      framework,
      result: aggregated,
      reportId: report.id
    });

    return {
      validationId: report.id,
      framework,
      period,
      overallStatus: aggregated.overallStatus,
      passedRules: aggregated.passedCount,
      failedRules: aggregated.failedCount,
      warningRules: aggregated.warningCount,
      criticalFindings: aggregated.criticalFindings,
      report
    };
  }

  private async executeRule(
    rule: ValidationRule,
    statements: FinancialStatements,
    entityId: string,
    period: Period
  ): Promise<RuleResult> {
    const startTime = Date.now();
    
    try {
      const context = await this.buildRuleContext(rule, statements, entityId, period);
      const result = await rule.validate(context);
      
      return {
        ruleId: rule.id,
        ruleCode: rule.code,
        ruleName: rule.name,
        severity: rule.severity,
        status: result.passed ? 'PASSED' : 'FAILED',
        message: result.message,
        details: result.details,
        references: result.references,
        executionTimeMs: Date.now() - startTime
      };
    } catch (error) {
      return {
        ruleId: rule.id,
        ruleCode: rule.code,
        ruleName: rule.name,
        severity: rule.severity,
        status: 'ERROR',
        message: `Rule execution failed: ${error.message}`,
        executionTimeMs: Date.now() - startTime
      };
    }
  }
}
```

---

## IFRS Validation Rules

### IAS 1 - Presentation of Financial Statements

```typescript
// packages/compliance/src/rules/ifrs/IAS1_Presentation.ts
export class IAS1PresentationRule implements ValidationRule {
  id = 'IFRS-IAS1-PRES-001';
  code = 'IAS1_PRES_001';
  name = 'Complete Set of Financial Statements';
  severity = RuleSeverity.CRITICAL;
  framework = 'IFRS';

  async validate(context: RuleContext): Promise<RuleCheckResult> {
    const { statements } = context;
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check all required statements present
    const requiredStatements = [
      'statementOfFinancialPosition',
      'statementOfProfitOrLoss',
      'statementOfComprehensiveIncome',
      'statementOfChangesInEquity',
      'statementOfCashFlows',
      'notes'
    ];

    for (const stmt of requiredStatements) {
      if (!statements[stmt]) {
        errors.push(`Missing required statement: ${stmt}`);
      }
    }

    // Check comparative information (IAS 1.38)
    if (statements.statementOfFinancialPosition) {
      const sfp = statements.statementOfFinancialPosition;
      if (!sfp.priorPeriod) {
        warnings.push('Prior period comparative information missing for Statement of Financial Position');
      }
    }

    // Check going concern disclosure (IAS 1.25)
    if (statements.notes) {
      const goingConcern = statements.notes.find(n => n.category === 'GOING_CONCERN');
      if (!goingConcern) {
        warnings.push('Going concern assessment disclosure not found');
      }
    }

    // Check materiality disclosure (IAS 1.31)
    if (statements.notes) {
      const materiality = statements.notes.find(n => n.category === 'MATERIALITY');
      if (!materiality) {
        warnings.push('Materiality policy disclosure not found');
      }
    }

    return {
      passed: errors.length === 0,
      message: errors.length > 0 
        ? `IAS 1 violations: ${errors.join('; ')}`
        : 'IAS 1 presentation requirements satisfied',
      details: { errors, warnings },
      references: ['IAS 1.10', 'IAS 1.38', 'IAS 1.25', 'IAS 1.31']
    };
  }
}
```

### IFRS 9 - Financial Instruments (ECL Model)

```typescript
// packages/compliance/src/rules/ifrs/IFRS9_FinancialInstruments.ts
export class IFRS9FinancialInstrumentsRule implements ValidationRule {
  id = 'IFRS-IFRS9-ECL-001';
  code = 'IFRS9_ECL_001';
  name = 'Expected Credit Loss Model Implementation';
  severity = RuleSeverity.CRITICAL;
  framework = 'IFRS';

  async validate(context: RuleContext): Promise<RuleCheckResult> {
    const { statements, entityId } = context;
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check ECL disclosure (IFRS 7.35F-35N)
    const eclNote = statements.notes?.find(n => n.category === 'ECL_MODEL');
    if (!eclNote) {
      errors.push('ECL model disclosure missing (IFRS 7.35F)');
    } else {
      // Validate ECL components
      const { stage1, stage2, stage3, macroeconomic } = eclNote.data || {};
      
      if (!stage1 || !stage2 || !stage3) {
        errors.push('Three-stage ECL model not fully disclosed');
      }

      if (!macroeconomic) {
        warnings.push('Forward-looking macroeconomic factors not disclosed');
      }

      // Check probability-weighted scenarios
      if (!eclNote.data?.scenarios || eclNote.data.scenarios.length < 2) {
        warnings.push('Multiple probability-weighted scenarios not disclosed');
      }
    }

    // Check classification disclosure (IFRS 7.8)
    const classificationNote = statements.notes?.find(n => n.category === 'FINANCIAL_INSTRUMENT_CLASSIFICATION');
    if (!classificationNote) {
      errors.push('Financial instrument classification disclosure missing (IFRS 7.8)');
    }

    // Check hedge accounting (if applicable)
    const hedgeNote = statements.notes?.find(n => n.category === 'HEDGE_ACCOUNTING');
    if (hedgeNote && hedgeNote.data?.hasHedging) {
      if (!hedgeNote.data?.hedgeEffectiveness) {
        warnings.push('Hedge effectiveness assessment not disclosed');
      }
    }

    // Validate against actual ledger data
    const ledgerInstruments = await this.getLedgerFinancialInstruments(entityId);
    const disclosedInstruments = eclNote?.data?.instruments || [];
    
    for (const ledgerInst of ledgerInstruments) {
      const disclosed = disclosedInstruments.find(d => d.id === ledgerInst.id);
      if (!disclosed) {
        warnings.push(`Financial instrument ${ledgerInst.id} in ledger but not in ECL disclosure`);
      }
    }

    return {
      passed: errors.length === 0,
      message: errors.length > 0
        ? `IFRS 9 violations: ${errors.join('; ')}`
        : 'IFRS 9 financial instruments requirements satisfied',
      details: { errors, warnings },
      references: ['IFRS 9.5.5', 'IFRS 7.35F', 'IFRS 7.8', 'IFRS 9.6']
    };
  }
}
```

### IFRS 15 - Revenue Recognition

```typescript
// packages/compliance/src/rules/ifrs/IFRS15_RevenueFromContracts.ts
export class IFRS15RevenueRule implements ValidationRule {
  id = 'IFRS-IFRS15-REV-001';
  code = 'IFRS15_REV_001';
  name = 'Five-Step Revenue Recognition Model';
  severity = RuleSeverity.CRITICAL;
  framework = 'IFRS';

  async validate(context: RuleContext): Promise<RuleCheckResult> {
    const { statements, entityId } = context;
    const errors: string[] = [];
    const warnings: string[] = [];

    const revenueNote = statements.notes?.find(n => n.category === 'REVENUE_RECOGNITION');
    if (!revenueNote) {
      errors.push('Revenue recognition policy disclosure missing (IFRS 15.113)');
      return { passed: false, message: errors.join('; '), details: { errors }, references: ['IFRS 15.113'] };
    }

    // Step 1: Identify contracts
    if (!revenueNote.data?.contractIdentification) {
      warnings.push('Contract identification criteria not disclosed');
    }

    // Step 2: Identify performance obligations
    if (!revenueNote.data?.performanceObligations || revenueNote.data.performanceObligations.length === 0) {
      errors.push('Performance obligations not disclosed (IFRS 15.22)');
    }

    // Step 3: Determine transaction price
    if (!revenueNote.data?.transactionPriceDetermination) {
      warnings.push('Transaction price determination method not disclosed');
    }

    // Step 4: Allocate transaction price
    if (!revenueNote.data?.allocationMethod) {
      warnings.push('Allocation of transaction price to performance obligations not disclosed');
    }

    // Step 5: Recognize revenue when/as performance obligations satisfied
    if (!revenueNote.data?.recognitionCriteria) {
      errors.push('Revenue recognition criteria not disclosed (IFRS 15.31)');
    }

    // Check disaggregation disclosure (IFRS 15.114)
    if (!revenueNote.data?.disaggregation || revenueNote.data.disaggregation.length === 0) {
      errors.push('Revenue disaggregation disclosure missing (IFRS 15.114)');
    }

    // Check contract balances (IFRS 15.116)
    if (!revenueNote.data?.contractAssets && !revenueNote.data?.contractLiabilities) {
      warnings.push('Contract assets and liabilities not disclosed (IFRS 15.116)');
    }

    return {
      passed: errors.length === 0,
      message: errors.length > 0
        ? `IFRS 15 violations: ${errors.join('; ')}`
        : 'IFRS 15 revenue recognition requirements satisfied',
      details: { errors, warnings },
      references: ['IFRS 15.22', 'IFRS 15.31', 'IFRS 15.113', 'IFRS 15.114', 'IFRS 15.116']
    };
  }
}
```

---

## IPSAS Validation Rules

### IPSAS 23 - Revenue from Non-Exchange Transactions (Disaster Fund)

```typescript
// packages/compliance/src/rules/disaster-fund/IPSAS23_RestrictedFund.ts
export class IPSAS23DisasterFundRule implements ValidationRule {
  id = 'IPSAS-IPSAS23-DISASTER-001';
  code = 'IPSAS23_DISASTER_001';
  name = 'Disaster Fund - Restricted Fund Accounting';
  severity = RuleSeverity.CRITICAL;
  framework = 'IPSAS';

  async validate(context: RuleContext): Promise<RuleCheckResult> {
    const { entityId, period } = context;
    const errors: string[] = [];
    const warnings: string[] = [];

    // 1. Check fund exists and is restricted
    const fund = await this.prisma.disasterFundAccount.findUnique({
      where: { companyId: entityId }
    });

    if (!fund) {
      errors.push('Disaster Fund restricted account not found');
      return { passed: false, message: errors.join('; '), details: { errors }, references: ['IPSAS 23.12'] };
    }

    if (fund.fundType !== 'RESTRICTED_DISASTER') {
      errors.push('Disaster Fund not classified as restricted fund');
    }

    // 2. Check donations recognized as non-exchange revenue
    const donations = await this.prisma.disasterDonation.findMany({
      where: {
        fundAccountId: fund.id,
        confirmedAt: { gte: period.start, lte: period.end },
        status: 'RECEIPT_ISSUED'
      }
    });

    for (const donation of donations) {
      // Verify revenue recognition at fair value (cash = face value)
      if (donation.paymentChannel !== 'CASH' && !donation.fairValueVerified) {
        warnings.push(`Donation ${donation.donationId}: fair value verification needed for non-cash donation`);
      }

      // Verify tax-deductible receipt issued
      if (!donation.receiptIssued) {
        errors.push(`Donation ${donation.donationId}: tax-deductible receipt not issued`);
      }
    }

    // 3. Check disbursements recognized as expenses
    const disbursements = await this.prisma.disasterDisbursement.findMany({
      where: {
        fundAccountId: fund.id,
        approvedAt: { gte: period.start, lte: period.end },
        status: 'PAID'
      }
    });

    for (const disb of disbursements) {
      if (!disb.purpose || disb.purpose.length < 20) {
        warnings.push(`Disbursement ${disb.disbursementId}: purpose description insufficient`);
      }
    }

    // 4. Check fund balance reconciliation
    const openingBalance = await this.getFundBalanceAt(fund.id, period.start);
    const totalDonations = donations.reduce((sum, d) => sum + Number(d.amount), 0);
    const totalDisbursements = disbursements.reduce((sum, d) => sum + Number(d.amount), 0);
    const expectedClosing = openingBalance + totalDonations - totalDisbursements;
    const actualClosing = await this.getFundBalanceAt(fund.id, period.end);

    if (Math.abs(Number(expectedClosing) - Number(actualClosing)) > 0.01) {
      errors.push(`Fund balance reconciliation failed: expected ${expectedClosing}, actual ${actualClosing}`);
    }

    // 5. Check transparency reporting
    const transparencyReport = await this.prisma.transparencyReport.findFirst({
      where: {
        fundAccountId: fund.id,
        periodStart: period.start,
        periodEnd: period.end
      }
    });

    if (!transparencyReport) {
      errors.push('Quarterly transparency report not generated');
    } else if (!transparencyReport.publishedAt) {
      warnings.push('Transparency report generated but not published');
    }

    return {
      passed: errors.length === 0,
      message: errors.length > 0
        ? `IPSAS 23 violations: ${errors.join('; ')}`
        : 'IPSAS 23 Disaster Fund restricted fund accounting satisfied',
      details: { errors, warnings },
      references: ['IPSAS 23.12', 'IPSAS 23.15', 'IPSAS 23.30', 'IPSAS 1.45']
    };
  }
}
```

---

## AABE Capital Market Validation

```typescript
// packages/compliance/src/validators/AabeValidator.ts
@Injectable()
export class AabeValidator {
  constructor(
    private validationEngine: ValidationEngine,
    private prisma: PrismaService,
    private xbrlValidator: XbrlValidator
  ) {}

  async validateListedEntityCompliance(
    entityTin: string,
    period: Period
  ): Promise<AabeComplianceResult> {
    const entity = await this.prisma.universalEntity.findUnique({
      where: { tin: entityTin }
    });

    if (!entity) {
      throw new NotFoundException(`Entity not found: ${entityTin}`);
    }

    // 1. Get latest financial statements
    const statements = await this.getFinancialStatements(entity.id, period);

    // 2. Run IFRS validation
    const ifrsResult = await this.validationEngine.validateFinancialStatements({
      entityId: entity.id,
      period,
      framework: 'IFRS',
      statements
    });

    // 3. Run XBRL validation (ECMA filing requirement)
    const xbrlResult = await this.validateXbrlFiling(entity.id, period);

    // 4. Check specific AABE rules
    const aabeRules = await this.checkAabeSpecificRules(entity, statements, period);

    // 5. Check corporate governance
    const governance = await this.checkCorporateGovernance(entity);

    // 6. Check continuous disclosure
    const disclosure = await this.checkContinuousDisclosure(entity, period);

    // 7. Aggregate
    const overallCompliant = 
      ifrsResult.overallStatus === 'COMPLIANT' &&
      xbrlResult.valid &&
      aabeRules.compliant &&
      governance.compliant &&
      disclosure.compliant;

    return {
      entityTin,
      period,
      overallCompliant,
      ifrsValidation: ifrsResult,
      xbrlValidation: xbrlResult,
      aabeRules,
      governance,
      disclosure,
      findings: this.aggregateFindings(
        ifrsResult, xbrlResult, aabeRules, governance, disclosure
      ),
      validatedAt: new Date()
    };
  }

  private async checkAabeSpecificRules(
    entity: UniversalEntity,
    statements: FinancialStatements,
    period: Period
  ): Promise<AabeRuleResult> {
    const findings: AabeFinding[] = [];

    // AABE Rule: Minimum public float (25%)
    const publicFloat = await this.calculatePublicFloat(entity.id);
    if (publicFloat < 25) {
      findings.push({
        code: 'AABE-FLOAT-001',
        severity: 'CRITICAL',
        message: `Public float ${publicFloat}% below minimum 25%`,
        regulation: 'AABE Listing Rules 4.2'
      });
    }

    // AABE Rule: Financial statements within 3 months
    const filingDelay = this.calculateFilingDelay(entity.id, period);
    if (filingDelay > 90) {
      findings.push({
        code: 'AABE-FILING-001',
        severity: 'HIGH',
        message: `Financial statements filed ${filingDelay} days after period end (max 90)`,
        regulation: 'AABE Listing Rules 5.1'
      });
    }

    // AABE Rule: Audit opinion unqualified
    const auditOpinion = statements.auditOpinion;
    if (auditOpinion && auditOpinion !== 'UNQUALIFIED') {
      findings.push({
        code: 'AABE-AUDIT-001',
        severity: 'CRITICAL',
        message: `Audit opinion is ${auditOpinion}, unqualified required`,
        regulation: 'AABE Listing Rules 6.3'
      });
    }

    // AABE Rule: Related party transactions disclosed
    const rptDisclosed = await this.checkRelatedPartyTransactions(entity.id, period);
    if (!rptDisclosed) {
      findings.push({
        code: 'AABE-RPT-001',
        severity: 'HIGH',
        message: 'Material related party transactions not adequately disclosed',
        regulation: 'AABE Listing Rules 7.1'
      });
    }

    return {
      compliant: findings.filter(f => f.severity === 'CRITICAL').length === 0,
      findings
    };
  }
}
```

---

## External Auditor Validation Engine

### Audit Procedure Automation

```typescript
// packages/compliance/src/audit/AuditProcedureEngine.ts
@Injectable()
export class AuditProcedureEngine {
  constructor(
    private prisma: PrismaService,
    private ledger: LedgerEngineService,
    private taxEngine: TaxEngineService,
    private eventBus: EventBus
  ) {}

  async generateAuditEvidencePackage(
    engagement: AuditEngagement
  ): Promise<AuditEvidencePackage> {
    const { entityId, period, auditorId, framework } = engagement;

    // 1. Immutable audit trail (ISA 230)
    const auditTrail = await this.getAuditTrail(entityId, period);

    // 2. Substantive testing - VAT Invoices (ISA 330)
    const vatInvoiceTests = await this.testVatInvoices(entityId, period);

    // 3. Bank reconciliations (ISA 505)
    const bankRecTests = await this.testBankReconciliations(entityId, period);

    // 4. Tax filing completeness (ISA 501)
    const taxFilingTests = await this.testTaxFilings(entityId, period);

    // 5. Disaster fund compliance (IPSAS 23)
    const disasterFundTests = await this.testDisasterFund(entityId, period);

    // 6. Journal entry testing (ISA 240 - Fraud)
    const journalTests = await this.testJournalEntries(entityId, period);

    // 7. Digital evidence verification
    const digitalEvidence = await this.verifyDigitalEvidence(entityId, period);

    // 8. Generate opinion
    const opinion = this.generateAuditOpinion({
      vatInvoiceTests,
      bankRecTests,
      taxFilingTests,
      disasterFundTests,
      journalTests,
      digitalEvidence
    });

    const package_: AuditEvidencePackage = {
      engagement: {
        entityTin: (await this.prisma.universalEntity.findUnique({ where: { id: entityId } }))?.tin,
        entityName: (await this.prisma.universalEntity.findUnique({ where: { id: entityId } }))?.legalName,
        period,
        framework,
        auditorTin: (await this.prisma.universalEntity.findUnique({ where: { id: auditorId } }))?.tin
      },
      auditTrail,
      substantiveTests: {
        vatInvoices: vatInvoiceTests,
        bankReconciliations: bankRecTests,
        taxFilings: taxFilingTests,
        disasterFund: disasterFundTests
      },
      digitalEvidence,
      opinion,
      keyAuditMatters: this.identifyKeyAuditMatters({
        vatInvoiceTests,
        bankRecTests,
        taxFilingTests,
        disasterFundTests,
        journalTests
      }),
      auditorSignature: await this.signAuditReport(opinion),
      reportDate: new Date()
    };

    // Publish audit completed event
    await this.eventBus.publish({
      type: 'Audit.Completed',
      payload: {
        auditId: package_.engagement.entityTin + '-' + period.year,
        entityTin: package_.engagement.entityTin,
        opinion: package_.opinion
      }
    });

    return package_;
  }

  private async testVatInvoices(
    entityId: string,
    period: Period
  ): Promise<VATInvoiceTest[]> {
    const invoices = await this.prisma.fiscalTransaction.findMany({
      where: {
        sellerId: entityId,
        transactionType: 'SALES_INVOICE',
        createdAt: { gte: period.start, lte: period.end }
      },
      include: { items: true }
    });

    return invoices.map(invoice => ({
      irn: invoice.irn,
      invoiceDate: invoice.createdAt,
      buyerTin: invoice.buyerTin,
      totalAmount: Number(invoice.totalAmount),
      vatAmount: Number(invoice.vatAmount),
      tests: {
        irnValid: await this.validateIrnFormat(invoice.irn),
        qrCodeValid: await this.validateQrCode(invoice.irn),
        digitalSignatureValid: await this.validateDigitalSignature(invoice),
        ublXmlValid: await this.validateUblXml(invoice.ublXml),
        vatCalculationCorrect: await this.verifyVatCalculation(invoice),
        buyerExists: !!invoice.buyerTin,
        sequenceIntact: await this.checkSequenceIntegrity(invoice)
      },
      exceptions: this.identifyInvoiceExceptions(invoice)
    }));
  }

  private async testDisasterFund(
    entityId: string,
    period: Period
  ): Promise<DisasterFundTest[]> {
    const fund = await this.prisma.disasterFundAccount.findUnique({
      where: { companyId: entityId }
    });

    if (!fund) {
      return [{
        test: 'FUND_EXISTENCE',
        passed: false,
        message: 'Disaster Fund account not found',
        severity: 'CRITICAL'
      }];
    }

    const donations = await this.prisma.disasterDonation.findMany({
      where: {
        fundAccountId: fund.id,
        confirmedAt: { gte: period.start, lte: period.end }
      }
    });

    const disbursements = await this.prisma.disasterDisbursement.findMany({
      where: {
        fundAccountId: fund.id,
        approvedAt: { gte: period.start, lte: period.end }
      }
    });

    const tests: DisasterFundTest[] = [
      {
        test: 'DONATION_REVENUE_RECOGNITION',
        passed: donations.every(d => d.status === 'RECEIPT_ISSUED'),
        message: 'All donations recognized as non-exchange revenue per IPSAS 23',
        severity: 'HIGH',
        details: { totalDonations: donations.length, recognized: donations.filter(d => d.status === 'RECEIPT_ISSUED').length }
      },
      {
        test: 'TAX_DEDUCTIBLE_RECEIPTS',
        passed: donations.every(d => d.receiptIssued && d.receiptIrn),
        message: 'All donations have tax-deductible receipts with IRN',
        severity: 'HIGH',
        details: { totalDonations: donations.length, receipted: donations.filter(d => d.receiptIssued).length }
      },
      {
        test: 'FUND_BALANCE_RECONCILIATION',
        passed: await this.verifyFundReconciliation(fund.id, period),
        message: 'Fund balance reconciled to general ledger',
        severity: 'CRITICAL'
      },
      {
        test: 'DISBURSEMENT_AUTHORIZATION',
        passed: disbursements.every(d => d.approvedBy && d.approvedAt),
        message: 'All disbursements properly authorized',
        severity: 'HIGH',
        details: { totalDisbursements: disbursements.length, authorized: disbursements.filter(d => d.approvedBy).length }
      },
      {
        test: 'RESTRICTED_FUND_PRESENTATION',
        passed: fund.fundType === 'RESTRICTED_DISASTER',
        message: 'Fund correctly presented as restricted fund in financial statements',
        severity: 'CRITICAL'
      },
      {
        test: 'TRANSPARENCY_REPORTING',
        passed: await this.checkTransparencyReport(fund.id, period),
        message: 'Quarterly transparency report published',
        severity: 'MEDIUM'
      }
    ];

    return tests;
  }

  private generateAuditOpinion(testResults: AuditTestResults): AuditOpinion {
    const criticalFailures = this.getCriticalFailures(testResults);
    const highFailures = this.getHighFailures(testResults);

    if (criticalFailures.length > 0) {
      return 'ADVERSE';
    }

    if (highFailures.length > 0) {
      return 'QUALIFIED';
    }

    // Check for material uncertainty (going concern)
    if (this.hasGoingConcernUncertainty(testResults)) {
      return 'QUALIFIED'; // With emphasis of matter
    }

    return 'UNQUALIFIED';
  }
}
```

---

## XBRL Validation for ECMA Filing

```typescript
// packages/compliance/src/validators/XbrlValidator.ts
@Injectable()
export class XbrlValidator {
  private xbrlProcessor: XbrlProcessor;

  constructor() {
    this.xbrlProcessor = new XbrlProcessor({
      taxonomyPath: config.xbrlTaxonomyPath,
      cacheDir: config.xbrlCacheDir
    });
  }

  async validateXbrlFiling(
    entityId: string,
    period: Period
  ): Promise<XbrlValidationResult> {
    const statements = await this.getFinancialStatements(entityId, period);
    const taxonomy = await this.getApplicableTaxonomy(entityId); // IFRS or IFRS-SME

    // Convert to XBRL
    const xbrlInstance = await this.convertToXbrl(statements, taxonomy);

    // Validate
    const validation = await this.xbrlProcessor.validate(xbrlInstance, taxonomy);

    // Check specific ECMA requirements
    const ecmaChecks = await this.checkEcmaRequirements(xbrlInstance, entityId, period);

    return {
      valid: validation.valid && ecmaChecks.every(c => c.passed),
      errors: [...validation.errors, ...ecmaChecks.filter(c => !c.passed).map(c => c.message)],
      warnings: [...validation.warnings, ...ecmaChecks.filter(c => c.passed && c.warning).map(c => c.message)],
      xbrlInstance: xbrlInstance.toString(),
      taxonomy,
      checks: ecmaChecks
    };
  }

  private async checkEcmaRequirements(
    xbrlInstance: XbrlInstance,
    entityId: string,
    period: Period
  ): Promise<XbrlCheck[]> {
    const checks: XbrlCheck[] = [];

    // ECMA: Context entity identifier must match TIN
    const contexts = xbrlInstance.getContexts();
    const entityContext = contexts.find(c => c.entity.identifier === 'TIN');
    if (!entityContext) {
      checks.push({
        code: 'ECMA-XBRL-001',
        passed: false,
        message: 'XBRL context missing TIN entity identifier',
        severity: 'ERROR'
      });
    } else if (entityContext.entity.identifierValue !== (await this.getEntityTin(entityId))) {
      checks.push({
        code: 'ECMA-XBRL-002',
        passed: false,
        message: 'XBRL context TIN does not match entity TIN',
        severity: 'ERROR'
      });
    }

    // ECMA: Period type must match reporting period
    const periodContext = contexts.find(c => c.period?.instant || c.period?.start);
    if (!periodContext) {
      checks.push({
        code: 'ECMA-XBRL-003',
        passed: false,
        message: 'XBRL missing reporting period context',
        severity: 'ERROR'
      });
    }

    // ECMA: All required line items present per IFRS taxonomy
    const requiredItems = this.getRequiredIfrsLineItems();
    for (const item of requiredItems) {
      const fact = xbrlInstance.getFact(item.concept);
      if (!fact) {
        checks.push({
          code: `ECMA-XBRL-${item.code}`,
          passed: item.mandatory ? false : true,
          message: `Required IFRS line item missing: ${item.label}`,
          severity: item.mandatory ? 'ERROR' : 'WARNING'
        });
      }
    }

    return checks;
  }
}
```

---

## API Endpoints for Validation

```yaml
/api/v1/compliance/ifrs/validate:
  post:
    summary: Validate IFRS financial statements
    requestBody:
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/IfrsValidationRequest'
    responses:
      '200':
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/IfrsValidationResponse'

/api/v1/compliance/ipsas/validate:
  post:
    summary: Validate IPSAS financial statements
    requestBody:
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/IpsasValidationRequest'

/api/v1/compliance/aabe/validate:
  post:
    summary: AABE compliance check for listed entity
    requestBody:
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/AabeValidationRequest'

/api/v1/compliance/audit/evidence-package:
  post:
    summary: Generate audit evidence package
    requestBody:
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/AuditEngagementRequest'

/api/v1/compliance/xbrl/validate:
  post:
    summary: Validate XBRL instance for ECMA filing
    requestBody:
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/XbrlValidationRequest'
```

---

## Related Skills

- `ovds-reporting-standards` — IFRS/IPSAS rule definitions
- `ovds-nestjs-backend` — Controller and service implementation
- `ovds-database-schema` — Financial statement and audit log models
- `ovds-disaster-fund` — IPSAS 23 restricted fund validation
- `ovds-external-integrations` — ECMA XBRL filing integration
- `ovds-api-spec` — Validation API contracts
- `ovds-test-suite` — Compliance testing patterns