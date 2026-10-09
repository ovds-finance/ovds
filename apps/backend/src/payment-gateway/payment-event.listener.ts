/**
 * PaymentEventListener
 *
 * Bridges the `payment.completed` and `telebirr.*` domain events emitted by
 * TelebirrController into two downstream actions:
 *
 *   1. Invoice reconciliation — marks the matching invoice as PAID and records
 *      the gateway reference so the ledger stays consistent.
 *
 *   2. Taxpayer notification — dispatches an in-app + email confirmation so
 *      the payer receives settlement proof without polling the portal.
 */
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';

import { PrismaService } from '../common/prisma.service';
import {
  NotificationDispatchService,
} from '../notifications/notification-dispatch.service';

interface PaymentCompletedPayload {
  transactionId: string;
  referenceId: string;
  amount: number;
  currency: string;
  status: string;
  paidAt: string;
  gateway: string;
}

@Injectable()
export class PaymentEventListener {
  private readonly logger = new Logger(PaymentEventListener.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationDispatchService,
  ) {}

  /**
   * Handles the verified payment callback from Telebirr.
   * transactionId is the Invoice.id that was passed during payment initiation.
   */
  @OnEvent('payment.completed')
  async handlePaymentCompleted(payload: PaymentCompletedPayload): Promise<void> {
    const { transactionId, referenceId, amount, currency, paidAt, gateway } = payload;

    this.logger.log(
      `payment.completed — invoice ${transactionId}, ref ${referenceId}, ${amount} ${currency} via ${gateway}`,
    );

    try {
      // ── 1. Reconcile invoice ─────────────────────────────────────────────────
      const invoice = await (this.prisma as any).invoice?.findUnique({
        where: { id: transactionId },
        select: { id: true, status: true, companyId: true, totalAmount: true },
      });

      if (!invoice) {
        this.logger.warn(`payment.completed: invoice ${transactionId} not found — skipping reconciliation`);
        return;
      }

      if (invoice.status !== 'PAID') {
        await (this.prisma as any).invoice?.update({
          where: { id: transactionId },
          data: {
            status: 'PAID',
            paymentGatewayRef: referenceId,
            paidAt: new Date(paidAt),
          },
        });
        this.logger.log(`Invoice ${transactionId} marked PAID, ref ${referenceId}`);
      }

      // ── 2. Resolve the company owner to notify ───────────────────────────────
      const company = await this.prisma.company.findUnique({
        where: { id: invoice.companyId },
        select: {
          id: true,
          name: true,
          user: {
            take: 1,
            orderBy: { createdAt: 'asc' },
            select: { id: true, email: true },
          },
        },
      });

      const primaryUser = (company as any)?.user?.[0];;
      if (!primaryUser) {
        this.logger.warn(`payment.completed: no user found for company ${invoice.companyId}`);
        return;
      }

      // ── 3. Dispatch settlement notification ──────────────────────────────────
      const formattedAmount = new Intl.NumberFormat('en-ET', {
        style: 'currency',
        currency: currency ?? 'ETB',
        minimumFractionDigits: 2,
      }).format(amount);

      await this.notifications.dispatch({
        userId: primaryUser.id,
        companyId: invoice.companyId,
        title: 'Payment Confirmed',
        message: `Your payment of ${formattedAmount} has been received and your invoice has been marked as paid. Reference: ${referenceId}`,
        link: '/payments',
        channels: ['in_app', 'email'],
        metadata: {
          invoiceId: transactionId,
          referenceId,
          amount,
          currency,
          paidAt,
          gateway,
        },
      });

      this.logger.log(
        `Settlement notification dispatched to user ${primaryUser.id} (${primaryUser.email})`,
      );
    } catch (err) {
      this.logger.error(
        `payment.completed handler failed for invoice ${transactionId}`,
        err instanceof Error ? err.stack : String(err),
      );
      // Do not rethrow — event listeners must not crash the calling controller
    }
  }

  /**
   * Generic handler for all telebirr.* webhook sub-events (payment.failed,
   * payment.expired, refund.completed, etc.) that don't need reconciliation
   * but should still generate a user-facing notification.
   */
  @OnEvent('telebirr.*')
  async handleTelebirrWebhookEvent(payload: Record<string, any>): Promise<void> {
    const event = payload?.event ?? 'unknown';
    const txId = payload?.transactionId;

    this.logger.debug(`telebirr.${event} received for transaction ${txId}`);

    // Only act on failure events — completed payments are handled above
    if (!event.includes('failed') && !event.includes('expired')) return;

    if (!txId) return;

    try {
      const invoice = await (this.prisma as any).invoice?.findUnique({
        where: { id: txId },
        select: { id: true, companyId: true, status: true },
      });
      if (!invoice || invoice.status === 'PAID') return;

      const company = await this.prisma.company.findUnique({
        where: { id: invoice.companyId },
        select: {
          user: {
            take: 1,
            orderBy: { createdAt: 'asc' },
            select: { id: true },
          },
        },
      });

      const primaryUser = (company as any)?.user?.[0];
      if (!primaryUser) return;

      await this.notifications.dispatch({
        userId: primaryUser.id,
        companyId: invoice.companyId,
        title: 'Payment Unsuccessful',
        message: `Your payment attempt via Telebirr could not be completed (${event}). Please retry from the Payments section.`,
        link: '/payments',
        channels: ['in_app'],
        metadata: { invoiceId: txId, event },
      });
    } catch (err) {
      this.logger.error(`telebirr.${event} handler error for ${txId}`, err);
    }
  }
}
