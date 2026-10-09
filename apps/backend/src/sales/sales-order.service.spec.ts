import { describe, it, expect, vi } from 'vitest';

import { SalesOrderFiscalService, splitGoodsServices } from './sales-order.service';

/**
 * Quotation-stage withholding tests for the MoR fiscalization module
 * (design doc §5.2 `sale_order`):
 *   • company (B2B) partners: 3% on goods ≥ ETB 20,000 and/or
 *     services ≥ ETB 10,000;
 *   • government-entity (B2G) partners: configurable percentage
 *     (default 50%) of the subtotal;
 *   • walk-in orders (no partner record) are B2C — exempt;
 *   • explicit header wht fields win over the computation;
 *   • convert-to-invoice propagates the walk-in contact, the
 *     computed withholding and the partner's buyerDetails.
 */

function makeService(customer: Record<string, unknown> | null = null) {
  const prisma = {
    customer: {
      findUnique: vi.fn(async () => customer),
    },
  };
  const config = { get: vi.fn(() => undefined) };
  const service = new SalesOrderFiscalService(prisma as any, config as any);
  return { service, prisma, config };
}

const GOODS_LINES = [
  { ItemType: 'GOODS', OrderedQty: 100, SalePriceSnapshot: 250, DiscountType: 'FIXED', DiscountValue: 0 },
];
const SERVICE_LINES = [
  { ItemType: 'SERVICES', OrderedQty: 1, SalePriceSnapshot: 15_000, DiscountType: 'FIXED', DiscountValue: 0 },
];

describe('SalesOrderFiscalService — quotation-stage withholding (FR-WH-1/2)', () => {
  it('applies 3% withholding when a company customer buys goods ≥ ETB 20,000', async () => {
    const { service } = makeService({ isGovernment: false });
    const result = await service.computeWithholdingFields({
      customerId: 'c1',
      lines: GOODS_LINES,
    });
    expect(result.whtApplicable).toBe(true);
    expect(result.whtRate).toBe(3);
    expect(result.whtAmount).toBe(750); // 3% of 25,000 (100 × 250)
  });

  it('applies 3% withholding when a company customer buys services ≥ ETB 10,000', async () => {
    const { service } = makeService({ isGovernment: false });
    const result = await service.computeWithholdingFields({
      customerId: 'c1',
      lines: SERVICE_LINES,
    });
    expect(result.whtApplicable).toBe(true);
    expect(result.whtAmount).toBe(450); // 3% of 15,000
  });

  it('is not applicable below the statutory thresholds', async () => {
    const { service } = makeService({ isGovernment: false });
    const result = await service.computeWithholdingFields({
      customerId: 'c1',
      lines: [
        { ItemType: 'GOODS', OrderedQty: 1, SalePriceSnapshot: 19_999, DiscountType: 'FIXED', DiscountValue: 0 },
        { ItemType: 'SERVICES', OrderedQty: 1, SalePriceSnapshot: 9_999, DiscountType: 'FIXED', DiscountValue: 0 },
      ],
    });
    expect(result.whtApplicable).toBe(false);
    expect(result.whtAmount).toBeNull();
    expect(result.whtRate).toBeNull();
  });

  it('applies the government percentage (default 50%) for B2G partners', async () => {
    const { service } = makeService({ isGovernment: true });
    const result = await service.computeWithholdingFields({
      customerId: 'gov',
      lines: [{ ItemType: 'GOODS', OrderedQty: 1, SalePriceSnapshot: 1_000, DiscountType: 'FIXED', DiscountValue: 0 }],
    });
    expect(result.whtApplicable).toBe(true);
    expect(result.whtRate).toBe(50);
    expect(result.whtAmount).toBe(500);
  });

  it('reads the B2G percentage from OVDS_WITHHOLD_GOVERNMENT_PERCENTAGE', async () => {
    const { service, config } = makeService({ isGovernment: true });
    (config.get as any).mockReturnValue(25);
    const result = await service.computeWithholdingFields({
      customerId: 'gov',
      lines: [{ ItemType: 'GOODS', OrderedQty: 1, SalePriceSnapshot: 1_000, DiscountType: 'FIXED', DiscountValue: 0 }],
    });
    expect(result.whtRate).toBe(25);
    expect(result.whtAmount).toBe(250);
  });

  it('treats walk-in orders (no partner) as B2C — no withholding', async () => {
    const { service } = makeService(null);
    const result = await service.computeWithholdingFields({
      customerId: undefined,
      lines: GOODS_LINES,
    });
    expect(result.whtApplicable).toBe(false);
  });

  it('lets explicit header wht fields win over the computation', async () => {
    const { service } = makeService({ isGovernment: false });
    const result = await service.computeWithholdingFields({
      customerId: 'c1',
      lines: GOODS_LINES,
      explicit: { whtApplicable: false, whtRate: 0, whtAmount: 0 },
    });
    expect(result).toEqual({ whtApplicable: false, whtRate: 0, whtAmount: 0 });
  });

  it('splits SERVICES/DIGITAL lines into services and the rest into goods', () => {
    const { goods, services } = splitGoodsServices([
      { ItemType: 'GOODS', OrderedQty: 2, SalePriceSnapshot: 100, DiscountType: 'FIXED', DiscountValue: 0 },
      { ItemType: 'SERVICES', OrderedQty: 1, SalePriceSnapshot: 50, DiscountType: 'FIXED', DiscountValue: 0 },
      { ItemType: 'DIGITAL', OrderedQty: 1, SalePriceSnapshot: 25, DiscountType: 'FIXED', DiscountValue: 0 },
      { ItemType: null, OrderedQty: 1, SalePriceSnapshot: 10, DiscountType: 'FIXED', DiscountValue: 0 },
    ]);
    expect(goods).toBe(210);
    expect(services).toBe(75);
  });

  it('applies PERCENT line discounts before the threshold check', async () => {
    const { service } = makeService({ isGovernment: false });
    const result = await service.computeWithholdingFields({
      customerId: 'c1',
      lines: [
        { ItemType: 'GOODS', OrderedQty: 100, SalePriceSnapshot: 250, DiscountType: 'PERCENT', DiscountValue: 25 },
      ],
    });
    // 18,750 after 25% discount — below the 20,000 goods threshold
    expect(result.whtApplicable).toBe(false);
  });
});

describe('SalesOrderFiscalService — invoice propagation (FR-WH-3 / sale_order §5.2)', () => {
  it('propagates walk-in contact, computed withholding and buyerDetails', async () => {
    const { service } = makeService({
      isGovernment: false,
      name: 'Acme Trading PLC',
      tin: '1234567890',
      vatNumber: 'VAT-001',
      phone: '+251911000000',
      email: 'acme@example.et',
      address: 'Bole Road',
      zone: 'Addis Ababa',
      kebele: '05/06',
      wereda: 'Bole',
      subCity: 'Bole',
      houseNumber: 'H-12',
      locality: 'Bole Medhanealem',
    });
    const fragment = await service.buildInvoiceFragment({
      id: 'so-1',
      companyId: 'co-1',
      CustomerId: 'c1',
      walkingCustomerPhone: '+251911000000',
      walkingCustomerEmail: 'walkin@example.et',
      OrderLines: GOODS_LINES,
    });

    expect(fragment.walkingCustomerPhone).toBe('+251911000000');
    expect(fragment.walkingCustomerEmail).toBe('walkin@example.et');
    expect(fragment.whtAmount).toBe(750); // 3% of 25,000
    expect(fragment.whtRate).toBe(3);
    expect(fragment.whtType).toBe('STANDARD');
    expect(fragment.buyerDetails).toMatchObject({
      legalName: 'Acme Trading PLC',
      tin: '1234567890',
      zone: 'Addis Ababa',
      kebele: '05/06',
      wereda: 'Bole',
      country: 'Ethiopia',
    });
  });

  it('marks B2G conversions with isGovernmentEntity so the invoice keeps GOVERNMENT withholding', async () => {
    const { service } = makeService({ isGovernment: true, name: 'Ministry of Works' });
    const fragment = await service.buildInvoiceFragment({
      id: 'so-2',
      companyId: 'co-1',
      CustomerId: 'gov',
      walkingCustomerPhone: null,
      walkingCustomerEmail: null,
      OrderLines: [
        { ItemType: 'GOODS', OrderedQty: 1, SalePriceSnapshot: 4_000, DiscountType: 'FIXED', DiscountValue: 0 },
      ],
    });
    expect(fragment.isGovernmentEntity).toBe(true);
    expect(fragment.customerType).toBe('GOVERNMENT');
    expect(fragment.whtType).toBe('GOVERNMENT');
    expect(fragment.whtAmount).toBe(2_000); // 50% of 4,000
  });
});
