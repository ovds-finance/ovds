/**
 * schedule-c.ts — Schedule C Business Income Tax Declaration computation engine.
 *
 * Exact santim integer arithmetic (see money.ts). Computes derived totals for
 * computed (read-only) lines and runs sector-specific validations.
 *
 * Computed lines per sector:
 *   GENERAL_COMMERCIAL: 10, 14, 30, 32, 35, 36, 37, 38, 40, 48, 53, 54, 58, 59
 *   BANK:               10, 14, 30, 31, 34, 36, 38, 40, 48, 53, 54, 58, 59
 *   INSURANCE:          7, 11, 27, 28, 31, 36, 44, 49, 50, 54, 55
 *
 * Validation rules (Consolidated forms only):
 *   BANK:     line 57 ≤ line 56; line 58 ≤ line 56 − line 57
 *   INSURANCE: line 53 ≤ line 52; line 55 ≤ line 54 − line 53
 */
import { ScheduleCComputation, ScheduleCDeclaration, ScheduleCSector, ScheduleCFormType } from './schedule-c.types';
/**
 * Compute a Schedule C declaration. Returns derived totals for computed lines
 * plus validation errors.
 *
 * User-entered (non-computed) lines are taken as-is from `declaration.lines`.
 * Computed lines are overwritten with derived values.
 */
export declare function computeScheduleC(declaration: ScheduleCDeclaration): ScheduleCComputation;
/**
 * Validate a Schedule C declaration before submission.
 * Returns list of error strings (empty = valid).
 */
export declare function validateScheduleC(declaration: ScheduleCDeclaration): string[];
/**
 * Create a new empty Schedule C declaration for a sector/variant.
 */
export declare function createEmptyScheduleCDeclaration(companyId: string, sector: ScheduleCSector, formType: ScheduleCFormType, year: number): ScheduleCDeclaration;
