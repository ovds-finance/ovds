import { SectorModuleApp, SectorId } from '@ovds/core';
import { SectorRuleRegistry } from '@ovds/core';
import { Module } from '@nestjs/common';
import { DonorController } from '../controllers/donor.controller';
import { GrantAgreementController } from '../controllers/grant-agreement.controller';
import { GrantBudgetController } from '../controllers/grant-budget.controller';
import { DonorDisbursementController } from '../controllers/donor-disbursement.controller';
import { CostAllocationController } from '../controllers/cost-allocation.controller';
import { DonorService } from '../services/donor.service';
import { GrantAgreementService } from '../services/grant-agreement.service';
import { GrantBudgetService } from '../services/grant-budget.service';
import { DonorDisbursementService } from '../services/donor-disbursement.service';
import { CostAllocationService } from '../services/cost-allocation.service';

@Module({
  controllers: [
    DonorController,
    GrantAgreementController,
    GrantBudgetController,
    DonorDisbursementController,
    CostAllocationController,
  ],
  providers: [
    DonorService,
    GrantAgreementService,
    GrantBudgetService,
    DonorDisbursementService,
    CostAllocationService,
  ],
  exports: [
    DonorService,
    GrantAgreementService,
    GrantBudgetService,
    DonorDisbursementService,
    CostAllocationService,
  ],
})
export class NGOsectorModule extends SectorModuleApp {
  constructor() {
    super({
      name: 'sector-ngo',
      displayName: 'NGO / Non-Profit',
      description: 'Fund accounting with donor restrictions, grant tracking, and cost allocation.',
      category: 'sector',
      icon: 'Users',
      sector: 'ngo' as SectorId,
      primaryFramework: 'IPSAS',
      dependsOn: ['settings', 'projects', 'ledger'],
      compliancePacks: ['ipsas', 'isa-audit'],
      installType: 'app',
      chartOfAccountsSeed: [
        { code: '1100', name: 'Unrestricted Cash', type: 'ASSET', systemCode: 'UNRESTRICTED_CASH', isSystem: true },
        { code: '1110', name: 'Restricted Cash - Donor', type: 'ASSET', systemCode: 'RESTRICTED_CASH_DONOR', isSystem: true },
        { code: '1120', name: 'Grant Receivable', type: 'ASSET', systemCode: 'GRANT_RECEIVABLE', isSystem: true },
        { code: '2100', name: 'Deferred Revenue - Grants', type: 'LIABILITY', systemCode: 'DEFERRED_GRANT_REV', isSystem: true },
        { code: '3100', name: 'Unrestricted Net Assets', type: 'EQUITY', systemCode: 'UNRESTRICTED_NA', isSystem: true },
        { code: '3110', name: 'Temporarily Restricted Net Assets', type: 'EQUITY', systemCode: 'TEMP_RESTRICTED_NA', isSystem: true },
        { code: '3120', name: 'Permanently Restricted Net Assets', type: 'EQUITY', systemCode: 'PERM_RESTRICTED_NA', isSystem: true },
        { code: '4100', name: 'Grant Revenue - Unrestricted', type: 'INCOME', systemCode: 'GRANT_REV_UNRESTRICTED', isSystem: true },
        { code: '4110', name: 'Grant Revenue - Restricted', type: 'INCOME', systemCode: 'GRANT_REV_RESTRICTED', isSystem: true },
        { code: '4120', name: 'Donation Revenue - Unrestricted', type: 'INCOME', systemCode: 'DONATION_REV_UNRESTRICTED', isSystem: true },
        { code: '4130', name: 'Donation Revenue - Restricted', type: 'INCOME', systemCode: 'DONATION_REV_RESTRICTED', isSystem: true },
        { code: '5200', name: 'Program Expenses', type: 'EXPENSE', systemCode: 'PROGRAM_EXPENSES', isSystem: true },
        { code: '5300', name: 'Management & General', type: 'EXPENSE', systemCode: 'MGMT_GENERAL', isSystem: true },
        { code: '5400', name: 'Fundraising Expenses', type: 'EXPENSE', systemCode: 'FUNDRAISING_EXPENSES', isSystem: true },
      ],
      postingRules: [
        {
          on: 'GRANT_RECEIVED',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            const isRestricted = ctx.dimensions?.isRestricted === 'true';
            return [
              { systemCode: isRestricted ? 'RESTRICTED_CASH_DONOR' : 'UNRESTRICTED_CASH', debit: ctx.amount, credit: '0', description: 'Grant received' },
              { systemCode: isRestricted ? 'DEFERRED_GRANT_REV' : 'GRANT_REV_UNRESTRICTED', debit: '0', credit: ctx.amount, description: 'Grant received' },
            ];
          },
        },
        {
          on: 'GRANT_RECOGNIZED',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            return [
              { systemCode: 'DEFERRED_GRANT_REV', debit: ctx.amount, credit: '0', description: 'Grant revenue recognized' },
              { systemCode: 'GRANT_REV_RESTRICTED', debit: '0', credit: ctx.amount, description: 'Grant revenue recognized' },
            ];
          },
        },
        {
          on: 'DONATION_RECEIVED',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            const isRestricted = ctx.dimensions?.isRestricted === 'true';
            return [
              { systemCode: isRestricted ? 'RESTRICTED_CASH_DONOR' : 'UNRESTRICTED_CASH', debit: ctx.amount, credit: '0', description: 'Donation received' },
              { systemCode: isRestricted ? 'DONATION_REV_RESTRICTED' : 'DONATION_REV_UNRESTRICTED', debit: '0', credit: ctx.amount, description: 'Donation received' },
            ];
          },
        },
        {
          on: 'DISBURSEMENT',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            const category = ctx.dimensions?.category || 'MGMT';
            const accountCode = category === 'PROGRAM' ? 'PROGRAM_EXPENSES' : category === 'FUNDRAISING' ? 'FUNDRAISING_EXPENSES' : 'MGMT_GENERAL';
            return [
              { systemCode: accountCode, debit: ctx.amount, credit: '0', description: `Disbursement: ${category}` },
              { systemCode: 'UNRESTRICTED_CASH', debit: '0', credit: ctx.amount, description: `Disbursement: ${category}` },
            ];
          },
        },
        {
          on: 'COST_ALLOCATION',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            const programCode = ctx.dimensions?.programCode || 'DEFAULT';
            return [
              { systemCode: 'PROGRAM_EXPENSES', debit: ctx.amount, credit: '0', description: `Cost allocation: ${programCode}` },
              { systemCode: 'MGMT_GENERAL', debit: '0', credit: ctx.amount, description: `Cost allocation: ${programCode}` },
            ];
          },
        },
      ],
      statementMapping: [
        { section: 'assets', label: 'Cash - Unrestricted', accountCodes: ['1100'] },
        { section: 'assets', label: 'Cash - Donor Restricted', accountCodes: ['1110'] },
        { section: 'assets', label: 'Grant Receivable', accountCodes: ['1120'] },
        { section: 'liabilities', label: 'Deferred Grant Revenue', accountCodes: ['2100'] },
        { section: 'netAssets', label: 'Unrestricted', accountCodes: ['3100'] },
        { section: 'netAssets', label: 'Temporarily Restricted', accountCodes: ['3110'] },
        { section: 'netAssets', label: 'Permanently Restricted', accountCodes: ['3120'] },
        { section: 'revenue', label: 'Grant Revenue - Unrestricted', accountCodes: ['4100'] },
        { section: 'revenue', label: 'Grant Revenue - Restricted', accountCodes: ['4110'] },
        { section: 'revenue', label: 'Donations - Unrestricted', accountCodes: ['4120'] },
        { section: 'revenue', label: 'Donations - Restricted', accountCodes: ['4130'] },
        { section: 'expenses', label: 'Program Expenses', accountCodes: ['5200'] },
        { section: 'expenses', label: 'Management & General', accountCodes: ['5300'] },
        { section: 'expenses', label: 'Fundraising', accountCodes: ['5400'] },
      ],
      validators: [
        {
          packId: 'ngo-fund-accounting',
          name: 'NGO Fund Accounting Compliance',
          validate: (ctx) => {
            const errors: string[] = [];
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

export function createNGOSectorModule(): NGOsectorModule {
  return new NGOsectorModule();
}