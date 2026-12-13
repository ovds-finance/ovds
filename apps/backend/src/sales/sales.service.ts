import { randomUUID } from 'crypto';

import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DEFAULT_DUE_DAYS_MS,
  PAGINATION_DEFAULT_LIMIT,
  ETH_TAX,
  applyWithholdingToInvoice,
  computeWithholdingTax,
} from '@ovds/shared';
import { computeInvoiceTotals, splitGoodsServices } from '@ovds/tax-engine';

import { PrismaService } from '../common/prisma.service';
import { EimsService } from '../eims/eims.service';

// Single source of truth for document tax math — @ovds/tax-engine.
// Never compute subtotal / VAT / DRRF locally in a service again.

import { CreateInvoiceDto, UpdateInvoiceDto, RecordPaymentDto } from './dto/invoice.dto';
import { InvoiceDomainEventService } from './invoice-domain-event.service';
import { InvoicePaymentService } from './invoice-payment.service';
import { InvoiceUtilityService } from './invoice-utility.service';

@Injectable()
export class SalesService {
  private readonly logger = new Logger(SalesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly domainEvents: InvoiceDomainEventService,
    private readonly eims: EimsService,
    readonly payments: InvoicePaymentService,
    readonly utils: InvoiceUtilityService,
  ) {}

  private logAudit(action: string, data: Record<string, unknown>) {
    this.logger.log(`[AUDIT] ${action}: ${JSON.stringify(data)}`);
  }

  async findAll(query: { page?: number; limit?: number; status?: string; customerId?: string; companyId?: string; search?: string; dateFrom?: string; dateTo?: string; sortBy?: string; sortOrder?: string }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || PAGINATION_DEFAULT_LIMIT;
    const skip = (page - 1) * limit;
    const sortBy = query.sortBy ?? 'date';
    const sortOrder = query.sortOrder ?? 'desc';

    const where: Record<string, unknown> = {};
    if (query.companyId) where.companyId = query.companyId;
    if (query.status) {
      const statuses = query.status.split(',').map((s) => s.trim()).filter(Boolean);
      where.status = statuses.length === 1 ? statuses[0] : { in: statuses };
    }
    if (query.customerId) where.customerId = query.customerId;
    if (query.search) {
      where.OR = [
        { customerName:  { contains: query.search as string, mode: 'insensitive' } },
        { invoiceNumber: { contains: query.search as string, mode: 'insensitive' } },
      ];
    }
    if (query.dateFrom || query.dateTo) {
      where.date = {};
      if (query.dateFrom) (where.date as any).gte = new Date(query.dateFrom);
      if (query.dateTo) (where.date as any).lte = new Date(query.dateTo);
    }

    const [data, total] = await Promise.all([
      this.prisma.invoice.findMany({
        where, skip, take: limit, orderBy: { [sortBy]: sortOrder },
        include: { invoiceItem: true, invoicePayment: true, customer: true },
      }),
      this.prisma.invoice.count({ where }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findOne(id: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: { invoiceItem: true, invoicePayment: true, customer: true, company: true },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    return invoice;
  }

  private calculateInvoiceTotals(
    items: any[],
    vatRate: number,
    invoiceDiscountValue = 0,
    invoiceDiscountType: 'PERCENT' | 'FIXED' = 'FIXED',
  ) {
    return computeInvoiceTotals(items, {
      vatRate,
      discountValue: invoiceDiscountValue,
      discountType: invoiceDiscountType,
      applyDrrf: true,
    });
  }

  private sanitizeInvoicePayload(data: Record<string, any>): Record<string, any> {
    const STRIP_FIELDS = new Set([
      'companyTitle', 'invoiceTemplate', 'invoiceColor', 'terms',
      'interactionType', 'archType', 'processType',
      'customer', 'invoiceCurrency', 'invoiceDiscount',
      'ccEmails', 'bccEmails', '_convertedFromEstimate',
      'isGovernmentEntity', 'customerType',
      'totalAmount', 'subtotal', 'vatAmount', 'drrfAmount',
      'settings',
    ]);
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(data)) {
      if (STRIP_FIELDS.has(k)) continue;
      out[k] = v === '' ? null : v;
    }
    return out;
  }

  static calculateProgressiveTariffEtb(kwhConsumed: number): number {
    if (kwhConsumed <= 0) return 0;
    const bands = [
      { upto: 50,       rate: 0.27 },
      { upto: 100,      rate: 0.76 },
      { upto: 200,      rate: 1.62 },
      { upto: 300,      rate: 2.00 },
      { upto: Infinity, rate: 2.48 },
    ];
    let remaining = kwhConsumed, total = 0, prevBand = 0;
    for (const band of bands) {
      if (remaining <= 0) break;
      const inBand = Math.min(remaining, band.upto - prevBand);
      total += inBand * band.rate;
      remaining -= inBand;
      prevBand = band.upto;
    }
    return Math.round(total * 100) / 100;
  }

  async create(data: CreateInvoiceDto, userId?: string) {
    const { items, ...rawRest } = data as any;
    const rest = this.sanitizeInvoicePayload(rawRest);
    const itemsData = items || [];
    const vatRate = Number((data as any).vatRate || (data as any).settings?.ovds_default_vat_rate || 15);
    const totals = this.calculateInvoiceTotals(
      itemsData, vatRate,
      Number((data as any).discountValue || 0),
      ((data as any).discountType || 'FIXED') as 'PERCENT' | 'FIXED',
    );
    const wht = this.computeWithholdingFields(data, itemsData, totals.subtotalAfterDisc);
    const buyerDetailsJson = (data as any).buyerDetails ? JSON.stringify((data as any).buyerDetails) : null;
    const companyId: string | null = (data as any).companyId || null;

    const invoice = await this.prisma.$transaction(async (tx) => {
      const inv = await tx.invoice.create({
        data: {
          ...rest,
          customerName: (data as any).customerName || (data as any).customer || '',
          customerId: (data as any).customerId || null,
          companyId,
          date: (data as any).date ? new Date((data as any).date) : new Date(),
          dueDate: (data as any).dueDate ? new Date((data as any).dueDate) : null,
          currencyCode: (data as any).currencyCode || this.config.get<string>('DEFAULT_CURRENCY') || ETH_TAX.CURRENCY,
          currencyRate: Number((data as any).currencyRate || 1),
          status: (data as any).status || 'DRAFT',
          subtotal: totals.subtotal,
          vatAmount: totals.vatAmount,
          drrfAmount: totals.drrfAmount,
          whtAmount: wht.whtAmount,
          whtRate: wht.whtRate,
          whtType: wht.whtType,
          totalAmount: totals.grandTotal,
          vatRate,
          buyerDetails: buyerDetailsJson,
          items: JSON.stringify(itemsData),
          invoiceItem: {
            create: itemsData.map((item: any) => ({
              description: item.description || '',
              quantity: Number(item.quantity || 1),
              salePrice: Number(item.price || 0),
              discount: Number(item.discountValue || 0),
              discountType: item.discountType || 'FIXED',
              discountValue: Number(item.discountValue || 0),
              companyId,
            })),
          },
        },
        include: { invoiceItem: true, invoicePayment: true },
      });
      if (inv.status !== 'DRAFT' && companyId && totals.grandTotal > 0) {
        await this.postInvoiceJournalEntry(tx, inv, companyId, totals);
      }
      return inv;
    });

    this.logAudit('INVOICE_CREATED', { invoiceId: invoice.id, total: totals.grandTotal });
    await this.domainEvents.emitCreated(invoice as any, itemsData, userId);
    if (invoice.status !== 'DRAFT' && companyId) {
      this.autoRegisterWithEims(companyId, invoice.id, userId).catch((err) => {
        this.logger.warn(`EIMS auto-registration failed for invoice ${invoice.id}: ${err?.message ?? err}`);
      });
    }
    return invoice;
  }

  private async autoRegisterWithEims(companyId: string, invoiceId: string, performedBy?: string) {
    if (!this.config.get<boolean>('EIMS_AUTO_REGISTER')) return;
    await this.eims.registerSalesInvoice(companyId, invoiceId, undefined, performedBy ?? null, null);
  }

  private computeWithholdingFields(data: any, items: any[], subtotal: number) {
    const explicitAmount = Number((data as any).whtAmount);
    if (Number.isFinite(explicitAmount) && explicitAmount > 0) {
      return { whtAmount: explicitAmount, whtRate: Number((data as any).whtRate || 0), whtType: (data as any).whtType || null };
    }
    const isGovernmentEntity = (data as any).isGovernmentEntity === true || String((data as any).customerType || '').toUpperCase() === 'GOVERNMENT';
    const isCompanyCustomer = isGovernmentEntity || !!(data as any).customerId;
    const { goods, services } = this.splitGoodsServices(items);
    const result = computeWithholdingTax({ goodsSubtotal: goods, servicesSubtotal: services, totalSubtotal: subtotal, isGovernmentEntity, isCompanyCustomer });
    return applyWithholdingToInvoice(result);
  }

  private splitGoodsServices(items: any[]): { goods: number; services: number } {
    return splitGoodsServices(items);
  }

  private async postInvoiceJournalEntry(
    tx: any,
    invoice: { id: string; invoiceNumber: string; date: Date; companyId?: string | null },
    companyId: string,
    totals: { subtotal: number; subtotalAfterDisc: number; vatAmount: number; drrfAmount: number; grandTotal: number },
  ): Promise<void> {
    const [arAccount, revenueAccount, vatAccount, drrfAccount] = await Promise.all([
      tx.account.findFirst({ where: { companyId, code: '1200', isActive: true } }),
      tx.account.findFirst({ where: { companyId, code: '4000', isActive: true } }),
      tx.account.findFirst({ where: { companyId, code: '2210', isActive: true } }),
      tx.account.findFirst({ where: { companyId, code: '2220', isActive: true } }),
    ]);
    if (!arAccount || !revenueAccount) {
      this.logger.warn(`Invoice ${invoice.invoiceNumber}: GL posting skipped — accounts 1200/4000 not found for company ${companyId}`);
      return;
    }
    const journalEntry = await tx.journalEntry.create({
      data: {
        companyId, date: invoice.date,
        description: `Sales Invoice ${invoice.invoiceNumber}`,
        reference: invoice.invoiceNumber, status: 'POSTED',
        journalLine: {
          create: [
            { accountId: arAccount.id, companyId, debit: totals.grandTotal, credit: 0, description: `AR – Invoice ${invoice.invoiceNumber}` },
            { accountId: revenueAccount.id, companyId, debit: 0, credit: totals.subtotalAfterDisc, description: `Revenue – Invoice ${invoice.invoiceNumber}` },
            ...(totals.vatAmount > 0 && vatAccount ? [{ accountId: vatAccount.id, companyId, debit: 0, credit: totals.vatAmount, description: `VAT 15% – Invoice ${invoice.invoiceNumber}` }] : []),
            ...(totals.drrfAmount > 0 && drrfAccount ? [{ accountId: drrfAccount.id, companyId, debit: 0, credit: totals.drrfAmount, description: `DRRF 1% – Invoice ${invoice.invoiceNumber}` }] : []),
          ],
        },
      },
    });
    await tx.invoice.update({ where: { id: invoice.id }, data: { journalEntryId: journalEntry.id } });
  }

  async update(id: string, data: UpdateInvoiceDto, userId?: string) {
    const { items, ...rawRest } = data as any;
    const rest = this.sanitizeInvoicePayload(rawRest);
    const itemsData = items || [];
    const vatRate = Number((data as any).vatRate || 15);
    const totals = this.calculateInvoiceTotals(itemsData, vatRate, Number((data as any).discountValue || 0), ((data as any).discountType || 'FIXED') as 'PERCENT' | 'FIXED');
    const buyerDetailsJson = (data as any).buyerDetails ? JSON.stringify((data as any).buyerDetails) : undefined;

    const invoice = await this.prisma.invoice.update({
      where: { id },
      data: {
        ...rest,
        customerName: (data as any).customerName || (data as any).customer || undefined,
        customerId: (data as any).customerId,
        date: (data as any).date ? new Date((data as any).date) : undefined,
        dueDate: (data as any).dueDate ? new Date((data as any).dueDate) : undefined,
        currencyCode: (data as any).currencyCode,
        currencyRate: Number((data as any).currencyRate || 1),
        subtotal: totals.subtotal, vatAmount: totals.vatAmount, drrfAmount: totals.drrfAmount, totalAmount: totals.grandTotal,
        vatRate, buyerDetails: buyerDetailsJson, items: JSON.stringify(itemsData),
        invoiceItem: {
          deleteMany: { invoiceId: id },
          create: itemsData.map((item: any) => ({
            description: item.description || '', quantity: Number(item.quantity || 1), salePrice: Number(item.price || 0),
            discount: Number(item.discountValue || 0), discountType: item.discountType || 'FIXED', discountValue: Number(item.discountValue || 0),
            companyId: (data as any).companyId || undefined,
          })),
        },
      },
      include: { invoiceItem: true, invoicePayment: true },
    });
    this.logAudit('INVOICE_UPDATED', { invoiceId: id, total: totals.grandTotal });
    await this.domainEvents.emitUpdated(invoice as any, Object.keys(rest), userId);
    return invoice;
  }

  async remove(id: string, _userId?: string) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id } });
    if (!invoice) throw new NotFoundException('Invoice not found');
    if (invoice.status === 'PAID') throw new BadRequestException('Cannot delete a paid invoice');
    await this.prisma.invoice.delete({ where: { id } });
    this.logAudit('INVOICE_DELETED', { invoiceId: id });
    return { success: true };
  }

  async send(id: string, userId?: string) {
    const invoice = await this.findOne(id);
    if (!['DRAFT', 'OVERDUE'].includes(invoice.status)) {
      throw new BadRequestException(`Cannot send an invoice with status "${invoice.status}". Only DRAFT or OVERDUE invoices may be sent.`);
    }
    const updated = await this.prisma.invoice.update({
      where: { id }, data: { status: 'PENDING', sentAt: new Date() },
      include: { invoiceItem: true, invoicePayment: true },
    });
    this.logAudit('INVOICE_SENT', { invoiceId: id });
    await this.domainEvents.emitSent(updated as any, userId);
    return updated;
  }

  async cancel(id: string, reason: string, userId?: string) {
    const invoice = await this.findOne(id);
    if (invoice.status === 'PAID') throw new BadRequestException('Cannot cancel a paid invoice');
    const updated = await this.prisma.invoice.update({
      where: { id }, data: { status: 'CANCELLED', notes: reason },
      include: { invoiceItem: true, invoicePayment: true },
    });
    this.logAudit('INVOICE_CANCELLED', { invoiceId: id, reason });
    await this.domainEvents.emitVoided(updated as any, reason, userId);
    return updated;
  }

  async markPaid(id: string, amount: number, paymentDate: string, userId?: string) {
    const invoice = await this.findOne(id);
    if (invoice.status === 'PAID') throw new BadRequestException('Invoice is already marked as paid');
    await this.prisma.invoicePayment.create({
      data: { invoiceId: id, companyId: invoice.companyId, amount, method: 'CASH', paidAt: paymentDate ? new Date(paymentDate) : new Date() },
    });
    const totalPaid = await this.prisma.invoicePayment.aggregate({ where: { invoiceId: id }, _sum: { amount: true } });
    const totalPaidAmount = Number(totalPaid._sum.amount || 0);
    const newStatus = totalPaidAmount >= Number(invoice.totalAmount) ? 'PAID' : totalPaidAmount > 0 ? 'PARTIAL' : invoice.status;
    const updated = await this.prisma.invoice.update({
      where: { id }, data: { status: newStatus }, include: { invoiceItem: true, invoicePayment: true },
    });
    this.logAudit('INVOICE_MARKED_PAID', { invoiceId: id, amount, status: newStatus });
    const freshInvoice = await this.prisma.invoice.findUnique({ where: { id }, include: { invoicePayment: { orderBy: { paidAt: 'desc' }, take: 1 } } });
    if (freshInvoice) {
      const lastPayment = (freshInvoice.invoicePayment as any[])[0];
      if (lastPayment) {
        await this.domainEvents.emitPaymentReceived(freshInvoice as any, lastPayment, newStatus, Number(totalPaid._sum.amount ?? 0), userId);
      }
    }
    return updated;
  }

  async bulkSend(ids: string[], userId?: string) {
    const results = await Promise.allSettled(ids.map(id => this.send(id, userId)));
    return { sent: results.filter(r => r.status === 'fulfilled').length, failed: ids.length - results.filter(r => r.status === 'fulfilled').length };
  }

  async bulkCancel(ids: string[], reason?: string, userId?: string) {
    const results = await Promise.allSettled(ids.map(id => this.cancel(id, reason || 'Bulk cancelled', userId)));
    return { cancelled: results.filter(r => r.status === 'fulfilled').length };
  }

  async duplicate(id: string, _userId?: string) {
    const original = await this.findOne(id);
    const itemsData: any[] = (() => { try { return JSON.parse(original.items as string ?? '[]'); } catch { return []; } })();
    const vatRate = Number(original.vatRate ?? 15);
    const totals = this.calculateInvoiceTotals(itemsData, vatRate);
    const duplicated = await this.prisma.invoice.create({
      data: {
        customerName: original.customerName, customerId: original.customerId, companyId: original.companyId,
        status: 'DRAFT', date: new Date(), dueDate: new Date(Date.now() + DEFAULT_DUE_DAYS_MS),
        currencyCode: original.currencyCode, currencyRate: original.currencyRate,
        vatRate, subtotal: totals.subtotal, vatAmount: totals.vatAmount, drrfAmount: totals.drrfAmount,
        whtAmount: original.whtAmount, whtRate: original.whtRate, whtType: original.whtType,
        totalAmount: totals.grandTotal, items: original.items,
        invoiceItem: {
          create: (original.invoiceItem || []).map((item) => ({
            description: item.description, quantity: item.quantity, salePrice: item.salePrice,
            discount: item.discount, discountType: item.discountType, discountValue: item.discountValue, companyId: item.companyId,
          })),
        },
      },
      include: { invoiceItem: true, invoicePayment: true },
    });
    this.logAudit('INVOICE_DUPLICATED', { originalId: id, newId: duplicated.id });
    return duplicated;
  }

  // ── Delegated to InvoiceUtilityService + InvoicePaymentService ───────────

  getNextNumber(companyId?: string)                              { return this.utils.getNextNumber(companyId); }
  getStats(companyId?: string)                                   { return this.utils.getStats(companyId); }
  flagOverdue(companyId?: string)                                { return this.utils.flagOverdue(companyId); }

  async recordPayment(invoiceId: string, data: RecordPaymentDto, userId?: string) {
    const invoice = await this.findOne(invoiceId);
    return this.payments.recordPayment(invoice, data, userId);
  }

  getPayments(invoiceId: string)  { return this.payments.getPayments(invoiceId); }
  getActivity(invoiceId: string)  { return this.payments.getActivity(invoiceId); }
}
