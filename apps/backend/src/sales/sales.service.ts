import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import {
  DEFAULT_DUE_DAYS_MS,
  PAGINATION_DEFAULT_LIMIT,
  INVOICE_ACTIVITY_LIMIT,
  ETH_TAX,
  applyWithholdingToInvoice,
  computeWithholdingTax,
} from '@ovds/shared';

import { PrismaService } from '../common/prisma.service';
import { EimsService } from '../eims/eims.service';

import { CreateInvoiceDto, UpdateInvoiceDto, RecordPaymentDto } from './dto/invoice.dto';
import { InvoiceDomainEventService } from './invoice-domain-event.service';

@Injectable()
export class SalesService {
  private readonly logger = new Logger(SalesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly domainEvents: InvoiceDomainEventService,
    private readonly eims: EimsService,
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
      // OA-005 fix: support comma-separated status values so callers can fetch
      // multiple statuses in one request (e.g. status=PENDING,OVERDUE,PARTIAL).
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
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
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

  private calcLineTotal(price: number, quantity: number, discountValue: number, showDiscount: boolean, discountType: string): number {
    const gross = price * quantity;
    const disc = showDiscount && discountType === 'PERCENT'
      ? gross * (discountValue / 100)
      : discountValue;
    return Math.max(0, gross - disc);
  }

  private calcLineTax(net: number, rate: number): number {
    return Math.round(net * (rate / 100) * 100) / 100;
  }

  /**
   * Strip frontend-only fields that are not part of the Prisma Invoice model.
   * Prevents "Unknown arg" Prisma errors when the frontend spreads its full
   * form state (which includes display-only and UI-control fields) into the payload.
   */
  private sanitizeInvoicePayload(data: Record<string, any>): Record<string, any> {
    // Fields the frontend sends that DO NOT exist on the Prisma Invoice model
    const STRIP_FIELDS = new Set([
      // frontend display/UI fields
      'companyTitle', 'invoiceTemplate', 'invoiceColor', 'terms',
      'interactionType', 'archType', 'processType',
      // field name aliases handled explicitly
      'customer',           // → customerName
      'invoiceCurrency',    // → currencyCode
      'invoiceDiscount',    // → discountAmount / discountValue
      // array fields not in schema
      'ccEmails', 'bccEmails',
      // frontend-only flags
      '_convertedFromEstimate',
      // withholding flags consumed by computeWithholdingFields() —
      // they carry the Sales Order's partner classification onto the
      // invoice computation but are not columns on the Invoice model
      'isGovernmentEntity',
      'customerType',
      // computed totals — overwritten server-side anyway
      'totalAmount', 'subtotal', 'vatAmount', 'drrfAmount',
      // settings object sometimes leaked from frontend state
      'settings',
    ]);

    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(data)) {
      if (STRIP_FIELDS.has(k)) continue;
      // Convert empty strings to null for Decimal/optional fields
      if (v === '') { out[k] = null; continue; }
      out[k] = v;
    }
    return out;
  }

  private calculateInvoiceTotals(items: any[], vatRate: number, invoiceDiscountValue = 0, invoiceDiscountType: 'PERCENT' | 'FIXED' = 'FIXED') {
    const subtotal = items.reduce((acc, item) => {
      return acc + this.calcLineTotal(
        Number(item.price || 0),
        Number(item.quantity || 1),
        Number(item.discountValue || 0),
        !!item.showDiscount,
        item.discountType || 'FIXED'
      );
    }, 0);

    // BUG FIX: apply invoice-level discount before computing DRRF so the base
    // matches what the frontend shows. Previously DRRF was computed on the raw
    // subtotal (before discount), causing the stored amount to be higher than
    // displayed — a systematic overcharge that mismatched the PDF and the DB.
    const invoiceDisc = invoiceDiscountType === 'PERCENT'
      ? subtotal * (invoiceDiscountValue / 100)
      : invoiceDiscountValue;
    const subtotalAfterDisc = Math.max(0, subtotal - invoiceDisc);

    const vatAmount = items.reduce((acc, item) => {
      const net = this.calcLineTotal(
        Number(item.price || 0),
        Number(item.quantity || 1),
        Number(item.discountValue || 0),
        !!item.showDiscount,
        item.discountType || 'FIXED'
      );
      return acc + (item.showTax !== false ? this.calcLineTax(net, vatRate) : 0);
    }, 0);

    const drrfAmount = Math.round(subtotalAfterDisc * ETH_TAX.DRRF_RATE * 100) / 100;
    const grandTotal = Math.round((subtotalAfterDisc + vatAmount + drrfAmount) * 100) / 100;

    return { subtotal, subtotalAfterDisc, vatAmount, drrfAmount, grandTotal };
  }

  async create(data: CreateInvoiceDto, userId?: string) {
    const { items, ...rawRest } = data as any;
    const rest = this.sanitizeInvoicePayload(rawRest);
    const itemsData = items || [];
    const vatRate = Number((data as any).vatRate || (data as any).settings?.ovds_default_vat_rate || ETH_TAX.VAT_RATE);
    const totals = this.calculateInvoiceTotals(
      itemsData,
      vatRate,
      Number((data as any).discountValue || 0),
      ((data as any).discountType || 'FIXED') as 'PERCENT' | 'FIXED',
    );
    // FR-WH-1/2/3 — statutory withholding tax. Computed from the line
    // items (3% on goods ≥ ETB 20,000 and/or services ≥ ETB 10,000 for
    // company customers; a configurable percentage for government
    // entities) unless the payload already carries explicit withholding
    // fields computed upstream on the Sales Order.
    const wht = this.computeWithholdingFields(data, itemsData, totals.subtotalAfterDisc);
    // Serialize buyerDetails for storage if provided
    const buyerDetailsJson = (data as any).buyerDetails
      ? JSON.stringify((data as any).buyerDetails)
      : null;

    const companyId: string | null = (data as any).companyId || null;

    const invoice = await this.prisma.$transaction(async (tx) => {
      // 1. Create the invoice row
      const inv = await tx.invoice.create({
        data: {
          ...rest,
          customerName: (data as any).customerName || (data as any).customer || '',
          customerId: (data as any).customerId || null,
          companyId,
          date: (data as any).date ? new Date((data as any).date) : new Date(),
          dueDate: (data as any).dueDate ? new Date((data as any).dueDate) : null,
          currencyCode:
            (data as any).currencyCode ||
            this.config.get<string>('DEFAULT_CURRENCY') ||
            ETH_TAX.CURRENCY,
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

      // 2. Double-entry journal: DR Accounts Receivable / CR Revenue + VAT Payable
      // Only post when the invoice is not a DRAFT (DRAFT invoices are not yet GL events).
      if (inv.status !== 'DRAFT' && companyId && totals.grandTotal > 0) {
        await this.postInvoiceJournalEntry(tx, inv, companyId, totals);
      }

      return inv;
    });

    this.logAudit('INVOICE_CREATED', { invoiceId: invoice.id, total: totals.grandTotal });
    // Dispatch domain event — decouples invoice creation from GL and notification side-effects.
    // LedgerObserver will react to INVOICE_EVENTS.CREATED if the invoice is non-DRAFT.
    await this.domainEvents.emitCreated(invoice as any, itemsData, userId);
    // FR-REG-5 — auto-register posted invoices with the MoR EIMS when
    // EIMS_AUTO_REGISTER is enabled. Fire-and-forget: a MoR outage must
    // never break invoice creation; failures are logged here and the
    // invoice can still be registered manually from the EIMS panel.
    if (invoice.status !== 'DRAFT' && companyId) {
      this.autoRegisterWithEims(companyId, invoice.id, userId).catch((err) => {
        this.logger.warn(
          `EIMS auto-registration failed for invoice ${invoice.id}: ${err?.message ?? err}`,
        );
      });
    }
    return invoice;
  }

  /**
   * FR-REG-5 — fire-and-forget MoR registration for a posted invoice.
   * No-op unless the EIMS_AUTO_REGISTER flag is enabled.
   */
  private async autoRegisterWithEims(
    companyId: string,
    invoiceId: string,
    performedBy?: string,
  ) {
    if (!this.config.get<boolean>('EIMS_AUTO_REGISTER')) return;
    await this.eims.registerSalesInvoice(
      companyId,
      invoiceId,
      undefined,
      performedBy ?? null,
      null,
    );
  }

  /**
   * FR-WH-1/2/3 — resolve the withholding fields for a new invoice.
   * Explicit payload values win so a Sales Order's computed
   * withholding is carried onto the invoice unchanged; otherwise the
   * statutory rules are applied to the line items.
   */
  private computeWithholdingFields(data: any, items: any[], subtotal: number) {
    const explicitAmount = Number((data as any).whtAmount);
    if (Number.isFinite(explicitAmount) && explicitAmount > 0) {
      return {
        whtAmount: explicitAmount,
        whtRate: Number((data as any).whtRate || 0),
        whtType: (data as any).whtType || null,
      };
    }
    const isGovernmentEntity =
      (data as any).isGovernmentEntity === true ||
      String((data as any).customerType || '').toUpperCase() === 'GOVERNMENT';
    const isCompanyCustomer = isGovernmentEntity || !!(data as any).customerId;
    const { goods, services } = this.splitGoodsServices(items);
    const result = computeWithholdingTax({
      goodsSubtotal: goods,
      servicesSubtotal: services,
      totalSubtotal: subtotal,
      isGovernmentEntity,
      isCompanyCustomer,
    });
    return applyWithholdingToInvoice(result);
  }

  /** Split line-item nets into goods vs services subtotals. */
  private splitGoodsServices(items: any[]): { goods: number; services: number } {
    let goods = 0;
    let services = 0;
    for (const item of items || []) {
      const net = this.calcLineTotal(
        Number(item.price || 0),
        Number(item.quantity || 1),
        Number(item.discountValue || 0),
        !!item.showDiscount,
        item.discountType || 'FIXED',
      );
      const type = String(item.itemType || item.category || item.type || '').toUpperCase();
      if (type === 'SERVICE' || type === 'SERVICES' || item.isService === true) {
        services += net;
      } else {
        goods += net;
      }
    }
    return { goods, services };
  }

  /**
   * Post the IFRS-compliant double-entry journal for a sales invoice.
   *
   * DR  Accounts Receivable (asset)     = invoice total (grandTotal)
   * CR  Revenue (income)                = subtotalAfterDisc (post-discount net)
   * CR  VAT Payable (liability)         = vatAmount  [if VAT > 0]
   * CR  DRRF Payable (liability)        = drrfAmount [if DRRF > 0]
   *
   * Accounts are resolved by looking up the company's Chart of Accounts
   * using standard account codes. If a code is not found the journal line
   * is omitted for that component rather than failing the entire invoice.
   */
  private async postInvoiceJournalEntry(
    tx: any,
    invoice: { id: string; invoiceNumber: string; date: Date; companyId?: string | null },
    companyId: string,
    totals: { subtotal: number; subtotalAfterDisc: number; vatAmount: number; drrfAmount: number; grandTotal: number },
  ): Promise<void> {
    // Resolve accounts by type code — these are the standard Ethiopian chart of accounts codes
    const [arAccount, revenueAccount, vatAccount, drrfAccount] = await Promise.all([
      tx.account.findFirst({ where: { companyId, code: '1200', isActive: true } }), // AR
      tx.account.findFirst({ where: { companyId, code: '4000', isActive: true } }), // Revenue
      tx.account.findFirst({ where: { companyId, code: '2210', isActive: true } }), // VAT Payable
      tx.account.findFirst({ where: { companyId, code: '2220', isActive: true } }), // DRRF Payable
    ]);

    if (!arAccount || !revenueAccount) {
      // Chart of accounts not configured — skip GL posting (no-op for fresh tenants)
      this.logger.warn(
        `Invoice ${invoice.invoiceNumber}: GL posting skipped — accounts 1200 (AR) or 4000 (Revenue) not found for company ${companyId}`,
      );
      return;
    }

    const journalEntry = await tx.journalEntry.create({
      data: {
        companyId,
        date: invoice.date,
        description: `Sales Invoice ${invoice.invoiceNumber}`,
        reference: invoice.invoiceNumber,
        status: 'POSTED',
        journalLine: {
          create: [
            // DR Accounts Receivable
            {
              accountId: arAccount.id,
              companyId,
              debit: totals.grandTotal,
              credit: 0,
              description: `AR – Invoice ${invoice.invoiceNumber}`,
            },
            // CR Revenue — credited at post-discount net (what was actually earned)
            {
              accountId: revenueAccount.id,
              companyId,
              debit: 0,
              credit: totals.subtotalAfterDisc,
              description: `Revenue – Invoice ${invoice.invoiceNumber}`,
            },
            // CR VAT Payable (only if VAT collected)
            ...(totals.vatAmount > 0 && vatAccount
              ? [{
                  accountId: vatAccount.id,
                  companyId,
                  debit: 0,
                  credit: totals.vatAmount,
                  description: `VAT 15% – Invoice ${invoice.invoiceNumber}`,
                }]
              : []),
            // CR DRRF Payable (only if DRRF collected)
            ...(totals.drrfAmount > 0 && drrfAccount
              ? [{
                  accountId: drrfAccount.id,
                  companyId,
                  debit: 0,
                  credit: totals.drrfAmount,
                  description: `DRRF 1% – Invoice ${invoice.invoiceNumber}`,
                }]
              : []),
          ],
        },
      },
    });

    // Link journal entry back to the invoice
    await tx.invoice.update({
      where: { id: invoice.id },
      data: { journalEntryId: journalEntry.id },
    });
  }


  async update(id: string, data: UpdateInvoiceDto, userId?: string) {
    const { items, ...rawRest } = data as any;
    const rest = this.sanitizeInvoicePayload(rawRest);
    const itemsData = items || [];
    const vatRate = Number((data as any).vatRate || ETH_TAX.VAT_RATE);
    const totals = this.calculateInvoiceTotals(
      itemsData,
      vatRate,
      Number((data as any).discountValue || 0),
      ((data as any).discountType || 'FIXED') as 'PERCENT' | 'FIXED',
    );

    // Serialize buyerDetails for storage if provided
    const buyerDetailsJson = (data as any).buyerDetails
      ? JSON.stringify((data as any).buyerDetails)
      : undefined;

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
          subtotal: totals.subtotal,
          vatAmount: totals.vatAmount,
          drrfAmount: totals.drrfAmount,
          totalAmount: totals.grandTotal,
          vatRate,
          buyerDetails: buyerDetailsJson,
          items: JSON.stringify(itemsData),
          invoiceItem: {
            deleteMany: { invoiceId: id },
            create: itemsData.map((item: any) => ({
              description: item.description || '',
              quantity: Number(item.quantity || 1),
              salePrice: Number(item.price || 0),
              discount: Number(item.discountValue || 0),
              discountType: item.discountType || 'FIXED',
              discountValue: Number(item.discountValue || 0),
              companyId: (data as any).companyId || undefined,
            })),
          },
        },
        include: { invoiceItem: true, invoicePayment: true },
      });

      this.logAudit('INVOICE_UPDATED', { invoiceId: id, total: totals.grandTotal });
      // Dispatch domain event — observers may re-post adjusting journal entries.
      await this.domainEvents.emitUpdated(invoice as any, Object.keys(rest), userId);
      return invoice;
  }

  async remove(id: string, _userId?: string) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id } });
    if (!invoice) throw new NotFoundException('Invoice not found');
    if (invoice.status === 'PAID') {
      throw new BadRequestException('Cannot delete a paid invoice');
    }

    await this.prisma.invoice.delete({ where: { id } });
    this.logAudit('INVOICE_DELETED', { invoiceId: id });
    return { success: true };
  }

  async send(id: string, userId?: string) {
    const invoice = await this.findOne(id);
    // Only DRAFT invoices may be sent. Sending a PAID, OVERDUE, CANCELLED, or
    // already-PENDING invoice would corrupt the status lifecycle.
    // Ovds SaaS enforces the same constraint — Invoice::send() throws if status
    // is not 'draft'. We allow OVERDUE re-send so operators can nudge late payers.
    const sendableStatuses = ['DRAFT', 'OVERDUE'];
    if (!sendableStatuses.includes(invoice.status)) {
      throw new BadRequestException(
        `Cannot send an invoice with status "${invoice.status}". Only DRAFT or OVERDUE invoices may be sent.`,
      );
    }
    const updated = await this.prisma.invoice.update({
      where: { id },
      data: { status: 'PENDING', sentAt: new Date() },
      include: { invoiceItem: true, invoicePayment: true },
    });
    this.logAudit('INVOICE_SENT', { invoiceId: id });
    // Dispatch domain event — LedgerObserver posts AR + Revenue GL entries on SENT.
    await this.domainEvents.emitSent(updated as any, userId);
    return updated;
  }

  async cancel(id: string, reason: string, userId?: string) {
    const invoice = await this.findOne(id);
    if (invoice.status === 'PAID') {
      throw new BadRequestException('Cannot cancel a paid invoice');
    }
    const updated = await this.prisma.invoice.update({
      where: { id },
      data: { status: 'CANCELLED', notes: reason },
      include: { invoiceItem: true, invoicePayment: true },
    });
    this.logAudit('INVOICE_CANCELLED', { invoiceId: id, reason });
    // Dispatch domain event — LedgerObserver posts reversal journal on VOIDED.
    await this.domainEvents.emitVoided(updated as any, reason, userId);
    return updated;
  }

  async markPaid(id: string, amount: number, paymentDate: string, userId?: string) {
    const invoice = await this.findOne(id);
    if (invoice.status === 'PAID') {
      throw new BadRequestException('Invoice is already marked as paid');
    }

    // Record the payment entry and determine the correct status.
    // Never overwrite the invoice's totalAmount — that is the contract value.
    const _payment = await this.prisma.invoicePayment.create({
      data: {
        invoiceId: id,
        companyId: invoice.companyId,
        amount: amount,
        method: 'CASH',
        paidAt: paymentDate ? new Date(paymentDate) : new Date(),
      },
    });

    const totalPaid = await this.prisma.invoicePayment.aggregate({
      where: { invoiceId: id },
      _sum: { amount: true },
    });
    const totalPaidAmount = Number(totalPaid._sum.amount || 0);
    const invoiceTotal = Number(invoice.totalAmount);

    const newStatus =
      totalPaidAmount >= invoiceTotal ? 'PAID' :
      totalPaidAmount > 0 ? 'PARTIAL' :
      invoice.status;

    const updated = await this.prisma.invoice.update({
      where: { id },
      data: { status: newStatus },
      include: { invoiceItem: true, invoicePayment: true },
    });

    this.logAudit('INVOICE_MARKED_PAID', { invoiceId: id, amount, status: newStatus });
    // Dispatch domain event — LedgerObserver posts Cash/AR clearing journal.
    const freshInvoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: { invoicePayment: { orderBy: { paidAt: 'desc' }, take: 1 } },
    });
    if (freshInvoice) {
      const lastPayment = (freshInvoice.invoicePayment as any[])[0];
      if (lastPayment) {
        await this.domainEvents.emitPaymentReceived(
          freshInvoice as any,
          lastPayment,
          newStatus,
          Number(totalPaid._sum.amount ?? 0),
          userId,
        );
      }
    }
    return updated;
  }

  async bulkSend(ids: string[], userId?: string) {
    const results = await Promise.allSettled(
      ids.map(id => this.send(id, userId))
    );
    const sent = results.filter(r => r.status === 'fulfilled').length;
    return { sent, failed: ids.length - sent };
  }

  async bulkCancel(ids: string[], reason?: string, userId?: string) {
    const results = await Promise.allSettled(
      ids.map(id => this.cancel(id, reason || 'Bulk cancelled', userId))
    );
    return { cancelled: results.filter(r => r.status === 'fulfilled').length };
  }

  async duplicate(id: string, _userId?: string) {
    const original = await this.findOne(id);

    // Re-parse line items from the stored JSON blob so totals are recalculated
    // against the current vatRate. Ovds SaaS does the same: the clone re-runs
    // all calculations rather than copying the persisted totals, which may be
    // stale if prices or tax rates changed since the original was created.
    const itemsData: any[] = (() => {
      try { return JSON.parse(original.items as string ?? '[]'); } catch { return []; }
    })();
    const vatRate = Number(original.vatRate ?? ETH_TAX.VAT_RATE);
    const totals = this.calculateInvoiceTotals(itemsData, vatRate);

    const duplicated = await this.prisma.invoice.create({
      data: {
        customerName: original.customerName,
        customerId: original.customerId,
        companyId: original.companyId,
        status: 'DRAFT',
        date: new Date(),
        dueDate: new Date(Date.now() + DEFAULT_DUE_DAYS_MS),
        currencyCode: original.currencyCode,
        currencyRate: original.currencyRate,
        vatRate,
          subtotal: totals.subtotal,
          vatAmount: totals.vatAmount,
          drrfAmount: totals.drrfAmount,
          whtAmount: original.whtAmount,
          whtRate: original.whtRate,
          whtType: original.whtType,
          totalAmount: totals.grandTotal,
        items: original.items,
        invoiceItem: {
          create: (original.invoiceItem || []).map((item) => ({
            description: item.description,
            quantity: item.quantity,
            salePrice: item.salePrice,
            discount: item.discount,
            discountType: item.discountType,
            discountValue: item.discountValue,
            companyId: item.companyId,
          })),
        },
      },
      include: { invoiceItem: true, invoicePayment: true },
    });
    this.logAudit('INVOICE_DUPLICATED', { originalId: id, newId: duplicated.id });
    return duplicated;
  }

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
    return { nextNumber: `INV-${year}-${String(nextSeq).padStart(4, '0')}` };
  }

  async getStats(companyId?: string) {
    const where: Record<string, unknown> = companyId ? { companyId } : {};
    // BUG FIX: was counting DRAFT invoices as "pending" — a DRAFT has never been
    // sent, while PENDING means sent-and-awaiting-payment. Ovds SaaS distinguishes
    // these two states in all dashboard widgets. PARTIAL is added so the dashboard
    // can show how many invoices have part-payments outstanding.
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
    // (Ovds SaaS only flags SENT/VIEWED/PARTIAL → OVERDUE for the same reason.)
    const where: Record<string, unknown> = {
      status: { in: ['PENDING', 'PARTIAL'] },
      dueDate: { lt: new Date() },
    };
    if (companyId) where.companyId = companyId;

    const result = await this.prisma.invoice.updateMany({
      where,
      data: { status: 'OVERDUE' },
    });

    return { flagged: result.count };
  }

  async recordPayment(invoiceId: string, data: RecordPaymentDto, userId?: string) {
    const invoice = await this.findOne(invoiceId);

    const payment = await this.prisma.$transaction(async (tx) => {
      const pmt = await tx.invoicePayment.create({
        data: {
          ...data,
          invoiceId,
          companyId: invoice.companyId,
          amount: Number(data.amount),
          paidAt: data.paidAt ? new Date(data.paidAt as string) : new Date(),
        },
        include: { invoice: true },
      });

      const totalPaid = await tx.invoicePayment.aggregate({
        where: { invoiceId },
        _sum: { amount: true },
      });

      const totalPaidAmount = Number(totalPaid._sum.amount || 0);
      const invoiceTotal = Number(invoice.totalAmount);
      const newStatus =
        totalPaidAmount >= invoiceTotal ? 'PAID' :
        totalPaidAmount > 0 ? 'PARTIAL' :
        invoice.status;

      await tx.invoice.update({
        where: { id: invoiceId },
        data: { status: newStatus },
      });

      // Double-entry: DR Cash/Bank CR Accounts Receivable on payment receipt
      if (invoice.companyId && Number(data.amount) > 0) {
        const [cashAccount, arAccount] = await Promise.all([
          tx.account.findFirst({
            where: { companyId: invoice.companyId, code: '1100', isActive: true },
          }),
          tx.account.findFirst({
            where: { companyId: invoice.companyId, code: '1200', isActive: true },
          }),
        ]);

        if (cashAccount && arAccount) {
          await tx.journalEntry.create({
            data: {
              entryNumber: randomUUID(),
              companyId: invoice.companyId,
              date: pmt.paidAt,
              description: `Payment received – Invoice ${invoice.invoiceNumber}`,
              reference: invoice.invoiceNumber,
              status: 'POSTED',
              journalLine: {
                create: [
                  {
                    accountId: cashAccount.id,
                    companyId: invoice.companyId,
                    debit: Number(data.amount),
                    credit: 0,
                    description: `Cash receipt – Invoice ${invoice.invoiceNumber}`,
                  },
                  {
                    accountId: arAccount.id,
                    companyId: invoice.companyId,
                    debit: 0,
                    credit: Number(data.amount),
                    description: `AR cleared – Invoice ${invoice.invoiceNumber}`,
                  },
                ],
              },
            },
          });
        }
      }

      return pmt;
    });

    this.logAudit('PAYMENT_RECORDED', { invoiceId, amount: payment.amount });
    // Dispatch domain event — LedgerObserver posts the Cash / AR clearing entry.
    const refreshedInvoice = await this.prisma.invoice.findUnique({ where: { id: invoiceId } });
    if (refreshedInvoice) {
      const totalPaidAgg = await this.prisma.invoicePayment.aggregate({
        where: { invoiceId },
        _sum: { amount: true },
      });
      await this.domainEvents.emitPaymentReceived(
        refreshedInvoice as any,
        payment as any,
        refreshedInvoice.status,
        Number(totalPaidAgg._sum.amount ?? 0),
        userId,
      );
    }
    return payment;
  }

  async getPayments(invoiceId: string) {
    const payments = await this.prisma.invoicePayment.findMany({
      where: { invoiceId },
      orderBy: { paidAt: 'desc' },
    });
    return payments;
  }

  async getActivity(invoiceId: string) {
    const activities = await this.prisma.invoiceActivity.findMany({
      where: { invoiceId },
      orderBy: { createdAt: 'desc' },
      take: INVOICE_ACTIVITY_LIMIT,
    });
    return activities;
  }
}
