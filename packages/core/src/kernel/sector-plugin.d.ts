import { ModuleApp } from '../module-app';
import type { ModuleAppOptions } from '../module-app';
/**
 * Sector plugin contract — see docs/all skill.md §4–§6.
 *
 * A sector is a hot-swappable ModuleApp registration, never a kernel fork:
 * chart seed + posting rules + statement mapping + compliance packs +
 * validators. Money amounts are strings (decimal.js at the posting
 * boundary, never float) — this package deliberately has no decimal dep.
 */
export declare const SECTOR_IDS: readonly ["bank", "government", "manufacturing", "ngo", "construction", "commercial"];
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
export declare const SECTOR_DEFINITIONS: Record<SectorId, {
    primaryFramework: SectorFramework;
    compliancePacks: string[];
    dependsOn: string[];
}>;
export declare function validateSectorDescriptor(descriptor: SectorDescriptor): string[];
export declare abstract class SectorModuleApp extends ModuleApp {
    readonly sector: SectorId;
    readonly primaryFramework: SectorFramework;
    readonly compliancePacks: string[];
    private readonly seed;
    private readonly rules;
    private readonly mapping;
    private readonly sectorValidators;
    protected constructor(options: SectorPluginOptions);
    chartOfAccountsSeed(): SeedAccount[];
    postingRules(): PostingRule[];
    statementMapping(): StatementMappingLine[];
    validators(): ComplianceValidator[];
    descriptor(): SectorDescriptor;
}
//# sourceMappingURL=sector-plugin.d.ts.map