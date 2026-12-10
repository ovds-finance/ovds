import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PAGINATION_DEFAULT_LIMIT } from '@ovds/shared';
import { computeBillTotals } from '@ovds/tax-engine';

import { PrismaService } from '../common/prisma.service';

// Single source of truth for document tax math — @ovds/tax-engine.
// Bills use the SAME per-line VAT arithmetic as sales invoices so input VAT
// mirrors output VAT exactly (previously this service used a whole-base
// formula that drifted from the invoicing path).

@Injectable()
export class PurchasesService {
  private readonly logger = new Logger(PurchasesService.name);
  constructor(private readonly prisma: PrismaService) {}

  async findBills(query: { page?: number; limit?: number; status?: string; vendorId?: string; companyId?: string; search?: string; dateFrom?: string; dateTo?: string }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.status) where.status = query.status;
    if (query.vendorId) where.vendorId = query.vendorId;
    if (query.companyId) where.companyId = query.companyId;
    if (query.search) {
      where.OR = [
        { vendorName: { contains: query.search, mode: 'insensitive' } },
        { billNumber: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.dateFrom || query.dateTo) {
      where.date = {};
      if (query.dateFrom) (where.date as any).gte = new Date(query.dateFrom);
      if (query.dateTo) (where.date as any).lte = new Date(query.dateTo);
    }

    const [data, total] = await Promise.all([
      this.prisma.bill.findMany({ where, skip, take: limit, orderBy: { date: 'desc' } }),
      this.prisma.bill.count({ where }),
    ]);

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findBill(id: string) {
    const bill = await this.prisma.bill.findUnique({ where: { id } });
    if (!bill) throw new NotFoundException('Bill not found');
    return bill;
  }

  /**
   * Bill totals — DELEGATED to @ovds/tax-engine (computeBillTotals).
   * Kept as a thin wrapper so call sites are unchanged. Uses the canonical
   * per-line VAT rounding; no DRRF (the levy is charged on sales only).
   */
  private calculateBillTotals(
    items: Array<{ price?: number; unitPrice?: number; quantity?: number; discount?: number; discountValue?: number; discountType?: string; showTax?: boolean }>,
    vatRate = 15,
  ): { subtotal: number; vatAmount: number; total: number } {
    return computeBillTotals(items as any[], { vatRate });
  }

  /**
   * Post double-entry GL journal for a vendor bill.
   *
   * DR  Expense (expense account)        = subtotal  (pre-VAT cost)
   * DR  VAT Input (asset)                = vatAmount [if VAT > 0]
   * CR  Accounts Payable (liability)     = total     (what we owe vendor)
   *
   * Standard Ethiopian chart-of-accounts codes:
   *   5000 = Purchases/Expense
   *   1320 = VAT Input (recoverable)
   *   2100 = Accounts Payable
   */
  private async postBillJournalEntry(
    tx: any,
    bill: { id: string; billNumber?: string | null; date?: Date | null; companyId?: string | null },
    companyId: string,
    totals: { subtotal: number; vatAmount: number; total: number },
  ): Promise<void> {
    const [expenseAccount, vatInputAccount, apAccount] = await Promise.all([
      tx.account.findFirst({ where: { companyId, code: '5000', isActive: true } }),
      tx.account.findFirst({ where: { companyId, code: '1320', isActive: true } }),
      tx.account.findFirst({ where: { companyId, code: '2100', isActive: true } }),
    ]);

    if (!expenseAccount || !apAccount) {
      this.logger.warn(
        `Bill ${bill.billNumber ?? bill.id}: GL posting skipped — accounts 5000 (Expense) or 2100 (AP) not found for company ${companyId}`,
      );
      return;
    }

    const ref = bill.billNumber ?? bill.id;
    const entryDate = bill.date ?? new Date();

    const journalEntry = await tx.journalEntry.create({
      data: {
        companyId,
        date: entryDate,
        description: `Vendor Bill ${ref}`,
        reference: ref,
        status: 'POSTED',
        journalLine: {
          create: [
            // DR Expense
            {
              accountId: expenseAccount.id,
              companyId,
              debit: totals.subtotal,
              credit: 0,
              description: `Expense – Bill ${ref}`,
            },
            // DR VAT Input (only if VAT present and account configured)
            ...(totals.vatAmount > 0 && vatInputAccount
              ? [{
                  accountId: vatInputAccount.id,
                  companyId,
                  debit: totals.vatAmount,
                  credit: 0,
                  description: `VAT Input – Bill ${ref}`,
                }]
              : []),
            // CR Accounts Payable
            {
              accountId: apAccount.id,
              companyId,
              debit: 0,
              credit: totals.total,
              description: `AP – Bill ${ref}`,
            },
          ],
        },
      },
    });

    // Link journal entry back to the bill
    await tx.bill.update({
      where: { id: bill.id },
      data: { journalEntryId: journalEntry.id },
    });
  }

  async createBill(data: Record<string, unknown>) {
    const items = (data.items as any[]) ?? [];
    const totals = items.length > 0
      ? this.calculateBillTotals(items, Number(data.vatRate ?? 15))
      : {
          subtotal:  Number(data.subtotal  ?? 0),
          vatAmount: Number(data.vatAmount ?? 0),
          total:     Number(data.total     ?? 0),
        };

    const companyId = (data.companyId as string) || null;
    const status    = (data.status as string) || 'DRAFT';

    return this.prisma.$transaction(async (tx) => {
      const bill = await tx.bill.create({
        data: { ...data, ...totals, status } as any,
      });

      // Post GL only for non-draft bills with a configured company
      if (status !== 'DRAFT' && companyId && totals.total > 0) {
        await this.postBillJournalEntry(tx, bill, companyId, totals);
      }

      return bill;
    });
  }

  async updateBill(id: string, data: Record<string, unknown>) {
    try {
      const items = (data.items as any[]) ?? [];
      const totals = items.length > 0
        ? this.calculateBillTotals(items, Number(data.vatRate ?? 15))
        : {};
      return await this.prisma.bill.update({
        where: { id },
        data: { ...data, ...totals } as any,
      });
    } catch (e) {
      this.logger.warn(`Failed to update bill ${id}: ${(e as Error).message}`);
      throw new NotFoundException('Bill not found');
    }
  }

  async removeBill(id: string) {
    try {
      return await this.prisma.bill.delete({ where: { id } });
    } catch (e) {
      this.logger.warn(`Failed to delete bill ${id}: ${(e as Error).message}`);
      throw new NotFoundException('Bill not found');
    }
  }

  async getBillStats(companyId?: string) {
    const where: Record<string, unknown> = companyId ? { companyId } : {};
    const [total, draft, pending, paid, overdue] = await Promise.all([
      this.prisma.bill.count({ where }),
      this.prisma.bill.count({ where: { ...where, status: 'DRAFT' } }),
      this.prisma.bill.count({ where: { ...where, status: 'PENDING' } }),
      this.prisma.bill.count({ where: { ...where, status: 'PAID' } }),
      this.prisma.bill.count({ where: { ...where, status: 'OVERDUE' } }),
    ]);
    const agg = await this.prisma.bill.aggregate({ where, _sum: { total: true } });
    return { total, draft, pending, paid, overdue, totalAmount: Number(agg._sum.total ?? 0) };
  }

  async findPurchaseOrders(query: { page?: number; limit?: number; status?: string; vendorId?: string; companyId?: string }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.status) where.status = query.status;
    if (query.vendorId) where.vendorId = query.vendorId;
    if (query.companyId) where.companyId = query.companyId;

    const [data, total] = await Promise.all([
      this.prisma.purchaseOrder.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' } }),
      this.prisma.purchaseOrder.count({ where }),
    ]);

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findPurchaseOrder(id: string) {
    const po = await this.prisma.purchaseOrder.findUnique({ where: { id } });
    if (!po) throw new NotFoundException('Purchase order not found');
    return po;
  }

  async createPurchaseOrder(data: Record<string, unknown>) {
    return this.prisma.purchaseOrder.create({ data: data as any });
  }

  async updatePurchaseOrder(id: string, data: Record<string, unknown>) {
    try {
      return await this.prisma.purchaseOrder.update({ where: { id }, data: data as any });
    } catch (e) {
      this.logger.warn(`Failed to update purchase order ${id}: ${(e as Error).message}`);
      throw new NotFoundException('Purchase order not found');
    }
  }

  async removePurchaseOrder(id: string) {
    try {
      return await this.prisma.purchaseOrder.delete({ where: { id } });
    } catch (e) {
      this.logger.warn(`Failed to delete purchase order ${id}: ${(e as Error).message}`);
      throw new NotFoundException('Purchase order not found');
    }
  }

  async findGrns(query: { page?: number; limit?: number; status?: string; companyId?: string }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.status) where.status = query.status;
    if (query.companyId) where.companyId = query.companyId;

    const [data, total] = await Promise.all([
      this.prisma.goodsReceivedNote.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' } }),
      this.prisma.goodsReceivedNote.count({ where }),
    ]);

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async createGrn(data: Record<string, unknown>) {
    return this.prisma.goodsReceivedNote.create({ data: data as any });
  }

  async findVendorPayments(query: { page?: number; limit?: number; vendorId?: string; companyId?: string }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.vendorId) where.vendorId = query.vendorId;
    if (query.companyId) where.companyId = query.companyId;

    const [data, total] = await Promise.all([
      this.prisma.vendorPayment.findMany({ where, skip, take: limit, orderBy: { paymentDate: 'desc' } }),
      this.prisma.vendorPayment.count({ where }),
    ]);

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async createVendorPayment(data: Record<string, unknown>) {
    return this.prisma.vendorPayment.create({ data: data as any });
  }
}
