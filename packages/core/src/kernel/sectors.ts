import { SECTOR_DEFINITIONS, SectorModuleApp, type PostingRule, type PostingRuleContext, type SectorId, type SectorPluginOptions } from './sector-plugin';
import { SectorRuleRegistry } from './sector-rule-registry';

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
      ],
      postingRules: [pair('REVENUE', 'CONTRACT_ASSET', 'CONTRACT_REVENUE', 'Certified progress revenue (percentage of completion)')],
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
