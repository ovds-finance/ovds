import { Injectable, NotFoundException } from '@nestjs/common';
// pdfkit ships no bundled types in this workspace (@types/pdfkit only exists
// under apps/backend); the app tsconfig allows implicit-any for this import.
import PDFDocument from 'pdfkit';

import { Scope } from '../events/domain-events';
import { Decimal } from '../math/tax-engine';

export interface PdfDocumentRow {
  id: string;
  type: string;
  documentNumber: string;
  status: string;
  issueDate: Date;
  dueDate: Date;
  currencyCode: string;
  subtotal: unknown;
  taxTotal: unknown;
  totalAmount: unknown;
  notes: string | null;
  tenant: { name: string; code: string };
  contact: { name: string; email: string | null; address: string | null };
  items: { name: string; quantity: unknown; unitPrice: unknown; lineTotal: unknown }[];
}

export interface PdfPort {
  document: {
    findFirst(args: { where: Record<string, unknown>; include?: unknown }): Promise<
      (Omit<PdfDocumentRow, 'tenant' | 'contact'> & { tenantId: string; contactId: string }) | null
    >;
  };
  tenant: {
    findFirst(args: { where: Record<string, unknown> }): Promise<{ name: string; code: string } | null>;
  };
  contact: {
    findFirst(args: { where: Record<string, unknown> }): Promise<{ name: string; email: string | null; address: string | null } | null>;
  };
}

// Relations are fetched sequentially (items via include, then tenant/contact
// by id) instead of one multi-relation include: keeps each query
// single-purpose and avoids driver-specific multi-join failures.
export async function loadPdfDocument(port: PdfPort, scope: Scope, documentId: string): Promise<PdfDocumentRow | null> {
  const doc = await port.document.findFirst({
    where: { id: documentId, tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId },
    include: { items: true },
  });
  if (!doc) {
    return null;
  }
  const tenant = await port.tenant.findFirst({ where: { id: doc.tenantId } });
  const contact = await port.contact.findFirst({ where: { id: doc.contactId } });
  return {
    ...doc,
    tenant: tenant ?? { name: '', code: '' },
    contact: contact ?? { name: '', email: null, address: null },
  };
}

const money = (v: unknown): string => new Decimal(String(v ?? 0)).toFixed(2);
const dateOnly = (d: Date): string => new Date(d).toISOString().split('T')[0];

// Deterministic server-side PDF rendering with pdfkit (no Chromium/headless
// browser in the container) — identical output across environments.
@Injectable()
export class InvoicePdfService {
  async generateDocumentBuffer(port: PdfPort, scope: Scope, documentId: string): Promise<Buffer> {
    const doc = await loadPdfDocument(port, scope, documentId);
    if (!doc) {
      throw new NotFoundException('Document not found.');
    }

    return new Promise<Buffer>((resolve, reject) => {
      const pdf = new PDFDocument({ margin: 50, size: 'A4' });
      const chunks: Buffer[] = [];
      pdf.on('data', (chunk: Buffer) => chunks.push(chunk));
      pdf.on('end', () => resolve(Buffer.concat(chunks)));
      pdf.on('error', reject);

      pdf.fontSize(20).font('Helvetica-Bold').text(doc.tenant.name, 50, 50);
      pdf.fontSize(10).font('Helvetica').text(doc.tenant.code, 50, 75);

      pdf.fontSize(18).font('Helvetica-Bold').text(doc.type, 400, 50, { align: 'right' });
      pdf.fontSize(10).font('Helvetica').text(`# ${doc.documentNumber}`, 400, 75, { align: 'right' });
      pdf.text(`Status: ${doc.status}`, 400, 90, { align: 'right' });

      const infoTop = 140;
      pdf.font('Helvetica-Bold').text('Bill To:', 50, infoTop);
      pdf.font('Helvetica').text(doc.contact.name, 50, infoTop + 15);
      if (doc.contact.email) pdf.text(doc.contact.email, 50, infoTop + 30);
      if (doc.contact.address) pdf.text(doc.contact.address, 50, infoTop + 45);

      pdf.text(`Issue Date: ${dateOnly(doc.issueDate)}`, 350, infoTop, { align: 'right' });
      pdf.text(`Due Date: ${dateOnly(doc.dueDate)}`, 350, infoTop + 15, { align: 'right' });
      pdf.text(`Currency: ${doc.currencyCode}`, 350, infoTop + 30, { align: 'right' });

      let y = 230;
      pdf.font('Helvetica-Bold');
      pdf.text('Item', 50, y);
      pdf.text('Qty', 280, y, { width: 50, align: 'right' });
      pdf.text('Price', 340, y, { width: 80, align: 'right' });
      pdf.text('Total', 430, y, { width: 110, align: 'right' });
      pdf.moveTo(50, y + 15).lineTo(540, y + 15).stroke();

      y += 25;
      pdf.font('Helvetica');
      for (const item of doc.items) {
        pdf.text(item.name, 50, y, { width: 220 });
        pdf.text(money(item.quantity), 280, y, { width: 50, align: 'right' });
        pdf.text(money(item.unitPrice), 340, y, { width: 80, align: 'right' });
        pdf.text(money(item.lineTotal), 430, y, { width: 110, align: 'right' });
        y += 22;
      }

      pdf.moveTo(320, y + 5).lineTo(540, y + 5).stroke();
      y += 15;
      pdf.text('Subtotal:', 320, y, { width: 100, align: 'right' });
      pdf.text(`${doc.currencyCode} ${money(doc.subtotal)}`, 430, y, { width: 110, align: 'right' });

      y += 18;
      pdf.text('Tax:', 320, y, { width: 100, align: 'right' });
      pdf.text(`${doc.currencyCode} ${money(doc.taxTotal)}`, 430, y, { width: 110, align: 'right' });

      y += 20;
      pdf.font('Helvetica-Bold').fontSize(12);
      pdf.text('Total:', 320, y, { width: 100, align: 'right' });
      pdf.text(`${doc.currencyCode} ${money(doc.totalAmount)}`, 430, y, { width: 110, align: 'right' });

      if (doc.notes) {
        pdf.fontSize(9).font('Helvetica').text(`Notes: ${doc.notes}`, 50, y + 50);
      }

      pdf.end();
    });
  }
}
