/**
 * @ovds/tax-engine/excise — Excise Tax Calculation Engine
 *
 * Pure functions for Excise Tax computation per Proc. 1186/2020 + Amend. 1239/2021.
 * No side effects, no I/O, fully testable.
 */

import { Decimal } from 'decimal.js';
import type { ExciseResult, ExciseCategory, ExciseInput } from '../types';
import { EXCISE_RATES, EXCISE_RATE_MAX } from '../constants';

/**
 * Calculate Excise Tax for a given amount and category
 */
export function calculateExcise(input: ExciseInput): ExciseResult {
  const amount = new Decimal(input.amount ?? 0);
  const rate = new Decimal(EXCISE_RATES[input.category] ?? 0);
  const cappedRate = rate.gt(EXCISE_RATE_MAX) ? new Decimal(EXCISE_RATE_MAX) : rate;
  const exciseAmount = amount.times(cappedRate);

  return {
    exciseAmount,
    rate: cappedRate,
    applicable: exciseAmount.gt(0) && amount.gt(0),
  };
}

/**
 * Calculate Excise for multiple line items
 */
export function calculateExciseForLines(
  lines: Array<{ amount: Decimal | number | string; category: ExciseCategory }>
): ExciseResult[] {
  return lines.map(line => calculateExcise(line));
}

export type { ExciseInput, ExciseResult, ExciseCategory } from '../types';