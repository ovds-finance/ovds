import Decimal from 'decimal.js';

// Global financial precision (Akaunting blueprint): 28 significant digits,
// HALF_UP to 4dp at money boundaries, 6dp in storage (DECIMAL(20,6)).
Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export interface TaxInput {
  id: string;
  name: string;
  rate: string | number;
  type: 'NORMAL' | 'INCLUSIVE' | 'COMPOUND';
}

export interface LineItemInput {
  quantity: string | number;
  unitPrice: string | number;
  discount?: string | number;
  taxes: TaxInput[];
}

export interface LineItemResult {
  subtotal: string;
  taxAmount: string;
  lineTotal: string;
  taxBreakdown: { taxRateId: string; name: string; amount: string }[];
}

const dp4 = (value: Decimal): Decimal => value.toDecimalPlaces(4);

export function calculateLineItem(input: LineItemInput): LineItemResult {
  const qty = new Decimal(input.quantity || 0);
  const price = new Decimal(input.unitPrice || 0);
  const discount = new Decimal(input.discount || 0);

  const gross = qty.mul(price);
  const netAfterDiscount = Decimal.max(0, gross.sub(discount));

  let baseAmount = netAfterDiscount;
  let totalTax = new Decimal(0);
  const taxBreakdown: LineItemResult['taxBreakdown'] = [];

  const inclusiveTaxes = input.taxes.filter((t) => t.type === 'INCLUSIVE');
  if (inclusiveTaxes.length > 0) {
    const totalInclusiveRate = inclusiveTaxes.reduce(
      (sum, t) => sum.add(new Decimal(t.rate).div(100)),
      new Decimal(0),
    );
    baseAmount = netAfterDiscount.div(new Decimal(1).add(totalInclusiveRate));
    for (const tax of inclusiveTaxes) {
      const amt = dp4(baseAmount.mul(new Decimal(tax.rate).div(100)));
      totalTax = totalTax.add(amt);
      taxBreakdown.push({ taxRateId: tax.id, name: tax.name, amount: amt.toFixed(4) });
    }
  }

  for (const tax of input.taxes.filter((t) => t.type === 'NORMAL')) {
    const amt = dp4(baseAmount.mul(new Decimal(tax.rate).div(100)));
    totalTax = totalTax.add(amt);
    taxBreakdown.push({ taxRateId: tax.id, name: tax.name, amount: amt.toFixed(4) });
  }

  for (const tax of input.taxes.filter((t) => t.type === 'COMPOUND')) {
    const amt = dp4(baseAmount.add(totalTax).mul(new Decimal(tax.rate).div(100)));
    totalTax = totalTax.add(amt);
    taxBreakdown.push({ taxRateId: tax.id, name: tax.name, amount: amt.toFixed(4) });
  }

  return {
    subtotal: dp4(baseAmount).toFixed(4),
    taxAmount: dp4(totalTax).toFixed(4),
    lineTotal: dp4(baseAmount.add(totalTax)).toFixed(4),
    taxBreakdown,
  };
}

// Converts a document-currency amount into the tenant base currency — the only
// basis on which journal lines are posted, so debits always equal credits.
export function toBaseCurrency(amount: string | number, exchangeRate: string | number): string {
  return new Decimal(amount).mul(new Decimal(exchangeRate)).toDecimalPlaces(4).toFixed(4);
}

export { Decimal };
