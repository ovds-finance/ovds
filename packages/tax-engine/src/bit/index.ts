/**
 * @ovds/tax-engine/bit — Business Income Tax (CIT) Calculation Engine
 *
 * Pure functions for BIT computation per Proc. 979/2016 and 1395/2025.
 * No side effects, no I/O, fully testable.
 */

import { Decimal } from 'decimal.js';
import type { CorporateBitResult, IndividualBitResult, BitBracket, CorporateBitInput } from '../types';
import { BIT_BRACKETS, BIT_MAX_RATE, MAT_RATE } from '../constants';

/**
 * Calculate Corporate BIT (CIT) with MAT
 * Regular tax = 30% of taxable profit
 * MAT = 2.5% of annual revenue
 * Payable = max(regularTax, MAT)
 */
export function calculateCorporateBit(input: CorporateBitInput): CorporateBitResult {
  const taxableProfit = new Decimal(input.taxableProfit ?? 0);
  const annualRevenue = input.annualRevenue ? new Decimal(input.annualRevenue) : new Decimal(0);

  const regularTax = taxableProfit.gt(0)
    ? taxableProfit.times(BIT_MAX_RATE)
    : new Decimal(0);

  const matTax = annualRevenue.gt(0)
    ? annualRevenue.times(MAT_RATE)
    : new Decimal(0);

  const matApplies = matTax.gt(regularTax);
  const taxPayable = matApplies ? matTax : regularTax;

  return {
    regularTax,
    matTax,
    taxPayable,
    matApplies,
    effectiveRate: taxableProfit.gt(0) ? taxPayable.div(taxableProfit) : new Decimal(0),
  };
}

/**
 * Calculate Individual BIT (Progressive) per Schedule
 */
export function calculateIndividualBit(
  annualProfit: Decimal | number | string
): IndividualBitResult {
  const profit = new Decimal(annualProfit ?? 0);
  let tax = new Decimal(0);

  for (let i = BIT_BRACKETS.length - 1; i >= 0; i--) {
    const bracket = BIT_BRACKETS[i];
    if (profit.gte(bracket.min)) {
      tax = profit.times(bracket.rate).minus(bracket.deduction);
      if (tax.lt(0)) tax = new Decimal(0);
      break;
    }
  }

  return {
    tax,
    effectiveRate: profit.gt(0) ? tax.div(profit) : new Decimal(0),
  };
}

/**
 * Get the applicable bracket for a given profit amount
 */
export function getApplicableBracket(
  annualProfit: Decimal | number | string
): BitBracket | null {
  const profit = new Decimal(annualProfit ?? 0);

  for (let i = BIT_BRACKETS.length - 1; i >= 0; i--) {
    const bracket = BIT_BRACKETS[i];
    if (profit.gte(bracket.min)) {
      return bracket;
    }
  }
  return null;
}

export type { CorporateBitInput, CorporateBitResult, IndividualBitResult, BitBracket } from '../types';