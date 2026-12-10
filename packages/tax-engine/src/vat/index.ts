/**
 * @ovds/tax-engine/vat — VAT Calculation Engine
 *
 * Pure functions for VAT computation using Decimal.js for exact arithmetic.
 * No side effects, no I/O, fully testable.
 */

import { Decimal } from 'decimal.js';
import type { NetVatResult, NetVatInput, VatBreakdownItem, DecimalSource } from '../types';

/**
 * Calculate net VAT payable = output VAT - input VAT
 */
export function calculateNetVat(outputVat: DecimalSource, inputVat: DecimalSource): NetVatResult;
export function calculateNetVat(input: NetVatInput): NetVatResult;
export function calculateNetVat(
  a: DecimalSource | NetVatInput,
  b?: DecimalSource,
): NetVatResult {
  // Object form: { outputVat, inputVat } (used by the backend tax service).
  const isObjectForm =
    b === undefined && typeof a === 'object' && a !== null && 'outputVat' in a;
  if (isObjectForm) {
    const input = a as NetVatInput;
    return calculateNetVat(input.outputVat, input.inputVat);
  }
  const output = new Decimal((b === undefined ? 0 : a) as DecimalSource);
  const input = new Decimal(b === undefined ? 0 : b);
  return {
    outputVat: output,
    inputVat: input,
    netVatPayable: output.minus(input),
  };
}

/**
 * Calculate VAT on a taxable amount
 */
export function calculateVat(
  taxableAmount: DecimalSource,
  rate: DecimalSource = 0.15
): { vatAmount: Decimal; grossAmount: Decimal; netAmount: Decimal } {
  const amount = new Decimal(taxableAmount);
  const vatRate = new Decimal(rate);
  const vatAmount = amount.times(vatRate);
  return {
    vatAmount,
    grossAmount: amount.plus(vatAmount),
    netAmount: amount,
  };
}

/**
 * Calculate VAT from gross (inclusive) amount
 */
export function calculateVatFromGross(
  grossAmount: DecimalSource,
  rate: DecimalSource = 0.15
): { vatAmount: Decimal; netAmount: Decimal; grossAmount: Decimal } {
  const gross = new Decimal(grossAmount);
  const vatRate = new Decimal(rate);
  const netAmount = gross.div(1 + vatRate.toNumber());
  const vatAmount = gross.minus(netAmount);
  return {
    vatAmount,
    netAmount,
    grossAmount: gross,
  };
}

/**
 * Calculate VAT breakdown by rate type for a filing period
 */
export function calculateVatBreakdown(
  items: Array<{ taxableAmount: DecimalSource; rateType: string; rate?: DecimalSource }>
): VatBreakdownItem[] {
  return items.map(item => ({
    rateType: item.rateType,
    rate: new Decimal(item.rate ?? 0.15),
    taxableAmount: new Decimal(item.taxableAmount),
    vatAmount: new Decimal(item.taxableAmount).times(new Decimal(item.rate ?? 0.15)),
  }));
}

// Types are imported from '../types' - no re-export to avoid conflicts