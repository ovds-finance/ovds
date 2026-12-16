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
import type { EclProvisionMatrix, EclStage } from './ledger.types';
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
export declare const DEFAULT_ECL_BUCKET_RATES: EclBucketRate[];
/** Ethiopian BIT rate used for deferred tax calculation. */
export declare const ETHIOPIAN_BIT_RATE = 0.3;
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
export declare function computeEclProvisionMatrix(receivables: EclReceivableLine[], opts: ComputeEclOptions): EclProvisionMatrix;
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
export declare function summariseEclByStage(matrix: EclProvisionMatrix): EclStageSummary[];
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
    lines: Array<{
        account: string;
        debit: number;
        credit: number;
        note: string;
    }>;
    standardRef: string;
}
export declare function buildEclJournalEntry(matrix: EclProvisionMatrix, existingProvision?: number): EclJournalEntry;
//# sourceMappingURL=ifrs9-ecl.d.ts.map