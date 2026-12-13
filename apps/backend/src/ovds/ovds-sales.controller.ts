/**
 * OvdsSalesController — Invoices, Estimates, Bills, Payments
 *
 * Split from ovds.controller.ts (was 193 KB god controller).
 * Handles all /ovds/invoices, /ovds/estimates, /ovds/bills endpoints.
 */
import {
  Controller, Get, Post, Body, Patch, Delete, Param, Query,
  Headers, UseGuards, Request, ValidationPipe, HttpCode, HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { PAGINATION_DEFAULT_LIMIT } from '@ovds/shared';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PrismaService } from '../common/prisma.service';
import { PurchasesService } from '../purchases/purchases.service';
import { CreateInvoiceDto, UpdateInvoiceDto, RecordPaymentDto } from '../sales/dto/invoice.dto';
import { EstimatesService } from '../sales/estimates.service';
import { SalesOrderFiscalService } from '../sales/sales-order.service';
import { SalesService } from '../sales/sales.service';

function paginated(data: unknown[], total: number, page = 1, take = PAGINATION_DEFAULT_LIMIT) {
  return { data, pagination: { total, page, take, pages: Math.ceil(total / take) } };
}

@ApiTags('ovds-sales')
@Controller('ovds')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OvdsSalesController {
  constructor(
    private readonly salesService: SalesService,
    private readonly salesOrderFiscal: SalesOrderFiscalService,
    private readonly estimatesService: EstimatesService,
    private readonly purchasesService: PurchasesService,
    private readonly prisma: PrismaService,
  ) {}

  // ─── Invoices ────────────────────────────────────────────────────────────────

  @Get('invoices/stats')
  @Roles('ADMIN', 'SALES', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Invoice stats — counts + AR/AP amounts for dashboard widgets' })
  async getInvoiceStats(@Query('companyId') companyId?: string) {
    const counts = await this.salesService.getStats(companyId);
    return { success: true, data: counts };
  }

  @Get('invoices/next-number')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get next invoice number' })
  async nextInvoiceNumber(@Query('companyId') companyId?: string) {
    const data = await this.salesService.getNextNumber(companyId);
    return { success: true, data };
  }

  @Post('invoices/bulk-send')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bulk send invoices' })
  async bulkSend(@Body() body: { ids: string[] }) {
    const result = await this.salesService.bulkSend(body.ids);
    return { success: true, data: result };
  }

  @Post('invoices/bulk-cancel')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bulk cancel invoices' })
  async bulkCancel(@Body() body: { ids: string[]; reason?: string }) {
    const result = await this.salesService.bulkCancel(body.ids, body.reason);
    return { success: true, data: result };
  }

  @Post('invoices/flag-overdue')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Flag overdue invoices (tenant-scoped from JWT)' })
  async flagOverdue(@Request() req: any) {
    const companyId: string | undefined = req.user?.companyId;
    const data = await this.salesService.flagOverdue(companyId);
    return { success: true, data };
  }

  @Get('invoices/payments')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'SALES', 'TAXPAYER', 'CLIENT')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List all invoice payments for the company (flat list)' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  async listAllPayments(
    @Headers() headers: Record<string, string | undefined>,
    @Request() req: any,
    @Query('page') page = '1',
    @Query('limit') limit = '50',
  ) {
    const companyId: string | undefined =
      (headers['x-company-id'] as string | undefined) || req?.user?.companyId;

    if (!companyId) return { success: true, data: [], pagination: { total: 0, page: 1, take: 50, pages: 0 } };

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const takeNum = Math.min(200, parseInt(limit, 10) || 50);

    const [payments, total] = await Promise.all([
      this.prisma.invoicePayment.findMany({
        where: { invoice: { companyId } },
        take: takeNum,
        skip: (pageNum - 1) * takeNum,
        orderBy: { paidAt: 'desc' },
        include: { invoice: { select: { invoiceNumber: true, companyId: true } } },
      }),
      this.prisma.invoicePayment.count({ where: { invoice: { companyId } } }),
    ]);

    return {
      success: true,
      data: payments.map((p: any) => ({
        id:            p.id,
        amount:        Number(p.amount),
        method:        p.method ?? 'UNKNOWN',
        paidAt:        p.paidAt?.toISOString() ?? p.createdAt?.toISOString(),
        reference:     p.reference ?? null,
        invoiceNumber: p.invoice?.invoiceNumber ?? null,
      })),
      pagination: { total, page: pageNum, take: takeNum, pages: Math.ceil(total / takeNum) },
    };
  }

  @Get('invoices')
  @Roles('ADMIN', 'SALES', 'FINANCE', 'TAXPAYER', 'CLIENT')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List invoices' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'customerId', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'dateFrom', required: false })
  @ApiQuery({ name: 'dateTo', required: false })
  @ApiQuery({ name: 'sortBy', required: false })
  @ApiQuery({ name: 'sortOrder', required: false })
  async getInvoices(@Query() query: Record<string, unknown>, @Request() req: any) {
    const result = await this.salesService.findAll({ ...query, companyId: query.companyId || req.user?.companyId });
    return { success: true, data: paginated(result.data, result.total, result.page, result.limit) };
  }

  @Post('invoices')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create an invoice' })
  async createInvoice(@Body(ValidationPipe) body: CreateInvoiceDto, @Request() req: any) {
    const data = await this.salesService.create(body, req.user?.userId);
    return { success: true, data };
  }

  @Get('invoices/:id')
  @Roles('ADMIN', 'SALES', 'FINANCE', 'TAXPAYER', 'CLIENT')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get invoice by ID' })
  async getInvoice(@Param('id') id: string) {
    const data = await this.salesService.findOne(id);
    return { success: true, data };
  }

  @Patch('invoices/:id')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update an invoice' })
  async updateInvoice(@Param('id') id: string, @Body(ValidationPipe) body: UpdateInvoiceDto, @Request() req: any) {
    const data = await this.salesService.update(id, body, req.user?.userId);
    return { success: true, data };
  }

  @Delete('invoices/:id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete an invoice' })
  async deleteInvoice(@Param('id') id: string) {
    await this.salesService.remove(id);
    return { success: true };
  }

  @Post('invoices/:id/send')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send invoice' })
  async sendInvoice(@Param('id') id: string, @Request() req: any) {
    const data = await this.salesService.send(id, req.user?.userId);
    return { success: true, data };
  }

  @Post('invoices/:id/void')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Void invoice' })
  async voidInvoice(@Param('id') id: string, @Body() body: { reason?: string }, @Request() req: any) {
    const data = await this.salesService.cancel(id, body.reason || 'Voided', req.user?.userId);
    return { success: true, data };
  }

  @Post('invoices/:id/reminder')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send payment reminder' })
  async sendReminder(@Param('id') id: string) {
    const invoice = await this.salesService.findOne(id);
    return { success: true, data: { invoiceId: id, reminderSentAt: new Date(), status: invoice.status } };
  }

  @Post('invoices/:id/payments')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Record payment for invoice' })
  async recordPayment(@Param('id') id: string, @Body(ValidationPipe) body: RecordPaymentDto, @Request() req: any) {
    const data = await this.salesService.recordPayment(id, body, req.user?.userId);
    return { success: true, data };
  }

  @Get('invoices/:id/payments')
  @Roles('ADMIN', 'SALES', 'FINANCE', 'TAXPAYER', 'CLIENT')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List payments for invoice' })
  async getInvoicePayments(@Param('id') id: string) {
    const data = await this.salesService.getPayments(id);
    return { success: true, data };
  }

  @Post('invoices/:id/credit-note')
  @Roles('ADMIN', 'SALES', 'FINANCE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create credit note for invoice' })
  async createCreditNote(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    // Duplicate the invoice and mark it as a credit note
    const original = await this.salesService.findOne(id);
    const data = await this.salesService.duplicate(id);
    return { success: true, data: { ...data, creditNoteForId: original.id, type: 'CREDIT_NOTE' } };
  }

  @Post('invoices/:id/duplicate')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Duplicate invoice' })
  async duplicateInvoice(@Param('id') id: string) {
    const data = await this.salesService.duplicate(id);
    return { success: true, data };
  }

  @Post('invoices/:id/cancel')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel invoice' })
  async cancelInvoice(@Param('id') id: string, @Body() body: { reason: string }) {
    const data = await this.salesService.cancel(id, body.reason);
    return { success: true, data };
  }

  @Post('invoices/:id/mark-paid')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark invoice as paid' })
  async markPaid(@Param('id') id: string, @Body() body: { amount: number; paymentDate: string }) {
    const data = await this.salesService.markPaid(id, body.amount, body.paymentDate);
    return { success: true, data };
  }

  @Get('invoices/:id/activity')
  @Roles('ADMIN', 'SALES', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get invoice activity log' })
  async getInvoiceActivity(@Param('id') id: string) {
    const data = await this.salesService.getActivity(id);
    return { success: true, data };
  }

  @Get('invoices/:id/pdf')
  @Roles('ADMIN', 'SALES', 'FINANCE', 'TAXPAYER', 'CLIENT')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get invoice PDF' })
  async getInvoicePdf(@Param('id') id: string) {
    const invoice = await this.salesService.findOne(id);
    return { success: true, data: { invoiceId: id, status: invoice.status, pdfUrl: null } };
  }

  // ─── Estimates ────────────────────────────────────────────────────────────────

  @Get('estimates/stats')
  @Roles('ADMIN', 'SALES', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Estimate stats' })
  async getEstimateStats(@Query('companyId') companyId?: string) {
    const data = await this.estimatesService.getStats(companyId);
    return { success: true, data };
  }

  @Get('estimates/next-number')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get next estimate number' })
  async nextEstimateNumber(@Query('companyId') companyId?: string) {
    const data = await this.estimatesService.getNextNumber(companyId);
    return { success: true, data };
  }

  @Get('estimates')
  @Roles('ADMIN', 'SALES', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List estimates' })
  async getEstimates(@Query() query: Record<string, unknown>, @Request() req: any) {
    const result = await this.estimatesService.findAll({ ...query, companyId: query.companyId || req.user?.companyId } as any);
    return { success: true, data: paginated(result.data, result.total, result.page, result.limit) };
  }

  @Post('estimates')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create an estimate' })
  async createEstimate(@Body() body: Record<string, unknown>, @Request() req: any) {
    const data = await this.estimatesService.create({ ...body, companyId: body.companyId || req.user?.companyId }, req.user?.userId);
    return { success: true, data };
  }

  @Get('estimates/:id')
  @Roles('ADMIN', 'SALES', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get estimate by ID' })
  async getEstimate(@Param('id') id: string) {
    const data = await this.estimatesService.findOne(id);
    return { success: true, data };
  }

  @Patch('estimates/:id')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update an estimate' })
  async updateEstimate(@Param('id') id: string, @Body() body: Record<string, unknown>, @Request() req: any) {
    const data = await this.estimatesService.update(id, body as any, req.user?.userId);
    return { success: true, data };
  }

  @Delete('estimates/:id')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete an estimate' })
  async deleteEstimate(@Param('id') id: string) {
    await this.estimatesService.remove(id);
    return { success: true };
  }

  @Post('estimates/:id/send')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send estimate' })
  async sendEstimate(@Param('id') id: string) {
    const data = await this.estimatesService.send(id);
    return { success: true, data };
  }

  @Post('estimates/:id/convert')
  @Roles('ADMIN', 'SALES')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Convert estimate to invoice' })
  async convertEstimate(@Param('id') id: string) {
    const data = await this.estimatesService.convertToInvoice(id);
    return { success: true, data };
  }

  // ─── Bills ─────────────────────────────────────────────────────────────────

  @Get('bills')
  @Roles('ADMIN', 'PURCHASES', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List bills' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  async getBills(@Query() query: Record<string, unknown>, @Request() req: any) {
    const result = await this.purchasesService.findBills({
      ...query,
      companyId: (query.companyId as string) ?? req.user?.companyId,
    } as any);
    return { success: true, data: paginated(result.data, result.total, result.page, result.limit) };
  }

  @Post('bills')
  @Roles('ADMIN', 'PURCHASES')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a bill' })
  async createBill(@Body() body: Record<string, unknown>) {
    const data = await this.purchasesService.createBill(body);
    return { success: true, data };
  }

  @Patch('bills/:id')
  @Roles('ADMIN', 'PURCHASES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a bill' })
  async updateBill(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.purchasesService.updateBill(id, body);
    return { success: true, data };
  }

  @Delete('bills/:id')
  @Roles('ADMIN', 'PURCHASES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a bill' })
  async deleteBill(@Param('id') id: string) {
    await this.purchasesService.removeBill(id);
    return { success: true };
  }

  @Get('bills/:id/payments')
  @Roles('ADMIN', 'PURCHASES', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List payments for a bill' })
  async getBillPayments(
    @Param('id') id: string,
    @Query('page') page = '1',
    @Query('limit') limit = '50',
  ) {
    const pageNum  = Math.max(1, parseInt(page, 10) || 1);
    const takeNum  = Math.min(200, parseInt(limit, 10) || 50);
    const [data, total] = await Promise.all([
      this.prisma.billPayment.findMany({
        where: { billId: id },
        take: takeNum,
        skip: (pageNum - 1) * takeNum,
        orderBy: { paidAt: 'desc' },
      }),
      this.prisma.billPayment.count({ where: { billId: id } }),
    ]);
    return { success: true, data: paginated(data, total, pageNum, takeNum) };
  }

  @Post('bills/:id/payments')
  @Roles('ADMIN', 'PURCHASES', 'FINANCE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Record payment for a bill' })
  async createBillPayment(
    @Param('id') id: string,
    @Query('companyId') companyId: string | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    const bill = await this.prisma.bill.findUnique({ where: { id } });
    if (!bill) throw new BadRequestException(`Bill ${id} not found`);
    if (bill.status === 'PAID') throw new BadRequestException('Bill is already fully paid');

    const payment = await this.prisma.$transaction(async (tx: any) => {
      const pmt = await tx.billPayment.create({
        data: {
          billId:        id,
          companyId:     companyId ?? bill.companyId,
          amount:        Number(body.amount),
          method:        body.method   ?? 'CASH',
          reference:     body.reference   ?? null,
          notes:         body.notes       ?? null,
          bankAccountId: body.bankAccountId ?? null,
          gatewayRef:    body.gatewayRef   ?? null,
          paidAt:        body.paidAt ? new Date(body.paidAt as string) : new Date(),
        },
      });

      const agg = await tx.billPayment.aggregate({ where: { billId: id }, _sum: { amount: true } });
      const totalPaid = Number(agg._sum.amount ?? 0);
      const newStatus = totalPaid >= Number(bill.total) ? 'PAID' : 'PARTIAL';
      await tx.bill.update({ where: { id }, data: { status: newStatus } });
      return { ...pmt, billStatus: newStatus };
    });

    return { success: true, data: payment };
  }

  @Post('bills/:billId/debit-note')
  @Roles('ADMIN', 'PURCHASES', 'FINANCE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create debit note for a bill' })
  async createBillDebitNote(@Param('billId') billId: string, @Body() body: Record<string, unknown>) {
    const data = await this.prisma.debitNote.create({
      data: { ...body, id: crypto.randomUUID(), billId, type: 'DEBIT' } as any,
    });
    return { success: true, data };
  }
}
