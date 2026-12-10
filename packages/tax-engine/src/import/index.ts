/**
 * @ovds/tax-engine/import — Import Tax Calculation Engine
 *
 * Pure functions for Import Surtax computation.
 * No side effects, no I/O, fully testable.
 */

import { Decimal } from 'decimal.js';
import type { ImportSurtaxResult, ImportSurtaxInput } from '../types';
import { IMPORT_SURTAX_RATE } from '../constants';

/**
 * Calculate Import Surtax
 * Base = CIF + Customs Duty + Excise Duty
 * Surtax = 10% of base
 */
export function calculateImportSurtax(input: ImportSurtaxInput): ImportSurtaxResult {
  const cif = new Decimal(input.cifValue ?? 0);
  const customs = new Decimal(input.customsDuty ?? 0);
  const excise = new Decimal(input.exciseDuty ?? 0);

  const importBase = cif.plus(customs).plus(excise);
  const importSurtaxAmount = importBase.times(IMPORT_SURTAX_RATE);

  return {
    importSurtaxAmount,
    rate: new Decimal(IMPORT_SURTAX_RATE),
    importBase,
  };
}

export type { ImportSurtaxInput, ImportSurtaxResult } from '../types';