/**
 * Ethiopian tax calculation — COMPATIBILITY SHIM.
 *
 * The implementation now lives in @ovds/tax-engine
 * (packages/tax-engine/src/core) — the single source of truth for every tax
 * computation in the platform. This module preserves the historical
 * `@ovds/shared` import surface so existing consumers keep working.
 *
 * DO NOT add tax logic here. Import from '@ovds/tax-engine' instead.
 */

import { z } from 'zod';
import { TaxCalculationType } from '@ovds/tax-engine';

export type {
  TaxCalculationInput,
  TaxCalculationResult,
  WhtType,
  DrrfCategory,
  Ifrs18Category,
  Ifrs18LineItem,
  PaymentMode,
  ExpenseDeductibilityResult,
  VatResult,
} from '@ovds/tax-engine';

export {
  TaxCalculationType,
  TAX_CALCULATION_TYPE_LABELS,
  computeTaxFromType,
  calcVAT,
  calcWHT,
  getWhtLabel,
  calculateCorporateBIT,
  calculateBIT,
  calcDRRF,
  calcTOT,
  calcExcise,
  calcImportSurtax,
  calcStampDuty,
  calculateInvoiceTaxBreakdown,
  checkExpenseDeductibility,
  getEthFiscalYear,
  getEthFiscalYearDates,
  getBITFilingDeadline,
  getNextVatDeadline,
  getNextDrrfDeadline,
  getVatPeriod,
  isVatRegistered,
  classifyIfrs18,
  fmtETB,
  fmtCurrencyAmount,
  computeLineNet,
  computeLineTax,
  splitGoodsServices,
  round2,
  toFraction,
} from '@ovds/tax-engine';

export const TaxCalculationTypeSchema = z.nativeEnum(TaxCalculationType);
