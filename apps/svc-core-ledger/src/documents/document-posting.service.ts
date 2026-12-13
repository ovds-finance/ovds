import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

import { DomainEventType, Scope } from '../events/domain-events';
import { JournalLineInput, LedgerService } from '../ledger/ledger.service';
import { Decimal, toBaseCurrency } from '../math/tax-engine';

import { DocumentTxPort, RecordPaymentInput } from './document.types';

// Invoice lifecycle (Akaunting blueprint): DRAFT has no ledger impact; SENT
// debits AR and credits revenue/tax; payments debit bank and credit AR.
// Every method runs inside the caller's prisma.$transaction (controller), and
// the outbox event is written in that same transaction (SKILL.md §3.2).
@Injectable()
export class DocumentPostingService {
  constructor(private readonly ledger: LedgerService) {}

  async markInvoiceSent(tx: DocumentTxPort, scope: Scope, documentId: string) {
    const doc = await tx.document.findFirst({
      where: { id: documentId, tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId, type: 'INVOICE' },
      include: { items: true },
    });
    if (!doc) {
      throw new NotFoundException('Invoice not found.');
    }
    if (doc.status !== 'DRAFT') {
      throw new BadRequestException('Only DRAFT invoices can be marked as SENT.');
    }

    const arAccount = await tx.account.findFirstOrThrow({
      where: { tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId, systemCode: 'AR' },
    });
    const taxAccount = await tx.account.findFirstOrThrow({
      where: { tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId, systemCode: 'SALES_TAX' },
    });

    const rate = String(doc.currencyRate);
    const lines: JournalLineInput[] = [];

    lines.push({
      accountId: arAccount.id,
      debit: toBaseCurrency(String(doc.totalAmount), rate),
      credit: '0',
      description: `Invoice ${doc.documentNumber} Receivable`,
    });

    for (const item of doc.items) {
      const netRevenue = new Decimal(String(item.lineTotal)).sub(String(item.taxAmount));
      const baseRevenue = toBaseCurrency(netRevenue.toString(), rate);
      if (new Decimal(baseRevenue).gt(0)) {
        lines.push({ accountId: item.accountId, debit: '0', credit: baseRevenue, description: item.name });
      }
    }

    const baseTax = toBaseCurrency(String(doc.taxTotal), rate);
    if (new Decimal(baseTax).gt(0)) {
      lines.push({
        accountId: taxAccount.id,
        debit: '0',
        credit: baseTax,
        description: `Tax on Invoice ${doc.documentNumber}`,
      });
    }

    await this.ledger.postEntry(tx, scope, {
      date: doc.issueDate,
      description: `Invoice ${doc.documentNumber} issued`,
      reference: doc.documentNumber,
      documentId: doc.id,
      eventType: DomainEventType.InvoiceSent,
      lines,
    });

    return tx.document.update({ where: { id: doc.id }, data: { status: 'SENT' } });
  }

  async recordInvoicePayment(tx: DocumentTxPort, scope: Scope, documentId: string, payload: RecordPaymentInput) {
    const doc = await tx.document.findFirst({
      where: { id: documentId, tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId, type: 'INVOICE' },
    });
    if (!doc) {
      throw new NotFoundException('Invoice not found.');
    }
    if (['DRAFT', 'PAID', 'CANCELLED'].includes(doc.status)) {
      throw new BadRequestException(`Cannot record payment for invoice in ${doc.status} state.`);
    }

    const bankAccount = await tx.bankAccount.findFirstOrThrow({
      where: { id: payload.bankAccountId, tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId },
    });
    const arAccount = await tx.account.findFirstOrThrow({
      where: { tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId, systemCode: 'AR' },
    });

    const paymentAmt = new Decimal(payload.amount);
    const newPaidTotal = new Decimal(String(doc.amountPaid)).add(paymentAmt);
    const docTotal = new Decimal(String(doc.totalAmount));
    if (newPaidTotal.gt(docTotal)) {
      throw new BadRequestException('Payment exceeds remaining invoice balance.');
    }

    const transaction = await tx.transaction.create({
      data: {
        tenantId: scope.tenantId,
        organizationUnitId: scope.organizationUnitId,
        type: 'INCOME',
        bankAccountId: bankAccount.id,
        documentId: doc.id,
        contactId: doc.contactId,
        paidAt: payload.paidAt,
        amount: paymentAmt.toFixed(4),
        currencyCode: doc.currencyCode,
        currencyRate: String(doc.currencyRate),
        reference: payload.reference,
        description: `Payment for ${doc.documentNumber}`,
      },
    });

    const basePayment = toBaseCurrency(paymentAmt.toString(), String(doc.currencyRate));
    await this.ledger.postEntry(tx, scope, {
      date: payload.paidAt,
      description: `Payment received for ${doc.documentNumber}`,
      reference: payload.reference || doc.documentNumber,
      documentId: doc.id,
      transactionId: transaction.id,
      eventType: DomainEventType.InvoicePaid,
      lines: [
        { accountId: bankAccount.accountId, debit: basePayment, credit: '0' },
        { accountId: arAccount.id, debit: '0', credit: basePayment },
      ],
    });

    const newStatus = newPaidTotal.equals(docTotal) ? 'PAID' : 'PARTIAL';
    return tx.document.update({
      where: { id: doc.id },
      data: { amountPaid: newPaidTotal.toFixed(4), status: newStatus },
    });
  }
}
