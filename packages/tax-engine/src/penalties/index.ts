/**
 * @ovds/tax-engine/penalties — Tax Penalties Calculation Engine
 *
 * Pure functions for penalty computation per ERCA enforcement rules.
 * No side effects, no I/O, fully testable.
 */

import { Decimal } from 'decimal.js';
import type { PenaltyResult, PenaltyInput, PenaltyBreakdown } from '../types';
import {
  LATE_FILING_MIN,
  LATE_FILING_RATE,
  UNDER_DECLARATION_RATE,
  FALSE_RETURN_RATE,
  OBSTRUCTION_PENALTY,
  NON_COMPLIANCE_RATE,
} from '../constants';

/**
 * Calculate all applicable penalties
 */
export function calculatePenalties(input: PenaltyInput): PenaltyResult {
  const taxDue = new Decimal(input.taxDue ?? 0);
  const monthsLate = Math.ceil(input.daysLate / 30);

  const breakdown: PenaltyBreakdown[] = [];

  // Late filing: 5% per month late, minimum 500 ETB
  let lateFilingPenalty = new Decimal(0);
  if (input.daysLate > 0) {
    const hasFiled = input.hasFiledReturn ?? false;
    lateFilingPenalty = taxDue.times(LATE_FILING_RATE).times(Math.max(1, monthsLate));
    if (lateFilingPenalty.lt(LATE_FILING_MIN)) {
      lateFilingPenalty = new Decimal(LATE_FILING_MIN);
    }
    const description = hasFiled
      ? `Late payment (${monthsLate} month(s))`
      : `Late filing (${monthsLate} month(s))`;
    breakdown.push({ type: 'LATE_FILING', description, amount: lateFilingPenalty });
  }

  // Under-declaration: 10% of the under-declared amount
  let underDeclarationPenalty = new Decimal(0);
  if (input.underDeclaredAmount && new Decimal(input.underDeclaredAmount).gt(0)) {
    underDeclarationPenalty = new Decimal(input.underDeclaredAmount).times(UNDER_DECLARATION_RATE);
    breakdown.push({
      type: 'UNDER_DECLARATION',
      description: 'Under-declared amount',
      amount: underDeclarationPenalty,
    });
  }

  // False return: 25% of tax due
  let falseReturnPenalty = new Decimal(0);
  if (input.isFalseReturn) {
    falseReturnPenalty = taxDue.times(FALSE_RETURN_RATE);
    breakdown.push({
      type: 'FALSE_RETURN',
      description: 'False or fraudulent return',
      amount: falseReturnPenalty,
    });
  }

  // Obstruction: flat fine
  let obstructionPenalty = new Decimal(0);
  if (input.isObstruction) {
    obstructionPenalty = new Decimal(OBSTRUCTION_PENALTY);
    breakdown.push({
      type: 'OBSTRUCTION',
      description: 'Obstruction of tax administration',
      amount: obstructionPenalty,
    });
  }

  // Recurring non-compliance: 2% of tax due
  let nonCompliancePenalty = new Decimal(0);
  if (input.isNonCompliant) {
    nonCompliancePenalty = taxDue.times(NON_COMPLIANCE_RATE);
    breakdown.push({
      type: 'NON_COMPLIANCE',
      description: 'Recurring non-compliance',
      amount: nonCompliancePenalty,
    });
  }

  const totalPenalty = lateFilingPenalty
    .plus(underDeclarationPenalty)
    .plus(falseReturnPenalty)
    .plus(obstructionPenalty)
    .plus(nonCompliancePenalty);

  return {
    lateFilingPenalty,
    underDeclarationPenalty,
    falseReturnPenalty,
    obstructionPenalty,
    nonCompliancePenalty,
    totalPenalty,
    breakdown,
  };
}

export type { PenaltyInput, PenaltyResult, PenaltyBreakdown } from '../types';