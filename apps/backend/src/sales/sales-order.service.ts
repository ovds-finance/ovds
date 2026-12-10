/**
 * SalesOrderFiscalService — quotation-stage fiscal logic for Sales Orders.
 *
 * Implements the Sales Order responsibilities of the MoR fiscalization
 * module (design doc §5.2 `sale_order`):
 *
 *   1. Withholding applicability/amount at the quotation stage —
 *      3% statutory withholding on the goods subtotal when it is
 *      ≥ ETB 20,000 and/or the services subtotal when it is
 *      ≥ ETB 10,000 for company (B2B) customers, and the
 *      configurable government percentage (default 50%) for
 *      government-entity (B2G) partners (`Customer.isGovernment`).
 *   2. Carry the walk-in ("waking") customer contact captured on the
 *      order into the invoice generated from it, together with the
 *      computed withholding and the partner's Ethiopian identity /
 *      address fields (serialized into the invoice `buyerDetails`
 *      JSON consumed by the MoR payload builder).
 *
 * The computation reuses the shared `computeWithholdingTax` helper so
 * the Sales Order stage and the invoice stage can never diverge.
 */
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  WHT_GOVERNMENT_DEFAULT_RATE,
  computeWithholdingTax,
  type WithholdingResult,
} from '@ovds/shared';

import { PrismaService } from '../common/prisma.service';

/** Minimal SalesOrderLine shape needed for the goods/services split. */
export interface SalesOrderLineLike {
  ItemType?: string | null;
  /** Prisma returns Decimal instances; toNumber() coerces them. */
  OrderedQty?: unknown;
  SalePriceSnapshot?: unknown;
  DiscountType?: string | null;
  DiscountValue?: unknown;
}

export interface SalesOrderWithholdingInput {
  companyId?: string | null;
  customerId?: string | null;
  lines: SalesOrderLineLike[];
  /**
   * Header values the caller already resolved. Any present value wins
   * over the computed one so operators can override the statutory
   * rules on a per-order basis.
   */
  explicit?: {
    whtApplicable?: boolean | null;
    whtRate?: number | string | null;
    whtAmount?: number | string | null;
  };
}

/** SalesOrder header fragment produced by the quotation-stage computation. */
export interface SalesOrderWithholdingFields {
  whtApplicable: boolean;
  whtRate: number | null;
  whtAmount: number | null;
}

/** Invoice-create fragment propagated from a sales order (FR-WH-3). */
export interface SalesOrderInvoiceFragment {
  walkingCustomerPhone?: string | null;
  walkingCustomerEmail?: string | null;
  whtAmount: number;
  whtRate: number;
  whtType: string | null;
  /** Consumed by SalesService.computeWithholdingFields, stripped before persist. */
  isGovernmentEntity?: boolean;
  customerType?: string;
  buyerDetails?: Record<string, unknown>;
}

/** Config key holding the B2G withholding percentage (default 50). */
export const WITHHOLD_GOVERNMENT_PERCENTAGE_CONFIG = 'OVDS_WITHHOLD_GOVERNMENT_PERCENTAGE';

function toNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : parseFloat(String(value ?? ''));
  return Number.isFinite(n) ? n : fallback;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Net line total after the line discount (PERCENT or FIXED). */
function lineNet(line: SalesOrderLineLike): number {
  const qty = Math.max(0, toNumber(line.OrderedQty, 1));
  const price = Math.max(0, toNumber(line.SalePriceSnapshot));
  const discountValue = Math.max(0, toNumber(line.DiscountValue));
  const discountType = String(line.DiscountType ?? 'FIXED').toUpperCase();
  const gross = qty * price;
  const discount = discountType === 'PERCENT'
    ? gross * (discountValue / 100)
    : Math.min(gross, discountValue);
  return Math.max(0, gross - discount);
}

/**
 * Split order lines into goods vs services subtotals.
 * Mirrors SalesService.splitGoodsServices so both stages classify
 * identically: SERVICES/DIGITAL/SERVICE lines are services,
 * everything else (GOODS or untyped) is goods.
 */
export function splitGoodsServices(
  lines: SalesOrderLineLike[],
): { goods: number; services: number } {
  let goods = 0;
  let services = 0;
  for (const line of lines ?? []) {
    const net = lineNet(line);
    const type = String(line.ItemType ?? '').toUpperCase();
    if (type === 'SERVICE' || type === 'SERVICES' || type === 'DIGITAL') {
      services += net;
    } else {
      goods += net;
    }
  }
  return { goods, services };
}

@Injectable()
export class SalesOrderFiscalService {
  private readonly logger = new Logger(SalesOrderFiscalService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Resolve the B2G withholding percentage. Stored per deployment via
   * OVDS_WITHHOLD_GOVERNMENT_PERCENTAGE (percent, e.g. 50); falls
   * back to the statutory default of 50%.
   */
  governmentPercentage(): number {
    const configured = this.config.get<number>(WITHHOLD_GOVERNMENT_PERCENTAGE_CONFIG);
    if (typeof configured === 'number' && Number.isFinite(configured) && configured >= 0) {
      return configured;
    }
    return WHT_GOVERNMENT_DEFAULT_RATE * 100;
  }

  /**
   * Compute the quotation-stage withholding fields for a sales order.
   * Explicit header values (when present) win over the computation so
   * an operator can force applicability off/on for a specific order.
   */
  async computeWithholdingFields(
    input: SalesOrderWithholdingInput,
  ): Promise<SalesOrderWithholdingFields> {
    const explicit = input.explicit;
    if (
      explicit &&
      (explicit.whtApplicable !== undefined ||
        explicit.whtAmount !== undefined ||
        explicit.whtRate !== undefined)
    ) {
      return {
        whtApplicable: explicit.whtApplicable ?? false,
        whtRate: explicit.whtRate == null ? null : toNumber(explicit.whtRate),
        whtAmount: explicit.whtAmount == null ? null : round2(toNumber(explicit.whtAmount)),
      };
    }

    const result = await this.resolveWithholding(input);
    return {
      whtApplicable: result.applicable,
      whtRate: result.applicable ? round2((result.rate ?? 0) * 100) : null,
      whtAmount: result.applicable ? result.amount : null,
    };
  }

  /**
   * Build the invoice-create fragment propagated from a confirmed sales
   * order: walk-in customer contact, the order's computed withholding
   * (so the invoice carries it unchanged), and the partner's Ethiopian
   * identity/address fields serialized as `buyerDetails`.
   */
  async buildInvoiceFragment(
    order: {
      id: string;
      companyId?: string | null;
      CustomerId?: string | null;
      walkingCustomerPhone?: string | null;
      walkingCustomerEmail?: string | null;
      OrderLines?: SalesOrderLineLike[];
    },
  ): Promise<SalesOrderInvoiceFragment> {
    const lines = order.OrderLines ?? [];
    const result = await this.resolveWithholding({
      companyId: order.companyId,
      customerId: order.CustomerId,
      lines,
    });
    const applied = result.type === 'NONE'
      ? { whtAmount: 0, whtRate: 0, whtType: null }
      : {
          whtAmount: result.amount ?? 0,
          whtRate: round2((result.rate ?? 0) * 100),
          whtType: result.type as string | null,
        };

    const customer = order.CustomerId
      ? await this.prisma.customer.findUnique({ where: { id: order.CustomerId } })
      : null;

    return {
      walkingCustomerPhone: order.walkingCustomerPhone ?? null,
      walkingCustomerEmail: order.walkingCustomerEmail ?? null,
      ...applied,
      ...(customer?.isGovernment ? { isGovernmentEntity: true, customerType: 'GOVERNMENT' } : {}),
      ...(customer ? { buyerDetails: this.toBuyerDetails(customer) } : {}),
    };
  }

  /** Map a partner onto the invoice buyerDetails JSON (MoR buyer party). */
  private toBuyerDetails(customer: {
    name: string;
    tin?: string | null;
    vatNumber?: string | null;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    identificationNumber?: string | null;
    identificationType?: string | null;
    zone?: string | null;
    kebele?: string | null;
    wereda?: string | null;
    subCity?: string | null;
    houseNumber?: string | null;
    locality?: string | null;
  }): Record<string, unknown> {
    return {
      legalName: customer.name,
      name: customer.name,
      tin: customer.tin ?? '',
      vatNumber: customer.vatNumber ?? undefined,
      phone: customer.phone ?? '',
      email: customer.email ?? undefined,
      addressLine1: customer.address ?? '',
      region: customer.zone ?? undefined,
      zone: customer.zone ?? undefined,
      kebele: customer.kebele ?? undefined,
      wereda: customer.wereda ?? undefined,
      subCity: customer.subCity ?? undefined,
      houseNumber: customer.houseNumber ?? undefined,
      locality: customer.locality ?? undefined,
      identificationNumber: customer.identificationNumber ?? undefined,
      identificationType: customer.identificationType ?? undefined,
      country: 'Ethiopia',
    };
  }

  /**
   * Core statutory computation. Government-entity partners take
   * precedence (single configurable percentage of the subtotal);
   * otherwise the 3% thresholds apply to company customers.
   */
  private async resolveWithholding(input: SalesOrderWithholdingInput): Promise<WithholdingResult> {
    const customer = input.customerId
      ? await this.prisma.customer.findUnique({ where: { id: input.customerId } })
      : null;

    const isGovernmentEntity = customer?.isGovernment === true;
    // A saved partner is a company (B2B) counterparty; walk-in orders
    // without a partner record are consumers (B2C) and exempt.
    const isCompanyCustomer = isGovernmentEntity || !!input.customerId;

    const { goods, services } = splitGoodsServices(input.lines);
    const totalSubtotal = goods + services;

    return computeWithholdingTax({
      goodsSubtotal: goods,
      servicesSubtotal: services,
      totalSubtotal,
      isGovernmentEntity,
      isCompanyCustomer,
      governmentRate: isGovernmentEntity
        ? this.governmentPercentage() / 100
        : undefined,
    });
  }
}
