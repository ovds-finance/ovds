/**
 * @ovds/tax-engine/wht — Withholding Tax Calculation Engine
 *
 * Pure functions for WHT computation per Proc. 1395/2025.
 * No side effects, no I/O, fully testable.
 */
import { Decimal } from 'decimal.js';
import type { WhtResult, WhtType, WhtInput } from '../types';
/**
 * Get WHT rate for a category
 */
export declare function getWhtRate(category: WhtType, isNonResident?: boolean): Decimal;
/**
 * Get WHT threshold for a category (0 = no threshold)
 */
export declare function getWhtThreshold(category: WhtType): number;
/**
 * Calculate WHT
 * Returns zero WHT if below threshold (for GOODS/SERVICES)
 */
export declare function calculateWht(input: WhtInput): WhtResult;
/**
 * Calculate WHT for multiple line items
 */
export declare function calculateWhtForLines(lines: Array<{
    grossAmount: Decimal | number | string;
    category: WhtType;
    isNonResident?: boolean;
}>): WhtResult[];
