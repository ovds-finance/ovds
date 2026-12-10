/**
 * @ovds/tax-engine/interest — Late Payment Interest Calculation Engine
 *
 * Pure functions for interest computation per ERCA enforcement rules.
 * 21% p.a. = 1.75% per month, accruing for each month or part thereof.
 * Supports simple and month-on-month compounding, with a per-month
 * breakdown. No side effects, no I/O, fully testable.
 */
import { Decimal } from 'decimal.js';
export interface InterestInput {
    /** Principal (tax due) — alias of `taxDue`. */
    principal?: Decimal | number | string;
    taxDue?: Decimal | number | string;
    /** Days overdue — alias of `daysLate`. */
    daysOverdue?: number;
    daysLate?: number;
    /** Compound interest month-on-month (default: simple). */
    compoundMonthly?: boolean;
}
export interface InterestBreakdown {
    period: string;
    days: number;
    rate: Decimal;
    interest: Decimal;
    cumulativeInterest: Decimal;
}
export interface InterestResult {
    /** Total accrued interest (alias `interestAmount`). */
    interest: Decimal;
    interestAmount: Decimal;
    /** Principal plus interest. */
    totalDue: Decimal;
    monthlyRate: Decimal;
    annualRate: Decimal;
    months: number;
    breakdown: InterestBreakdown[];
}
export declare function calculateInterest(input: InterestInput): InterestResult;
