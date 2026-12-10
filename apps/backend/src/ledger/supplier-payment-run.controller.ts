/**
 * SupplierPaymentRunController — real Prisma-backed supplier payment run management.
 *
 * Implements the full payment run workflow:
 * - Build proposal: find eligible unpaid bills, calculate WHT, apply filters
 * - Create batch: create PaymentBatch + PaymentBatchItem records
 * - Approve/Submit/Record payments workflow
 */
import {
  Controller, Get, Post, Body, Patch, Delete, Param,
  Headers, Request, Query, UseGuards, HttpCode, HttpStatus,
  NotFoundException, BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiHeader } from '@nestjs/swagger';
import { PAGINATION_DEFAULT_LIMIT } from '@ovds/shared';

import { Permissions } from '../auth/decorators/permissions.decorator';
import { AccessPolicyGuard } from '../auth/guards/access-policy.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { PrismaService } from '../common/prisma.service';

function cid(h: Record<string, string | undefined>, req: any): string | undefined {
  return (h['x-company-id'] as string | undefined) || req?.user?.companyId;
}

// Statutory WHT on qualifying supplier payments — Proc. 1395/2025 Art. 94 (3%).
// Single source of truth: @ovds/tax-engine. The hardcoded 2% here drifted
// from the statutory rate and under-withheld on every payment run.
import { ETH_TAX } from '@ovds/shared';
const WHT_RATE = ETH_TAX.WHT_GOODS_RATE; // 3%

interface ProposalQuery {
  dueDateFrom?: string;
  dueDateTo?: string;
  vendorIds?: string;
  minAmount?: string;
  maxAmount?: string;
  includeWht?: string;
  cashDiscount?: string;
  cashDiscountPct?: string;
  priority?: string;
}

@ApiTags('treasury')
@ApiHeader({ name: 'x-company-id', required: false })
@Controller('treasury/supplier-payment-run')
@UseGuards(JwtAuthGuard, PermissionsGuard, AccessPolicyGuard)
@Permissions('fund_transfers:read')
export class SupplierPaymentRunController {
  constructor(private readonly prisma: PrismaService) {}

  // ── Build Proposal ───────────────────────────────────────────────────────────
  @Get('proposal')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Build a supplier payment proposal from eligible bills' })
  async buildProposal(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Query() query: ProposalQuery,
  ) {
    const companyId = cid(h, req);
    if (!companyId) throw new BadRequestException('companyId is required');

    const {
      dueDateFrom, dueDateTo, vendorIds, minAmount, maxAmount,
      includeWht, cashDiscount, cashDiscountPct, priority,
    } = query;

    // Build where clause for eligible bills
    const where: any = {
      companyId,
      status: { in: ['PENDING', 'PARTIAL'] }, // Unpaid or partially paid bills
    };

    if (dueDateFrom) where.dueDate = { ...where.dueDate, gte: new Date(dueDateFrom) };
    if (dueDateTo)   where.dueDate = { ...where.dueDate, lte: new Date(dueDateTo) };

    if (vendorIds) {
      const vendorIdList = vendorIds.split(',').map(v => v.trim()).filter(Boolean);
      if (vendorIdList.length > 0) where.vendorId = { in: vendorIdList };
    }

    // Get unpaid bills
    const bills = await this.prisma.bill.findMany({
      where,
      include: {
        vendor: { select: { id: true, name: true } },
        billPayment: true,
      },
      orderBy: { dueDate: 'asc' },
    });

    // Calculate outstanding amount for each bill
    const billProposals = bills
      .map((bill) => {
        const paidAmount = bill.billPayment.reduce((sum, p) => sum + Number(p.amount), 0);
        const outstanding = Number(bill.total) - paidAmount;

        if (outstanding <= 0) return null;

        let whtAmount = 0;
        if (includeWht !== 'false' && bill.whtApplicable) {
          whtAmount = Math.round(outstanding * WHT_RATE * 100) / 100;
        }

        let cashDiscountAmount = 0;
        if (cashDiscount === 'true' && cashDiscountPct) {
          const pct = parseFloat(cashDiscountPct) / 100;
          cashDiscountAmount = Math.round(outstanding * pct * 100) / 100;
        }

        const netPayable = outstanding - whtAmount - cashDiscountAmount;

        return {
          billId: bill.id,
          billNumber: bill.billNumber,
          vendorName: bill.vendor?.name || bill.vendorName || 'Unknown',
          amount: Number(bill.total),
          whtAmount,
          cashDiscount: cashDiscountAmount,
          netPayable,
          paymentMethod: 'BANK_TRANSFER',
          status: 'PENDING',
          dueDate: bill.dueDate.toISOString().split('T')[0],
          isPriority: false,
        };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);

    // Apply amount filters
    const filtered = billProposals.filter((item) => {
      if (minAmount && item.netPayable < parseFloat(minAmount)) return false;
      if (maxAmount && item.netPayable > parseFloat(maxAmount)) return false;
      return true;
    });

    // Apply priority sorting
    if (priority === 'AMOUNT') {
      filtered.sort((a, b) => b.netPayable - a.netPayable);
    } else if (priority === 'VENDOR') {
      filtered.sort((a, b) => a.vendorName.localeCompare(b.vendorName));
    } // Default: DUE_DATE (already sorted by dueDate)

    // Calculate totals
    const totalOutstanding = filtered.reduce((sum, item) => sum + item.amount, 0);
    const totalWht = filtered.reduce((sum, item) => sum + item.whtAmount, 0);
    const totalCashDiscount = filtered.reduce((sum, item) => sum + item.cashDiscount, 0);
    const totalNetPayable = filtered.reduce((sum, item) => sum + item.netPayable, 0);

    return {
      success: true,
      data: {
        count: filtered.length,
        totalOutstanding,
        totalWht,
        totalCashDiscount,
        totalNetPayable,
        items: filtered,
      },
    };
  }

  // ── List Batches ─────────────────────────────────────────────────────────────
  @Get('batches')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List supplier payment batches' })
  async getBatches(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Query('page') page = '1',
    @Query('take') take = String(PAGINATION_DEFAULT_LIMIT),
    @Query('status') status?: string,
  ) {
    const companyId = cid(h, req);
    const pg = parseInt(page, 10);
    const lm = parseInt(take, 10);

    const where: any = { type: 'VENDOR' };
    if (companyId) where.companyId = companyId;
    if (status) where.status = status;

    const [data, total] = await Promise.all([
      this.prisma.paymentBatch.findMany({
        where,
        skip: (pg - 1) * lm,
        take: lm,
        orderBy: { createdAt: 'desc' },
        include: {
          paymentBatchItem: {
            include: {
              bill: { select: { billNumber: true } },
            },
          },
        },
      }),
      this.prisma.paymentBatch.count({ where }),
    ]);

    return {
      success: true,
      data: {
        data,
        pagination: { total, page: pg, take: lm, pages: Math.ceil(total / lm) },
      },
    };
  }

  // ── Create Batch ─────────────────────────────────────────────────────────────
  @Post('batches')
  @Permissions('fund_transfers:write')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new supplier payment batch' })
  async createBatch(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Body() body: {
      name: string;
      billIds: string[];
      paymentRunDate?: string;
      paymentMethod: string;
      bankAccountId?: string;
      includeWht?: boolean;
      cashDiscount?: boolean;
      cashDiscountPct?: number;
      notes?: string;
    },
  ) {
    const companyId = cid(h, req);
    const userId = req.user?.userId;
    if (!companyId) throw new BadRequestException('companyId is required');
    if (!body.billIds || body.billIds.length === 0) {
      throw new BadRequestException('At least one billId is required');
    }

    // Calculate totals from bills
    const bills = await this.prisma.bill.findMany({
      where: { id: { in: body.billIds }, companyId },
      include: {
        billPayment: true,
      },
    });

    let totalAmount = 0;
    const batchItems: Record<string, unknown>[] = [];

    for (const bill of bills) {
      const paidAmount = bill.billPayment.reduce((sum: number, p: any) => sum + Number(p.amount), 0);
      const outstanding = Number(bill.total) - paidAmount;
      if (outstanding <= 0) continue;

      let whtAmount = 0;
      if (body.includeWht !== false && bill.whtApplicable) {
        whtAmount = Math.round(outstanding * WHT_RATE * 100) / 100;
      }

      let cashDiscountAmount = 0;
      if (body.cashDiscount && body.cashDiscountPct) {
        const pct = body.cashDiscountPct / 100;
        cashDiscountAmount = Math.round(outstanding * pct * 100) / 100;
      }

      const netPayable = outstanding - whtAmount - cashDiscountAmount;
      totalAmount += netPayable;

      batchItems.push({
        billId: bill.id,
        vendorId: bill.vendorId,
        vendorName: bill.vendorName,
        amount: netPayable,
        notes: bill.notes,
        cashDiscount: cashDiscountAmount,
        whtAmount,
        netPayable,
        status: 'PENDING',
      });
    }

    const batch = await this.prisma.paymentBatch.create({
      data: {
        name: body.name,
        type: 'VENDOR',
        status: 'DRAFT',
        totalAmount,
        paymentRunDate: body.paymentRunDate ? new Date(body.paymentRunDate) : new Date(),
        paymentMethod: body.paymentMethod,
        bankAccountId: body.bankAccountId || null,
        includeWht: body.includeWht ?? true,
        cashDiscount: body.cashDiscount ?? false,
        cashDiscountPct: body.cashDiscountPct || null,
        notes: body.notes || null,
        companyId,
        createdBy: userId || null,
        paymentBatchItem: {
          create: batchItems,
        },
      },
      include: { paymentBatchItem: true },
    });

    return { success: true, data: batch };
  }

  // ── Approve Batch ────────────────────────────────────────────────────────────
  @Patch('batches/:id/approve')
  @Permissions('fund_transfers:approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve a supplier payment batch' })
  async approveBatch(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Param('id') id: string,
  ) {
    const companyId = cid(h, req);
    const userId = req.user?.userId;
    if (!companyId) throw new BadRequestException('companyId is required');

    const existing = await this.prisma.paymentBatch.findFirst({
      where: { id, companyId, type: 'VENDOR' },
    });
    if (!existing) throw new NotFoundException(`Batch ${id} not found`);
    if (existing.status !== 'DRAFT') {
      throw new BadRequestException('Only DRAFT batches can be approved');
    }

    const data = await this.prisma.paymentBatch.update({
      where: { id },
      data: {
        status: 'APPROVED',
        approvedBy: userId || null,
        approvedAt: new Date(),
      },
    });

    return { success: true, data };
  }

  // ── Submit Batch ─────────────────────────────────────────────────────────────
  @Post('batches/:id/submit')
  @Permissions('fund_transfers:approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Submit a supplier payment batch for processing' })
  async submitBatch(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Param('id') id: string,
  ) {
    const companyId = cid(h, req);
    const userId = req.user?.userId;
    if (!companyId) throw new BadRequestException('companyId is required');

    const existing = await this.prisma.paymentBatch.findFirst({
      where: { id, companyId, type: 'VENDOR' },
    });
    if (!existing) throw new NotFoundException(`Batch ${id} not found`);
    if (existing.status !== 'APPROVED') {
      throw new BadRequestException('Only APPROVED batches can be submitted');
    }

    const data = await this.prisma.paymentBatch.update({
      where: { id },
      data: {
        status: 'SUBMITTED',
        submittedBy: userId || null,
        submittedAt: new Date(),
      },
    });

    return { success: true, data };
  }

  // ── Record Payments ──────────────────────────────────────────────────────────
  @Post('batches/:id/record-payments')
  @Permissions('fund_transfers:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Record payments for all items in a batch' })
  async recordPayments(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Param('id') id: string,
  ) {
    const companyId = cid(h, req);
    if (!companyId) throw new BadRequestException('companyId is required');

    const batch = await this.prisma.paymentBatch.findFirst({
      where: { id, companyId, type: 'VENDOR' },
      include: { paymentBatchItem: { include: { bill: true } } },
    });
    if (!batch) throw new NotFoundException(`Batch ${id} not found`);
    if (batch.status !== 'SUBMITTED') {
      throw new BadRequestException('Only SUBMITTED batches can have payments recorded');
    }

    let paidCount = 0;
    const results: Array<Record<string, unknown>> = [];

    for (const item of batch.paymentBatchItem) {
      if (!item.billId) continue;

      // Create BillPayment
      const payment = await this.prisma.billPayment.create({
        data: {
          billId: item.billId,
          companyId,
          amount: item.netPayable ?? item.amount,
          method: item.paymentMethod || batch.paymentMethod || 'BANK_TRANSFER',
          reference: batch.paymentReference || batch.chequeNumber || null,
          paidAt: new Date(),
          bankAccountId: item.bankAccountId || batch.bankAccountId || null,
          notes: item.notes,
        },
      });

      // Update batch item status
      await this.prisma.paymentBatchItem.update({
        where: { id: item.id },
        data: { status: 'PAID', paidAt: new Date(), reference: payment.reference },
      });

      // Update bill status
      const bill = await this.prisma.bill.findUnique({
        where: { id: item.billId },
        include: { billPayment: true },
      });

      if (bill) {
        const totalPaid = bill.billPayment.reduce((sum, p) => sum + Number(p.amount), 0);
        const newStatus = totalPaid >= Number(bill.total) ? 'PAID' : 'PARTIAL';
        await this.prisma.bill.update({
          where: { id: item.billId },
          data: { status: newStatus },
        });
      }

      paidCount++;
      results.push({ billId: item.billId, paymentId: payment.id, amount: item.netPayable });
    }

    // Update batch status
    await this.prisma.paymentBatch.update({
      where: { id },
      data: { status: 'COMPLETED' },
    });

    return { success: true, data: { paidCount, totalItems: batch.paymentBatchItem.length, results } };
  }

  // ── Cancel/Delete Batch ──────────────────────────────────────────────────────
  @Delete('batches/:id')
  @Permissions('fund_transfers:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel/Delete a supplier payment batch' })
  async cancelBatch(
    @Headers() h: Record<string, string | undefined>,
    @Request() req: any,
    @Param('id') id: string,
  ) {
    const companyId = cid(h, req);
    if (!companyId) throw new BadRequestException('companyId is required');

    const existing = await this.prisma.paymentBatch.findFirst({
      where: { id, companyId, type: 'VENDOR' },
    });
    if (!existing) throw new NotFoundException(`Batch ${id} not found`);
    if (existing.status === 'COMPLETED') {
      throw new BadRequestException('Completed batches cannot be cancelled');
    }

    // Delete batch items first (cascade should handle this, but explicit is safer)
    await this.prisma.paymentBatchItem.deleteMany({ where: { batchId: id } });
    await this.prisma.paymentBatch.delete({ where: { id } });

    return { success: true, data: { id, status: 'CANCELLED' } };
  }
}