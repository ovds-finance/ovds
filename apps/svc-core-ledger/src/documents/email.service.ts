import { BadRequestException, Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import nodemailer from 'nodemailer';

import { Scope } from '../events/domain-events';
import { InvoicePdfService, PdfDocumentRow, PdfPort } from './pdf.service';

export interface MailMessage {
  from: string;
  to: string;
  subject: string;
  text: string;
  attachments: { filename: string; content: Buffer; contentType: string }[];
}

export interface MailTransportPort {
  isConfigured(): boolean;
  sendMail(message: MailMessage): Promise<{ messageId: string }>;
}

// Nodemailer transport built lazily from SMTP_* env. Unconfigured SMTP is an
// explicit 503 at the service layer — never a fabricated "sent" response.
@Injectable()
export class NodemailerTransportService implements MailTransportPort {
  private transporter: ReturnType<typeof nodemailer.createTransport> | null = null;

  isConfigured(): boolean {
    return Boolean(process.env.SMTP_HOST);
  }

  fromAddress(): string {
    return process.env.MAIL_FROM ?? 'ledger@ovds.dev';
  }

  private getTransporter(): ReturnType<typeof nodemailer.createTransport> {
    this.transporter ??= nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth:
        process.env.SMTP_USER || process.env.SMTP_PASS
          ? { user: process.env.SMTP_USER ?? '', pass: process.env.SMTP_PASS ?? '' }
          : undefined,
    });
    return this.transporter;
  }

  async sendMail(message: MailMessage): Promise<{ messageId: string }> {
    const info = await this.getTransporter().sendMail(message);
    return { messageId: info.messageId };
  }
}

@Injectable()
export class DocumentEmailService {
  constructor(
    @Inject(NodemailerTransportService) private readonly transport: MailTransportPort & { fromAddress(): string },
    private readonly pdf: InvoicePdfService,
  ) {}

  async sendDocumentEmail(
    port: PdfPort,
    scope: Scope,
    documentId: string,
    toOverride?: string,
  ): Promise<{ messageId: string; to: string; documentNumber: string }> {
    if (!this.transport.isConfigured()) {
      throw new ServiceUnavailableException('SMTP is not configured (set SMTP_HOST) — email dispatch unavailable.');
    }

    const doc: PdfDocumentRow | null = await port.document.findFirst({
      where: { id: documentId, tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId },
      include: { tenant: true, contact: true, items: true },
    });
    if (!doc) {
      throw new BadRequestException('Document not found.');
    }

    const recipient = toOverride ?? doc.contact.email;
    if (!recipient) {
      throw new BadRequestException('No recipient: pass `to` or set the contact email.');
    }

    const content = await this.pdf.generateDocumentBuffer(port, scope, documentId);
    const { messageId } = await this.transport.sendMail({
      from: this.transport.fromAddress(),
      to: recipient,
      subject: `${doc.type} ${doc.documentNumber} — ${doc.tenant.name}`,
      text: `Please find attached ${doc.type} ${doc.documentNumber} (status ${doc.status}, total ${doc.currencyCode} ${String(doc.totalAmount)}).`,
      attachments: [
        { filename: `${doc.documentNumber}.pdf`, content, contentType: 'application/pdf' },
      ],
    });

    return { messageId, to: recipient, documentNumber: doc.documentNumber };
  }
}
