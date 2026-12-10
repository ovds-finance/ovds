/**
 * @ovds/tax-engine/interest — Late Payment Interest Calculation Engine
 *
 * Pure functions for interest computation per ERCA enforcement rules.
 * 21% p.a. = 1.75% per month, accruing for each month or part thereof.
 * Supports simple and month-on-month compounding, with a per-month
 * breakdown. No side effects, no I/O, fully testable.
 */

import { Decimal } from 'decimal.js';
import { INTEREST_MONTHLY } from '../constants';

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

export function calculateInterest(input: InterestInput): InterestResult {
  const principal = new Decimal(
    (input.principal ?? input.taxDue ?? 0) as Decimal | number | string,
  );
  const daysOverdue = Math.max(0, Math.floor(input.daysOverdue ?? input.daysLate ?? 0));

  const monthlyRate = new Decimal(INTEREST_MONTHLY);
  const annualRate = monthlyRate.times(12);
  const breakdown: InterestBreakdown[] = [];

  let cumulative = new Decimal(0);
  const months = Math.ceil(daysOverdue / 30);
  const daysInMonth = 30;

  for (let m = 1; m <= months; m++) {
    const base = input.compoundMonthly ? principal.plus(cumulative) : principal;
    const interest = base.times(monthlyRate);
    cumulative = cumulative.plus(interest);
    breakdown.push({
      period: `M${m}`,
      days: Math.min(daysInMonth, daysOverdue - (m - 1) * daysInMonth),
      rate: monthlyRate,
      interest,
      cumulativeInterest: cumulative,
    });
  }

  return {
    interest: cumulative,
    interestAmount: cumulative,
    totalDue: principal.plus(cumulative),
    monthlyRate,
    annualRate,
    months,
    breakdown,
  };
}
