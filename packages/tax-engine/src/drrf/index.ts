/**
 * @ovds/tax-engine/drrf — Disaster Risk Response Fund (DRRF) Levy Calculation Engine
 *
 * Pure functions for DRRF computation per Regulation No. 570/2025.
 * No side effects, no I/O, fully testable.
 */

import { Decimal } from 'decimal.js';
import type { DrrfResult, DrrfCategory, DrrfInput } from '../types';
import { DRRF_CATEGORIES } from '../constants';

/**
 * Calculate DRRF levy for a given amount and category
 */
export function calculateDrrf(input: DrrfInput): DrrfResult {
  const amount = new Decimal(input.amount ?? 0);
  const rate = new Decimal(DRRF_CATEGORIES[input.category as keyof typeof DRRF_CATEGORIES] ?? DRRF_CATEGORIES.OTHER);
  const levyAmount = amount.times(rate);

  return {
    levyAmount,
    rate,
    netAmount: amount.minus(levyAmount),
  };
}

/**
 * Calculate DRRF for multiple line items
 */
export function calculateDrrfForLines(
  lines: Array<{ amount: Decimal | number | string; category: DrrfCategory }>
): DrrfResult[] {
  return lines.map(line => calculateDrrf(line));
}

// Types are imported from '../types' - no re-export to avoid conflicts