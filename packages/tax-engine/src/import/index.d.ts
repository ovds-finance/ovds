/**
 * @ovds/tax-engine/import — Import Tax Calculation Engine
 *
 * Pure functions for Import Surtax computation.
 * No side effects, no I/O, fully testable.
 */
import type { ImportSurtaxResult, ImportSurtaxInput } from '../types';
/**
 * Calculate Import Surtax
 * Base = CIF + Customs Duty + Excise Duty
 * Surtax = 10% of base
 */
export declare function calculateImportSurtax(input: ImportSurtaxInput): ImportSurtaxResult;
export type { ImportSurtaxInput, ImportSurtaxResult } from '../types';
