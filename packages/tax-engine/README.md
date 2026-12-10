# @ovds/tax-engine

**Single source of truth for every Ethiopian tax computation in the OVDS platform.**

A stateless shared library of pure functions (no I/O, no framework coupling,
exact `decimal.js` arithmetic where precision matters). The same code runs in
the NestJS backend and the React frontend, which guarantees that the amounts
shown at checkout are the amounts stored on the invoice, posted to the GL and
declared to the MoR.

## Why a shared library, not a microservice

Tax math is pure computation over small inputs. A network RPC would add
latency and failure modes to checkout/invoicing while gaining nothing — the
drift problem was never *where* the math ran, it was that **different copies
of the math existed** in sales, purchases, estimates, fiscal registration,
the payment run and the frontend. One package, one implementation, imported
everywhere, solves it.

## Module map

| Import | Contents |
|---|---|
| `@ovds/tax-engine` (root) | everything below |
| `./constants` | every statutory rate, threshold, bracket (`ETH_TAX`, `PIT_BRACKETS`, penalties, excise, …) |
| `./core` | number-level kernel: `computeTaxFromType`, `calcVAT`, `calcWHT`, `calcTOT`, `calcDRRF`, `calculateCorporateBIT`, `calculatePIT`, fiscal-calendar helpers, formatting |
| `./documents` | **document-level engine**: `computeInvoiceTotals`, `computeBillTotals`, `computeLineNet`, `computeLineTax`, `splitGoodsServices`, sales-side statutory withholding (`computeWithholdingTax`, `applyWithholdingToInvoice`) |
| `./vat ./wht ./tot ./bit ./drrf ./excise ./stamp-duty ./import` | Decimal-precision engines for filings and reconciliation |
| `./penalties ./interest` | ERCA enforcement math (incl. compound interest with per-month breakdown) |
| `./validation` | pluggable validation rules |

## The contract

1. **Never compute tax locally.** No service, page or package may implement
   its own subtotal/VAT/DRRF/WHT formula. Import from `@ovds/tax-engine`.
   `@ovds/shared` re-exports the whole API for backward compatibility, so
   existing `@ovds/shared` imports keep working — but new code should import
   the engine directly.
2. **Rates are fraction-canonical** (`0.15`), but the document APIs accept
   percent (`15`) or fraction (`0.15`) — they are normalised internally by
   `toFraction()`. This kills the percent/fraction unit-drift bug class.
3. **VAT is per-line**, rounded to 2dp per line (santim precision), then
   summed. Bills use the same arithmetic as invoices so input VAT mirrors
   output VAT.
4. **DRRF (1%)** applies to fiscal invoices only (not bills, not estimates),
   computed on the post-discount subtotal.
5. **WHT is 3%** on domestic goods ≥ ETB 10,000 / services ≥ ETB 500
   (Proc. 1395/2025 Art. 94). 30% applies to government contracts and rent.
   The legacy 2% rate is retired everywhere.

## Removed legacy locations

The duplicated implementations that previously drifted from each other are
gone:

- `packages/tax-calculator` — deleted (backend `tax.service` now uses the engine)
- `packages/shared/src/ovds/tax-calc.ts` — compatibility shim re-exporting the engine
- `packages/shared/src/ovds/withholding.ts` — compatibility shim re-exporting the engine
- `packages/shared/src/constants.ts` — `ETH_TAX` / PIT re-exported from the engine
- inline formulas in `sales.service`, `estimates.service`, `purchases.service`,
  `fiscal-invoice.service`, `eims-invoice.mapper`,
  `supplier-payment-run.controller` and the frontend
  (`Invoices.tsx`, `previewModal.tsx`, `SampleInvoice.tsx`,
  `VatReportsPanel.tsx`, `ethiopianTax.ts`) — all replaced with engine calls.

## Fixed drift bugs

- Sales VAT default fed `ETH_TAX.VAT_RATE` (0.15, a fraction) into a percent
  formula → 0.15% VAT. Now defaults to 15 (percent) and is normalised anyway.
- Fiscal invoice line tax used `Math.round(lineTotal * taxRate) / 100` —
  rounding the product before dividing. Now uses `computeLineTax`.
- Supplier payment run withheld WHT at 2% instead of the statutory 3%.
- Frontend preview defaulted the WHT rate to 2%.
- Frontend estimates summed unrounded VAT (drifted from the invoice path).
- EIMS mapper computed unrounded line VAT.

## Build

```bash
pnpm --filter @ovds/tax-engine run build   # tsc → dist/
```
