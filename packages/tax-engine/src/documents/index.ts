/**
 * @ovds/tax-engine/documents — Document-level tax computation.
 *
 * The canonical invoice / bill / estimate tax computation used by checkout,
 * invoicing, billing (AP), fiscal registration (EIMS) and reporting.
 * Every subsystem MUST call these functions instead of computing
 * subtotal / VAT / DRRF / grand-total locally — that is how calculation
 * drift between the sales screen, the stored invoice, the PDF and the
 * MoR submission is prevented.
 *
 * Conventions:
 *   • Rates may be passed as PERCENT (15) or FRACTION (0.15); they are
 *     normalised internally via toFraction().
 *   • VAT is computed PER LINE on the line's net amount and rounded to
 *     2dp per line (santim precision), then summed.
 *   • The invoice-level discount is applied to the subtotal BEFORE the
 *     DRRF levy base (so the base matches what the customer sees).
 *   • DRRF (1% Disaster Risk Response Fund levy) applies to invoices only,
 *     not to bills or estimates (estimates are not fiscal documents).
 *
 * Pure functions. No side effects, no I/O.
 */

import {
  round2,
  toFraction,
  computeLineNet,
  computeLineTax,
} from '../core';
import { DRRF_RATE } from '../constants';

// ─── Line net helper (re-exported for convenience) ──────────────────────────

export interface DocumentLineItem {
  price?: number;
  unitPrice?: number;
  quantity?: number;
  discountValue?: number;
  discount?: number;
  showDiscount?: boolean;
  discountType?: string;
  /** When false the line carries no tax (tax-exempt line). */
  showTax?: boolean;
  itemType?: string;
  category?: string;
  type?: string;
  isService?: boolean;
  [key: string]: unknown;
}

export interface DocumentDiscount {
  value?: number;
  type?: 'PERCENT' | 'FIXED';
}

export interface InvoiceTotalsOptions {
  /** VAT rate — percent (15) or fraction (0.15). Default: 15%. */
  vatRate?: number | string;
  /** Invoice-level discount applied to the subtotal. */
  discountValue?: number;
  discountType?: 'PERCENT' | 'FIXED';
  /** Whether the 1% DRRF levy applies (default true — fiscal invoices). */
  applyDrrf?: boolean;
  /** Override the DRRF rate (fraction). Default: ETH_TAX.DRRF_RATE. */
  drrfRate?: number;
}

export interface InvoiceTotals {
  subtotal: number;
  subtotalAfterDisc: number;
  vatAmount: number;
  drrfAmount: number;
  grandTotal: number;
}

/**
 * Canonical invoice / estimate totals.
 *
 *   subtotal         = Σ line net (after line discounts)
 *   subtotalAfterDisc = max(0, subtotal − invoice discount)
 *   vatAmount        = Σ per-line VAT (lines with showTax !== false), 2dp/line
 *   drrfAmount       = round2(subtotalAfterDisc × drrfRate)   [if applyDrrf]
 *   grandTotal       = round2(subtotalAfterDisc + vatAmount + drrfAmount)
 */
export function computeInvoiceTotals(
  items: DocumentLineItem[],
  options: InvoiceTotalsOptions = {},
): InvoiceTotals {
  const {
    vatRate = 15,
    discountValue = 0,
    discountType = 'FIXED',
    applyDrrf = true,
    drrfRate = DRRF_RATE,
  } = options;

  let subtotal = 0;
  let vatAmount = 0;
  for (const item of items || []) {
    const net = computeLineNet(item as any);
    subtotal += net;
    if (item.showTax !== false) {
      vatAmount += computeLineTax(net, vatRate);
    }
  }
  subtotal = round2(subtotal);

  const invoiceDisc = discountType === 'PERCENT'
    ? subtotal * (Number(discountValue) / 100)
    : Number(discountValue);
  const subtotalAfterDisc = Math.max(0, round2(subtotal - invoiceDisc));

  const drrfAmount = applyDrrf ? round2(subtotalAfterDisc * drrfRate) : 0;
  const grandTotal = round2(subtotalAfterDisc + vatAmount + drrfAmount);

  return { subtotal, subtotalAfterDisc, vatAmount, drrfAmount, grandTotal };
}

export interface BillTotalsOptions {
  /** VAT rate — percent (15) or fraction (0.15). Default: 15%. */
  vatRate?: number | string;
}

export interface BillTotals {
  subtotal: number;
  vatAmount: number;
  total: number;
}

/**
 * Canonical vendor bill (AP) totals. Same per-line VAT arithmetic as
 * computeInvoiceTotals so input VAT mirrors output VAT exactly — no DRRF
 * (the levy is charged on sales, not purchases) and lines with
 * showTax === false carry no input VAT.
 */
export function computeBillTotals(
  items: DocumentLineItem[],
  options: BillTotalsOptions = {},
): BillTotals {
  const { vatRate = 15 } = options;
  const totals = computeInvoiceTotals(items, {
    vatRate,
    discountValue: 0,
    applyDrrf: false,
  });
  return { subtotal: totals.subtotal, vatAmount: totals.vatAmount, total: totals.grandTotal };
}

// ─── Sales-side statutory withholding (Proc. 1395/2025) ────────────────────
// Moved from packages/shared/src/ovds/withholding.ts — single source of truth.

/** Standard 3% withholding rate (fraction, not percent). */
export const WHT_STANDARD_RATE = 0.03;

/** Default B2G withholding rate as a fraction (50%). */
export const WHT_GOVERNMENT_DEFAULT_RATE = 0.5;

/** Sales-side goods threshold (ETB) — at or above this, 3% applies. */
export const WHT_GOODS_SALES_THRESHOLD = 20_000;

/** Sales-side services threshold (ETB). */
export const WHT_SERVICES_SALES_THRESHOLD = 10_000;

export type WithholdingType = 'STANDARD' | 'GOVERNMENT' | 'EXEMPT' | 'NONE';

export interface WithholdingResult {
  /** Whether WHT applies to this transaction. */
  applicable: boolean;
  /** Effective rate as a fraction (0.03 / 0.5); null when not applicable. */
  rate: number | null;
  /** Withholding amount in ETB; null when not applicable. */
  amount: number | null;
  /** Subtotal base the amount was computed from. */
  base: number;
  /** Classification of the withholding. */
  type: WithholdingType;
  /** Per-category bases actually chargeable. */
  detail: { goodsBase: number; servicesBase: number };
}

export interface ComputeWithholdingTaxInput {
  goodsSubtotal: number;
  servicesSubtotal: number;
  /** Optional precomputed total; defaults to goods + services. */
  totalSubtotal?: number;
  isGovernmentEntity?: boolean;
  isCompanyCustomer?: boolean;
  /** Overrides the default B2G percentage (fraction, e.g. 0.25). */
  governmentRate?: number;
}

/**
 * Compute statutory sales-side withholding.
 *
 * Precedence: B2G percentage > B2B 3% thresholds > B2C exempt.
 *   • Company (B2B) partners: 3% on goods ≥ ETB 20,000 and/or services ≥ ETB 10,000.
 *   • Government-entity (B2G) partners: configurable percentage (default 50%).
 *   • Walk-in / B2C customers: exempt (no partner record).
 *   • Explicit header WHT fields always win over the computation.
 */
export function computeWithholdingTax(
  input: ComputeWithholdingTaxInput,
): WithholdingResult {
  const goods = Math.max(0, Number(input.goodsSubtotal) || 0);
  const services = Math.max(0, Number(input.servicesSubtotal) || 0);
  const base = goods + services;

  // B2C — walk-in customers with no partner record are exempt.
  if (!input.isCompanyCustomer && !input.isGovernmentEntity) {
    return {
      applicable: false,
      rate: null,
      amount: null,
      base,
      type: 'EXEMPT',
      detail: { goodsBase: 0, servicesBase: 0 },
    };
  }

  // B2G — configurable percentage of the whole subtotal.
  if (input.isGovernmentEntity) {
    const rate =
      typeof input.governmentRate === 'number' && input.governmentRate > 0
        ? input.governmentRate
        : WHT_GOVERNMENT_DEFAULT_RATE;
    return {
      applicable: true,
      rate,
      amount: round2(base * rate),
      base,
      type: 'GOVERNMENT',
      detail: { goodsBase: goods, servicesBase: services },
    };
  }

  // B2B — 3% above the per-category thresholds.
  const goodsBase = goods >= WHT_GOODS_SALES_THRESHOLD ? goods : 0;
  const servicesBase = services >= WHT_SERVICES_SALES_THRESHOLD ? services : 0;
  const chargeable = goodsBase + servicesBase;

  if (chargeable <= 0) {
    return {
      applicable: false,
      rate: null,
      amount: null,
      base,
      type: 'EXEMPT',
      detail: { goodsBase: 0, servicesBase: 0 },
    };
  }

  return {
    applicable: true,
    rate: WHT_STANDARD_RATE,
    amount: round2(chargeable * WHT_STANDARD_RATE),
    base: chargeable,
    type: 'STANDARD',
    detail: { goodsBase, servicesBase },
  };
}

/**
 * Project a WithholdingResult onto invoice header fields
 * (whtAmount / whtRate as percent / whtType).
 */
export function applyWithholdingToInvoice(result: WithholdingResult): {
  whtAmount: number | null;
  whtRate: number | null;
  whtType: 'STANDARD' | 'GOVERNMENT' | null;
} {
  if (!result.applicable) {
    return { whtAmount: null, whtRate: null, whtType: null };
  }
  return {
    whtAmount: result.amount,
    whtRate: result.rate === null ? null : round2(result.rate * 100),
    whtType: result.type === 'GOVERNMENT' ? 'GOVERNMENT' : 'STANDARD',
  };
}
