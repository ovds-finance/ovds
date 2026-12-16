import { SECTOR_DEFINITIONS, SectorModuleApp, type PostingRule, type PostingRuleContext, type SectorId, type SectorPluginOptions } from './sector-plugin';
import { SectorRuleRegistry } from './sector-rule-registry';

/**
 * Splits a decimal-string amount into 10% retention + remainder using
 * scaled BigInt arithmetic — exact for any fractional scale, no float,
 * and no decimal.js dep in this kernel package (see sector-plugin.ts).
 */
function splitRetention(amount: string): { retention: string; certified: string } {
  const negative = amount.startsWith('-');
  const [whole, frac = ''] = amount.replace('-', '').split('.');
  const digits = frac.length + 1;
  const unit = 10n ** BigInt(digits);
  const scaled = BigInt(whole || '0') * unit + BigInt(frac.padEnd(digits, '0') || '0');
  const retentionScaled = scaled / 10n;
  const format = (value: bigint): string => {
    const sign = negative && value !== 0n ? '-' : '';
    const fracPart = (value % unit).toString().padStart(digits, '0').replace(/0+$/, '');
    return `${sign}${value / unit}${fracPart ? `.${fracPart}` : ''}`;
  };
  return { retention: format(retentionScaled), certified: format(scaled - retentionScaled) };
}

function pair(on: string, debitSystemCode: string, creditSystemCode: string, description: string): PostingRule {
  return {
    on,
    lines: (ctx) => {
      if (!ctx.amount || ctx.amount === '0') return [];
      return [
        { systemCode: debitSystemCode, debit: ctx.amount, credit: '0', description },
        { systemCode: creditSystemCode, debit: '0', credit: ctx.amount, description },
      ];
    },
  };
}

abstract class BaseSectorModule extends SectorModuleApp {
  protected constructor(sector: SectorId, options: Omit<SectorPluginOptions, 'name' | 'sector' | 'primaryFramework'>) {
    super({
      ...options,
      name: `sector-${sector}`,
      dependsOn: SECTOR_DEFINITIONS[sector].dependsOn,
      installType: 'app',
      complianceStandards: SECTOR_DEFINITIONS[sector].compliancePacks,
      sector,
      primaryFramework: SECTOR_DEFINITIONS[sector].primaryFramework,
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

export class BankSectorModule extends BaseSectorModule {
  constructor() {
    super('bank', {
      displayName: 'Banking & Financial Institutions',
      description: 'IFRS 9 instruments, ECL provisioning, and ISO 20022 payments on the shared kernel.',
      category: 'sector',
      icon: 'Landmark',
      chartOfAccountsSeed: [
        { code: '1150', name: 'ECL Allowance', type: 'ASSET', systemCode: 'ECL_ALLOWANCE', isSystem: true },
        { code: '6200', name: 'Impairment Expense (IFRS 9)', type: 'EXPENSE', systemCode: 'IMPAIRMENT_EXPENSE', isSystem: true },
      ],
      postingRules: [pair('ACCRUAL', 'IMPAIRMENT_EXPENSE', 'ECL_ALLOWANCE', 'IFRS 9 ECL allowance movement')],
      statementMapping: [{ section: 'assets', label: 'Loans and advances (net of ECL)', accountCodes: ['1150'] }],
    });
  }
}

export class GovernmentSectorModule extends BaseSectorModule {
  constructor() {
    super('government', {
      displayName: 'Government Agencies',
      description: 'IPSAS public-sector accounting with budget commitment control and restricted funds.',
      category: 'sector',
      icon: 'Building2',
      chartOfAccountsSeed: [
        { code: '5100', name: 'Committed Expenditure', type: 'EXPENSE', systemCode: 'COMMITTED_EXPENSE', isSystem: true },
        { code: '9100', name: 'Budget Committed', type: 'LIABILITY', systemCode: 'BUDGET_COMMITTED', isSystem: true },
      ],
      postingRules: [pair('COMMITMENT', 'COMMITTED_EXPENSE', 'BUDGET_COMMITTED', 'Budget commitment reservation')],
      statementMapping: [{ section: 'expenditure', label: 'Committed expenditure', accountCodes: ['5100'] }],
    });
  }
}

export class ManufacturingSectorModule extends BaseSectorModule {
  constructor() {
    super('manufacturing', {
      displayName: 'Large Factories & Manufacturing',
      description: 'Inventory, WIP, and production costing (IAS 2) on the shared kernel.',
      category: 'sector',
      icon: 'Factory',
      chartOfAccountsSeed: [
        { code: '1300', name: 'Raw Materials', type: 'ASSET', systemCode: 'RAW_MATERIALS', isSystem: true },
        { code: '1310', name: 'Work in Progress', type: 'ASSET', systemCode: 'WIP', isSystem: true },
        { code: '1320', name: 'Finished Goods', type: 'ASSET', systemCode: 'FINISHED_GOODS', isSystem: true },
      ],
      postingRules: [pair('TRANSFER', 'WIP', 'RAW_MATERIALS', 'Issue raw materials to production')],
      statementMapping: [{ section: 'assets', label: 'Inventories', accountCodes: ['1300', '1310', '1320'] }],
    });
  }
}

export class NgoSectorModule extends BaseSectorModule {
  constructor() {
    super('ngo', {
      displayName: 'NGOs & Development Programmes',
      description: 'Fund accounting with donor restrictions and deferred grant release (IPSAS 23).',
      category: 'sector',
      icon: 'Heart',
      chartOfAccountsSeed: [
        { code: '2200', name: 'Deferred Grant Income', type: 'LIABILITY', systemCode: 'DEFERRED_GRANT', isSystem: true },
        { code: '4100', name: 'Grant Income', type: 'INCOME', systemCode: 'GRANT_INCOME', isSystem: true },
      ],
      postingRules: [pair('RECEIPT', 'DEFERRED_GRANT', 'GRANT_INCOME', 'Grant release on eligible expenditure')],
      statementMapping: [{ section: 'funds', label: 'Restricted fund balance', accountCodes: ['2200'] }],
    });
  }
}

export class ConstructionSectorModule extends BaseSectorModule {
  constructor() {
    super('construction', {
      displayName: 'Construction Firms',
      description: 'IFRS 15 over-time revenue, contract assets/liabilities, and retention.',
      category: 'sector',
      icon: 'Building',
      chartOfAccountsSeed: [
        { code: '1250', name: 'Contract Asset', type: 'ASSET', systemCode: 'CONTRACT_ASSET', isSystem: true },
        { code: '2250', name: 'Contract Liability', type: 'LIABILITY', systemCode: 'CONTRACT_LIABILITY', isSystem: true },
        { code: '4150', name: 'Contract Revenue', type: 'INCOME', systemCode: 'CONTRACT_REVENUE', isSystem: true },
        { code: '1440', name: 'Certified Contract Asset', type: 'ASSET', systemCode: 'PROGRESS_CONTRACT_ASSET', isSystem: true },
        { code: '1450', name: 'Retention Receivable', type: 'ASSET', systemCode: 'RETENTION_RECEIVABLE', isSystem: true },
        { code: '4200', name: 'Contract Progress Revenue', type: 'INCOME', systemCode: 'CONTRACT_PROGRESS_REVENUE', isSystem: true },
      ],
      postingRules: [
        pair('REVENUE', 'CONTRACT_ASSET', 'CONTRACT_REVENUE', 'Certified progress revenue (percentage of completion)'),
        {
          // §5.5: retention withheld is split out of the certified amount
          // (Dr retention receivable / Dr contract asset / Cr revenue).
          on: 'CONTRACT_PROGRESS_BILLING',
          lines: (ctx: PostingRuleContext) => {
            if (!ctx.amount || ctx.amount === '0') return [];
            const { retention, certified } = splitRetention(ctx.amount);
            return [
              { systemCode: 'RETENTION_RECEIVABLE', debit: retention, credit: '0', description: 'Retention withheld on certified progress' },
              { systemCode: 'PROGRESS_CONTRACT_ASSET', debit: certified, credit: '0', description: 'Certified progress billing' },
              { systemCode: 'CONTRACT_PROGRESS_REVENUE', debit: '0', credit: ctx.amount, description: 'Contract progress revenue (IFRS 15 over-time)' },
            ];
          },
        },
      ],
      statementMapping: [{ section: 'assets', label: 'Contract assets', accountCodes: ['1250'] }],
    });
  }
}

export class CommercialSectorModule extends BaseSectorModule {
  constructor() {
    super('commercial', {
      displayName: 'Commercial Enterprises',
      description: 'Reference Sector: invoices, bills, recurring billing, expenses.',
      category: 'sector',
      icon: 'Store',
      chartOfAccountsSeed: [
        { code: '4950', name: 'Sales Discounts', type: 'EXPENSE', systemCode: 'SALES_DISCOUNT', isSystem: true },
      ],
      postingRules: [
        {
          on: 'PAYMENT',
          lines: (ctx: PostingRuleContext) => {
            if (!ctx.amount || ctx.amount === '0' || ctx.dimensions?.earlyDiscount !== 'true') return [];
            return [
              { systemCode: 'SALES_DISCOUNT', debit: ctx.amount, credit: '0', description: 'Early-payment discount taken' },
              { systemCode: 'AR', debit: '0', credit: ctx.amount, description: 'Early-payment discount taken' },
            ];
          },
        },
      ],
      statementMapping: [{ section: 'income', label: 'Revenue (net of discounts)', accountCodes: ['4950'] }],
    });
  }
}

export function createBankSectorModule(): BankSectorModule {
  return new BankSectorModule();
}

export function createGovernmentSectorModule(): GovernmentSectorModule {
  return new GovernmentSectorModule();
}

export function createManufacturingSectorModule(): ManufacturingSectorModule {
  return new ManufacturingSectorModule();
}

export function createNgoSectorModule(): NgoSectorModule {
  return new NgoSectorModule();
}

export function createConstructionSectorModule(): ConstructionSectorModule {
  return new ConstructionSectorModule();
}

export function createCommercialSectorModule(): CommercialSectorModule {
  return new CommercialSectorModule();
}

export function createSectorModules(): SectorModuleApp[] {
  return [
    createBankSectorModule(),
    createGovernmentSectorModule(),
    createManufacturingSectorModule(),
    createNgoSectorModule(),
    createConstructionSectorModule(),
    createCommercialSectorModule(),
  ];
}
