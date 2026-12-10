/**
 * @ovds/tax-engine/penalties — Tax Penalties Calculation Engine
 *
 * Pure functions for penalty computation per ERCA enforcement rules.
 * No side effects, no I/O, fully testable.
 */
import type { PenaltyResult, PenaltyInput } from '../types';
/**
 * Calculate all applicable penalties
 */
export declare function calculatePenalties(input: PenaltyInput): PenaltyResult;
export type { PenaltyInput, PenaltyResult, PenaltyBreakdown } from '../types';
