/**
 * AABE (Accounting and Auditing Board of Ethiopia) entity classification types.
 *
 * Regulatory basis:
 *   - Financial Reporting Proclamation No. 847/2014
 *   - Council of Ministers Regulation No. 332/2014
 *   - AABE Directive No. 804/2013 (entity tiers + filing deadlines)
 *   - AABE Directive No. 1096/2025 (practitioner licensing, effective July 2025)
 */

// ── Tier constants (Directive No. 804/2013) ───────────────────────────────────

/** Tier 1 (PIE) revenue threshold: annual revenue > ETB 300,000,000 */
export const AABE_TIER1_REVENUE_ETB = 300_000_000;
/** Tier 1 (PIE) assets/liabilities threshold: total assets or liabilities > ETB 200,000,000 */
export const AABE_TIER1_ASSETS_ETB = 200_000_000;
/** Tier 1 (PIE) headcount threshold: 200 or more employees */
export const AABE_TIER1_EMPLOYEES = 200;

/** Tier 2 (SME) lower revenue bound: annual revenue >= ETB 20,000,000 */
export const AABE_TIER2_REVENUE_MIN_ETB = 20_000_000;
/** Tier 2 (SME) lower assets/liabilities bound */
export const AABE_TIER2_ASSETS_MIN_ETB = 20_000_000;
/** Tier 2 (SME) lower headcount bound */
export const AABE_TIER2_EMPLOYEES_MIN = 20;
/** Tier 2 (SME) upper headcount bound */
export const AABE_TIER2_EMPLOYEES_MAX = 199;

/** AABE late-filing penalty per day for the entity (ETB) — Directive 804/2013 */
export const AABE_LATE_PENALTY_ENTITY_PER_DAY_ETB = 200;
/** AABE late-filing penalty per day for directors (ETB) — Directive 804/2013 */
export const AABE_LATE_PENALTY_DIRECTOR_PER_DAY_ETB = 100;
/** AABE filing deadline: months after fiscal year end */
export const AABE_FILING_DEADLINE_MONTHS = 4;

// ── Tier classification ───────────────────────────────────────────────────────

/**
 * AABE reporting tier.
 * - TIER_1: Public Interest Entities → Full IFRS
 * - TIER_2: SMEs → IFRS for SMEs
 * - TIER_3: Civil societies / charities → IPSAS (accrual basis)
 * - MICRO:  Sole proprietors / partnerships below SME thresholds → exempt
 */
export type AabeTier = 'TIER_1' | 'TIER_2' | 'TIER_3' | 'MICRO';

export const AABE_TIER_LABELS: Record<AabeTier, string> = {
  TIER_1: 'Tier 1 — Public Interest Entity (Full IFRS)',
  TIER_2: 'Tier 2 — SME (IFRS for SMEs)',
  TIER_3: 'Tier 3 — Civil Society / Charity (IPSAS)',
  MICRO:  'Micro Enterprise (Exempt)',
};

export const AABE_TIER_APPLICABLE_STANDARD: Record<AabeTier, string> = {
  TIER_1: 'Full IFRS (IASB 2024 + IFRS S1/S2)',
  TIER_2: 'IFRS for SMEs (35-Section Standard)',
  TIER_3: 'IPSAS (Accrual Basis)',
  MICRO:  'No mandatory AABE filing required',
};

/** Legal forms that are automatically PIEs regardless of thresholds */
export type AabePieLegalForm =
  | 'CAPITAL_MARKET_ISSUER'
  | 'BANK'
  | 'INSURER'
  | 'MICROFINANCE'
  | 'GOVERNMENT_ENTERPRISE'
  | 'SHARE_COMPANY'
  | 'PENSION_FUND'
  | 'COOPERATIVE_UNION'
  | 'COMMODITY_EXCHANGE';

/** Legal forms for Tier 3 (charities / civil society) */
export type AabeCsoLegalForm = 'CHARITY' | 'NGO' | 'CIVIL_SOCIETY';

// ── Classification input / result ─────────────────────────────────────────────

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
export function classifyAabeTier(input: AabeClassificationInput): AabeClassificationResult {
  // Tier 3: Civil society / charities
  if (input.isCso) {
    return buildResult('TIER_3', input, [], 0);
  }

  // Tier 1: PIE by legal form (automatic)
  if (input.pieLegalForm) {
    return buildResult('TIER_1', input, [], 0, true);
  }

  // Evaluate size thresholds
  const t1Criteria: AabeTierReason[] = [
    {
      criterion: 'Annual Revenue > ETB 300,000,000',
      value: `ETB ${input.annualRevenueEtb.toLocaleString()}`,
      threshold: `ETB ${AABE_TIER1_REVENUE_ETB.toLocaleString()}`,
      met: input.annualRevenueEtb > AABE_TIER1_REVENUE_ETB,
    },
    {
      criterion: 'Total Assets/Liabilities > ETB 200,000,000',
      value: `ETB ${input.totalAssetsOrLiabilitiesEtb.toLocaleString()}`,
      threshold: `ETB ${AABE_TIER1_ASSETS_ETB.toLocaleString()}`,
      met: input.totalAssetsOrLiabilitiesEtb > AABE_TIER1_ASSETS_ETB,
    },
    {
      criterion: 'Employees ≥ 200',
      value: `${input.employeeCount}`,
      threshold: `${AABE_TIER1_EMPLOYEES}`,
      met: input.employeeCount >= AABE_TIER1_EMPLOYEES,
    },
  ];

  const t1Met = t1Criteria.filter(c => c.met).length;
  if (t1Met >= 2) {
    return buildResult('TIER_1', input, t1Criteria, t1Met);
  }

  const t2Criteria: AabeTierReason[] = [
    {
      criterion: 'Annual Revenue ETB 20M–300M',
      value: `ETB ${input.annualRevenueEtb.toLocaleString()}`,
      threshold: `ETB ${AABE_TIER2_REVENUE_MIN_ETB.toLocaleString()} – ${AABE_TIER1_REVENUE_ETB.toLocaleString()}`,
      met: input.annualRevenueEtb >= AABE_TIER2_REVENUE_MIN_ETB && input.annualRevenueEtb <= AABE_TIER1_REVENUE_ETB,
    },
    {
      criterion: 'Total Assets/Liabilities ETB 20M–200M',
      value: `ETB ${input.totalAssetsOrLiabilitiesEtb.toLocaleString()}`,
      threshold: `ETB ${AABE_TIER2_ASSETS_MIN_ETB.toLocaleString()} – ${AABE_TIER1_ASSETS_ETB.toLocaleString()}`,
      met: input.totalAssetsOrLiabilitiesEtb >= AABE_TIER2_ASSETS_MIN_ETB && input.totalAssetsOrLiabilitiesEtb <= AABE_TIER1_ASSETS_ETB,
    },
    {
      criterion: 'Employees 20–199',
      value: `${input.employeeCount}`,
      threshold: `${AABE_TIER2_EMPLOYEES_MIN} – ${AABE_TIER2_EMPLOYEES_MAX}`,
      met: input.employeeCount >= AABE_TIER2_EMPLOYEES_MIN && input.employeeCount <= AABE_TIER2_EMPLOYEES_MAX,
    },
  ];

  const t2Met = t2Criteria.filter(c => c.met).length;
  if (t2Met >= 2) {
    return buildResult('TIER_2', input, t2Criteria, t2Met);
  }

  return buildResult('MICRO', input, t2Criteria, t2Met);
}

const REQUIRED_STANDARDS: Record<AabeTier, string[]> = {
  TIER_1: ['IAS1_PRESENTATION', 'IFRS9_FIN_INSTRUMENTS', 'IFRS15_REVENUE', 'IFRS16_LEASES', 'IAS12_INCOME_TAXES', 'IAS7_STATEMENT_CASHFLOWS'],
  TIER_2: ['IAS1_PRESENTATION', 'IFRS15_REVENUE', 'IAS7_STATEMENT_CASHFLOWS'],
  TIER_3: ['IAS1_PRESENTATION'],
  MICRO:  [],
};

function buildResult(
  tier: AabeTier,
  _input: AabeClassificationInput,
  reasons: AabeTierReason[],
  criteriaMetCount: number,
  byLegalForm = false,
): AabeClassificationResult {
  return {
    tier,
    applicableStandard: AABE_TIER_APPLICABLE_STANDARD[tier],
    tierLabel: AABE_TIER_LABELS[tier],
    criteriaMetCount,
    reasons: byLegalForm
      ? [{ criterion: 'PIE by legal form', value: 'Yes', threshold: 'Automatic', met: true }]
      : reasons,
    filingDeadlineMonths: AABE_FILING_DEADLINE_MONTHS,
    lateFilingPenaltyEntityPerDay: AABE_LATE_PENALTY_ENTITY_PER_DAY_ETB,
    lateFilingPenaltyDirectorPerDay: AABE_LATE_PENALTY_DIRECTOR_PER_DAY_ETB,
    requiredStandardCodes: REQUIRED_STANDARDS[tier],
  };
}

// ── Practitioner licensing (Directive No. 1096/2025) ─────────────────────────

/**
 * AABE practitioner license category.
 * Effective July 2025 / Hamle 2017 E.C.
 */
export type AabeLicenseCategory =
  | 'ACCOUNTING_SERVICE'
  | 'CERTIFIED_AUDITOR'
  | 'PUBLIC_AUDITOR'
  | 'COMPOSITE';

export const AABE_LICENSE_LABELS: Record<AabeLicenseCategory, string> = {
  ACCOUNTING_SERVICE: 'Accounting Service License',
  CERTIFIED_AUDITOR:  'Certified Auditor License',
  PUBLIC_AUDITOR:     'Public Auditor License',
  COMPOSITE:          'Composite License (Accounting + Auditing)',
};

export const AABE_LICENSE_SCOPE: Record<AabeLicenseCategory, string> = {
  ACCOUNTING_SERVICE: 'Bookkeeping, compilation, tax/accounting advisory, financial system design. Excludes statutory audit.',
  CERTIFIED_AUDITOR:  'Audit of SMEs, charities/societies, and non-PIE entities.',
  PUBLIC_AUDITOR:     'Audit of Public Interest Entities (PIEs) and all other entities.',
  COMPOSITE:          'Full accounting and auditing scope. Independence rules strictly apply — no audit and non-audit services to the same client in the same fiscal year.',
};

/** Minimum years of verifiable audit practice experience for Public Auditor */
export const AABE_PUBLIC_AUDITOR_MIN_EXPERIENCE_YEARS = 3;

/** Maximum foreign ownership percentage in an audit partnership */
export const AABE_MAX_FOREIGN_OWNERSHIP_PCT = 49;

/** Required notice period (days) for branch manager change or closure */
export const AABE_BRANCH_NOTICE_DAYS = 14;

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

export function aabeLicenseRenewalReady(checklist: AabeRenewalChecklist): boolean {
  return Object.values(checklist).every(Boolean);
}

/** Check if a Composite license holder can offer audit services to a client this year */
export function compositeAuditAllowed(
  clientId: string,
  nonAuditClientIds: string[],
): boolean {
  // Composite license: prohibited from auditing a client in the same year
  // in which non-audit/accounting services were rendered.
  return !nonAuditClientIds.includes(clientId);
}
