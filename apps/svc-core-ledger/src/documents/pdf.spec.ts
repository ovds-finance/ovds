import { describe, expect, it, vi } from 'vitest';

import { InvoicePdfService, PdfPort } from './pdf.service';

const scope = { tenantId: 'tenant-1', organizationUnitId: 'org-1' };

describe('InvoicePdfService', () => {
  it('renders a valid PDF buffer for a tenant-scoped document', async () => {
    const port: PdfPort = {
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
          items: [{ name: 'Consulting', quantity: '2', unitPrice: '50', lineTotal: '115.000000' }],
        })),
      },
      tenant: { findFirst: vi.fn(async () => ({ name: 'Acme PLC', code: 'acme' })) },
      contact: { findFirst: vi.fn(async () => ({ name: 'Buyer Ltd', email: 'buyer@example.com', address: 'Addis Ababa' })) },
    };

    const buffer = await new InvoicePdfService().generateDocumentBuffer(port, scope, 'doc-1');

    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(buffer.subarray(buffer.length - 6).toString()).toContain('%%EOF');
    expect(buffer.length).toBeGreaterThan(1000);
    expect(port.document.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'doc-1', tenantId: 'tenant-1', organizationUnitId: 'org-1' },
      }),
    );
  });

  it('throws NotFound for an unknown document instead of rendering', async () => {
    const port: PdfPort = {
      document: { findFirst: vi.fn(async () => null) },
      tenant: { findFirst: vi.fn(async () => null) },
      contact: { findFirst: vi.fn(async () => null) },
    };
    await expect(new InvoicePdfService().generateDocumentBuffer(port, scope, 'missing')).rejects.toThrow(
      'Document not found.',
    );
  });
});
