/**
 * IFRS for SMEs (35-Section Standard) applicability engine.
 *
 * Covers the key simplifications vs Full IFRS per the AABE guide (Module D)
 * and maps them to the AABE reporting tier so the system can gate which
 * accounting treatments are applicable for a given company.
 *
 * Also provides the gap-analysis types (Section 4 of the guide) to help
 * companies identify what must change when transitioning from local GAAP
 * or tax-based accounting to IFRS / IFRS for SMEs.
 */
import type { AabeTier } from './aabe.types';
export type IfrsStandardCode = 'IAS1_PRESENTATION' | 'IFRS9_FIN_INSTRUMENTS' | 'IFRS15_REVENUE' | 'IFRS16_LEASES' | 'IFRS17_INSURANCE' | 'IAS7_STATEMENT_CASHFLOWS' | 'IAS12_INCOME_TAXES' | 'IAS21_FX_INTRAGROUP' | 'IAS36_IMPAIRMENT' | 'IAS38_INTANGIBLES' | 'IAS19_EMPLOYEE_BENEFITS' | 'IAS37_PROVISIONS' | 'IFRS3_BUSINESS_COMBINATIONS' | 'IFRS10_CONSOLIDATION' | 'IFRS16S_SME' | 'SME_S18_INTANGIBLES' | 'SME_S25_BORROWING_COSTS' | 'IPSAS1' | 'IPSAS23' | 'IPSAS24';
export interface IfrsStandardApplicability {
    code: IfrsStandardCode | string;
    name: string;
    /** Which tiers this standard applies to */
    applicableTiers: AabeTier[];
    /** Whether this is mandatory or optional for applicable tiers */
    mandatory: boolean;
    /** Key simplification vs Full IFRS (only relevant for Tier 2 / SME) */
    smeSimplification?: string;
    /** Ethiopian-specific note */
    ethiopianNote?: string;
}
export declare const IFRS_STANDARD_APPLICABILITY: IfrsStandardApplicability[];
/** SME-specific accounting policy simplifications per Module D */
export interface SmePolicySimplification {
    topic: string;
    fullIfrsSection: string;
    smeSection: string;
    fullIfrsTreatment: string;
    smeTreatment: string;
    impact: string;
}
export declare const SME_POLICY_SIMPLIFICATIONS: SmePolicySimplification[];
/** Get the applicable standards for a given AABE tier */
export declare function getApplicableStandards(tier: AabeTier): IfrsStandardApplicability[];
/** Get SME simplifications applicable to a Tier 2 entity */
export declare function getSmeSimplifications(): SmePolicySimplification[];
export type GapSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type GapStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETE';
export interface IfrsGapItem {
    id: string;
    standard: string;
    area: string;
    currentTreatment: string;
    requiredTreatment: string;
    gap: string;
    severity: GapSeverity;
    status: GapStatus;
    /** Suggested AJE or policy change */
    remediation: string;
    ethiopianTaxImpact?: string;
}
export interface IfrsGapAnalysis {
    companyId: string;
    tier: AabeTier;
    asOf: string;
    items: IfrsGapItem[];
    criticalCount: number;
    highCount: number;
    completedCount: number;
    readinessScore: number;
    generatedAt: string;
}
/**
 * Generate a standard IFRS gap analysis for a company based on its AABE tier.
 *
 * Returns the standard checklist items all marked as NOT_STARTED.
 * The status of each item should be updated by the AabeService as the company
 * progresses through implementation.
 */
export declare function generateIfrsGapAnalysis(companyId: string, tier: AabeTier, existingStatuses?: Record<string, GapStatus>): IfrsGapAnalysis;
//# sourceMappingURL=ifrs-sme.d.ts.map