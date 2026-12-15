import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { DocumentEmailService, MailMessage, MailTransportPort } from './email.service';
import { InvoicePdfService, PdfPort } from './pdf.service';

const scope = { tenantId: 'tenant-1', organizationUnitId: 'org-1' };

function fakeDocPort(email: string | null): PdfPort {
  return {
    document: {
      findFirst: vi.fn(async () => ({
        id: 'doc-1',
        tenantId: 'tenant-1',
        contactId: 'contact-1',
        type: 'INVOICE',
        documentNumber: 'INV-0001',
        status: 'SENT',
        issueDate: new Date('2026-01-15'),
        dueDate: new Date('2026-01-29'),
        currencyCode: 'ETB',
        subtotal: '100.000000',
        taxTotal: '15.000000',
        totalAmount: '115.000000',
        notes: null,
        items: [{ name: 'Consulting', quantity: '1', unitPrice: '100', lineTotal: '115.000000' }],
      })),
    },
    tenant: { findFirst: vi.fn(async () => ({ name: 'Acme PLC', code: 'acme' })) },
    contact: { findFirst: vi.fn(async () => ({ name: 'Buyer Ltd', email, address: 'Addis Ababa' })) },
  } as unknown as PdfPort;
}

function fakeTransport(configured = true) {
  const sent: MailMessage[] = [];
  const port: MailTransportPort & { fromAddress(): string } = {
    isConfigured: () => configured,
    fromAddress: () => 'ledger@ovds.dev',
    sendMail: vi.fn(async (msg: MailMessage) => {
      sent.push(msg);
      return { messageId: 'msg-1' };
    }),
  };
  return { port, sent };
}

describe('DocumentEmailService', () => {
  it('sends the PDF to the contact email with a pdf attachment', async () => {
    const transport = fakeTransport();
    const service = new DocumentEmailService(transport.port, new InvoicePdfService());

    const result = await service.sendDocumentEmail(fakeDocPort('buyer@example.com'), scope, 'doc-1');

    expect(result).toEqual({ messageId: 'msg-1', to: 'buyer@example.com', documentNumber: 'INV-0001' });
    expect(transport.sent).toHaveLength(1);
    expect(transport.sent[0].subject).toBe('INVOICE INV-0001 — Acme PLC');
    expect(transport.sent[0].attachments[0].filename).toBe('INV-0001.pdf');
    expect(transport.sent[0].attachments[0].content.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('explicit recipient overrides the contact email', async () => {
    const transport = fakeTransport();
    const service = new DocumentEmailService(transport.port, new InvoicePdfService());

    const result = await service.sendDocumentEmail(fakeDocPort(null), scope, 'doc-1', 'ap@buyer.example');

    expect(result.to).toBe('ap@buyer.example');
  });

  it('rejects when neither recipient nor contact email exists', async () => {
    const transport = fakeTransport();
    const service = new DocumentEmailService(transport.port, new InvoicePdfService());

    await expect(service.sendDocumentEmail(fakeDocPort(null), scope, 'doc-1')).rejects.toThrow(BadRequestException);
    expect(transport.sent).toHaveLength(0);
  });

  it('fails with 503 when SMTP is not configured instead of pretending to send', async () => {
    const transport = fakeTransport(false);
    const service = new DocumentEmailService(transport.port, new InvoicePdfService());

    await expect(service.sendDocumentEmail(fakeDocPort('buyer@example.com'), scope, 'doc-1')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });
});
