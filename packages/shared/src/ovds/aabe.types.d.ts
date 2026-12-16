/**
 * AABE (Accounting and Auditing Board of Ethiopia) entity classification types.
 *
 * Regulatory basis:
 *   - Financial Reporting Proclamation No. 847/2014
 *   - Council of Ministers Regulation No. 332/2014
 *   - AABE Directive No. 804/2013 (entity tiers + filing deadlines)
 *   - AABE Directive No. 1096/2025 (practitioner licensing, effective July 2025)
 */
/** Tier 1 (PIE) revenue threshold: annual revenue > ETB 300,000,000 */
export declare const AABE_TIER1_REVENUE_ETB = 300000000;
/** Tier 1 (PIE) assets/liabilities threshold: total assets or liabilities > ETB 200,000,000 */
export declare const AABE_TIER1_ASSETS_ETB = 200000000;
/** Tier 1 (PIE) headcount threshold: 200 or more employees */
export declare const AABE_TIER1_EMPLOYEES = 200;
/** Tier 2 (SME) lower revenue bound: annual revenue >= ETB 20,000,000 */
export declare const AABE_TIER2_REVENUE_MIN_ETB = 20000000;
/** Tier 2 (SME) lower assets/liabilities bound */
export declare const AABE_TIER2_ASSETS_MIN_ETB = 20000000;
/** Tier 2 (SME) lower headcount bound */
export declare const AABE_TIER2_EMPLOYEES_MIN = 20;
/** Tier 2 (SME) upper headcount bound */
export declare const AABE_TIER2_EMPLOYEES_MAX = 199;
/** AABE late-filing penalty per day for the entity (ETB) — Directive 804/2013 */
export declare const AABE_LATE_PENALTY_ENTITY_PER_DAY_ETB = 200;
/** AABE late-filing penalty per day for directors (ETB) — Directive 804/2013 */
export declare const AABE_LATE_PENALTY_DIRECTOR_PER_DAY_ETB = 100;
/** AABE filing deadline: months after fiscal year end */
export declare const AABE_FILING_DEADLINE_MONTHS = 4;
/**
 * AABE reporting tier.
 * - TIER_1: Public Interest Entities → Full IFRS
 * - TIER_2: SMEs → IFRS for SMEs
 * - TIER_3: Civil societies / charities → IPSAS (accrual basis)
 * - MICRO:  Sole proprietors / partnerships below SME thresholds → exempt
 */
export type AabeTier = 'TIER_1' | 'TIER_2' | 'TIER_3' | 'MICRO';
export declare const AABE_TIER_LABELS: Record<AabeTier, string>;
export declare const AABE_TIER_APPLICABLE_STANDARD: Record<AabeTier, string>;
/** Legal forms that are automatically PIEs regardless of thresholds */
export type AabePieLegalForm = 'CAPITAL_MARKET_ISSUER' | 'BANK' | 'INSURER' | 'MICROFINANCE' | 'GOVERNMENT_ENTERPRISE' | 'SHARE_COMPANY' | 'PENSION_FUND' | 'COOPERATIVE_UNION' | 'COMMODITY_EXCHANGE';
/** Legal forms for Tier 3 (charities / civil society) */
export type AabeCsoLegalForm = 'CHARITY' | 'NGO' | 'CIVIL_SOCIETY';
export interface AabeClassificationInput {
    /** Annual revenue in ETB */
    annualRevenueEtb: number;
    /** Total assets OR liabilities (whichever is higher) in ETB */
    totalAssetsOrLiabilitiesEtb: number;
    /** Number of full-time employees */
    employeeCount: number;
    /** Legal form — if set to a PIE-specific form, forces Tier 1 */
    pieLegalForm?: AabePieLegalForm;
    /** If true, entity is a charity/NGO → Tier 3 */
    isCso?: boolean;
}
export interface AabeTierReason {
    criterion: string;
    value: string;
    threshold: string;
    met: boolean;
}
export interface AabeClassificationResult {
    tier: AabeTier;
    applicableStandard: string;
    tierLabel: string;
    /** Number of threshold criteria met (≥2 required for a size-based tier change) */
    criteriaMetCount: number;
    reasons: AabeTierReason[];
    filingDeadlineMonths: number;
    lateFilingPenaltyEntityPerDay: number;
    lateFilingPenaltyDirectorPerDay: number;
    /** Standards required at this tier */
    requiredStandardCodes: string[];
}
/**
 * Classify an entity into the correct AABE reporting tier.
 *
 * Rules (Directive No. 804/2013):
 * - CSOs/charities → Tier 3 regardless of size.
 * - Specific PIE legal forms (banks, insurers, etc.) → Tier 1 regardless of size.
 * - Entities meeting at least 2 of 3 Tier 1 size criteria → Tier 1.
 * - Entities meeting at least 2 of 3 Tier 2 size criteria (but not Tier 1) → Tier 2.
 * - All others → Micro (exempt).
 */
export declare function classifyAabeTier(input: AabeClassificationInput): AabeClassificationResult;
/**
 * AABE practitioner license category.
 * Effective July 2025 / Hamle 2017 E.C.
 */
export type AabeLicenseCategory = 'ACCOUNTING_SERVICE' | 'CERTIFIED_AUDITOR' | 'PUBLIC_AUDITOR' | 'COMPOSITE';
export declare const AABE_LICENSE_LABELS: Record<AabeLicenseCategory, string>;
export declare const AABE_LICENSE_SCOPE: Record<AabeLicenseCategory, string>;
/** Minimum years of verifiable audit practice experience for Public Auditor */
export declare const AABE_PUBLIC_AUDITOR_MIN_EXPERIENCE_YEARS = 3;
/** Maximum foreign ownership percentage in an audit partnership */
export declare const AABE_MAX_FOREIGN_OWNERSHIP_PCT = 49;
/** Required notice period (days) for branch manager change or closure */
export declare const AABE_BRANCH_NOTICE_DAYS = 14;
export interface AabeLicenseRecord {
    id: string;
    companyId: string;
    practitionerId?: string;
    category: AabeLicenseCategory;
    licenseNumber?: string;
    issuedAt?: string;
    expiresAt?: string;
    status: 'ACTIVE' | 'EXPIRED' | 'SUSPENDED' | 'PENDING_RENEWAL';
    professionalBody?: string;
    practiceYears?: number;
    indemnityInsured: boolean;
    continuityAgreement: boolean;
    notes?: string;
    createdAt: string;
    updatedAt: string;
}
/** Annual renewal checklist per Directive No. 1096/2025 */
export interface AabeRenewalChecklist {
    practicingCertValid: boolean;
    cpdCompleted: boolean;
    indemnityInsuranceValid: boolean;
    clientListSubmitted: boolean;
    auditQualityAssuranceClear: boolean;
    tradeLicenseValid: boolean;
    taxClearanceValid: boolean;
    financialStatementsSubmitted: boolean;
}
export declare function aabeLicenseRenewalReady(checklist: AabeRenewalChecklist): boolean;
/** Check if a Composite license holder can offer audit services to a client this year */
export declare function compositeAuditAllowed(clientId: string, nonAuditClientIds: string[]): boolean;
//# sourceMappingURL=aabe.types.d.ts.map