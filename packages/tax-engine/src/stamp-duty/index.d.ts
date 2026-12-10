/**
 * @ovds/tax-engine/stamp-duty — Stamp Duty Calculation Engine
 *
 * Pure functions for Stamp Duty computation per Proc. 110/1998.
 * No side effects, no I/O, fully testable.
 */
import type { StampDutyResult, StampDutyInput } from '../types';
/**
 * Calculate Stamp Duty for a legal contract
 */
export declare function calculateStampDuty(input: StampDutyInput): StampDutyResult;
export type { StampDutyInput, StampDutyResult } from '../types';
