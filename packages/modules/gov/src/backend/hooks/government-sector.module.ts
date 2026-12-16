import { SectorModuleApp, SectorId, SectorPluginOptions } from '@ovds/core';
import { SectorRuleRegistry } from '@ovds/core';
import { Module } from '@nestjs/common';
import { GovBudgetController } from '../controllers/gov-budget.controller';
import { GovEncumbranceController } from '../controllers/gov-encumbrance.controller';
import { GovVoucherController } from '../controllers/gov-voucher.controller';
import { GovReceiptController } from '../controllers/gov-receipt.controller';
import { GovReportController } from '../controllers/gov-report.controller';
import { GovBudgetService } from '../services/gov-budget.service';
import { GovEncumbranceService } from '../services/gov-encumbrance.service';
import { GovVoucherService } from '../services/gov-voucher.service';
import { GovReceiptService } from '../services/gov-receipt.service';
import { GovReportService } from '../services/gov-report.service';

@Module({
  controllers: [
    GovBudgetController,
    GovEncumbranceController,
    GovVoucherController,
    GovReceiptController,
    GovReportController,
  ],
  providers: [
    GovBudgetService,
    GovEncumbranceService,
    GovVoucherService,
    GovReceiptService,
    GovReportService,
  ],
  exports: [
    GovBudgetService,
    GovEncumbranceService,
    GovVoucherService,
    GovReceiptService,
    GovReportService,
  ],
})
export class GovernmentSectorModule extends SectorModuleApp {
  constructor() {
    super({
      name: 'sector-government',
      displayName: 'Government Agencies',
      description: 'IPSAS public-sector accounting with budget commitment control and restricted funds.',
      category: 'sector',
      icon: 'Building2',
      sector: 'government' as SectorId,
      primaryFramework: 'IPSAS',
      dependsOn: ['settings', 'compliance', 'ledger'],
      compliancePacks: ['ipsas', 'isa-audit', 'mor-vat-etax'],
      installType: 'app',
      chartOfAccountsSeed: [
        { code: '5100', name: 'Committed Expenditure', type: 'EXPENSE', systemCode: 'COMMITTED_EXPENSE', isSystem: true },
        { code: '9100', name: 'Budget Committed', type: 'LIABILITY', systemCode: 'BUDGET_COMMITTED', isSystem: true },
        { code: '5200', name: 'Restricted Fund Expense', type: 'EXPENSE', systemCode: 'RESTRICTED_FUND_EXPENSE', isSystem: true },
        { code: '9200', name: 'Restricted Fund Balance', type: 'LIABILITY', systemCode: 'RESTRICTED_FUND_BALANCE', isSystem: true },
      ],
      postingRules: [
        {
          on: 'COMMITMENT',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            return [
              { systemCode: 'COMMITTED_EXPENSE', debit: ctx.amount, credit: '0', description: 'Budget commitment reservation' },
              { systemCode: 'BUDGET_COMMITTED', debit: '0', credit: ctx.amount, description: 'Budget commitment reservation' },
            ];
          },
        },
        {
          on: 'EXPENDITURE',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            return [
              { systemCode: 'COMMITTED_EXPENSE', debit: '0', credit: ctx.amount, description: 'Commitment liquidation on expenditure' },
              { systemCode: 'BUDGET_COMMITTED', debit: ctx.amount, credit: '0', description: 'Commitment liquidation on expenditure' },
            ];
          },
        },
      ],
      statementMapping: [
        { section: 'expenditure', label: 'Committed expenditure', accountCodes: ['5100'] },
        { section: 'liabilities', label: 'Budget commitments', accountCodes: ['9100'] },
        { section: 'funds', label: 'Restricted fund balances', accountCodes: ['9200'] },
      ],
      validators: [
        {
          packId: 'ipsas-24',
          name: 'IPSAS 24 Budget vs Actual',
          validate: (ctx) => {
            const errors: string[] = [];
            // Validation logic would go here
            return errors;
          },
        },
      ],
    });
  }

  async register(): Promise<void> {
    SectorRuleRegistry.autoRegister(this);
    this.markRegistered();
  }

  async boot(): Promise<void> {
    this.markBooted();
  }
}

export function createGovernmentSectorModule(): GovernmentSectorModule {
  return new GovernmentSectorModule();
}