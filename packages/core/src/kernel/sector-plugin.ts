import { ModuleApp } from '../module-app';
import type { ModuleAppOptions } from '../module-app';
import { SectorRuleRegistry } from './sector-rule-registry';

/**
 * Sector plugin contract — see docs/all skill.md §4–§6.
 *
 * A sector is a hot-swappable ModuleApp registration, never a kernel fork:
 * chart seed + posting rules + statement mapping + compliance packs +
 * validators. Money amounts are strings (decimal.js at the posting
 * boundary, never float) — this package deliberately has no decimal dep.
 */

export const SECTOR_IDS = ['bank', 'government', 'manufacturing', 'ngo', 'construction', 'commercial'] as const;

export type SectorId = (typeof SECTOR_IDS)[number];

export type SectorFramework = 'IFRS' | 'IFRS_FOR_SMES' | 'IPSAS';

export type SectorAccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';

export interface SeedAccount {
  code: string;
  name: string;
  type: SectorAccountType;
  systemCode?: string;
  isSystem?: boolean;
}

export interface SectorJournalLine {
  accountId?: string;
  systemCode?: string;
  debit: string;
  credit: string;
  description?: string;
}

export interface PostingRuleContext {
  companyId: string;
  sector: SectorId;
  trigger: string;
  aggregateId?: string;
  amount?: string;
  dimensions?: Record<string, string>;
}

export interface PostingRule {
  on: string;
  lines: (ctx: PostingRuleContext) => SectorJournalLine[];
}

export interface StatementMappingLine {
  section: string;
  label: string;
  accountCodes: string[];
}

export interface ComplianceValidator {
  packId: string;
  name: string;
  validate: (ctx: PostingRuleContext) => string[];
}

export interface SectorDescriptor {
  sector: SectorId;
  primaryFramework: SectorFramework;
  compliancePacks: string[];
  chartOfAccountsSeed: SeedAccount[];
  postingRules: PostingRule[];
  statementMapping: StatementMappingLine[];
  validators: ComplianceValidator[];
}

export interface SectorPluginOptions extends ModuleAppOptions {
  sector: SectorId;
  primaryFramework: SectorFramework;
  compliancePacks?: string[];
  chartOfAccountsSeed?: SeedAccount[];
  postingRules?: PostingRule[];
  statementMapping?: StatementMappingLine[];
  validators?: ComplianceValidator[];
}

export const SECTOR_DEFINITIONS: Record<SectorId, { primaryFramework: SectorFramework; compliancePacks: string[]; dependsOn: string[] }> = {
  bank: { primaryFramework: 'IFRS', compliancePacks: ['ifrs-full', 'iso20022-payments', 'mor-vat-etax'], dependsOn: ['accounting', 'settings', 'compliance'] },
  government: { primaryFramework: 'IPSAS', compliancePacks: ['ipsas', 'isa-audit', 'mor-vat-etax'], dependsOn: ['settings', 'compliance', 'ledger'] },
  manufacturing: { primaryFramework: 'IFRS', compliancePacks: ['ifrs-full', 'ubl21-einvoice'], dependsOn: ['items', 'settings', 'ledger', 'purchases'] },
  ngo: { primaryFramework: 'IPSAS', compliancePacks: ['ipsas', 'isa-audit'], dependsOn: ['settings', 'projects', 'ledger'] },
  construction: { primaryFramework: 'IFRS', compliancePacks: ['ifrs-full', 'ubl21-einvoice'], dependsOn: ['settings', 'items', 'projects', 'sales'] },
  commercial: { primaryFramework: 'IFRS_FOR_SMES', compliancePacks: ['ifrs-smes', 'mor-vat-etax', 'ubl21-einvoice'], dependsOn: ['items', 'settings', 'ledger', 'sales', 'purchases'] },
};

export function validateSectorDescriptor(descriptor: SectorDescriptor): string[] {
  const errors: string[] = [];

  if (!(SECTOR_IDS as readonly string[]).includes(descriptor.sector)) {
    errors.push(`unknown sector: ${descriptor.sector}`);
  }

  const codes = new Set<string>();
  const systemCodes = new Set<string>();
  for (const acc of descriptor.chartOfAccountsSeed) {
    if (codes.has(acc.code)) errors.push(`duplicate account code: ${acc.code}`);
    codes.add(acc.code);
    if (acc.systemCode) {
      if (systemCodes.has(acc.systemCode)) errors.push(`duplicate systemCode: ${acc.systemCode}`);
      systemCodes.add(acc.systemCode);
    }
  }

  for (const rule of descriptor.postingRules) {
    if (!rule.on) errors.push('posting rule missing trigger (on)');
  }

  for (const line of descriptor.statementMapping) {
    if (!line.accountCodes?.length) errors.push(`statement line "${line.label}" has no accountCodes`);
  }

  for (const validator of descriptor.validators) {
    if (!validator.packId) errors.push(`validator "${validator.name}" missing packId`);
  }

  return errors;
}

export abstract class SectorModuleApp extends ModuleApp {
  public readonly sector: SectorId;
  public readonly primaryFramework: SectorFramework;
  public readonly compliancePacks: string[];
  private readonly seed: SeedAccount[];
  private readonly rules: PostingRule[];
  private readonly mapping: StatementMappingLine[];
  private readonly sectorValidators: ComplianceValidator[];

  protected constructor(options: SectorPluginOptions) {
    super(options);
    this.sector = options.sector;
    this.primaryFramework = options.primaryFramework;
    this.compliancePacks = options.compliancePacks ?? SECTOR_DEFINITIONS[options.sector].compliancePacks;
    this.seed = options.chartOfAccountsSeed ?? [];
    this.rules = options.postingRules ?? [];
    this.mapping = options.statementMapping ?? [];
    this.sectorValidators = options.validators ?? [];
  }

  chartOfAccountsSeed(): SeedAccount[] {
    return this.seed;
  }

  postingRules(): PostingRule[] {
    return this.rules;
  }

  statementMapping(): StatementMappingLine[] {
    return this.mapping;
  }

  validators(): ComplianceValidator[] {
    return this.sectorValidators;
  }

  descriptor(): SectorDescriptor {
    return {
      sector: this.sector,
      primaryFramework: this.primaryFramework,
      compliancePacks: [...this.compliancePacks],
      chartOfAccountsSeed: this.chartOfAccountsSeed(),
      postingRules: this.postingRules(),
      statementMapping: this.statementMapping(),
      validators: this.validators(),
    };
  }
}
