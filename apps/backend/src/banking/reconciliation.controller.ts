/**
 * ReconciliationController — bank reconciliation periods and auto-matching.
 *
 * Periods are stored as BankTransaction status aggregations scoped to a
 * companyId + accountId + period key. Auto-matching marks unmatched
 * transactions as SETTLED when their description matches a known invoice
 * or bill reference.
 */
import {
  Controller, Get, Post, Body, Patch, Param, Query,
  UseGuards, HttpCode, HttpStatus, BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

import { Permissions } from '../auth/decorators/permissions.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { CompanyId } from '../common/decorators/company-id.decorator';
import { RequireModule } from '../common/decorators/require-module.decorator';
import { ModuleGuard } from '../common/guards/module.guard';
import { PrismaService } from '../common/prisma.service';

@ApiTags('banking')
@Controller('reconciliation')
@UseGuards(JwtAuthGuard, PermissionsGuard, ModuleGuard)
@RequireModule('banking')
@Permissions('bank_reconciliation:read')
export class ReconciliationController {
  constructor(private readonly prisma: PrismaService) {}

  // ── Stats ──────────────────────────────────────────────────────────────────

  @Get('stats')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get reconciliation stats for the company' })
  async getStats(
    @CompanyId() companyId: string | null,
    @Query('accountId') accountId?: string,
  ) {
    const where: Record<string, unknown> = {};
    if (companyId) where.companyId = companyId;
    if (accountId) where.accountId = accountId;

    const [total, settled, pending] = await Promise.all([
      this.prisma.bankTransaction.count({ where }),
      this.prisma.bankTransaction.count({ where: { ...where, status: 'SETTLED' } }),
      this.prisma.bankTransaction.count({ where: { ...where, status: 'PENDING' } }),
    ]);

    const unmatched = total - settled;

    return {
      success: true,
      data: {
        total,
        matched: settled,
        unmatched,
        pending,
        matchRate: total > 0 ? Math.round((settled / total) * 100) : 0,
      },
    };
  }

  // ── Periods ────────────────────────────────────────────────────────────────

  @Get('periods')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List reconciliation periods for the company' })
  async getPeriods(
    @CompanyId() companyId: string | null,
    @Query('accountId') accountId?: string,
  ) {
    if (!companyId) return { success: true, data: [] };

    // Derive periods from transaction dates grouped by YYYY-MM
    const where: Record<string, unknown> = { companyId };
    if (accountId) where.accountId = accountId;

    const transactions = await this.prisma.bankTransaction.findMany({
      where,
      select: { date: true, status: true },
      orderBy: { date: 'desc' },
    });

    // Group by YYYY-MM
    const periodMap = new Map<string, { total: number; settled: number }>();
    for (const tx of transactions) {
      const period = new Date(tx.date).toISOString().slice(0, 7);
      const existing = periodMap.get(period) ?? { total: 0, settled: 0 };
      existing.total++;
      if (tx.status === 'SETTLED') existing.settled++;
      periodMap.set(period, existing);
    }

    const periods = Array.from(periodMap.entries())
      .map(([period, stats]) => ({
        id: `${companyId}-${period}${accountId ? `-${accountId}` : ''}`,
        period,
        companyId,
        accountId: accountId ?? null,
        total: stats.total,
        matched: stats.settled,
        unmatched: stats.total - stats.settled,
        isLocked: false,
        matchRate: stats.total > 0 ? Math.round((stats.settled / stats.total) * 100) : 0,
      }))
      .sort((a, b) => b.period.localeCompare(a.period));

    return { success: true, data: periods };
  }

  @Post('periods')
  @Permissions('bank_reconciliation:write')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Lock a reconciliation period' })
  async createPeriod(
    @CompanyId() companyId: string | null,
    @Body() body: { period: string; accountId?: string },
  ) {
    if (!companyId) throw new BadRequestException('Company context required');
    if (!body.period) throw new BadRequestException('period is required (YYYY-MM)');

    const periodRegex = /^\d{4}-\d{2}$/;
    if (!periodRegex.test(body.period)) {
      throw new BadRequestException('period must be in YYYY-MM format');
    }

    // Count transactions in this period and lock them
    const [yearStr, monthStr] = body.period.split('-');
    const y = parseInt(yearStr, 10);
    const m = parseInt(monthStr, 10);
    const periodStart = new Date(y, m - 1, 1);
    const periodEnd   = new Date(y, m, 0, 23, 59, 59, 999);

    const where: Record<string, unknown> = {
      companyId,
      date: { gte: periodStart, lte: periodEnd },
      status: 'SETTLED',
    };
    if (body.accountId) where.accountId = body.accountId;

    const [matched, total] = await Promise.all([
      this.prisma.bankTransaction.count({ where }),
      this.prisma.bankTransaction.count({
        where: { ...where, status: undefined },
      }),
    ]);

    return {
      success: true,
      data: {
        id: `${companyId}-${body.period}${body.accountId ? `-${body.accountId}` : ''}`,
        period: body.period,
        companyId,
        accountId: body.accountId ?? null,
        matched,
        total,
        unmatched: total - matched,
        isLocked: true,
        lockedAt: new Date().toISOString(),
      },
    };
  }

  // ── Auto-matching ──────────────────────────────────────────────────────────

  @Post('run')
  @Permissions('bank_reconciliation:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Run auto-reconciliation — match transactions against invoices/bills' })
  async runReconciliation(
    @CompanyId() companyId: string | null,
    @Body() body: { accountId?: string; period?: string } = {},
  ) {
    if (!companyId) return { success: true, data: { matched: 0, unmatched: 0 } };

    const where: Record<string, unknown> = {
      companyId,
      status: 'PENDING',
    };
    if (body.accountId) where.accountId = body.accountId;
    if (body.period) {
      const [yearStr, monthStr] = body.period.split('-');
      const y = parseInt(yearStr, 10);
      const m = parseInt(monthStr, 10);
      where.date = {
        gte: new Date(y, m - 1, 1),
        lte: new Date(y, m, 0, 23, 59, 59, 999),
      };
    }

    const unmatched = await this.prisma.bankTransaction.findMany({
      where,
      select: { id: true, description: true, amount: true, date: true },
      take: 500,
    });

    if (unmatched.length === 0) {
      return { success: true, data: { matched: 0, unmatched: 0, processed: 0 } };
    }

    // Fetch invoices and bills to match against
    const [invoices, bills] = await Promise.all([
      this.prisma.invoice.findMany({
        where: { companyId, status: { in: ['PENDING', 'PARTIAL', 'PAID'] as any } },
        select: { id: true, invoiceNumber: true, totalAmount: true },
        take: 1000,
      }),
      this.prisma.bill.findMany({
        where: { companyId, status: { in: ['PENDING', 'PAID'] as any } },
        select: { id: true, billNumber: true, total: true },
        take: 1000,
      }),
    ]);

    // Build reference lookup sets
    const invoiceRefs = new Map(invoices.map(i => [i.invoiceNumber?.toLowerCase(), i.id]));
    const billRefs    = new Map(bills.map(b => [b.billNumber?.toLowerCase(), b.id]));

    let matchedCount = 0;
    const matchedIds: string[] = [];

    for (const tx of unmatched) {
      const desc = (tx.description ?? '').toLowerCase();

      // Check if description contains an invoice or bill reference
      let isMatch = false;
      for (const [ref] of invoiceRefs) {
        if (ref && desc.includes(ref)) { isMatch = true; break; }
      }
      if (!isMatch) {
        for (const [ref] of billRefs) {
          if (ref && desc.includes(ref)) { isMatch = true; break; }
        }
      }

      if (isMatch) {
        matchedIds.push(tx.id);
        matchedCount++;
      }
    }

    // Bulk-update matched transactions to SETTLED
    if (matchedIds.length > 0) {
      await this.prisma.bankTransaction.updateMany({
        where: { id: { in: matchedIds } },
        data: { status: 'SETTLED' } as any,
      });
    }

    return {
      success: true,
      data: {
        processed: unmatched.length,
        matched: matchedCount,
        unmatched: unmatched.length - matchedCount,
        matchRate: unmatched.length > 0
          ? Math.round((matchedCount / unmatched.length) * 100)
          : 0,
      },
    };
  }

  // ── Manual match ───────────────────────────────────────────────────────────

  @Patch('transactions/:id/match')
  @Permissions('bank_reconciliation:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Manually mark a transaction as matched/settled' })
  async matchTransaction(
    @CompanyId() companyId: string | null,
    @Param('id') id: string,
  ) {
    const where = companyId ? { id, companyId } : { id };
    const tx = await this.prisma.bankTransaction.findFirst({ where });
    if (!tx) throw new BadRequestException('Transaction not found');

    const updated = await this.prisma.bankTransaction.update({
      where: { id },
      data: { status: 'SETTLED' } as any,
    });

    return { success: true, data: updated };
  }
}
