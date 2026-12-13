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

// ── IFRS standard applicability ───────────────────────────────────────────────

export type IfrsStandardCode =
  | 'IAS1_PRESENTATION'
  | 'IFRS9_FIN_INSTRUMENTS'
  | 'IFRS15_REVENUE'
  | 'IFRS16_LEASES'
  | 'IFRS17_INSURANCE'
  | 'IAS7_STATEMENT_CASHFLOWS'
  | 'IAS12_INCOME_TAXES'
  | 'IAS21_FX_INTRAGROUP'
  | 'IAS36_IMPAIRMENT'
  | 'IAS38_INTANGIBLES'
  | 'IAS19_EMPLOYEE_BENEFITS'
  | 'IAS37_PROVISIONS'
  | 'IFRS3_BUSINESS_COMBINATIONS'
  | 'IFRS10_CONSOLIDATION'
  | 'IFRS16S_SME'  // SME Section 20 (Leases)
  | 'SME_S18_INTANGIBLES'
  | 'SME_S25_BORROWING_COSTS'
  | 'IPSAS1'
  | 'IPSAS23'
  | 'IPSAS24';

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

export const IFRS_STANDARD_APPLICABILITY: IfrsStandardApplicability[] = [
  {
    code: 'IAS1_PRESENTATION',
    name: 'IAS 1 — Presentation of Financial Statements',
    applicableTiers: ['TIER_1', 'TIER_2'],
    mandatory: true,
    smeSimplification: 'SME Section 3 simplifies presentation requirements; no requirement for earnings per share or segment reporting.',
    ethiopianNote: 'AABE requires ETB presentation; dual-currency disclosure for multi-currency entities per NBE directives.',
  },
  {
    code: 'IFRS9_FIN_INSTRUMENTS',
    name: 'IFRS 9 — Financial Instruments (ECL)',
    applicableTiers: ['TIER_1'],
    mandatory: true,
    smeSimplification: 'Tier 2 uses SME Sections 11 & 12 (Basic/Other FI) — no FVOCI category, simplified ECL via provision matrix.',
    ethiopianNote: 'Non-banks apply simplified approach (provision matrix). NBE-regulated entities apply NBE ECL directives.',
  },
  {
    code: 'IFRS15_REVENUE',
    name: 'IFRS 15 — Revenue from Contracts with Customers',
    applicableTiers: ['TIER_1', 'TIER_2'],
    mandatory: true,
    smeSimplification: 'SME Section 23 applies; simplified 5-step model — no disclosure of remaining performance obligations for contracts ≤ 12 months.',
    ethiopianNote: 'Ethiopian VAT trigger is invoice date — may differ from IFRS 15 revenue recognition date. Dual tracking required.',
  },
  {
    code: 'IFRS16_LEASES',
    name: 'IFRS 16 — Leases',
    applicableTiers: ['TIER_1'],
    mandatory: true,
    smeSimplification: 'Tier 2 uses SME Section 20 — operating vs finance lease dual model retained; no on-balance-sheet ROU asset for operating leases.',
    ethiopianNote: 'Ethiopian office leases rarely include implicit rate; use incremental borrowing rate (~12–15%).',
  },
  {
    code: 'IAS7_STATEMENT_CASHFLOWS',
    name: 'IAS 7 — Statement of Cash Flows',
    applicableTiers: ['TIER_1', 'TIER_2'],
    mandatory: true,
    ethiopianNote: 'Mandatory for Ethiopian PIEs. SMEs encouraged but may use simplified indirect method.',
  },
  {
    code: 'IAS12_INCOME_TAXES',
    name: 'IAS 12 — Income Taxes (Deferred Tax)',
    applicableTiers: ['TIER_1', 'TIER_2'],
    mandatory: true,
    smeSimplification: 'SME Section 29 applies — deferred tax required but simplified; no need to disclose ETR reconciliation.',
    ethiopianNote: 'Tax base differs from IFRS due to declining-balance pool depreciation (Art. 25 Proc. 979/2016) and expense timing.',
  },
  {
    code: 'IAS21_FX_INTRAGROUP',
    name: 'IAS 21 — Effects of Changes in Foreign Exchange Rates',
    applicableTiers: ['TIER_1', 'TIER_2'],
    mandatory: false,
    ethiopianNote: 'Use official NBE daily rate. Hyperinflation rules (IAS 29) not yet triggered for ETB.',
  },
  {
    code: 'IAS36_IMPAIRMENT',
    name: 'IAS 36 — Impairment of Assets',
    applicableTiers: ['TIER_1'],
    mandatory: true,
    smeSimplification: 'Tier 2 uses SME Section 27 — impairment test triggered by indicator only; no mandatory annual impairment for goodwill (goodwill is amortised under SME, eliminating the need for annual impairment).',
  },
  {
    code: 'IAS38_INTANGIBLES',
    name: 'IAS 38 — Intangible Assets',
    applicableTiers: ['TIER_1'],
    mandatory: true,
    smeSimplification: 'SME Section 18: all intangibles (including goodwill) have finite lives and are amortised — default 10 years if useful life cannot be reliably estimated. R&D costs always expensed.',
  },
  {
    code: 'IAS19_EMPLOYEE_BENEFITS',
    name: 'IAS 19 — Employee Benefits (Gratuity / Pension)',
    applicableTiers: ['TIER_1', 'TIER_2'],
    mandatory: true,
    smeSimplification: 'SME Section 28 applies — defined benefit obligation (DBO) required; simplified actuarial assumptions permitted.',
    ethiopianNote: 'Gratuity is a present obligation under Labour Proc. 1156/2019 — must be accrued. PFSA/POESSA manages pension.',
  },
  {
    code: 'IAS37_PROVISIONS',
    name: 'IAS 37 — Provisions, Contingent Liabilities and Assets',
    applicableTiers: ['TIER_1', 'TIER_2'],
    mandatory: true,
    ethiopianNote: 'MoR tax assessments: provision required if objection likely to fail. Legal fee contingencies common.',
  },
  {
    code: 'IFRS10_CONSOLIDATION',
    name: 'IFRS 10 — Consolidated Financial Statements',
    applicableTiers: ['TIER_1'],
    mandatory: true,
    smeSimplification: 'SME Section 9 applies — consolidation required but equity method simplified.',
  },
  {
    code: 'IPSAS1',
    name: 'IPSAS 1 — Presentation of Financial Statements',
    applicableTiers: ['TIER_3'],
    mandatory: true,
    ethiopianNote: 'Required for CSOs, NGOs, and charities under AABE oversight.',
  },
  {
    code: 'IPSAS23',
    name: 'IPSAS 23 — Revenue from Non-Exchange Transactions',
    applicableTiers: ['TIER_3'],
    mandatory: true,
    ethiopianNote: 'Conditions vs Restrictions distinction: grant conditions create a liability until met; restrictions do not.',
  },
  {
    code: 'IPSAS24',
    name: 'IPSAS 24 — Presentation of Budget Information',
    applicableTiers: ['TIER_3'],
    mandatory: true,
    ethiopianNote: 'Required comparison of actual vs approved budget with variance explanations.',
  },
];

/** SME-specific accounting policy simplifications per Module D */
export interface SmePolicySimplification {
  topic: string;
  fullIfrsSection: string;
  smeSection: string;
  fullIfrsTreatment: string;
  smeTreatment: string;
  impact: string;
}

export const SME_POLICY_SIMPLIFICATIONS: SmePolicySimplification[] = [
  {
    topic: 'Goodwill & Intangible Assets',
    fullIfrsSection: 'IAS 38 / IFRS 3',
    smeSection: 'Sections 18 & 19',
    fullIfrsTreatment: 'Goodwill not amortised; annual impairment test required (IAS 36).',
    smeTreatment: 'All intangibles (including goodwill) amortised over finite useful life — default 10 years if not estimable.',
    impact: 'Avoids annual impairment test complexity; systematic amortisation charge to P&L.',
  },
  {
    topic: 'Borrowing Costs',
    fullIfrsSection: 'IAS 23',
    smeSection: 'Section 25',
    fullIfrsTreatment: 'Borrowing costs directly attributable to qualifying assets are capitalised.',
    smeTreatment: 'All borrowing costs are expensed in the period incurred — capitalisation not permitted.',
    impact: 'Simplifies accounting; increases P&L expense in construction/development periods.',
  },
  {
    topic: 'Development Costs',
    fullIfrsSection: 'IAS 38 §57',
    smeSection: 'Section 18',
    fullIfrsTreatment: 'Development costs capitalised when feasibility criteria met (IAS 38.57).',
    smeTreatment: 'All research AND development costs expensed as incurred — no capitalisation permitted.',
    impact: 'Removes the feasibility judgment; conservative P&L treatment.',
  },
  {
    topic: 'PP&E Revaluation',
    fullIfrsSection: 'IAS 16',
    smeSection: 'Section 17',
    fullIfrsTreatment: 'Revaluation model permitted; full revaluation reserve accounting.',
    smeTreatment: 'Revaluation model permitted; residual values and useful lives reviewed only on indication of change.',
    impact: 'Reduces frequency of revaluation reviews.',
  },
  {
    topic: 'Lease Accounting (Lessee)',
    fullIfrsSection: 'IFRS 16',
    smeSection: 'Section 20',
    fullIfrsTreatment: 'Single on-balance-sheet model: all leases → ROU asset + lease liability.',
    smeTreatment: 'Dual model retained: operating leases expensed straight-line; finance leases on-balance-sheet.',
    impact: 'Operating lease payments remain off-balance-sheet (EBITDA unaffected).',
  },
  {
    topic: 'Financial Instruments',
    fullIfrsSection: 'IFRS 9',
    smeSection: 'Sections 11 & 12',
    fullIfrsTreatment: 'Three categories: amortised cost, FVOCI, FVTPL. Full ECL three-stage model.',
    smeTreatment: 'Two categories: Basic FI at amortised cost; Other FI at FVTPL. No FVOCI category. Simplified ECL via provision matrix.',
    impact: 'Removes FVOCI complexity; ECL remains requirement but via simplified matrix.',
  },
  {
    topic: 'First-Time Adoption',
    fullIfrsSection: 'IFRS 1',
    smeSection: 'Section 35',
    fullIfrsTreatment: 'Opening IFRS balance sheet with optional exemptions.',
    smeTreatment: 'Practical expedients available; retroactive adjustments limited to items where cost ≤ benefit.',
    impact: 'Reduces first-year transition burden when moving from local GAAP or tax-basis.',
  },
];

/** Get the applicable standards for a given AABE tier */
export function getApplicableStandards(tier: AabeTier): IfrsStandardApplicability[] {
  return IFRS_STANDARD_APPLICABILITY.filter(s => s.applicableTiers.includes(tier));
}

/** Get SME simplifications applicable to a Tier 2 entity */
export function getSmeSimplifications(): SmePolicySimplification[] {
  return SME_POLICY_SIMPLIFICATIONS;
}

// ── Gap analysis ──────────────────────────────────────────────────────────────

export type GapSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type GapStatus   = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETE';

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
  readinessScore: number;  // 0–100
  generatedAt: string;
}

/** Standard gap items to check for a Tier 1 (Full IFRS) entity */
const TIER1_GAP_CHECKLIST: Omit<IfrsGapItem, 'id' | 'status'>[] = [
  {
    standard: 'IFRS 9',
    area: 'Trade Receivables — ECL Provision Matrix',
    currentTreatment: 'Fixed-percentage or no provision',
    requiredTreatment: 'ECL three-stage impairment model (or simplified approach)',
    gap: 'No forward-looking ECL calculation applied to AR aging buckets',
    severity: 'CRITICAL',
    remediation: 'Run computeEclProvisionMatrix() monthly; post Dr Impairment Loss / Cr Allowance for Doubtful Debts.',
    ethiopianTaxImpact: 'General provisions are NOT tax-deductible. Specific provisions deductible only when debtor legally exhausted (Art. 25 Proc. 979/2016).',
  },
  {
    standard: 'IFRS 15',
    area: 'Revenue Recognition — 5-Step Model',
    currentTreatment: 'Revenue recognised on invoice date',
    requiredTreatment: 'Revenue recognised when/as performance obligations are satisfied',
    gap: 'No tracking of deferred revenue for over-time obligations or multi-element contracts',
    severity: 'HIGH',
    remediation: 'Run analyzeIfrs15Contract() per invoice. Post deferred revenue entries for prepaid/over-time contracts.',
    ethiopianTaxImpact: 'VAT is triggered on invoice date (Proc. 1341/2024) — may differ from IFRS 15 recognition date. Dual tracking required.',
  },
  {
    standard: 'IFRS 16',
    area: 'Lease Liabilities & ROU Assets',
    currentTreatment: 'Operating lease payments expensed straight-line',
    requiredTreatment: 'All leases ≥ 12 months → ROU asset + lease liability on balance sheet',
    gap: 'Operating leases not capitalised; balance sheet understates liabilities',
    severity: 'HIGH',
    remediation: 'Run calculateLeaseInitialRecognition() for each active lease. Post initial Dr ROU Asset / Cr Lease Liability.',
    ethiopianTaxImpact: 'Lease liability has no tax base — only cash payments are deductible. Creates IAS 12 temporary difference.',
  },
  {
    standard: 'IAS 12',
    area: 'Deferred Tax Assets & Liabilities',
    currentTreatment: 'Only current tax recognised',
    requiredTreatment: 'DTA/DTL recognised on all temporary differences',
    gap: 'Deferred tax not calculated on ECL provisions, IFRS 16 ROU/liability, or development cost timing',
    severity: 'HIGH',
    remediation: 'Identify all temporary differences (ECL, IFRS 16, PP&E depreciation delta). Calculate DTA/DTL at 30% BIT rate.',
    ethiopianTaxImpact: 'Pool depreciation rates (25%/20%/15%/10%) differ from IFRS useful-life rates — permanent source of DTA/DTL.',
  },
  {
    standard: 'IAS 19',
    area: 'Employee Gratuity Provision',
    currentTreatment: 'Gratuity expensed when paid',
    requiredTreatment: 'Defined benefit obligation accrued annually (actuarial or simplified)',
    gap: 'No provision for accrued gratuity entitlement under Labour Proc. 1156/2019',
    severity: 'HIGH',
    remediation: 'Calculate present value of gratuity obligation. Post Dr Employee Benefits Expense / Cr Gratuity Provision.',
    ethiopianTaxImpact: 'Gratuity is deductible when paid, not when accrued — creates deductible temporary difference (DTA).',
  },
  {
    standard: 'IAS 1',
    area: 'Going Concern Assessment',
    currentTreatment: 'No formal assessment documented',
    requiredTreatment: 'Explicit going concern assessment in notes with disclosures if material uncertainties exist',
    gap: 'Missing going-concern statement in financial statement notes',
    severity: 'MEDIUM',
    remediation: 'Add going concern assessment note — confirm ≥12 months operating capacity.',
    ethiopianTaxImpact: undefined,
  },
  {
    standard: 'IAS 21',
    area: 'Foreign Currency Transactions',
    currentTreatment: 'Using non-NBE rates or no revaluation of foreign-currency balances',
    requiredTreatment: 'Monetary items retranslated at closing NBE rate; FX gains/losses to P&L',
    gap: 'Foreign-currency AR/AP/borrowings not revalued at period-end',
    severity: 'MEDIUM',
    remediation: 'Retranslate all monetary FX balances at NBE closing rate. Post FX difference to P&L.',
    ethiopianTaxImpact: 'Unrealised FX gains are taxable in Ethiopia (conservative position) — confirm with tax advisors.',
  },
];

/** Tier 2 (IFRS for SMEs) gap items — fewer than Tier 1 but still material */
const TIER2_GAP_CHECKLIST: Omit<IfrsGapItem, 'id' | 'status'>[] = [
  TIER1_GAP_CHECKLIST[0], // ECL (simplified approach still required)
  TIER1_GAP_CHECKLIST[1], // IFRS 15 (Section 23 of SME)
  TIER1_GAP_CHECKLIST[3], // IAS 12 Deferred Tax (Section 29)
  TIER1_GAP_CHECKLIST[4], // IAS 19 Gratuity (Section 28)
  TIER1_GAP_CHECKLIST[5], // IAS 1 Going Concern (Section 3)
  {
    standard: 'SME Section 18',
    area: 'Goodwill & Intangible Asset Amortisation',
    currentTreatment: 'Goodwill or intangibles not amortised, or useful life > 10 years applied without evidence',
    requiredTreatment: 'Amortise all intangibles; default to 10 years maximum if useful life uncertain',
    gap: 'Missing systematic amortisation of intangibles and goodwill',
    severity: 'HIGH',
    remediation: 'Review all intangible assets; apply amortisation. Post Dr Amortisation Expense / Cr Accumulated Amortisation.',
    ethiopianTaxImpact: 'Pool B intangibles depreciate at 20% declining-balance — creates DTA/DTL difference from IFRS amortisation.',
  },
  {
    standard: 'SME Section 20',
    area: 'Finance Lease Recognition',
    currentTreatment: 'All leases expensed as operating leases',
    requiredTreatment: 'Finance leases capitalised (risks and rewards substantially transferred)',
    gap: 'Finance leases not identified and not on balance sheet',
    severity: 'MEDIUM',
    remediation: 'Review lease agreements for finance lease indicators. Capitalise qualifying leases.',
    ethiopianTaxImpact: 'Only cash payments deductible; on-balance-sheet capitalisation creates temporary difference.',
  },
];

/** Tier 3 (IPSAS) gap items for CSOs/charities */
const TIER3_GAP_CHECKLIST: Omit<IfrsGapItem, 'id' | 'status'>[] = [
  {
    standard: 'IPSAS 1',
    area: 'Full Accrual Basis of Accounting',
    currentTreatment: 'Cash-basis or modified cash-basis',
    requiredTreatment: 'Full accrual basis — IPSAS 1 requires Statement of Financial Position, Statement of Performance, Cash Flow Statement, Notes',
    gap: 'Missing accrual-basis financial statements',
    severity: 'CRITICAL',
    remediation: 'Implement full accrual accounting. Apply IPSAS 33 transitional relief (up to 3 years for specific items).',
    ethiopianTaxImpact: undefined,
  },
  {
    standard: 'IPSAS 23',
    area: 'Grant Revenue — Conditions vs Restrictions',
    currentTreatment: 'All grant income recognised immediately on receipt',
    requiredTreatment: 'Conditional grants → liability (deferred); Restricted grants → immediate revenue',
    gap: 'No distinction between conditional and restricted grants; possible overstatement of revenue',
    severity: 'HIGH',
    remediation: 'Review grant agreements. Identify conditions (must return if unmet) vs restrictions (purpose only).',
    ethiopianTaxImpact: undefined,
  },
  {
    standard: 'IPSAS 24',
    area: 'Budget vs Actual Comparison',
    currentTreatment: 'No budget comparison disclosure',
    requiredTreatment: 'Statement of Comparison of Budget and Actual Amounts in financial statements',
    gap: 'Missing budget comparison note/statement',
    severity: 'MEDIUM',
    remediation: 'Prepare comparison of approved budget vs actual with material variance explanations.',
    ethiopianTaxImpact: undefined,
  },
];

const GAP_CHECKLISTS: Record<AabeTier, Omit<IfrsGapItem, 'id' | 'status'>[]> = {
  TIER_1: TIER1_GAP_CHECKLIST,
  TIER_2: TIER2_GAP_CHECKLIST,
  TIER_3: TIER3_GAP_CHECKLIST,
  MICRO:  [],
};

/**
 * Generate a standard IFRS gap analysis for a company based on its AABE tier.
 *
 * Returns the standard checklist items all marked as NOT_STARTED.
 * The status of each item should be updated by the AabeService as the company
 * progresses through implementation.
 */
export function generateIfrsGapAnalysis(
  companyId: string,
  tier: AabeTier,
  existingStatuses: Record<string, GapStatus> = {},
): IfrsGapAnalysis {
  const checklist = GAP_CHECKLISTS[tier] ?? [];
  const items: IfrsGapItem[] = checklist.map((item, i) => ({
    ...item,
    id:     `${tier}_GAP_${String(i + 1).padStart(2, '0')}`,
    status: existingStatuses[`${tier}_GAP_${String(i + 1).padStart(2, '0')}`] ?? 'NOT_STARTED',
  }));

  const criticalCount  = items.filter(i => i.severity === 'CRITICAL').length;
  const highCount      = items.filter(i => i.severity === 'HIGH').length;
  const completedCount = items.filter(i => i.status === 'COMPLETE').length;
  const readinessScore = items.length > 0
    ? Math.round((completedCount / items.length) * 100)
    : 100;

  return {
    companyId,
    tier,
    asOf: new Date().toISOString().slice(0, 10),
    items,
    criticalCount,
    highCount,
    completedCount,
    readinessScore,
    generatedAt: new Date().toISOString(),
  };
}
