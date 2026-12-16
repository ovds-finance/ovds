import { SectorModuleApp, SectorId } from '@ovds/core';
import { SectorRuleRegistry } from '@ovds/core';
import { Module } from '@nestjs/common';

@Module({})
export class BankingSectorModule extends SectorModuleApp {
  constructor() {
    super({
      name: 'sector-banking',
      displayName: 'Banking & Financial Institutions',
      description: 'IFRS 9 instruments, ECL provisioning, and ISO 20022 payments on the shared kernel.',
      category: 'sector',
      icon: 'Landmark',
      sector: 'bank' as SectorId,
      primaryFramework: 'IFRS',
      dependsOn: ['accounting', 'settings', 'compliance'],
      compliancePacks: ['ifrs-full', 'iso20022-payments', 'mor-vat-etax'],
      installType: 'app',
      chartOfAccountsSeed: [
        { code: '1010', name: 'Cash', type: 'ASSET', systemCode: 'CASH', isSystem: true },
        { code: '1150', name: 'ECL Allowance', type: 'ASSET', systemCode: 'ECL_ALLOWANCE', isSystem: true },
        { code: '1160', name: 'Loans and Advances', type: 'ASSET', systemCode: 'LOANS_ADVANCES', isSystem: true },
        { code: '1170', name: 'Investment Securities', type: 'ASSET', systemCode: 'INVESTMENT_SECURITIES', isSystem: true },
        { code: '6200', name: 'Impairment Expense (IFRS 9)', type: 'EXPENSE', systemCode: 'IMPAIRMENT_EXPENSE', isSystem: true },
        { code: '4400', name: 'Interest Income', type: 'INCOME', systemCode: 'INTEREST_INCOME', isSystem: true },
        { code: '4410', name: 'Fee and Commission Income', type: 'INCOME', systemCode: 'FEE_COMMISSION_INCOME', isSystem: true },
      ],
      postingRules: [
        {
          on: 'ECL_PROVISION',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            return [
              { systemCode: 'IMPAIRMENT_EXPENSE', debit: ctx.amount, credit: '0', description: 'IFRS 9 ECL provision' },
              { systemCode: 'ECL_ALLOWANCE', debit: '0', credit: ctx.amount, description: 'IFRS 9 ECL provision' },
            ];
          },
        },
        {
          on: 'LOAN_DISBURSEMENT',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            return [
              { systemCode: 'LOANS_ADVANCES', debit: ctx.amount, credit: '0', description: 'Loan disbursed' },
              { systemCode: 'CASH', debit: '0', credit: ctx.amount, description: 'Loan disbursed' },
            ];
          },
        },
        {
          on: 'LOAN_REPAYMENT',
          lines: (ctx) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            const principal = ctx.dimensions?.principal || '0';
            const interest = ctx.dimensions?.interest || '0';
            return [
              { systemCode: 'CASH', debit: ctx.amount, credit: '0', description: 'Loan repayment received' },
              { systemCode: 'LOANS_ADVANCES', debit: '0', credit: principal, description: 'Principal repayment' },
              { systemCode: 'INTEREST_INCOME', debit: '0', credit: interest, description: 'Interest income' },
            ];
          },
        },
      ],
      statementMapping: [
        { section: 'assets', label: 'Loans and advances (net of ECL)', accountCodes: ['1160', '1150'] },
        { section: 'assets', label: 'Investment securities', accountCodes: ['1170'] },
        { section: 'revenue', label: 'Interest income', accountCodes: ['4400'] },
        { section: 'revenue', label: 'Fee and commission income', accountCodes: ['4410'] },
        { section: 'expenses', label: 'Impairment expense', accountCodes: ['6200'] },
      ],
      validators: [
        {
          packId: 'ifrs-9',
          name: 'IFRS 9 Financial Instruments',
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

export function createBankingSectorModule(): BankingSectorModule {
  return new BankingSectorModule();
}