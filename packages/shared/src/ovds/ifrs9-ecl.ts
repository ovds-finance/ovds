/**
 * IFRS 9 — Financial Instruments: Expected Credit Loss (ECL) engine.
 *
 * Implements the IFRS 9 three-stage impairment model (§5.5) and the
 * simplified approach for trade receivables (§5.5.15).
 *
 * Ethiopian context:
 *   - Non-bank entities use the IFRS 9 simplified approach (lifetime ECL via
 *     a provision matrix) — AABE Directive 804/2013 / compliance-map.ts.
 *   - Banks apply NBE ECL directives (stricter in some buckets) — handled
 *     separately by the banking domain; this engine is for non-banks.
 *   - Specific provisions are only tax-deductible when the debtor is legally
 *     exhausted (bankruptcy, court order, or ≥3 years written off).
 *   - General provisions are NOT deductible (Art. 25, Proclamation 979/2016).
 *   - Deferred Tax Asset = non-deductible provision × 30% BIT rate.
 *
 * Regulatory references:
 *   IFRS 9 §5.5 (Impairment), §B5.5.35 (provision matrix)
 *   IAS 12 (Income Taxes — deferred tax on temporary differences)
 *   IFRS 7.35H (disclosure of ECL techniques and inputs)
 */

import type { EclProvisionLine, EclProvisionMatrix, EclStage } from './ledger.types';

// ── Default provision matrix rates ───────────────────────────────────────────
// Based on Ethiopian trade receivables historical loss experience.
// Entities must replace these with their own observed loss rates.

export interface EclBucketRate {
  /** Aging bucket label */
  label: string;
  /** Minimum days overdue (inclusive) */
  minDays: number;
  /** Maximum days overdue (exclusive; use Infinity for the last bucket) */
  maxDays: number;
  /** IFRS 9 stage assigned to this bucket */
  stage: EclStage;
  /** Default probability of default for this bucket (0–1 fraction) */
  defaultPd: number;
  /** Default loss given default (0–1 fraction) */
  defaultLgd: number;
}

export const DEFAULT_ECL_BUCKET_RATES: EclBucketRate[] = [
  { label: 'Current (0–30 days)',   minDays: 0,   maxDays: 31,       stage: 'STAGE_1', defaultPd: 0.005, defaultLgd: 0.60 },
  { label: '31–60 days',            minDays: 31,  maxDays: 61,       stage: 'STAGE_1', defaultPd: 0.015, defaultLgd: 0.60 },
  { label: '61–90 days',            minDays: 61,  maxDays: 91,       stage: 'STAGE_2', defaultPd: 0.040, defaultLgd: 0.65 },
  { label: '91–120 days',           minDays: 91,  maxDays: 121,      stage: 'STAGE_2', defaultPd: 0.080, defaultLgd: 0.70 },
  { label: '121–180 days',          minDays: 121, maxDays: 181,      stage: 'STAGE_2', defaultPd: 0.150, defaultLgd: 0.75 },
  { label: '181–365 days',          minDays: 181, maxDays: 366,      stage: 'STAGE_3', defaultPd: 0.300, defaultLgd: 0.80 },
  { label: '> 365 days (impaired)', minDays: 366, maxDays: Infinity, stage: 'STAGE_3', defaultPd: 0.600, defaultLgd: 0.90 },
];

/** Ethiopian BIT rate used for deferred tax calculation. */
export const ETHIOPIAN_BIT_RATE = 0.30;

// ── Input types ───────────────────────────────────────────────────────────────

export interface EclReceivableLine {
  /** Invoice or receivable ID */
  id: string;
  /** Customer / debtor identifier */
  customerId?: string;
  /** Outstanding balance (gross) */
  outstandingBalance: number;
  /** Days the balance is overdue (0 = current) */
  daysOverdue: number;
  /** Whether the debtor has been legally exhausted (bankruptcy / court order) */
  isLegallyExhausted?: boolean;
  /** Optional override PD (0–1 fraction) — overrides the bucket default */
  pdOverride?: number;
  /** Optional override LGD (0–1 fraction) — overrides the bucket default */
  lgdOverride?: number;
}

export interface ComputeEclOptions {
  companyId: string;
  asOf: string;
  /** Custom bucket rates — defaults to DEFAULT_ECL_BUCKET_RATES */
  bucketRates?: EclBucketRate[];
  /** Explicit forward-looking macro adjustment factor (multiplier on PD, default 1.0) */
  forwardLookingFactor?: number;
}

// ── Core computation ──────────────────────────────────────────────────────────

/**
 * Compute an IFRS 9 ECL provision matrix from a list of trade receivables.
 *
 * Uses the **simplified approach** (IFRS 9 §5.5.15) — lifetime ECL for all
 * trade receivables regardless of stage — which AABE endorses for non-banks.
 *
 * The three-stage classification is still populated for disclosure purposes
 * (IFRS 7.35H), but the ECL amount = PD × LGD × EAD across all stages.
 *
 * @param receivables - Array of outstanding receivable lines with aging data.
 * @param opts        - Computation options (company, date, rate overrides).
 * @returns           - Full ECL provision matrix ready for journal entry and disclosure.
 */
export function computeEclProvisionMatrix(
  receivables: EclReceivableLine[],
  opts: ComputeEclOptions,
): EclProvisionMatrix {
  const rates   = opts.bucketRates ?? DEFAULT_ECL_BUCKET_RATES;
  const macro   = typeof opts.forwardLookingFactor === 'number' ? opts.forwardLookingFactor : 1.0;
  const period  = opts.asOf.slice(0, 7); // YYYY-MM

  const lines: EclProvisionLine[] = receivables.map(r => {
    const bucket = rates.find(b => r.daysOverdue >= b.minDays && r.daysOverdue < b.maxDays)
      ?? rates.at(-1)!;

    const pd  = typeof r.pdOverride  === 'number' ? r.pdOverride  : bucket.defaultPd * macro;
    const lgd = typeof r.lgdOverride === 'number' ? r.lgdOverride : bucket.defaultLgd;
    const ead = r.outstandingBalance;
    const provision = round4(pd * lgd * ead);

    // A specific provision is only tax-deductible when the debtor is legally
    // exhausted (Ethiopian tax law — Art. 25, Proc. 979/2016).
    const taxDeductible = r.isLegallyExhausted === true;

    return {
      agingBucket:            bucket.label,
      daysOverdue:            r.daysOverdue,
      outstandingBalance:     round2(ead),
      eclStage:               bucket.stage,
      probabilityOfDefault:   round4(pd),
      lossGivenDefault:       round4(lgd),
      exposureAtDefault:      round2(ead),
      eclProvision:           provision,
      taxDeductible,
      specificProvisionReason: r.isLegallyExhausted
        ? 'Debtor legally exhausted — specific provision qualifies for tax deduction (Art. 25 Proc. 979/2016)'
        : undefined,
    } satisfies EclProvisionLine;
  });

  const totalOutstanding         = round2(lines.reduce((s, l) => s + l.outstandingBalance, 0));
  const totalEclProvision        = round2(lines.reduce((s, l) => s + l.eclProvision, 0));
  const taxDeductibleProvision   = round2(lines.filter(l => l.taxDeductible).reduce((s, l) => s + l.eclProvision, 0));
  const nonDeductibleProvision   = round2(totalEclProvision - taxDeductibleProvision);
  // IAS 12: temporary difference on non-deductible provision → DTA at 30% BIT
  const ias12TemporaryDifference = nonDeductibleProvision;
  const deferredTaxAsset         = round2(nonDeductibleProvision * ETHIOPIAN_BIT_RATE);

  return {
    companyId:              opts.companyId,
    asOf:                   opts.asOf,
    period,
    lines,
    totalOutstanding,
    totalEclProvision,
    taxDeductibleProvision,
    nonDeductibleProvision,
    ias12TemporaryDifference,
    deferredTaxAsset,
    generatedAt: new Date().toISOString(),
  };
}

// ── Summary helpers ───────────────────────────────────────────────────────────

export interface EclStageSummary {
  stage: EclStage;
  label: string;
  description: string;
  lineCount: number;
  totalOutstanding: number;
  totalEclProvision: number;
  effectiveLossRate: number;
}

/**
 * Summarise an ECL provision matrix by stage for IFRS 7 disclosure.
 */
export function summariseEclByStage(matrix: EclProvisionMatrix): EclStageSummary[] {
  const stages: EclStage[] = ['STAGE_1', 'STAGE_2', 'STAGE_3'];
  const descriptions: Record<EclStage, string> = {
    STAGE_1: '12-month ECL — no significant increase in credit risk',
    STAGE_2: 'Lifetime ECL — significant increase in credit risk (not impaired)',
    STAGE_3: 'Lifetime ECL — credit-impaired (objective evidence of default)',
  };
  return stages.map(stage => {
    const stageLines = matrix.lines.filter(l => l.eclStage === stage);
    const totalOut = round2(stageLines.reduce((s, l) => s + l.outstandingBalance, 0));
    const totalProv = round2(stageLines.reduce((s, l) => s + l.eclProvision, 0));
    return {
      stage,
      label: stage.replace('_', ' '),
      description: descriptions[stage],
      lineCount: stageLines.length,
      totalOutstanding: totalOut,
      totalEclProvision: totalProv,
      effectiveLossRate: totalOut > 0 ? round4(totalProv / totalOut) : 0,
    };
  });
}

/**
 * Build the suggested Adjusting Journal Entry (AJE) for ECL.
 *
 * Dr  Impairment Loss on Receivables (P&L)
 * Cr  Allowance for Doubtful Debts (Contra-asset)
 *
 * If the entity has a DTA from non-deductible provisions:
 * Dr  Deferred Tax Asset (IAS 12)
 * Cr  Income Tax Expense (Deferred)
 */
export interface EclJournalEntry {
  description: string;
  lines: Array<{ account: string; debit: number; credit: number; note: string }>;
  standardRef: string;
}

export function buildEclJournalEntry(
  matrix: EclProvisionMatrix,
  existingProvision = 0,
): EclJournalEntry {
  const movement = round2(matrix.totalEclProvision - existingProvision);
  const isIncrease = movement > 0;
  const absMovement = Math.abs(movement);

  const lines: EclJournalEntry['lines'] = [];

  if (isIncrease) {
    lines.push({ account: 'Impairment Loss on Receivables', debit: absMovement, credit: 0, note: 'P&L — IFRS 9 §5.5' });
    lines.push({ account: 'Allowance for Doubtful Debts',  debit: 0, credit: absMovement, note: 'Contra-asset — balance sheet' });
  } else if (movement < 0) {
    lines.push({ account: 'Allowance for Doubtful Debts',  debit: absMovement, credit: 0, note: 'Provision reversal' });
    lines.push({ account: 'Impairment Loss on Receivables', debit: 0, credit: absMovement, note: 'P&L reversal' });
  }

  // DTA leg (IAS 12) — only when there is a non-deductible provision increase
  if (isIncrease && matrix.deferredTaxAsset > 0) {
    lines.push({ account: 'Deferred Tax Asset',   debit: matrix.deferredTaxAsset, credit: 0, note: 'IAS 12 — 30% × non-deductible ECL' });
    lines.push({ account: 'Income Tax — Deferred', debit: 0, credit: matrix.deferredTaxAsset, note: 'IAS 12 temporary difference' });
  }

  return {
    description: `ECL provision ${isIncrease ? 'increase' : 'reversal'} as of ${matrix.asOf} — IFRS 9 / IAS 12`,
    lines,
    standardRef: 'IFRS 9 §5.5; IAS 12 §24; IFRS 7.35H',
  };
}

// ── Utility ───────────────────────────────────────────────────────────────────

function round2(n: number) { return Math.round((n + Number.EPSILON) * 100)   / 100; }
function round4(n: number) { return Math.round((n + Number.EPSILON) * 10000) / 10000; }
