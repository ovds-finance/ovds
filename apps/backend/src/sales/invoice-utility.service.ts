import { Injectable } from '@nestjs/common';

import { PrismaService } from '../common/prisma.service';

/**
 * Invoice utility operations extracted from SalesService.
 * Handles: stats aggregation, overdue flagging, next-number generation.
 */
@Injectable()
export class InvoiceUtilityService {
  constructor(private readonly prisma: PrismaService) {}

  async getNextNumber(companyId?: string): Promise<{ nextNumber: string }> {
    const prefix = 'INV';
    const year = new Date().getFullYear();
    const where: Record<string, unknown> = { invoiceNumber: { startsWith: `${prefix}-${year}-` } };
    if (companyId) where.companyId = companyId;

    const last = await this.prisma.invoice.findFirst({
      where,
      orderBy: { invoiceNumber: 'desc' },
      select: { invoiceNumber: true },
    });

    let nextSeq = 1;
    if (last?.invoiceNumber) {
      const match = last.invoiceNumber.match(/INV-\d{4}-(\d+)/);
      if (match) nextSeq = parseInt(match[1], 10) + 1;
    }
    return { nextNumber: `${prefix}-${year}-${String(nextSeq).padStart(4, '0')}` };
  }

  async getStats(companyId?: string) {
    const where: Record<string, unknown> = companyId ? { companyId } : {};
    // BUG FIX: was counting DRAFT invoices as "pending" — a DRAFT has never been
    // sent, while PENDING means sent-and-awaiting-payment. PARTIAL is included so
    // the dashboard can show how many invoices have part-payments outstanding.
    const [total, paid, draft, pending, partial, overdue] = await Promise.all([
      this.prisma.invoice.count({ where }),
      this.prisma.invoice.count({ where: { ...where, status: 'PAID' } }),
      this.prisma.invoice.count({ where: { ...where, status: 'DRAFT' } }),
      this.prisma.invoice.count({ where: { ...where, status: 'PENDING' } }),
      this.prisma.invoice.count({ where: { ...where, status: 'PARTIAL' } }),
      this.prisma.invoice.count({ where: { ...where, status: 'OVERDUE' } }),
    ]);
    return {
      total,
      paidCount:    paid,
      draftCount:   draft,
      pendingCount: pending,
      partialCount: partial,
      overdueCount: overdue,
    };
  }

  async flagOverdue(companyId?: string) {
    // Only PENDING and PARTIAL invoices can become OVERDUE.
    // CANCELLED, DRAFT, and already-PAID invoices must never be touched —
    // overwriting a CANCELLED invoice's status would corrupt the audit trail,
    // and overwriting PARTIAL would erase the partial-payment indicator.
    const where: Record<string, unknown> = {
      status: { in: ['PENDING', 'PARTIAL'] },
      dueDate: { lt: new Date() },
    };
    if (companyId) where.companyId = companyId;
    const result = await this.prisma.invoice.updateMany({ where, data: { status: 'OVERDUE' } });
    return { flagged: result.count };
  }
}
