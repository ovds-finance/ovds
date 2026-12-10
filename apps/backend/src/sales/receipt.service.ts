/**
 * ReceiptService
 *
 * Generates an official PDF payment receipt for a fully-paid Invoice.
 * Modelled after the EEU boot.md spec §2 "PDF Receipt Generation" section
 * and adapted for the OVDS Ethiopian business context.
 *
 * Uses: pdfkit — install with: pnpm add pdfkit && pnpm add -D @types/pdfkit (--filter @ovds/backend)
 *
 * Exposed via SalesController:
 *   GET /sales/invoices/:id/receipt → application/pdf
 */
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../common/prisma.service';

@Injectable()
export class ReceiptService {
  private readonly logger = new Logger(ReceiptService.name);

  constructor(private readonly prisma: PrismaService) {}

  // ── Public entry point ────────────────────────────────────────────────────

  async generateReceiptPdf(invoiceId: string, requestingUserId?: string): Promise<Buffer> {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        invoicePayment: { orderBy: { paidAt: 'desc' } },
        invoiceItem:    { orderBy: { id: 'asc' } },
        company:        true,
        customer:       true,
      },
    });

    if (!invoice) {
      throw new NotFoundException(`Invoice ${invoiceId} not found`);
    }

    if (invoice.status !== 'PAID' && invoice.status !== 'PARTIAL') {
      throw new BadRequestException(
        `Receipt is only available for paid or partially paid invoices. Current status: ${invoice.status}`,
      );
    }

    // Guard: requester must belong to the same company (skip for admin/null)
    if (requestingUserId) {
      const user = await this.prisma.user.findUnique({
        where: { id: requestingUserId },
        select: { companyId: true },
      });
      if (user?.companyId && user.companyId !== invoice.companyId) {
        throw new BadRequestException('Receipt access denied');
      }
    }

    return this.renderPdf(invoice);
  }

  // ── PDF rendering ─────────────────────────────────────────────────────────

  private async renderPdf(invoice: any): Promise<Buffer> {
    // Dynamic import keeps the module optional — service degrades gracefully
    // if pdfkit is not yet installed (returns a helpful error buffer).
    let PDFDocument: any;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      PDFDocument = require('pdfkit');
      if (PDFDocument?.default) PDFDocument = PDFDocument.default;
    } catch {
      this.logger.error('pdfkit not installed — run: pnpm add pdfkit --filter @ovds/backend');
      return this.fallbackTextBuffer(invoice);
    }

    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A5', margin: 36 });
      const chunks: Buffer[] = [];

      doc.on('data',  (chunk: Buffer) => chunks.push(chunk));
      doc.on('end',   ()              => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const totalPaid  = invoice.invoicePayment.reduce(
        (s: number, p: any) => s + Number(p.amount), 0,
      );
      const latestPayment = invoice.invoicePayment[0];
      const receiptNo = latestPayment?.reference
        ?? `RCPT-${invoice.invoiceNumber}-${invoice.id.slice(0, 8).toUpperCase()}`;

      const fmtEtb = (n: number) =>
        new Intl.NumberFormat('en-ET', {
          style: 'currency', currency: invoice.currencyCode ?? 'ETB', minimumFractionDigits: 2,
        }).format(n);

      const fmtDate = (d: Date | string) =>
        new Date(d).toLocaleDateString('en-ET', { year: 'numeric', month: 'long', day: 'numeric' });

      // ── Header ──────────────────────────────────────────────────────────────
      doc.fontSize(14).font('Helvetica-Bold').text(
        invoice.company?.name ?? 'OVDS Business',
        { align: 'center' },
      );
      doc.fontSize(9).font('Helvetica').text(
        'Official Electronic Payment Receipt',
        { align: 'center' },
      );
      if (invoice.company?.address) {
        doc.text(invoice.company.address, { align: 'center' });
      }
      if (invoice.company?.tin) {
        doc.text(`TIN: ${invoice.company.tin}`, { align: 'center' });
      }
      if (invoice.fsNo) {
        doc.text(`FS No.: ${invoice.fsNo}`, { align: 'center' });
      }

      doc.moveDown(0.8);
      doc.moveTo(36, doc.y).lineTo(doc.page.width - 36, doc.y).strokeColor('#cccccc').stroke();
      doc.moveDown(0.5);

      // ── Receipt metadata ────────────────────────────────────────────────────
      doc.fontSize(8).font('Helvetica');
      const col2 = doc.page.width / 2;
      const leftX = 36;

      this.labelValue(doc, 'Receipt No', receiptNo, leftX);
      this.labelValue(doc, 'Invoice No', invoice.invoiceNumber, leftX);
      this.labelValue(doc, 'Invoice Date', fmtDate(invoice.date), leftX);
      if (latestPayment?.paidAt) {
        this.labelValue(doc, 'Payment Date', fmtDate(latestPayment.paidAt), leftX);
      }
      if (latestPayment?.method) {
        this.labelValue(doc, 'Payment Method', latestPayment.method.replace(/_/g, ' '), leftX);
      }

      doc.moveDown(0.5);
      doc.moveTo(36, doc.y).lineTo(doc.page.width - 36, doc.y).strokeColor('#cccccc').stroke();
      doc.moveDown(0.5);

      // ── Customer section ────────────────────────────────────────────────────
      doc.fontSize(8).font('Helvetica-Bold').text('BILLED TO', leftX);
      doc.font('Helvetica');
      doc.text(invoice.customerName ?? 'Customer', leftX);
      if (invoice.customerAddress) doc.text(invoice.customerAddress, leftX);
      if (invoice.customerTin)     doc.text(`TIN: ${invoice.customerTin}`, leftX);
      if (invoice.customerPhone)   doc.text(`Phone: ${invoice.customerPhone}`, leftX);
      if (invoice.customerEmail)   doc.text(`Email: ${invoice.customerEmail}`, leftX);

      doc.moveDown(0.5);
      doc.moveTo(36, doc.y).lineTo(doc.page.width - 36, doc.y).strokeColor('#cccccc').stroke();
      doc.moveDown(0.5);

      // ── Line items ──────────────────────────────────────────────────────────
      if (invoice.invoiceItem?.length) {
        doc.fontSize(8).font('Helvetica-Bold');
        doc.text('Description', leftX, doc.y, { width: 150, continued: true });
        doc.text('Qty', leftX + 155, doc.y - doc.currentLineHeight(), { width: 30, align: 'right', continued: true });
        doc.text('Unit Price', leftX + 190, doc.y - doc.currentLineHeight(), { width: 60, align: 'right', continued: true });
        doc.text('Total', leftX + 255, doc.y - doc.currentLineHeight(), { width: 60, align: 'right' });
        doc.font('Helvetica').moveDown(0.3);

        for (const item of invoice.invoiceItem) {
          const lineTotal = Number(item.salePrice) * Number(item.quantity);
          doc.text(item.description ?? '', leftX, doc.y, { width: 150, continued: true });
          doc.text(String(item.quantity), leftX + 155, doc.y - doc.currentLineHeight(), { width: 30, align: 'right', continued: true });
          doc.text(fmtEtb(Number(item.salePrice)), leftX + 190, doc.y - doc.currentLineHeight(), { width: 60, align: 'right', continued: true });
          doc.text(fmtEtb(lineTotal), leftX + 255, doc.y - doc.currentLineHeight(), { width: 60, align: 'right' });
        }

        doc.moveDown(0.3);
        doc.moveTo(36, doc.y).lineTo(doc.page.width - 36, doc.y).strokeColor('#cccccc').stroke();
        doc.moveDown(0.3);
      }

      // ── Totals ──────────────────────────────────────────────────────────────
      doc.fontSize(8);
      const rightLabel = doc.page.width - 36 - 120;
      const rightValue = doc.page.width - 36 - 10;

      if (Number(invoice.subtotal) > 0) {
        doc.font('Helvetica').text('Subtotal', rightLabel, doc.y, { width: 70, align: 'right', continued: true });
        doc.text(fmtEtb(Number(invoice.subtotal)), rightLabel + 75, doc.y - doc.currentLineHeight(), { width: 45, align: 'right' });
      }
      if (Number(invoice.discountAmount) > 0) {
        doc.text('Discount', rightLabel, doc.y, { width: 70, align: 'right', continued: true });
        doc.text(`-${fmtEtb(Number(invoice.discountAmount))}`, rightLabel + 75, doc.y - doc.currentLineHeight(), { width: 45, align: 'right' });
      }
      if (Number(invoice.vatAmount) > 0) {
        doc.text(`VAT (${Number(invoice.vatRate)}%)`, rightLabel, doc.y, { width: 70, align: 'right', continued: true });
        doc.text(fmtEtb(Number(invoice.vatAmount)), rightLabel + 75, doc.y - doc.currentLineHeight(), { width: 45, align: 'right' });
      }
      if (Number(invoice.whtAmount) > 0) {
        doc.text(`WHT (${Number(invoice.whtRate)}%)`, rightLabel, doc.y, { width: 70, align: 'right', continued: true });
        doc.text(`-${fmtEtb(Number(invoice.whtAmount))}`, rightLabel + 75, doc.y - doc.currentLineHeight(), { width: 45, align: 'right' });
      }

      doc.moveDown(0.3);
      doc.moveTo(rightLabel, doc.y).lineTo(doc.page.width - 36, doc.y).strokeColor('#333333').stroke();
      doc.moveDown(0.2);

      // Grand total — large and prominent
      doc.fontSize(11).font('Helvetica-Bold');
      doc.text('TOTAL PAID', rightLabel, doc.y, { width: 70, align: 'right', continued: true });
      doc.text(fmtEtb(totalPaid), rightLabel + 75, doc.y - doc.currentLineHeight(), { width: 45, align: 'right' });

      doc.moveDown(0.2);
      doc.moveTo(rightLabel, doc.y).lineTo(doc.page.width - 36, doc.y).strokeColor('#333333').lineWidth(1.5).stroke();
      doc.lineWidth(1); // reset

      // ── EIMS QR / notes ─────────────────────────────────────────────────────
      doc.moveDown(1);
      doc.fontSize(7).font('Helvetica-Oblique').fillColor('#666666');

      if (invoice.eimsIrn) {
        doc.text(`EIMS IRN: ${invoice.eimsIrn}`, { align: 'center' });
      }
      if (invoice.eimsStatus === 'REGISTERED') {
        doc.text('This invoice is registered with the Ethiopian Revenue and Customs Authority (ERCA) EIMS system.', { align: 'center' });
      }

      doc.moveDown(0.5);
      doc.text('Thank you for your payment. This is an official electronic receipt.', { align: 'center' });
      doc.text('OVDS — Online VAT Declaration System, powered by OVDS Technologies', { align: 'center' });

      doc.end();
    });
  }

  // ── Fallback plain-text receipt ────────────────────────────────────────────

  private fallbackTextBuffer(invoice: any): Buffer {
    const totalPaid = invoice.invoicePayment.reduce(
      (s: number, p: any) => s + Number(p.amount), 0,
    );
    const text = [
      'OVDS PAYMENT RECEIPT',
      '====================',
      `Invoice:   ${invoice.invoiceNumber}`,
      `Customer:  ${invoice.customerName}`,
      `Date:      ${new Date(invoice.date).toISOString().slice(0, 10)}`,
      `Amount:    ${totalPaid} ${invoice.currencyCode ?? 'ETB'}`,
      `Status:    ${invoice.status}`,
      '',
      'Install pdfkit for a formatted PDF: pnpm add pdfkit --filter @ovds/backend',
    ].join('\n');
    return Buffer.from(text, 'utf8');
  }

  // ── PDF helper ─────────────────────────────────────────────────────────────

  private labelValue(doc: any, label: string, value: string, x: number): void {
    const y = doc.y;
    doc.font('Helvetica-Bold').text(`${label}: `, x, y, { continued: true });
    doc.font('Helvetica').text(value);
  }
}
