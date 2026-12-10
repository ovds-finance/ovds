/**
 * @ovds/tax-engine/drrf — Disaster Risk Response Fund (DRRF) Levy Calculation Engine
 *
 * Pure functions for DRRF computation per Regulation No. 570/2025.
 * No side effects, no I/O, fully testable.
 */
import { Decimal } from 'decimal.js';
import type { DrrfResult, DrrfCategory, DrrfInput } from '../types';
/**
 * Calculate DRRF levy for a given amount and category
 */
export declare function calculateDrrf(input: DrrfInput): DrrfResult;
/**
 * Calculate DRRF for multiple line items
 */
export declare function calculateDrrfForLines(lines: Array<{
    amount: Decimal | number | string;
    category: DrrfCategory;
}>): DrrfResult[];
