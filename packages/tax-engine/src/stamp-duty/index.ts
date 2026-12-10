/**
 * @ovds/tax-engine/stamp-duty — Stamp Duty Calculation Engine
 *
 * Pure functions for Stamp Duty computation per Proc. 110/1998.
 * No side effects, no I/O, fully testable.
 */

import { Decimal } from 'decimal.js';
import type { StampDutyResult, StampDutyInput } from '../types';
import { STAMP_DUTY_MIN } from '../constants';

/**
 * Calculate Stamp Duty for a legal contract
 */
export function calculateStampDuty(input: StampDutyInput): StampDutyResult {
  const value = new Decimal(input.contractValue ?? 0);
  const required = input.isContract && value.gt(0);

  if (!required) {
    return { stampDutyAmount: new Decimal(0), rate: new Decimal(0), required: false };
  }

  const rate = new Decimal(0.01); // 1%
  const computedStamp = value.times(rate);
  const stampDutyAmount = computedStamp.lt(STAMP_DUTY_MIN)
    ? new Decimal(STAMP_DUTY_MIN)
    : computedStamp;

  return {
    stampDutyAmount,
    rate,
    required: true,
  };
}

export type { StampDutyInput, StampDutyResult } from '../types';