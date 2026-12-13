/**
 * Auto-generated from git HEAD:apps/backend/src/ovds/ovds.controller.ts
 */
import {
  Controller, Get, Post, Body, Patch, Delete, Param, Query,
  UseGuards, Request, HttpCode, HttpStatus, BadRequestException, Logger, Headers,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { DoubleEntryService } from '@ovds/domains-double-entry';
import { VatService } from '@ovds/domains-vat';
import {
  PAGINATION_DEFAULT_LIMIT, LATEST_RELEASES_LIMIT,
  analyzeIfrs15Contract, Ifrs15ContractInput, Ifrs15LineItem,
  autoApplyIfrs15Flags as applyIfrs15Flags,
  calculateLeaseInitialRecognition, generateLeaseAmortisationSchedule,
  assessLeaseModification as assessLeaseModificationImpl,
} from '@ovds/shared';
import { Roles }                    from '../auth/decorators/roles.decorator';
import { JwtAuthGuard }             from '../auth/guards/jwt-auth.guard';
import { RolesGuard }               from '../auth/guards/roles.guard';
import { BankingService }           from '../banking/banking.service';
import { PrismaService }            from '../common/prisma.service';
import { ComplianceService }        from '../compliance/compliance.service';
import { EimsService }              from '../eims/eims.service';
import { HrService }                from '../hr/hr.service';
import { SalesOrderFiscalService }  from '../sales/sales-order.service';
import { SalesService }             from '../sales/sales.service';
import { SecurityAssessmentService } from '../security-assessment/security-assessment.service';
import { TaxService }               from '../tax/tax.service';

function paginated(data: unknown[], total: number, page = 1, take = PAGINATION_DEFAULT_LIMIT) {
  return { data, pagination: { total, page, take, pages: Math.ceil(total / take) } };
}
const MILLISECONDS_PER_DAY = 86400000;
@ApiTags('ovds-sales-ops')
@Controller('ovds')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OvdsSalesOpsController {
  private readonly logger = new Logger(OvdsSalesOpsController.name);
  constructor(
    private readonly salesService: SalesService,
    private readonly salesOrderFiscal: SalesOrderFiscalService,
    private readonly hrService: HrService,
    private readonly vatService: VatService,
    private readonly bankingService: BankingService,
    private readonly complianceService: ComplianceService,
    private readonly eimsService: EimsService,
    private readonly securityAssessmentService: SecurityAssessmentService,
    private readonly doubleEntry: DoubleEntryService,
    private readonly prisma: PrismaService,
    private readonly taxService: TaxService,
  ) {}

  // ─── Duplicate routes (budgets/validate/payments/currency-rates/workflow) owned by OvdsFinanceOpsController ───


  @Get('sales-orders')
  @Roles('ADMIN', 'SALES', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List sales orders' })
  @ApiQuery({ name: 'companyId', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'status', required: false })
  async getSalesOrders(@Query() query: Record<string, unknown>, @Request() req: any) {
    const companyId = (query.companyId as string) ?? req.user?.companyId;
    const page  = Math.max(1, parseInt(String(query.page  ?? 1), 10));
    const limit = Math.max(1, parseInt(String(query.limit ?? 25), 10));
    const skip  = (page - 1) * limit;
    const where: any = {};
    if (companyId) where.companyId = companyId;
    if (query.status) where.status = query.status;
    const [data, total] = await Promise.all([
      this.prisma.salesOrder.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { OrderLines: true },
      }),
      this.prisma.salesOrder.count({ where }),
    ]);
    return { success: true, data: paginated(data, total, page, limit) };
  }

  @Get('sales-orders/next-number')
  @Roles('ADMIN', 'SALES', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get next sales order number' })
  async nextSalesOrderNumber(@Query('companyId') companyId?: string, @Request() req?: any) {
    const cid = companyId ?? req?.user?.companyId;
    const where: any = cid ? { companyId: cid } : {};
    const count = await this.prisma.salesOrder.count({ where });
    return { success: true, data: { number: `SO-${String(count + 1).padStart(4, '0')}` } };
  }

  @Get('sales-orders/:id')
  @Roles('ADMIN', 'SALES', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get a sales order by ID' })
  async getSalesOrder(@Param('id') id: string) {
    const data = await this.prisma.salesOrder.findUnique({
      where: { id },
      include: { OrderLines: true, ShipToAddresses: true },
    });
    return { success: true, data };
  }

  @Post('sales-orders')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a sales order' })
  async createSalesOrder(@Body() body: Record<string, unknown>, @Request() req: any) {
    const { OrderLines, ...header } = body as any;
    const lines: any[] = (OrderLines ?? []).map((l: any, i: number) => ({ ...l, LineNo: l.LineNo ?? i + 1 }));
    // Quotation-stage withholding (FR-WH-1/2): statutory 3% above the
    // goods/services thresholds for company partners, or the configured
    // government percentage for B2G partners ΓÇö unless the payload
    // already carries explicit wht fields, which then win.
    const fiscal = await this.salesOrderFiscal.computeWithholdingFields({
      companyId: header.companyId ?? req.user?.companyId,
      customerId: header.CustomerId,
      lines,
      explicit: {
        whtApplicable: header.whtApplicable,
        whtRate: header.whtRate,
        whtAmount: header.whtAmount,
      },
    });
    const data = await this.prisma.salesOrder.create({
      data: {
        ...header,
        ...fiscal,
        CreatedBy: header.CreatedBy ?? req.user?.userId,
        OrderLines: lines.length
          ? { create: lines }
          : undefined,
      } as any,
      include: { OrderLines: true },
    });
    return { success: true, data };
  }

  @Patch('sales-orders/bulk-status')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bulk update sales order status' })
  async bulkUpdateSalesOrderStatus(@Body() body: { ids: string[]; status: string }) {
    const { ids, status } = body;
    const { count } = await this.prisma.salesOrder.updateMany({
      where: { id: { in: ids } },
      data: { status } as any,
    });
    return { success: true, data: { updated: count } };
  }

  @Patch('sales-orders/:id/status')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update sales order status' })
  async updateSalesOrderStatus(@Param('id') id: string, @Body() body: { status: string }) {
    const data = await this.prisma.salesOrder.update({
      where: { id },
      data: { status: body.status } as any,
    });
    return { success: true, data };
  }

  @Patch('sales-orders/:id')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a sales order' })
  async updateSalesOrder(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    // Line updates are not part of this endpoint; withholding is
    // recomputed from the persisted lines after the header update.
    const header: Record<string, unknown> = { ...(body as any) };
    delete header.OrderLines;
    const hasExplicitWht =
      header.whtApplicable !== undefined ||
      header.whtAmount !== undefined ||
      header.whtRate !== undefined;
    const data = await this.prisma.salesOrder.update({
      where: { id },
      data: header as any,
      include: { OrderLines: true },
    });
    // Recompute quotation-stage withholding from the persisted lines
    // unless the caller explicitly set the wht fields on this update.
    if (!hasExplicitWht) {
      const fiscal = await this.salesOrderFiscal.computeWithholdingFields({
        companyId: data.companyId,
        customerId: data.CustomerId,
        lines: data.OrderLines ?? [],
      });
      const recomputed = await this.prisma.salesOrder.update({
        where: { id },
        data: fiscal as any,
        include: { OrderLines: true },
      });
      return { success: true, data: recomputed };
    }
    return { success: true, data };
  }

  @Delete('sales-orders/:id')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a sales order' })
  async deleteSalesOrder(@Param('id') id: string) {
    await this.prisma.salesOrder.delete({ where: { id } });
    return { success: true };
  }

  @Post('sales-orders/:id/email')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send sales order email to customer' })
  async emailSalesOrder(@Param('id') id: string) {
    // Placeholder ΓÇö wire to a mailer service when available
    const order = await this.prisma.salesOrder.findUnique({ where: { id } });
    if (!order) throw new BadRequestException('Sales order not found');
    return { success: true, data: { message: `Email queued for order ${(order as any).OrderNumber}` } };
  }

  @Post('sales-orders/:id/convert-to-invoice')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Convert a confirmed sales order to an invoice' })
  async convertSalesOrderToInvoice(@Param('id') id: string, @Request() req: any) {
    const order = await this.prisma.salesOrder.findUnique({
      where: { id },
      include: { OrderLines: true },
    });
    if (!order) throw new BadRequestException('Sales order not found');
    // Propagate the order onto the invoice (FR-WH-3 / sale_order ┬º5.2):
    // walk-in customer contact, the quotation-stage withholding so the
    // invoice carries it unchanged, and the partner's Ethiopian
    // identity/address fields as the MoR buyerDetails payload.
    const fiscalFragment = await this.salesOrderFiscal.buildInvoiceFragment(order as any);
    const invoice = await this.salesService.create({
      companyId:    (order as any).companyId,
      customerId:   (order as any).CustomerId,
      customerName: (order as any).CustomerName,
      currency:     (order as any).CurrencyCode ?? 'ETB',
      currencyRate: Number((order as any).CurrencyRate ?? 1),
      notes:        (order as any).notes ?? undefined,
      walkingCustomerPhone: fiscalFragment.walkingCustomerPhone,
      walkingCustomerEmail: fiscalFragment.walkingCustomerEmail,
      whtAmount: fiscalFragment.whtAmount,
      whtRate: fiscalFragment.whtRate,
      whtType: fiscalFragment.whtType,
      isGovernmentEntity: fiscalFragment.isGovernmentEntity,
      customerType: fiscalFragment.customerType,
      buyerDetails: fiscalFragment.buyerDetails,
      items: ((order as any).OrderLines ?? []).map((l: any) => ({
        description: l.description,
        quantity:    l.OrderedQty,
        unitPrice:   l.SalePriceSnapshot,
        taxRate:     l.taxRate ?? 0,
        discount:    l.DiscountValue ?? 0,
      })),
    } as any, req.user?.userId);
    await this.prisma.salesOrder.update({
      where: { id },
      data: { status: 'INVOICED' } as any,
    });
    return { success: true, data: invoice };
  }

  // ΓöÇΓöÇ Payment Verification ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
  // POST /ovds/payments/verify ΓÇö verify customer payment against Ethiopian
  // financial networks (CBE Birr, Telebirr, Awash, Dashen, Amole, Leul fallback)
  // Live HTTP verification is attempted when env credentials are configured;
  // falls back to a deterministic stub with a warning when they are not.

  @Post('payments/verify')
  @Roles('ADMIN', 'FINANCE', 'OVDS', 'SALES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify payment against Ethiopian financial networks' })
  async verifyPayment(@Request() req: any, @Body() body: {
    reference: string;
    network: 'CBE_BIRR' | 'TELEBIRR' | 'AWASH_BANK' | 'DASHEN_BANK' | 'AMOLE' | 'LEUL_FALLBACK';
    expectedAmount?: number;
    invoiceId?: string;
  }) {
    const companyId = req.user?.companyId;
    if (!companyId) throw new BadRequestException('Company context required');

    const networkConfigs: Record<string, { apiUrl: string; apiKey: string; merchantId: string }> = {
      CBE_BIRR: {
        apiUrl:     process.env.CBE_BIRR_API_URL    ?? '',
        apiKey:     process.env.CBE_BIRR_API_KEY    ?? '',
        merchantId: process.env.CBE_BIRR_MERCHANT_ID ?? '',
      },
      TELEBIRR: {
        apiUrl:     process.env.TELEBIRR_API_URL     ?? '',
        apiKey:     process.env.TELEBIRR_API_KEY     ?? '',
        merchantId: process.env.TELEBIRR_MERCHANT_ID  ?? '',
      },
      AWASH_BANK: {
        apiUrl:     process.env.AWASH_BANK_API_URL     ?? '',
        apiKey:     process.env.AWASH_BANK_API_KEY     ?? '',
        merchantId: process.env.AWASH_BANK_MERCHANT_ID  ?? '',
      },
      DASHEN_BANK: {
        apiUrl:     process.env.DASHEN_BANK_API_URL     ?? '',
        apiKey:     process.env.DASHEN_BANK_API_KEY     ?? '',
        merchantId: process.env.DASHEN_BANK_MERCHANT_ID  ?? '',
      },
      AMOLE: {
        apiUrl:     process.env.AMOLE_API_URL     ?? '',
        apiKey:     process.env.AMOLE_API_KEY     ?? '',
        merchantId: process.env.AMOLE_MERCHANT_ID  ?? '',
      },
      LEUL_FALLBACK: {
        apiUrl:     process.env.LEUL_VERIFY_API_URL ?? 'https://verify.leul.et/api/v1',
        apiKey:     process.env.LEUL_VERIFY_API_KEY ?? '',
        merchantId: '',
      },
    };

    const cfg = networkConfigs[body.network];
    const isStub = !cfg?.apiUrl || !cfg?.apiKey;

    // ΓöÇΓöÇ Stub mode ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
    if (isStub) {
      const mockVerified    = body.reference.length > 5;
      const confirmedAmount = body.expectedAmount ?? 0;
      return {
        success: true,
        data: {
          reference:     body.reference,
          network:       body.network,
          verified:      mockVerified,
          confirmedAmount,
          paidAt:        mockVerified ? new Date().toISOString() : null,
          payer:         mockVerified ? 'Customer Name' : null,
          receiver:      mockVerified ? 'OVDS Technologies PLC' : null,
          amountMatches: body.expectedAmount ? (confirmedAmount === body.expectedAmount) : null,
          source:        'stub',
          warning:       `Network ${body.network} not configured ΓÇö running in stub mode. Set the required env vars for live verification.`,
          verifiedAt:    new Date().toISOString(),
        },
      };
    }

    // ΓöÇΓöÇ Live verification ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
    // Each Ethiopian payment network exposes its own verification endpoint shape.
    // We normalise the response into a common structure before returning.
    try {
      let liveResult: Record<string, unknown> | null = null;

      if (body.network === 'TELEBIRR') {
        // Telebirr: POST /v1/payments/status with merchant credentials
        const params: Record<string, string> = {
          merchant_id:    cfg.merchantId,
          api_key:        cfg.apiKey,
          transaction_id: body.reference,
        };
        const sortedKeys = Object.keys(params).sort();
        const queryString = sortedKeys.map(k => `${k}=${params[k]}`).join('&');
        const { createHmac } = await import('crypto');
        params.signature = createHmac('sha256', process.env.TELEBIRR_SECRET_KEY ?? cfg.apiKey)
          .update(queryString).digest('hex').toUpperCase();

        const resp = await fetch(`${cfg.apiUrl}/v1/payments/status`, {
          method:  'POST',
          headers: { 'Content-Type': 'application/json', 'X-Merchant-ID': cfg.merchantId },
          body:    JSON.stringify(params),
          signal:  AbortSignal.timeout(10_000),
        });
        const json = await resp.json() as any;
        liveResult = {
          verified:      json.status === 'SUCCESS',
          confirmedAmount: Number(json.amount ?? body.expectedAmount ?? 0),
          paidAt:        json.paid_at ?? null,
          payer:         json.customer_phone ?? null,
          receiver:      json.merchant_name  ?? null,
          source:        'telebirr_live',
        };

      } else if (body.network === 'CBE_BIRR') {
        // CBE Birr: GET /verify?reference=...
        const resp = await fetch(
          `${cfg.apiUrl}/verify?reference=${encodeURIComponent(body.reference)}&merchant_id=${cfg.merchantId}`,
          {
            headers: { Authorization: `Bearer ${cfg.apiKey}` },
            signal:  AbortSignal.timeout(10_000),
          },
        );
        const json = await resp.json() as any;
        liveResult = {
          verified:        json.status === 'SUCCESS' || json.status === 'COMPLETED',
          confirmedAmount: Number(json.amount ?? body.expectedAmount ?? 0),
          paidAt:          json.transaction_time ?? json.created_at ?? null,
          payer:           json.payer_name ?? json.payer_phone ?? null,
          receiver:        json.receiver_name ?? null,
          source:          'cbebirr_live',
        };

      } else if (body.network === 'LEUL_FALLBACK') {
        // Leul aggregator: POST /verify with reference
        const resp = await fetch(`${cfg.apiUrl}/verify`, {
          method:  'POST',
          headers: {
            'Content-Type':  'application/json',
            'X-API-Key':     cfg.apiKey,
          },
          body:   JSON.stringify({ reference: body.reference, expected_amount: body.expectedAmount }),
          signal: AbortSignal.timeout(10_000),
        });
        const json = await resp.json() as any;
        liveResult = {
          verified:        json.verified === true,
          confirmedAmount: Number(json.amount ?? body.expectedAmount ?? 0),
          paidAt:          json.paid_at ?? null,
          payer:           json.payer   ?? null,
          receiver:        json.receiver ?? null,
          source:          'leul_live',
        };

      } else {
        // Generic fallback for AWASH_BANK, DASHEN_BANK, AMOLE
        // These follow a common REST pattern: GET /payment/verify/:reference
        const resp = await fetch(
          `${cfg.apiUrl}/payment/verify/${encodeURIComponent(body.reference)}`,
          {
            headers: {
              Authorization:  `Bearer ${cfg.apiKey}`,
              'X-Merchant-Id': cfg.merchantId,
            },
            signal: AbortSignal.timeout(10_000),
          },
        );
        const json = await resp.json() as any;
        liveResult = {
          verified:        json.status === 'SUCCESS' || json.verified === true,
          confirmedAmount: Number(json.amount ?? body.expectedAmount ?? 0),
          paidAt:          json.paid_at ?? json.timestamp ?? null,
          payer:           json.payer ?? null,
          receiver:        json.receiver ?? null,
          source:          `${body.network.toLowerCase()}_live`,
        };
      }

      const amountMatches = body.expectedAmount != null
        ? Math.abs(Number(liveResult.confirmedAmount) - body.expectedAmount) < 0.01
        : null;

      return {
        success: true,
        data: {
          reference:    body.reference,
          network:      body.network,
          ...liveResult,
          amountMatches,
          verifiedAt:   new Date().toISOString(),
        },
      };

    } catch (err: any) {
      this.logger.warn(`Payment verification failed for ${body.network} ref ${body.reference}: ${err.message}`);
      throw new BadRequestException(
        `Could not reach ${body.network} verification endpoint: ${err.message}`,
      );
    }
  }

  // ΓöÇΓöÇ /ovds/payments/summary ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
  // Consumed by CashFlowWidget to display payment summaries.
  // Returns both legacy field names (totalCollected/totalPending/totalOverdue)
  // and the field names CashFlowWidget reads (totalInflow/totalOutflow).
  @Get('payments/summary')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'OVDS', 'SPURADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Payment summary ΓÇö total inflow (collected) vs outflow (bills paid)' })
  async getPaymentsSummary(@Query('companyId') companyId?: string, @Request() req?: any) {
    const cid = companyId ?? req?.user?.companyId ?? undefined;
    const where: any = cid ? { companyId: cid } : {};
    const [invoicePaid, invoicePending, invoiceOverdue, billsPaid] = await Promise.all([
      this.prisma.invoice.aggregate({
        _sum: { totalAmount: true },
        where: { ...where, status: 'PAID' },
      }).catch(() => ({ _sum: { totalAmount: null } })),
      this.prisma.invoice.aggregate({
        _sum: { totalAmount: true },
        where: { ...where, status: { in: ['PENDING', 'PARTIAL'] } },
      }).catch(() => ({ _sum: { totalAmount: null } })),
      this.prisma.invoice.aggregate({
        _sum: { totalAmount: true },
        where: { ...where, status: 'OVERDUE' },
      }).catch(() => ({ _sum: { totalAmount: null } })),
      this.prisma.bill.aggregate({
        _sum: { total: true },
        where: { ...where, status: 'PAID' },
      }).catch(() => ({ _sum: { total: null } })),
    ]);

    const totalCollected = Number(invoicePaid._sum?.totalAmount ?? 0);
    const totalOutflow   = Number(billsPaid._sum?.total ?? 0);

    return {
      success: true,
      data: {
        // Legacy field names kept for backward compat
        totalCollected,
        totalPending: Number(invoicePending._sum?.totalAmount ?? 0),
        totalOverdue: Number(invoiceOverdue._sum?.totalAmount ?? 0),
        // Field names consumed by CashFlowWidget
        totalInflow:  totalCollected,
        totalOutflow,
      },
    };
  }

  // ΓöÇΓöÇ /ovds/partnerships/credibility-dashboard ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
  // Consumed by BusinessCredibilityWidget.
  @Get('partnerships/credibility-dashboard')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'OVDS', 'SPURADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Business credibility dashboard summary' })
  async getCredibilityDashboard(@Query('companyId') companyId?: string, @Request() req?: any) {
    const cid = companyId ?? req?.user?.companyId ?? undefined;
    const where: any = cid ? { companyId: cid } : {};
    const [paidCount, overdueCount, totalInvoices, totalBills] = await Promise.all([
      this.prisma.invoice.count({ where: { ...where, status: 'PAID' } }).catch(() => 0),
      this.prisma.invoice.count({ where: { ...where, status: 'OVERDUE' } }).catch(() => 0),
      this.prisma.invoice.count({ where }).catch(() => 0),
      this.prisma.bill.count({ where }).catch(() => 0),
    ]);
    const paymentRate = totalInvoices > 0 ? Math.round((paidCount / totalInvoices) * 100) : 0;
    const overdueRate = totalInvoices > 0 ? Math.round((overdueCount / totalInvoices) * 100) : 0;
    const score = Math.min(100, Math.max(0, 50 + paymentRate / 2 - overdueRate));
    return {
      success: true,
      data: {
        score,
        summary: {
          paymentRate,
          overdueRate,
          paidInvoices: paidCount,
          overdueInvoices: overdueCount,
          totalInvoices,
          totalBills,
        },
      },
    };
  }

  // ΓöÇΓöÇ /ovds/business-loans/overdue ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
  // Consumed by BusinessCredibilityWidget for overdue loans list.
  @Get('business-loans/overdue')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'OVDS', 'SPURADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Overdue business bills used as loan proxy' })
  async getOverdueLoans(@Query('companyId') companyId?: string, @Request() req?: any) {
    const cid = companyId ?? req?.user?.companyId ?? undefined;
    const where: any = { status: 'OVERDUE' };
    if (cid) where.companyId = cid;
    const data = await this.prisma.bill.findMany({
      where,
      take: 10,
      orderBy: { dueDate: 'asc' },
      select: { id: true, billNumber: true, total: true, dueDate: true, status: true },
    }).catch(() => []);
    return { success: true, data };
  }

  // ΓöÇΓöÇ Pipeline: VAT Form Summary ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
  //
  // OVD-005 fix ΓÇö Portal VatFiling page called /ovds/pipeline/vat-form-summary
  // which did not exist. This endpoint aggregates the data the portal needs:
  //   GET  ΓåÆ current VAT position for the period (for review)
  //   POST ΓåÆ submit the declaration (delegates to VatFilingService)

  @Get('pipeline/vat-form-summary')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'AUDITOR', 'TAXPAYER', 'CLIENT')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'VAT form summary for portal filing page ΓÇö aggregates output/input VAT for the period' })
  @ApiQuery({ name: 'period', required: false, description: 'YYYY-MM period (defaults to previous month)' })
  async getVatFormSummary(
    @Headers() headers: Record<string, string | undefined>,
    @Request() req: any,
    @Query('period') period?: string,
  ) {
    const companyId: string | undefined =
      (headers['x-company-id'] as string | undefined) || req?.user?.companyId;

    const resolvedPeriod = period ?? (() => {
      const d = new Date();
      d.setMonth(d.getMonth() - 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    })();

    if (!companyId) {
      return {
        success: true,
        data: {
          period: resolvedPeriod,
          part1OutputTax: { localStandardSales: 0, zeroRatedExports: 0, otherExemptSupplies: 0, totalOutputVat: 0 },
          part2InputTax: { localPurchases: 0, importedGoods: 0, capitalGoods: 0, totalInputVat: 0 },
          part3NetTax: { finalPayable: 0 },
          existingFiling: null,
        },
      };
    }

    // Fetch VAT summary from TaxService (reads VatFiling + VatInputLedger/OutputLedger)
    const [summary, inputLedger, outputLedger, existingFiling] = await Promise.all([
      this.taxService.getTaxSummary(companyId, resolvedPeriod).catch(() => null),
      this.taxService.getVatInputLedger(companyId, resolvedPeriod).catch(() => []),
      this.taxService.getVatOutputLedger(companyId, resolvedPeriod).catch(() => []),
      this.prisma.vatFiling.findFirst({
        where: { companyId, period: resolvedPeriod },
        select: { id: true, status: true, periodLockedAt: true, netPayable: true },
      }).catch(() => null),
    ]);

    // Aggregate local sales from invoices for the period
    const [periodYear, periodMonth] = resolvedPeriod.split('-').map(Number);
    const periodStart = new Date(periodYear, periodMonth - 1, 1);
    const periodEnd   = new Date(periodYear, periodMonth, 0, 23, 59, 59, 999);

    const [invoiceAgg, billAgg, importAgg, capitalAgg] = await Promise.all([
      this.prisma.invoice.aggregate({
        _sum: { totalAmount: true, vatAmount: true },
        where: { companyId, date: { gte: periodStart, lte: periodEnd }, status: { not: 'CANCELLED' } },
      }).catch(() => ({ _sum: { totalAmount: null, vatAmount: null } })),
      this.prisma.bill.aggregate({
        _sum: { vatAmount: true },
        where: { companyId, date: { gte: periodStart, lte: periodEnd }, status: { not: 'CANCELLED' } },
      }).catch(() => ({ _sum: { vatAmount: null } })),
      // Import VAT from input ledger entries with category IMPORT
      Promise.resolve(inputLedger.filter((e: any) => e.category === 'IMPORT')
        .reduce((s: number, e: any) => s + Number(e.taxAmount ?? 0), 0)),
      // Capital goods VAT from input ledger entries with category CAPITAL
      Promise.resolve(inputLedger.filter((e: any) => e.category === 'CAPITAL')
        .reduce((s: number, e: any) => s + Number(e.taxAmount ?? 0), 0)),
    ]);

    const localStandardSales = Number(invoiceAgg._sum?.totalAmount ?? 0);
    const totalOutputVat     = Number(summary?.totalOutputVat ?? invoiceAgg._sum?.vatAmount ?? 0);
    const localPurchasesVat  = Number(billAgg._sum?.vatAmount ?? 0);
    const importedGoodsVat   = importAgg as number;
    const capitalGoodsVat    = capitalAgg as number;
    const totalInputVat      = Number(summary?.totalInputVat ?? (localPurchasesVat + importedGoodsVat + capitalGoodsVat));
    const finalPayable       = Math.max(0, totalOutputVat - totalInputVat);

    return {
      success: true,
      data: {
        period: resolvedPeriod,
        part1OutputTax: {
          localStandardSales,
          zeroRatedExports: outputLedger
            .filter((e: any) => e.category === 'ZERO_RATED')
            .reduce((s: number, e: any) => s + Number(e.amount ?? 0), 0),
          otherExemptSupplies: outputLedger
            .filter((e: any) => e.category === 'EXEMPT')
            .reduce((s: number, e: any) => s + Number(e.amount ?? 0), 0),
          totalOutputVat,
        },
        part2InputTax: {
          localPurchases: localPurchasesVat,
          importedGoods: importedGoodsVat,
          capitalGoods: capitalGoodsVat,
          totalInputVat,
        },
        part3NetTax: { finalPayable },
        existingFiling: existingFiling
          ? { id: existingFiling.id, status: existingFiling.status, periodLockedAt: existingFiling.periodLockedAt }
          : null,
      },
    };
  }

  @Post('pipeline/vat-form-summary')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'TAXPAYER', 'CLIENT')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Submit a VAT declaration for the period (portal filing action)' })
  @ApiQuery({ name: 'period', required: true, description: 'YYYY-MM period to submit' })
  async submitVatDeclaration(
    @Headers() headers: Record<string, string | undefined>,
    @Request() req: any,
    @Query('period') period: string,
  ) {
    const companyId: string | undefined =
      (headers['x-company-id'] as string | undefined) || req?.user?.companyId;

    if (!companyId) throw new BadRequestException('x-company-id header is required');
    if (!period || !/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
      throw new BadRequestException('period must be in YYYY-MM format');
    }

    // Upsert a VatFiling record and mark it submitted
    const existing = await this.prisma.vatFiling.findFirst({
      where: { companyId, period },
    });

    if (existing && (existing as any).periodLockedAt) {
      throw new BadRequestException(`VAT filing for ${period} is locked and cannot be resubmitted`);
    }

    // Recalculate totals before submitting
    const [outputRows, inputRows] = await Promise.all([
      this.prisma.vatOutputLedger.findMany({ where: { companyId, period } }),
      this.prisma.vatInputLedger.findMany({ where: { companyId, period } }),
    ]);

    const outputVat  = outputRows.reduce((s: number, r: any) => s + Number(r.vatAmount ?? 0), 0);
    const inputVat   = inputRows.reduce((s: number, r: any) => s + Number(r.vatAmount ?? 0), 0);
    const netPayable = Math.max(0, outputVat - inputVat);

    const filing = await this.prisma.vatFiling.upsert({
      where: { companyId_period: { companyId, period } },
      create: {
        companyId, period, outputVat, inputVat, netPayable,
        status: 'SUBMITTED',
        submittedAt: new Date(),
      } as any,
      update: {
        outputVat, inputVat, netPayable,
        status: 'SUBMITTED',
        submittedAt: new Date(),
      } as any,
    });

    // Also create VatDeclaration record for MoR visibility (non-fatal)
    const assessmentNumber = `ASMT-${period.replace('-', '')}-${companyId.slice(0, 6).toUpperCase()}`;
    await this.prisma.vatDeclaration.findFirst({
      where: { companyId, taxPeriod: period },
      select: { id: true },
    }).then(async (existing) => {
      if (!existing) {
        await this.prisma.vatDeclaration.create({
          data: {
            companyId,
            assessmentNumber,
            taxPeriod: period,
            totalVatDue: outputVat,
            totalVatDeductible: inputVat,
            netVatPayable: netPayable,
            status: 'SUBMITTED',
            submittedAt: new Date(),
          } as any,
        });
      }
    }).catch(() => null); // non-fatal ΓÇö VatDeclaration model may differ

    this.logger.log(`VAT declaration submitted: company=${companyId} period=${period} net=${netPayable}`);

    return {
      success: true,
      data: {
        id: filing.id,
        assessmentNumber,
        period,
        status: 'SUBMITTED',
        netVatPayable: netPayable,
        submittedAt: new Date().toISOString(),
      },
    };
  }

  // ΓöÇΓöÇ Ledger entries alias ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
  // OVD-004 fix ΓÇö Portal VatLedgerDashboard now calls /ledger/entries.
  // The canonical route is GET /accounting/ledger but the portal uses /ledger/entries.
  // This thin alias bridges the gap without moving the canonical controller.

  @Get('ledger/entries')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'AUDITOR', 'TAXPAYER', 'CLIENT')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Ledger entries for the authenticated company (portal alias)' })
  async getLedgerEntries(
    @Headers() headers: Record<string, string | undefined>,
    @Request() req: any,
    @Query('take') take = '50',
    @Query('accountId') accountId?: string,
    @Query('period') period?: string,
  ) {
    const companyId: string | undefined =
      (headers['x-company-id'] as string | undefined) || req?.user?.companyId;

    if (!companyId) return { success: true, data: [], pagination: { total: 0, page: 1, take: 50, pages: 0 } };

    const takeNum = Math.min(200, parseInt(take, 10) || 50);
    const where: any = { companyId };
    if (accountId) where.accountId = accountId;
    if (period) where.journalEntry = { period };

    const [data, total] = await Promise.all([
      this.prisma.ledgerEntry.findMany({
        where,
        take: takeNum,
        orderBy: { journalEntry: { date: 'desc' } },
        include: {
          account: { select: { code: true, name: true } },
          journalEntry: { select: { date: true, description: true, period: true } },
        },
      }),
      this.prisma.ledgerEntry.count({ where }),
    ]);

    return { success: true, data, pagination: { total, page: 1, take: takeNum, pages: Math.ceil(total / takeNum) } };
  }

}
