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
import { ThreeWayReconciliationService } from '@ovds/shared-domains-accounting';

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
    private readonly threeWay: ThreeWayReconciliationService,
  ) {}

  /**
   * Handles the verified payment callback from Telebirr.
   * transactionId is the Invoice.id that was passed during payment initiation.
   */
  @OnEvent('payment.completed')
  async handlePaymentCompleted(payload: PaymentCompletedPayload): Promise<void> {
    const { transactionId, referenceId, amount, currency, status, paidAt, gateway } = payload;

    this.logger.log(
      `payment.completed — invoice ${transactionId}, ref ${referenceId}, ${amount} ${currency} via ${gateway}`,
    );

    try {
      // ── 0. Module/App purchase (Chapa `module-checkout`) ─────────────────
      // transactionId encodes the purchase: MOD-<companyId(36)>-<appSlug>.
      // The full Chapa tx_ref is `OVDS-MOD-…`. Invoice settlement below
      // must not run for purchases.
      if (transactionId.startsWith('MOD-')) {
        // Fail-closed: only a COMPLETED payment may activate entitlements.
        // (Chapa emits payment.completed only on completion; Telebirr's
        // callback emits for every verified status, mapping SUCCESS →
        // COMPLETED via mapStatusToInternal.)
        if ((status ?? '').toUpperCase() !== 'COMPLETED') {
          this.logger.warn(
            `payment.completed: MOD purchase ${transactionId} ignored — status "${status}" is not COMPLETED`,
          );
          return;
        }
        await this.handleModulePurchase(transactionId, referenceId, amount, currency, paidAt, gateway);
        return;
      }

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

      // ── 2. Link Leg 2 (settlement) on the universal transaction bus ──────────
      // Fire-and-forget: three-way link failure must never roll back payment.
      this.threeWay.linkLegs({
        companyId:        invoice.companyId,
        invoiceId:        transactionId,
        settlementRef:    referenceId,
        settlementAmount: amount,
        settledAt:        new Date(paidAt),
      }).catch((err: Error) =>
        this.logger.warn(`Three-way link failed for invoice ${transactionId}: ${err.message}`),
      );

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
   * Handles a completed module/App purchase initiated via
   * POST /payments/chapa/module-checkout. Activates the AppInstallation
   * (and the matching system Module, when the slug is also a module key)
   * for the paying company. Amount is verified against the catalog price
   * before anything is enabled.
   */
  private async handleModulePurchase(
    transactionId: string,
    referenceId: string,
    amount: number,
    currency: string,
    paidAt: string,
    gateway: string,
  ): Promise<void> {
    const rest = transactionId.slice('MOD-'.length);
    const companyId = rest.slice(0, 36);
    const appSlug = rest[36] === '-' ? rest.slice(37) : '';
    if (!/^[0-9a-f-]{36}$/i.test(companyId) || !/^[a-z0-9-]+$/.test(appSlug)) {
      this.logger.warn(`payment.completed: malformed MOD transactionId "${transactionId}" — ignoring`);
      return;
    }

    const app = await this.prisma.app.findFirst({
      where: { OR: [{ slug: appSlug }, { id: appSlug }] },
      select: { id: true, name: true, slug: true, price: true, isFree: true, isActive: true },
    });
    if (!app) {
      this.logger.warn(`payment.completed: MOD purchase for unknown app "${appSlug}" — ignoring`);
      return;
    }
    if (!app.isActive) {
      this.logger.warn(`payment.completed: MOD purchase for inactive app "${appSlug}" — ignoring`);
      return;
    }

    const expected = Number(app.price);
    if (!app.isFree && expected > 0 && Math.abs(amount - expected) > 0.01) {
      this.logger.warn(
        `payment.completed: MOD amount mismatch for "${appSlug}" — paid ${amount} ${currency}, expected ${expected}. Not enabling.`,
      );
      return;
    }

    const config = JSON.stringify({ purchasedVia: gateway, txRef: referenceId, paidAt, amount, currency });
    await this.prisma.appInstallation.upsert({
      where: { companyId_appId: { companyId, appId: app.id } },
      create: { companyId, appId: app.id, status: 'ACTIVE', config, installedBy: `${gateway}-checkout` },
      update: { status: 'ACTIVE', config },
    });
    this.logger.log(
      `Module purchase activated: app "${app.slug}" for company ${companyId} via ${gateway} (ref ${referenceId})`,
    );

    // Bridge to system modules when the app slug is also a module key.
    const moduleRow = await this.prisma.module.findUnique({
      where: { key: app.slug },
      select: { key: true },
    });
    if (moduleRow) {
      await this.prisma.companyModule.upsert({
        where: { companyId_moduleKey: { companyId, moduleKey: app.slug } },
        create: { companyId, moduleKey: app.slug, isEnabled: true, activatedAt: new Date() },
        update: { isEnabled: true, activatedAt: new Date() },
      });
      this.logger.log(`System module "${app.slug}" enabled for company ${companyId} via purchase`);
    }

    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { user: { take: 1, orderBy: { createdAt: 'asc' }, select: { id: true } } },
    });
    const primaryUser = (company as any)?.user?.[0];
    if (primaryUser) {
      await this.notifications.dispatch({
        userId: primaryUser.id,
        companyId,
        title: 'App Activated',
        message: `"${app.name}" has been activated for your company. Thank you for your purchase.`,
        link: '/settings/app-store',
        channels: ['in_app', 'email'],
        metadata: { appSlug: app.slug, referenceId, amount, currency, gateway },
      });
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
