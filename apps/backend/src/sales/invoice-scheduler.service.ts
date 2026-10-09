/**
 * InvoiceSchedulerService — automated invoice lifecycle tasks.
 *
 * Runs on NestJS @nestjs/schedule cron jobs:
 *  1. Flag overdue invoices every hour
 *  2. Send payment reminders daily at 08:00 (3 days before, on due date, 3 days after)
 */
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { EventEmitter2 } from '@nestjs/event-emitter';

import { PrismaService } from '../common/prisma.service';
import { NOTIFICATION_EVENTS, NotificationEvent } from '../notifications/notification.events';

@Injectable()
export class InvoiceSchedulerService {
  private readonly logger = new Logger(InvoiceSchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
  ) {}

  /**
   * Flag PENDING/PARTIAL invoices whose dueDate has passed as OVERDUE.
   * Runs every hour.
   */
  @Cron(CronExpression.EVERY_HOUR)
  async flagOverdueInvoices(): Promise<void> {
    try {
      const result = await this.prisma.invoice.updateMany({
        where: {
          status: { in: ['PENDING', 'PARTIAL'] as any },
          dueDate: { lt: new Date() },
        },
        data: { status: 'OVERDUE' as any },
      });

      if (result.count > 0) {
        this.logger.log(`Flagged ${result.count} invoice(s) as OVERDUE`);
      }
    } catch (err) {
      this.logger.error('Error flagging overdue invoices', err);
    }
  }

  /**
   * Send automated payment reminders daily at 08:00.
   * Three windows: 3 days before due, on the due date, 3 days after (final notice).
   */
  @Cron('0 8 * * *')
  async sendPaymentReminders(): Promise<void> {
    const now = new Date();

    const windows = [
      { label: '3 days before due', daysOffset: 3,  statuses: ['PENDING', 'PARTIAL'], title: 'Payment reminder' },
      { label: 'Due today',         daysOffset: 0,  statuses: ['PENDING', 'PARTIAL'], title: 'Invoice due today' },
      { label: '3 days overdue',    daysOffset: -3, statuses: ['OVERDUE'],            title: 'Invoice overdue' },
    ];

    for (const window of windows) {
      const target = new Date(now);
      target.setDate(target.getDate() + window.daysOffset);
      const dayStart = new Date(target);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(target);
      dayEnd.setHours(23, 59, 59, 999);

      try {
        const invoices = await this.prisma.invoice.findMany({
          where: {
            status: { in: window.statuses as any },
            dueDate: { gte: dayStart, lte: dayEnd },
          },
          select: {
            id: true,
            invoiceNumber: true,
            totalAmount: true,
            dueDate: true,
            companyId: true,
            customerName: true,
            customerId: true,
          },
        });

        for (const invoice of invoices) {
          // Resolve the customer's userId for notification targeting
          let userId: string | null = null;
          if (invoice.customerId) {
            const customer = await (this.prisma as any).customer
              .findFirst({
                where: { id: invoice.customerId },
                select: { userId: true },
              })
              .catch(() => null);
            userId = customer?.userId ?? null;
          }

          if (!userId) continue;

          const dueStr = invoice.dueDate
            ? new Date(invoice.dueDate).toLocaleDateString('en-ET')
            : 'N/A';

          const event = new NotificationEvent(
            NOTIFICATION_EVENTS.INVOICE_PAYMENT_REMINDER,
            {
              userId,
              companyId: invoice.companyId ?? undefined,
              title: `${window.title} — ${invoice.invoiceNumber}`,
              message: `Invoice ${invoice.invoiceNumber} for ETB ${Number(invoice.totalAmount).toFixed(2)} is due on ${dueStr}.`,
              link: `/invoices`,
              channels: ['in_app', 'email'],
              metadata: {
                invoiceId: invoice.id,
                invoiceNumber: invoice.invoiceNumber,
                totalAmount: invoice.totalAmount,
                dueDate: invoice.dueDate,
                reminderType: window.label,
              },
            },
          );

          this.events.emit(NOTIFICATION_EVENTS.INVOICE_PAYMENT_REMINDER, event);

          this.logger.debug(
            `Reminder [${window.label}] emitted for invoice ${invoice.invoiceNumber} → user ${userId}`,
          );
        }

        if (invoices.length > 0) {
          this.logger.log(`Payment reminders [${window.label}]: ${invoices.length} sent`);
        }
      } catch (err) {
        this.logger.error(`Error sending reminders [${window.label}]`, err);
      }
    }
  }
}
