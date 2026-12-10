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
export declare function calculateNetVat(outputVat: DecimalSource, inputVat: DecimalSource): NetVatResult;
export declare function calculateNetVat(input: NetVatInput): NetVatResult;
/**
 * Calculate VAT on a taxable amount
 */
export declare function calculateVat(taxableAmount: DecimalSource, rate?: DecimalSource): {
    vatAmount: Decimal;
    grossAmount: Decimal;
    netAmount: Decimal;
};
/**
 * Calculate VAT from gross (inclusive) amount
 */
export declare function calculateVatFromGross(grossAmount: DecimalSource, rate?: DecimalSource): {
    vatAmount: Decimal;
    netAmount: Decimal;
    grossAmount: Decimal;
};
/**
 * Calculate VAT breakdown by rate type for a filing period
 */
export declare function calculateVatBreakdown(items: Array<{
    taxableAmount: DecimalSource;
    rateType: string;
    rate?: DecimalSource;
}>): VatBreakdownItem[];
