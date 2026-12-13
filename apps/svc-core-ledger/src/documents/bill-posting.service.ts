import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

import { DomainEventType, Scope } from '../events/domain-events';
import { JournalLineInput, LedgerService } from '../ledger/ledger.service';
import { Decimal, toBaseCurrency } from '../math/tax-engine';

import { DocumentTxPort, RecordPaymentInput } from './document.types';

// Vendor-bill mirror of DocumentPostingService: RECEIVED debits expense/asset +
// purchase-tax recoverable and credits AP; payments debit AP and credit bank.
@Injectable()
export class BillPostingService {
  constructor(private readonly ledger: LedgerService) {}

  async markBillReceived(tx: DocumentTxPort, scope: Scope, documentId: string) {
    const bill = await tx.document.findFirst({
      where: { id: documentId, tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId, type: 'BILL' },
      include: { items: true },
    });
    if (!bill) {
      throw new NotFoundException('Bill not found.');
    }
    if (bill.status !== 'DRAFT') {
      throw new BadRequestException('Only DRAFT bills can be marked as RECEIVED.');
    }

    const apAccount = await tx.account.findFirstOrThrow({
      where: { tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId, systemCode: 'AP' },
    });
    const purchaseTaxAccount = await tx.account.findFirstOrThrow({
      where: { tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId, systemCode: 'PURCHASE_TAX' },
    });

    const rate = String(bill.currencyRate);
    const lines: JournalLineInput[] = [];

    for (const item of bill.items) {
      const netExpense = new Decimal(String(item.lineTotal)).sub(String(item.taxAmount));
      const baseExpense = toBaseCurrency(netExpense.toString(), rate);
      if (new Decimal(baseExpense).gt(0)) {
        lines.push({ accountId: item.accountId, debit: baseExpense, credit: '0', description: item.name });
      }
    }

    const baseTax = toBaseCurrency(String(bill.taxTotal), rate);
    if (new Decimal(baseTax).gt(0)) {
      lines.push({
        accountId: purchaseTaxAccount.id,
        debit: baseTax,
        credit: '0',
        description: `Input tax on Bill ${bill.documentNumber}`,
      });
    }

    lines.push({
      accountId: apAccount.id,
      debit: '0',
      credit: toBaseCurrency(String(bill.totalAmount), rate),
      description: `Bill ${bill.documentNumber} Payable`,
    });

    await this.ledger.postEntry(tx, scope, {
      date: bill.issueDate,
      description: `Vendor Bill ${bill.documentNumber} recorded`,
      reference: bill.documentNumber,
      documentId: bill.id,
      eventType: DomainEventType.BillReceived,
      lines,
    });

    return tx.document.update({ where: { id: bill.id }, data: { status: 'RECEIVED' } });
  }

  async recordBillPayment(tx: DocumentTxPort, scope: Scope, documentId: string, payload: RecordPaymentInput) {
    const bill = await tx.document.findFirst({
      where: { id: documentId, tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId, type: 'BILL' },
    });
    if (!bill) {
      throw new NotFoundException('Bill not found.');
    }
    if (['DRAFT', 'PAID', 'CANCELLED'].includes(bill.status)) {
      throw new BadRequestException(`Cannot pay bill in ${bill.status} state.`);
    }

    const bankAccount = await tx.bankAccount.findFirstOrThrow({
      where: { id: payload.bankAccountId, tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId },
    });
    const apAccount = await tx.account.findFirstOrThrow({
      where: { tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId, systemCode: 'AP' },
    });

    const paymentAmt = new Decimal(payload.amount);
    const newPaidTotal = new Decimal(String(bill.amountPaid)).add(paymentAmt);
    const billTotal = new Decimal(String(bill.totalAmount));
    if (newPaidTotal.gt(billTotal)) {
      throw new BadRequestException('Payment exceeds remaining bill balance.');
    }

    const transaction = await tx.transaction.create({
      data: {
        tenantId: scope.tenantId,
        organizationUnitId: scope.organizationUnitId,
        type: 'EXPENSE',
        bankAccountId: bankAccount.id,
        documentId: bill.id,
        contactId: bill.contactId,
        paidAt: payload.paidAt,
        amount: paymentAmt.toFixed(4),
        currencyCode: bill.currencyCode,
        currencyRate: String(bill.currencyRate),
        reference: payload.reference,
        description: `Payment for Bill ${bill.documentNumber}`,
      },
    });

    const basePayment = toBaseCurrency(paymentAmt.toString(), String(bill.currencyRate));
    await this.ledger.postEntry(tx, scope, {
      date: payload.paidAt,
      description: `Payment made for Bill ${bill.documentNumber}`,
      reference: payload.reference || bill.documentNumber,
      documentId: bill.id,
      transactionId: transaction.id,
      eventType: DomainEventType.BillPaid,
      lines: [
        { accountId: apAccount.id, debit: basePayment, credit: '0' },
        { accountId: bankAccount.accountId, debit: '0', credit: basePayment },
      ],
    });

    const newStatus = newPaidTotal.equals(billTotal) ? 'PAID' : 'PARTIAL';
    return tx.document.update({
      where: { id: bill.id },
      data: { amountPaid: newPaidTotal.toFixed(4), status: newStatus },
    });
  }
}
