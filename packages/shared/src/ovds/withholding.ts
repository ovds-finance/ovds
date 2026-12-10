/**
 * Ethiopian sales-side withholding — COMPATIBILITY SHIM.
 *
 * The implementation now lives in @ovds/tax-engine/src/documents
 * (computeWithholdingTax / applyWithholdingToInvoice) — the single source
 * of truth. This module preserves the historical `@ovds/shared` import
 * surface. Do NOT add withholding logic here.
 */

export {
  WHT_STANDARD_RATE,
  WHT_GOVERNMENT_DEFAULT_RATE,
  WHT_GOODS_SALES_THRESHOLD,
  WHT_SERVICES_SALES_THRESHOLD,
  computeWithholdingTax,
  applyWithholdingToInvoice,
} from '@ovds/tax-engine';

export type {
  WithholdingType,
  WithholdingResult,
  ComputeWithholdingTaxInput,
} from '@ovds/tax-engine';
