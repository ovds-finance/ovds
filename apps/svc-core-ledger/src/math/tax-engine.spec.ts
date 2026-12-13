import { describe, expect, it } from 'vitest';

import { calculateLineItem, toBaseCurrency } from './tax-engine';

describe('calculateLineItem', () => {
  it('handles NORMAL + COMPOUND taxes to 4 decimal places', () => {
    const result = calculateLineItem({
      quantity: '2',
      unitPrice: '100.00',
      discount: '20.00',
      taxes: [
        { id: 't1', name: 'VAT 15%', rate: '15', type: 'NORMAL' },
        { id: 't2', name: 'Surcharge 5%', rate: '5', type: 'COMPOUND' },
      ],
    });

    expect(result.subtotal).toBe('180.0000');
    expect(result.taxAmount).toBe('37.3500');
    expect(result.lineTotal).toBe('217.3500');
    expect(result.taxBreakdown).toEqual([
      { taxRateId: 't1', name: 'VAT 15%', amount: '27.0000' },
      { taxRateId: 't2', name: 'Surcharge 5%', amount: '10.3500' },
    ]);
  });

  it('extracts INCLUSIVE tax from the line price', () => {
    const result = calculateLineItem({
      quantity: '1',
      unitPrice: '115.00',
      taxes: [{ id: 't1', name: 'VAT 15%', rate: '15', type: 'INCLUSIVE' }],
    });

    expect(result.subtotal).toBe('100.0000');
    expect(result.taxAmount).toBe('15.0000');
    expect(result.lineTotal).toBe('115.0000');
  });

  it('never lets discount drive a line negative', () => {
    const result = calculateLineItem({ quantity: '1', unitPrice: '10', discount: '99', taxes: [] });
    expect(result.subtotal).toBe('0.0000');
    expect(result.lineTotal).toBe('0.0000');
  });
});

describe('toBaseCurrency', () => {
  it('converts at 4dp with HALF_UP rounding', () => {
    expect(toBaseCurrency('115.0000', '1.1')).toBe('126.5000');
    expect(toBaseCurrency('10.00505', '1')).toBe('10.0051');
  });
});
