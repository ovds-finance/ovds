/**
 * @ovds/tax-engine/wht — Withholding Tax Calculation Engine
 *
 * Pure functions for WHT computation per Proc. 1395/2025.
 * No side effects, no I/O, fully testable.
 */

import { Decimal } from 'decimal.js';
import type { WhtResult, WhtType, WhtInput } from '../types';
import {
  WHT_GOODS_RATE,
  WHT_SERVICE_RATE,
  WHT_GOVERNMENT_RATE,
  WHT_DIVIDEND_RATE,
  WHT_INTEREST_RATE,
  WHT_SERVICE_NR_RATE,
  WHT_SERVICE_THRESHOLD,
  WHT_GOODS_THRESHOLD,
} from '../constants';

const WHT_THRESHOLDS: Record<WhtType, number> = {
  GOODS: WHT_GOODS_THRESHOLD,
  SERVICES: WHT_SERVICE_THRESHOLD,
  RENT: 0,
  DIVIDEND: 0,
  INTEREST: 0,
  GOVERNMENT: 0,
  SERVICES_NR: 0,
};

/**
 * Get WHT rate for a category
 */
export function getWhtRate(category: WhtType, isNonResident: boolean = false): Decimal {
  if (category === 'GOODS') return new Decimal(WHT_GOODS_RATE);
  if (isNonResident) return new Decimal(WHT_SERVICE_NR_RATE);

  switch (category) {
    case 'SERVICES':
      return new Decimal(WHT_SERVICE_RATE); // 3%
    case 'SERVICES_NR':
      return new Decimal(WHT_SERVICE_NR_RATE); // 15%
    case 'RENT':
    case 'GOVERNMENT':
      return new Decimal(WHT_GOVERNMENT_RATE); // 30%
    case 'DIVIDEND':
      return new Decimal(WHT_DIVIDEND_RATE); // 15%
    case 'INTEREST':
      return new Decimal(WHT_INTEREST_RATE); // 10%
    default:
      return new Decimal(WHT_SERVICE_RATE); // 3% fallback
  }
}

/**
 * Get WHT threshold for a category (0 = no threshold)
 */
export function getWhtThreshold(category: WhtType): number {
  return WHT_THRESHOLDS[category] ?? 0;
}

/**
 * Calculate WHT
 * Returns zero WHT if below threshold (for GOODS/SERVICES)
 */
export function calculateWht(input: WhtInput): WhtResult {
  const gross = new Decimal(input.grossAmount ?? 0);
  const threshold = getWhtThreshold(input.category);

  // Below threshold: no withholding
  if (threshold > 0 && gross.lessThan(threshold)) {
    return {
      grossAmount: gross,
      whtRate: new Decimal(0),
      whtAmount: new Decimal(0),
      netPayable: gross,
    };
  }

  const rate = getWhtRate(input.category, input.isNonResident ?? false);
  const whtAmount = gross.times(rate);

  return {
    grossAmount: gross,
    whtRate: rate,
    whtAmount,
    netPayable: gross.minus(whtAmount),
  };
}

/**
 * Calculate WHT for multiple line items
 */
export function calculateWhtForLines(
  lines: Array<{ grossAmount: Decimal | number | string; category: WhtType; isNonResident?: boolean }>
): WhtResult[] {
  return lines.map(line => calculateWht(line));
}

// Types are imported from '../types' - no re-export to avoid conflicts