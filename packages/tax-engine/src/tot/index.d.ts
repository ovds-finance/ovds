/**
 * @ovds/tax-engine/tot — Turnover Tax Calculation Engine
 *
 * Pure functions for TOT computation per Proc. 1395/2025.
 * No side effects, no I/O, fully testable.
 */
import type { TotResult, TotInput, SingleTotInput, SingleTotResult } from '../types';
/**
 * Calculate TOT for a filing period
 */
export declare function calculateTot(input: TotInput): TotResult;
/**
 * Calculate TOT for a single transaction
 */
export declare function calculateSingleTot(input: SingleTotInput): SingleTotResult;
export type { TotInput, TotResult, TotType, SingleTotInput, SingleTotResult } from '../types';
