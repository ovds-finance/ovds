import { randomUUID } from 'crypto';

import { Injectable, Logger } from '@nestjs/common';
import { INVOICE_ACTIVITY_LIMIT } from '@ovds/shared';

import { PrismaService } from '../common/prisma.service';

import { RecordPaymentDto } from './dto/invoice.dto';
import { InvoiceDomainEventService } from './invoice-domain-event.service';

/**
 * Invoice payment management extracted from SalesService.
 * Handles: recordPayment, getPayments, getActivity.
 *
 * recordPayment requires the invoice record — callers must pass it in rather
 * than re-fetching to avoid a double-read on the same transaction.
 */
@Injectable()
export class InvoicePaymentService {
  private readonly logger = new Logger(InvoicePaymentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly domainEvents: InvoiceDomainEventService,
  ) {}

  async recordPayment(invoice: any, data: RecordPaymentDto, userId?: string) {
    const payment = await this.prisma.$transaction(async (tx) => {
      const pmt = await tx.invoicePayment.create({
        data: {
          ...data,
          invoiceId: invoice.id,
          companyId: invoice.companyId,
          amount: Number(data.amount),
          paidAt: data.paidAt ? new Date(data.paidAt as string) : new Date(),
        },
        include: { invoice: true },
      });

      const totalPaid = await tx.invoicePayment.aggregate({
        where: { invoiceId: invoice.id },
        _sum: { amount: true },
      });

      const totalPaidAmount = Number(totalPaid._sum.amount || 0);
      const invoiceTotal    = Number(invoice.totalAmount);
      const newStatus =
        totalPaidAmount >= invoiceTotal ? 'PAID'    :
        totalPaidAmount > 0            ? 'PARTIAL'  :
        invoice.status;

      await tx.invoice.update({
        where: { id: invoice.id },
        data:  { status: newStatus },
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
              entryNumber:  randomUUID(),
              companyId:    invoice.companyId,
              date:         pmt.paidAt,
              description:  `Payment received – Invoice ${invoice.invoiceNumber}`,
              reference:    invoice.invoiceNumber,
              status:       'POSTED',
              journalLine: {
                create: [
                  {
                    accountId:   cashAccount.id,
                    companyId:   invoice.companyId,
                    debit:       Number(data.amount),
                    credit:      0,
                    description: `Cash receipt – Invoice ${invoice.invoiceNumber}`,
                  },
                  {
                    accountId:   arAccount.id,
                    companyId:   invoice.companyId,
                    debit:       0,
                    credit:      Number(data.amount),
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

    this.logger.log(`[AUDIT] PAYMENT_RECORDED: ${JSON.stringify({ invoiceId: invoice.id, amount: payment.amount })}`);

    // Dispatch domain event — LedgerObserver posts the Cash / AR clearing entry.
    const refreshedInvoice = await this.prisma.invoice.findUnique({ where: { id: invoice.id } });
    if (refreshedInvoice) {
      const totalPaidAgg = await this.prisma.invoicePayment.aggregate({
        where: { invoiceId: invoice.id },
        _sum:  { amount: true },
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
    return this.prisma.invoicePayment.findMany({
      where:   { invoiceId },
      orderBy: { paidAt: 'desc' },
    });
  }

  async getActivity(invoiceId: string) {
    return this.prisma.invoiceActivity.findMany({
      where:   { invoiceId },
      orderBy: { createdAt: 'desc' },
      take:    INVOICE_ACTIVITY_LIMIT,
    });
  }
}
