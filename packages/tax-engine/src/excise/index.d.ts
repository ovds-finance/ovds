/**
 * @ovds/tax-engine/excise — Excise Tax Calculation Engine
 *
 * Pure functions for Excise Tax computation per Proc. 1186/2020 + Amend. 1239/2021.
 * No side effects, no I/O, fully testable.
 */
import { Decimal } from 'decimal.js';
import type { ExciseResult, ExciseCategory, ExciseInput } from '../types';
/**
 * Calculate Excise Tax for a given amount and category
 */
export declare function calculateExcise(input: ExciseInput): ExciseResult;
/**
 * Calculate Excise for multiple line items
 */
export declare function calculateExciseForLines(lines: Array<{
    amount: Decimal | number | string;
    category: ExciseCategory;
}>): ExciseResult[];
export type { ExciseInput, ExciseResult, ExciseCategory } from '../types';
