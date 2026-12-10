/**
 * NotificationService — orchestrates customer notifications for EIMS fiscal events.
 *
 * Implements FR-NOT-1 to FR-NOT-4:
 * - SMS notifications via AfroMessage (registration, cancellation, receipts)
 * - Email notifications via OVDS mail server (same events)
 * - Tokenized download links for customer document access
 * - Non-blocking: failures logged but don't roll back fiscal transactions
 *
 * Events handled:
 * - INVOICE_REGISTERED: IRN obtained, invoice fiscalized
 * - INVOICE_CANCELLED: Invoice cancelled with MoR
 * - SALES_RECEIPT_ISSUED: Sales receipt submitted, RRN obtained
 * - WITHHOLDING_RECEIPT_ISSUED: Withholding receipt submitted, RRN obtained
 */
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { PrismaService } from '../../common/prisma.service';

import { AfroMessageClient, SendSmsResponse } from './afro-message.client';
import { DocumentTokenService } from './document-token.service';

export type FiscalEventType =
  | 'INVOICE_REGISTERED'
  | 'INVOICE_CANCELLED'
  | 'SALES_RECEIPT_ISSUED'
  | 'WITHHOLDING_RECEIPT_ISSUED';

export interface NotificationContext {
  companyId: string;
  eventType: FiscalEventType;
  documentId: string;      // EimsRegistration.id or EimsReceipt.id
  documentType: 'REGISTRATION' | 'RECEIPT_SALES' | 'RECEIPT_WITHHOLDING';
  customerPhone?: string;
  customerEmail?: string;
  customerName?: string;
  documentNumber?: string;  // Invoice/receipt number
  irn?: string;             // For registration events
  rrn?: string;             // For receipt events
  qrCodeBase64?: string;    // Signed QR from MoR
  performedBy?: string;     // User who triggered the event
}

export interface NotificationResult {
  sms: SendSmsResponse | null;
  email: { success: boolean; messageId?: string; error?: string } | null;
  downloadToken?: string;
  downloadUrl?: string;
}

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);
  private readonly notificationsEnabled: boolean;
  private readonly smsEnabled: boolean;
  private readonly emailEnabled: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly smsClient: AfroMessageClient,
    private readonly tokenService: DocumentTokenService,
  ) {
    this.notificationsEnabled = config.get<string>('EIMS_NOTIFICATIONS_ENABLED') === 'true';
    this.smsEnabled = this.notificationsEnabled && config.get<string>('EIMS_SMS_ENABLED') !== 'false';
    this.emailEnabled = this.notificationsEnabled && config.get<string>('EIMS_EMAIL_ENABLED') !== 'false';

    if (!this.notificationsEnabled) {
      this.logger.warn('EIMS notifications are disabled (EIMS_NOTIFICATIONS_ENABLED !== true)');
    }
  }

  /**
   * Send notifications for a fiscal event.
   * Fire-and-forget: returns immediately, logs failures but never throws.
   * This implements NFR-7: notification failure must not block core fiscal transaction.
   */
  async notifyFiscalEvent(ctx: NotificationContext): Promise<NotificationResult> {
    if (!this.notificationsEnabled) {
      this.logger.debug(`Notifications disabled; skipping ${ctx.eventType} for ${ctx.documentId}`);
      return { sms: null, email: null };
    }

    const result: NotificationResult = { sms: null, email: null };

    try {
      // Generate download token + URL for customer-facing links
      const token = await this.tokenService.createToken({
        companyId: ctx.companyId,
        documentId: ctx.documentId,
        documentType: ctx.documentType,
      });
      const downloadUrl = this.tokenService.buildDownloadUrl(token);
      result.downloadToken = token;
      result.downloadUrl = downloadUrl;

      // Build notification content
      const { smsBody, emailSubject, emailBody } = this.buildNotificationContent(ctx, downloadUrl);

      // Send SMS (non-blocking)
      if (this.smsEnabled && ctx.customerPhone) {
        result.sms = await this.sendSmsWithLogging(ctx, ctx.customerPhone, smsBody);
      }

      // Send Email (non-blocking)
      if (this.emailEnabled && ctx.customerEmail) {
        result.email = await this.sendEmailWithLogging(ctx, ctx.customerEmail, emailSubject, emailBody);
      }

      this.logger.log(
        `Fiscal event ${ctx.eventType} notifications: SMS=${result.sms?.success ?? 'N/A'}, ` +
        `Email=${result.email?.success ?? 'N/A'}, Token=${token.slice(0, 12)}...`
      );
    } catch (err) {
      // Never throw - notification failures are logged but don't affect fiscal flow
      this.logger.error(`Notification orchestration failed for ${ctx.eventType}: ${String(err)}`);
    }

    return result;
  }

  /**
   * Send SMS and persist delivery log.
   */
  private async sendSmsWithLogging(
    ctx: NotificationContext,
    phone: string,
    message: string,
  ): Promise<SendSmsResponse> {
    const sendResult = await this.smsClient.sendSms(phone, message);

    // Persist notification log (non-blocking best effort)
    this.prisma.eimsNotification
      .create({
        data: {
          companyId: ctx.companyId,
          eventType: ctx.eventType,
          recipientType: 'CUSTOMER',
          channel: 'SMS',
          recipient: phone,
          status: sendResult.success ? 'SENT' : 'FAILED',
          message,
          errorMessage: sendResult.error,
          documentId: ctx.documentId,
          documentType: ctx.documentType,
          sentAt: sendResult.success ? new Date() : null,
        },
      })
      .catch((err) => this.logger.error(`Failed to log SMS notification: ${String(err)}`));

    return sendResult;
  }

  /**
   * Send email and persist delivery log.
   * Uses OVDS's existing mail service (SMTP/HTTPS per config).
   */
  private async sendEmailWithLogging(
    ctx: NotificationContext,
    email: string,
    subject: string,
    body: string,
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    let sendResult: { success: boolean; messageId?: string; error?: string } = { success: false };

    try {
      // Dynamic import to avoid circular dependency with mail module
      const { MailService } = await import('../../mail/mail.service');
      const mailService = new MailService(this.config);
      await mailService.sendMail({
        to: email,
        subject,
        html: body,
      });
      sendResult = { success: true, messageId: `mail-${Date.now()}` };
    } catch (err) {
      sendResult = { success: false, error: String(err) };
    }

    // Persist notification log (non-blocking)
    this.prisma.eimsNotification
      .create({
        data: {
          companyId: ctx.companyId,
          eventType: ctx.eventType,
          recipientType: 'CUSTOMER',
          channel: 'EMAIL',
          recipient: email,
          status: sendResult.success ? 'SENT' : 'FAILED',
          message: body.slice(0, 1000),
          errorMessage: sendResult.error,
          documentId: ctx.documentId,
          documentType: ctx.documentType,
          sentAt: sendResult.success ? new Date() : null,
        },
      })
      .catch((err) => this.logger.error(`Failed to log email notification: ${String(err)}`));

    return sendResult;
  }

  /**
   * Build localized notification content for each event type.
   * Templates include the tokenized download link.
   */
  private buildNotificationContent(
    ctx: NotificationContext,
    downloadUrl: string,
  ): { smsBody: string; emailSubject: string; emailBody: string } {
    const companyName = ctx.customerName ?? 'Customer';
    const docRef = ctx.documentNumber ?? ctx.documentId.slice(0, 8);
    const fiscalRef = ctx.irn ?? ctx.rrn ?? 'N/A';

    const templates: Record<FiscalEventType, { sms: string; subject: string; html: string }> = {
      INVOICE_REGISTERED: {
        sms: `Dear ${companyName}, your invoice ${docRef} has been fiscalized with MoR. IRN: ${fiscalRef}. Download: ${downloadUrl}`,
        subject: `Invoice ${docRef} Fiscalized - IRN: ${fiscalRef}`,
        html: `
          <p>Dear ${companyName},</p>
          <p>Your invoice <strong>${docRef}</strong> has been successfully registered with the Ethiopian Ministry of Revenue (MoR) e-invoicing platform.</p>
          <p><strong>Invoice Reference Number (IRN):</strong> ${fiscalRef}</p>
          <p><strong>Status:</strong> Registered</p>
          <p>You can download the fiscalized invoice with the MoR digital signature and QR code here:</p>
          <p><a href="${downloadUrl}" style="background:#2563eb;color:#fff;padding:12px 24px;text-decoration:none;border-radius:6px;display:inline-block;">Download Invoice PDF</a></p>
          <p>This link expires in 7 days and can be used once.</p>
          <hr><p style="font-size:12px;color:#666;">This is an automated notification from OVDS EIMS. Please do not reply.</p>
        `,
      },
      INVOICE_CANCELLED: {
        sms: `Dear ${companyName}, invoice ${docRef} (IRN: ${fiscalRef}) has been cancelled with MoR. Download cancellation notice: ${downloadUrl}`,
        subject: `Invoice ${docRef} Cancelled - IRN: ${fiscalRef}`,
        html: `
          <p>Dear ${companyName},</p>
          <p>Invoice <strong>${docRef}</strong> (IRN: ${fiscalRef}) has been cancelled with the MoR e-invoicing platform.</p>
          <p><strong>Cancellation Reason:</strong> ${ctx.documentNumber ?? 'Not specified'}</p>
          <p>You can download the cancellation confirmation here:</p>
          <p><a href="${downloadUrl}" style="background:#dc2626;color:#fff;padding:12px 24px;text-decoration:none;border-radius:6px;display:inline-block;">Download Cancellation Notice</a></p>
          <p>This link expires in 7 days and can be used once.</p>
          <hr><p style="font-size:12px;color:#666;">This is an automated notification from OVDS EIMS. Please do not reply.</p>
        `,
      },
      SALES_RECEIPT_ISSUED: {
        sms: `Dear ${companyName}, sales receipt ${docRef} issued for invoice ${ctx.documentNumber}. RRN: ${fiscalRef}. Download: ${downloadUrl}`,
        subject: `Sales Receipt ${docRef} Issued - RRN: ${fiscalRef}`,
        html: `
          <p>Dear ${companyName},</p>
          <p>A sales receipt has been issued for your payment on invoice <strong>${ctx.documentNumber}</strong>.</p>
          <p><strong>Receipt Number:</strong> ${docRef}</p>
          <p><strong>Receipt Reference Number (RRN):</strong> ${fiscalRef}</p>
          <p>You can download the fiscal receipt with the MoR digital signature and QR code here:</p>
          <p><a href="${downloadUrl}" style="background:#16a34a;color:#fff;padding:12px 24px;text-decoration:none;border-radius:6px;display:inline-block;">Download Sales Receipt PDF</a></p>
          <p>This link expires in 7 days and can be used once.</p>
          <hr><p style="font-size:12px;color:#666;">This is an automated notification from OVDS EIMS. Please do not reply.</p>
        `,
      },
      WITHHOLDING_RECEIPT_ISSUED: {
        sms: `Dear ${companyName}, withholding receipt ${docRef} issued for invoice ${ctx.documentNumber}. RRN: ${fiscalRef}. Download: ${downloadUrl}`,
        subject: `Withholding Receipt ${docRef} Issued - RRN: ${fiscalRef}`,
        html: `
          <p>Dear ${companyName},</p>
          <p>A withholding tax receipt has been issued for invoice <strong>${ctx.documentNumber}</strong>.</p>
          <p><strong>Receipt Number:</strong> ${docRef}</p>
          <p><strong>Receipt Reference Number (RRN):</strong> ${fiscalRef}</p>
          <p>You can download the fiscal withholding receipt with the MoR digital signature and QR code here:</p>
          <p><a href="${downloadUrl}" style="background:#9333ea;color:#fff;padding:12px 24px;text-decoration:none;border-radius:6px;display:inline-block;">Download Withholding Receipt PDF</a></p>
          <p>This link expires in 7 days and can be used once.</p>
          <hr><p style="font-size:12px;color:#666;">This is an automated notification from OVDS EIMS. Please do not reply.</p>
        `,
      },
    };

    const t = templates[ctx.eventType];
    return { smsBody: t.sms, emailSubject: t.subject, emailBody: t.html };
  }

  /**
   * Get notification history for a document (admin/audit view).
   */
  async getNotificationHistory(companyId: string, documentId: string, documentType: string) {
    return this.prisma.eimsNotification.findMany({
      where: { companyId, documentId, documentType },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Resend failed notifications for a document (retry mechanism).
   */
  async retryFailedNotifications(companyId: string, documentId: string, documentType: string) {
    const failed = await this.prisma.eimsNotification.findMany({
      where: { companyId, documentId, documentType, status: 'FAILED' },
    });

    const results: Array<Record<string, unknown>> = [];
    for (const n of failed) {
      if (n.channel === 'SMS') {
        const res = await this.smsClient.sendSms(n.recipient, n.message ?? '');
        await this.prisma.eimsNotification.update({
          where: { id: n.id },
          data: { status: res.success ? 'SENT' : 'FAILED', errorMessage: res.error, sentAt: res.success ? new Date() : null },
        });
        results.push({ id: n.id, channel: 'SMS', success: res.success });
      } else if (n.channel === 'EMAIL') {
        // Would need original subject/body - simplified for retry
        results.push({ id: n.id, channel: 'EMAIL', success: false, error: 'Email retry not fully implemented' });
      }
    }
    return results;
  }
}