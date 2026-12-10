/**
 * @ovds/tax-engine/bit — Business Income Tax (CIT) Calculation Engine
 *
 * Pure functions for BIT computation per Proc. 979/2016 and 1395/2025.
 * No side effects, no I/O, fully testable.
 */
import { Decimal } from 'decimal.js';
import type { CorporateBitResult, IndividualBitResult, BitBracket, CorporateBitInput } from '../types';
/**
 * Calculate Corporate BIT (CIT) with MAT
 * Regular tax = 30% of taxable profit
 * MAT = 2.5% of annual revenue
 * Payable = max(regularTax, MAT)
 */
export declare function calculateCorporateBit(input: CorporateBitInput): CorporateBitResult;
/**
 * Calculate Individual BIT (Progressive) per Schedule
 */
export declare function calculateIndividualBit(annualProfit: Decimal | number | string): IndividualBitResult;
/**
 * Get the applicable bracket for a given profit amount
 */
export declare function getApplicableBracket(annualProfit: Decimal | number | string): BitBracket | null;
export type { CorporateBitInput, CorporateBitResult, IndividualBitResult, BitBracket } from '../types';
