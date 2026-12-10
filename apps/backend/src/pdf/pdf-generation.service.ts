/**
 * PdfGenerationService — fiscal document rendering for EIMS.
 *
 * Implements FR-DOC-1/2: renders a tax invoice PDF, a sales receipt
 * PDF, and a withholding receipt PDF, each carrying the IRN/RRN, the
 * MoR signed QR code, and the seller/buyer fiscal details (TIN, VAT
 * number, address fields).
 *
 * The backend has no PDF library dependency, so this is a minimal
 * self-contained PDF 1.4 writer: text with the base-14 Helvetica
 * fonts, rules/fills, and the QR code embedded as a FlateDecode
 * image (the PNG produced by the `qrcode` package is decoded to raw
 * RGB scanlines and re-compressed).
 */
import { deflateSync, inflateSync } from 'zlib';

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { toBuffer } from 'qrcode';

/** Structural view of the Prisma `Invoice` aggregate we render. */
export interface PdfInvoiceLike {
  invoiceNumber?: string | null;
  customerName?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
  customerAddress?: string | null;
  customerTin?: string | null;
  date?: Date | string | null;
  currencyCode?: string | null;
  subtotal?: { toString(): string } | number | string | null;
  vatAmount?: { toString(): string } | number | string | null;
  vatRate?: { toString(): string } | number | string | null;
  totalAmount?: { toString(): string } | number | string | null;
  discountAmount?: { toString(): string } | number | string | null;
  whtAmount?: { toString(): string } | number | string | null;
  exciseAmount?: { toString(): string } | number | string | null;
  drrfAmount?: { toString(): string } | number | string | null;
  invoiceItem?: Array<{
    description?: string | null;
    quantity?: number | null;
    salePrice?: { toString(): string } | number | string | null;
    discount?: { toString(): string } | number | string | null;
  }> | null;
  company?: {
    name?: string | null;
    tin?: string | null;
    vatNumber?: string | null;
    location?: string | null;
    email?: string | null;
    phone?: string | null;
  } | null;
  customer?: {
    name?: string | null;
    tin?: string | null;
    vatNumber?: string | null;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
  } | null;
  buyerDetails?: string | null;
  [key: string]: unknown;
}

export interface PdfRegistrationLike {
  irn?: string | null;
  documentNumber?: string | null;
  status?: string | null;
  signedQr?: string | null;
  signedInvoice?: string | null;
  ackDate?: Date | string | null;
  registeredAt?: Date | string | null;
  [key: string]: unknown;
}

export interface PdfReceiptLike {
  receiptNumber?: string | null;
  receiptType?: string | null;
  receiptIrn?: string | null;
  collectedAmount?: { toString(): string } | number | string | null;
  status?: string | null;
  registeredAt?: Date | string | null;
  [key: string]: unknown;
}

interface BuyerDetailsJson {
  tin?: string;
  legalName?: string;
  name?: string;
  email?: string;
  phone?: string;
  vatNumber?: string;
  region?: string;
  zone?: string;
  kebele?: string;
  city?: string;
  houseNumber?: string;
  subCity?: string;
  wereda?: string;
  country?: string;
}

const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN = 50;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

/** Minimal PDF writer: stacked text lines, rules, and one image. */
class PdfWriter {
  private objects: string[] = [];
  private contentChunks: string[] = [];
  private y = PAGE_HEIGHT - MARGIN;
  private textSize = 10;
  private bold = false;
  private pendingQr: { data: string; size: number } | null = null;

  private pushObject(obj: string): number {
    this.objects.push(obj);
    return this.objects.length;
  }

  setFont(size: number, useBold = false): void {
    this.textSize = size;
    this.bold = useBold;
  }

  private esc(value: string): string {
    return value
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)')
      // Helvetica base-14 font covers WinAnsi; replace anything else
      // (e.g. Amharic script) with a placeholder so the PDF stays valid.
      .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
  }

  text(value: string, opts: { align?: 'left' | 'center' | 'right'; gapBefore?: number } = {}): void {
    if (opts.gapBefore) this.y -= opts.gapBefore;
    const size = this.textSize;
    const width = size * 0.5 * value.length;
    let x = MARGIN;
    if (opts.align === 'center') x = MARGIN + (CONTENT_WIDTH - width) / 2;
    if (opts.align === 'right') x = MARGIN + CONTENT_WIDTH - width;
    const font = this.bold ? 'F2' : 'F1';
    this.contentChunks.push(
      `BT /${font} ${size} Tf 1 0 0 1 ${f(x)} ${f(this.y)} Tm (${this.esc(value)}) Tj ET`,
    );
    this.y -= size * 1.35;
  }

  wrapped(value: string, size = 10): void {
    this.setFont(size);
    const maxChars = Math.floor(CONTENT_WIDTH / (size * 0.5));
    const words = value.split(/\s+/);
    let line = '';
    for (const word of words) {
      if ((line + ' ' + word).trim().length > maxChars && line) {
        this.text(line.trim());
        line = word;
      } else {
        line = (line + ' ' + word).trim();
      }
    }
    if (line) this.text(line.trim());
  }

  rule(gapBefore = 6, gapAfter = 6, lineWidth = 0.7): void {
    this.y -= gapBefore;
    this.contentChunks.push(
      `${f(lineWidth)} w 0.35 0.35 0.35 RG ${f(MARGIN)} ${f(this.y)} m ${f(MARGIN + CONTENT_WIDTH)} ${f(this.y)} l S`,
    );
    this.y -= gapAfter;
  }

  /** Queue a QR image drawn at the current cursor position. */
  addQrImage(data: string, size = 110): void {
    this.y -= size + 10;
    this.pendingQr = { data, size };
  }

  /** Build the final PDF bytes. */
  build(): Buffer {
    this.objects = [];

    // Fixed object layout:
    //   1 catalog, 2 pages, 3 page, 4 F1, 5 F2, [6 image], 6/7 content
    this.pushObject('<< /Type /Catalog /Pages 2 0 R >>');
    this.pushObject('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    this.pushObject(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}]` +
        ` /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 0 0 R >>`,
    );
    this.pushObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
    this.pushObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

    let contentObjNum = 6;
    if (this.pendingQr) {
      // Insert the image XObject as object 6, content becomes 7.
      const png = Buffer.from(this.pendingQr.data, 'base64');
      const rgb = decodePngToRgb(png);
      const compressed = deflateSync(rgb.data);
      const imageMeta =
        `<< /Type /XObject /Subtype /Image /Width ${rgb.width} /Height ${rgb.height}` +
        ` /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${compressed.length} >>`;
      this.pushObject(imageMeta);
      contentObjNum = 7;
      const y = this.y + 10;
      this.contentChunks.unshift(
        `q ${this.pendingQr.size} 0 0 ${this.pendingQr.size} ${f(MARGIN)} ${f(y)} cm /Im0 Do Q`,
      );
      // Fix page /Contents reference now that the object number is known.
      const page = this.objects[2];
      this.objects[2] = page.replace('/Contents 0 0 R', `/Contents ${contentObjNum} 0 R`);
      // Add XObject resource to the page.
      this.objects[2] = this.objects[2].replace(
        '/Font << /F1 4 0 R /F2 5 0 R >>',
        '/Font << /F1 4 0 R /F2 5 0 R >> /XObject << /Im0 6 0 R >>',
      );
    } else {
      const page = this.objects[2];
      this.objects[2] = page.replace('/Contents 0 0 R', `/Contents ${contentObjNum} 0 R`);
    }

    const content = this.contentChunks.join('\n');
    this.pushObject(
      `<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`,
    );

    const chunks: string[] = ['%PDF-1.4'];
    const offsets: number[] = [];
    let offset = Buffer.byteLength(chunks[0], 'latin1') + 1;
    for (let i = 0; i < this.objects.length; i++) {
      offsets.push(offset);
      const obj = `${i + 1} 0 obj\n${this.objects[i]}\nendobj`;
      chunks.push(obj);
      offset += Buffer.byteLength(obj, 'latin1') + 1;
    }
    const xrefStart = offset;
    let xref = `xref\n0 ${this.objects.length + 1}\n0000000000 65535 f \n`;
    for (const off of offsets) {
      xref += `${String(off).padStart(10, '0')} 00000 n \n`;
    }
    chunks.push(xref);
    chunks.push(
      `trailer\n<< /Size ${this.objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`,
    );

    return Buffer.from(chunks.join('\n'), 'latin1');
  }
}

/** Format a number with 2 decimals for PDF coordinates. */
function f(n: number): string {
  return (Math.round(n * 100) / 100).toFixed(2);
}

function num(value: unknown): number {
  if (value == null) return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const n = Number(value.toString());
  return Number.isFinite(n) ? n : 0;
}

function str(value: unknown): string {
  return value == null ? '' : String(value);
}

function parseBuyerDetails(raw: string | null | undefined): BuyerDetailsJson | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as BuyerDetailsJson) : null;
  } catch {
    return null;
  }
}

// ── PNG decoding (for QR embedding) ────────────────────────────────────

interface RgbImage {
  width: number;
  height: number;
  data: Buffer;
}

/**
 * Decode a PNG to raw RGB scanlines. Handles colour types 0 (gray),
 * 2 (RGB), 3 (palette), 4 (gray+alpha) and 6 (RGBA) with bit depth
 * 8 — which covers every PNG the `qrcode` package emits.
 */
export function decodePngToRgb(png: Buffer): RgbImage {
  if (png.length < 8 || png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
    throw new Error('Not a PNG image');
  }
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idatChunks: Buffer[] = [];
  let palette: Buffer | null = null;

  let offset = 8;
  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.subarray(offset + 4, offset + 8).toString('ascii');
    const data = png.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === 'IDAT') {
      idatChunks.push(Buffer.from(data));
    } else if (type === 'PLTE') {
      palette = Buffer.from(data);
    }
    offset += 12 + length;
  }

  if (interlace !== 0) throw new Error('Interlaced PNG not supported');
  if (bitDepth !== 8) throw new Error(`PNG bit depth ${bitDepth} not supported`);

  const bytesPerPixel =
    colorType === 0 ? 1 : colorType === 2 ? 3 : colorType === 3 ? 1 : colorType === 4 ? 2 : 4;

  const raw = inflateSync(Buffer.concat(idatChunks));
  const stride = width * bytesPerPixel;
  const out = Buffer.alloc(width * height * 3);

  let prev = Buffer.alloc(stride);
  let pos = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[pos++];
    const line = Buffer.alloc(stride);
    for (let x = 0; x < stride; x++) {
      const cur = raw[pos + x];
      const left = x >= bytesPerPixel ? line[x - bytesPerPixel] : 0;
      const up = prev[x];
      const upLeft = x >= bytesPerPixel ? prev[x - bytesPerPixel] : 0;
      let value: number;
      switch (filter) {
        case 0: value = cur; break;
        case 1: value = (cur + left) & 0xff; break;
        case 2: value = (cur + up) & 0xff; break;
        case 3: value = (cur + Math.floor((left + up) / 2)) & 0xff; break;
        case 4: {
          const p = left + up - upLeft;
          const pa = Math.abs(p - left);
          const pb = Math.abs(p - up);
          const pc = Math.abs(p - upLeft);
          const predictor = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
          value = (cur + predictor) & 0xff;
          break;
        }
        default: throw new Error(`Unknown PNG filter ${filter}`);
      }
      line[x] = value;
    }
    prev = line;

    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 3;
      if (colorType === 0) {
        const g = line[x];
        out[o] = out[o + 1] = out[o + 2] = g;
      } else if (colorType === 2) {
        out[o] = line[x * 3];
        out[o + 1] = line[x * 3 + 1];
        out[o + 2] = line[x * 3 + 2];
      } else if (colorType === 3) {
        const idx = line[x];
        out[o] = palette ? palette[idx * 3] : 0;
        out[o + 1] = palette ? palette[idx * 3 + 1] : 0;
        out[o + 2] = palette ? palette[idx * 3 + 2] : 0;
      } else if (colorType === 4) {
        const g = line[x * 2];
        out[o] = out[o + 1] = out[o + 2] = g;
      } else {
        // RGBA composited over white
        const r = line[x * 4];
        const g = line[x * 4 + 1];
        const b = line[x * 4 + 2];
        const a = line[x * 4 + 3] / 255;
        out[o] = Math.round(r * a + 255 * (1 - a));
        out[o + 1] = Math.round(g * a + 255 * (1 - a));
        out[o + 2] = Math.round(b * a + 255 * (1 - a));
      }
    }
  }

  return { width, height, data: out };
}

// ── Document builders ─────────────────────────────────────────────────────

@Injectable()
export class PdfGenerationService {
  constructor(private readonly config: ConfigService) {}

  /**
   * Render a MoR tax invoice (FR-DOC-1): seller/buyer fiscal details,
   * line items, totals, IRN and the signed QR code.
   */
  async generateTaxInvoicePdf(
    invoice: PdfInvoiceLike,
    registration: PdfRegistrationLike,
  ): Promise<Buffer> {
    const qr = await this.qrFor(registration.signedQr);
    const pdf = new PdfWriter();
    const seller = this.sellerBlock(invoice);
    const buyer = this.buyerBlock(invoice);

    pdf.setFont(18, true);
    pdf.text(str(invoice.company?.name || 'TAX INVOICE'), { align: 'center' });
    pdf.setFont(14, true);
    pdf.text('TAX INVOICE', { align: 'center' });
    pdf.setFont(9);
    pdf.text(`Invoice No: ${str(invoice.invoiceNumber)}    Date: ${this.dateOf(invoice.date)}`, { align: 'center' });
    pdf.rule(8, 8);

    pdf.setFont(11, true);
    pdf.text('SELLER');
    pdf.setFont(9);
    for (const line of seller) pdf.text(line);
    pdf.rule(4, 4);

    pdf.setFont(11, true);
    pdf.text('BUYER');
    pdf.setFont(9);
    for (const line of buyer) pdf.text(line);
    pdf.rule(4, 6);

    // Line items table
    pdf.setFont(9, true);
    pdf.text('ITEMS');
    pdf.setFont(8);
    const items = invoice.invoiceItem ?? [];
    if (items.length === 0) {
      pdf.text('(no line items)');
    }
    items.forEach((item, idx) => {
      const qty = num(item.quantity) || 1;
      const price = num(item.salePrice);
      const lineTotal = qty * price;
      pdf.text(
        `${idx + 1}. ${str(item.description).slice(0, 60)}  x${qty} @ ${this.money(price)} = ${this.money(lineTotal)}`,
      );
    });

    pdf.rule(6, 6);
    pdf.setFont(10);
    pdf.text(`Subtotal:        ${this.money(num(invoice.subtotal))} ${str(invoice.currencyCode || 'ETB')}`, { align: 'right' });
    if (num(invoice.discountAmount) > 0) {
      pdf.text(`Discount:        ${this.money(num(invoice.discountAmount))}`, { align: 'right' });
    }
    pdf.text(`VAT (${num(invoice.vatRate) || 15}%):        ${this.money(num(invoice.vatAmount))}`, { align: 'right' });
    if (num(invoice.exciseAmount) > 0) {
      pdf.text(`Excise:          ${this.money(num(invoice.exciseAmount))}`, { align: 'right' });
    }
    if (num(invoice.whtAmount) > 0) {
      pdf.text(`Withholding:     ${this.money(num(invoice.whtAmount))}`, { align: 'right' });
    }
    if (num(invoice.drrfAmount) > 0) {
      pdf.text(`DRRF:            ${this.money(num(invoice.drrfAmount))}`, { align: 'right' });
    }
    pdf.setFont(12, true);
    pdf.text(`TOTAL:           ${this.money(num(invoice.totalAmount))} ${str(invoice.currencyCode || 'ETB')}`, { align: 'right' });
    pdf.rule(8, 8);

    // Fiscal block: IRN + QR
    pdf.setFont(10, true);
    pdf.text('FISCAL DOCUMENT — MoR E-INVOICING');
    pdf.setFont(9);
    pdf.text(`IRN (Invoice Reference Number): ${str(registration.irn)}`);
    pdf.text(`Document Number: ${str(registration.documentNumber)}`);
    pdf.text(`Status: ${str(registration.status)}`);
    if (registration.ackDate) {
      pdf.text(`Acknowledgement Date: ${this.dateOf(registration.ackDate)}`);
    }
    if (registration.signedInvoice) {
      pdf.wrapped(`Signed invoice digest: ${str(registration.signedInvoice).slice(0, 96)}`, 7);
    }
    pdf.addQrImage(qr.toString('base64'), 110);
    pdf.setFont(8);
    pdf.text('Verify this invoice on the MoR e-invoicing platform using the IRN above.', { gapBefore: 118 });

    return pdf.build();
  }

  /**
   * Render a sales receipt PDF (FR-DOC-1): RRN, collected amount,
   * payment reference and QR code.
   */
  async generateSalesReceiptPdf(
    receipt: PdfReceiptLike,
    invoice: PdfInvoiceLike,
  ): Promise<Buffer> {
    const qr = await this.qrFor(receipt.receiptIrn);
    const pdf = new PdfWriter();
    const seller = this.sellerBlock(invoice);

    pdf.setFont(18, true);
    pdf.text(str(invoice.company?.name || 'SALES RECEIPT'), { align: 'center' });
    pdf.setFont(14, true);
    pdf.text('SALES RECEIPT', { align: 'center' });
    pdf.setFont(9);
    pdf.text(`Receipt No: ${str(receipt.receiptNumber)}    Date: ${this.dateOf(receipt.registeredAt)}`, { align: 'center' });
    pdf.rule(8, 8);

    pdf.setFont(11, true);
    pdf.text('ISSUED BY');
    pdf.setFont(9);
    for (const line of seller) pdf.text(line);
    pdf.rule(4, 4);

    pdf.setFont(11, true);
    pdf.text('PAYMENT FOR INVOICE');
    pdf.setFont(9);
    pdf.text(`Invoice No: ${str(invoice.invoiceNumber)}`);
    pdf.text(`Customer: ${str(invoice.customerName)}`);
    pdf.rule(4, 6);

    pdf.setFont(12, true);
    pdf.text(`COLLECTED AMOUNT: ${this.money(num(receipt.collectedAmount))} ${str(invoice.currencyCode || 'ETB')}`, { align: 'right' });
    pdf.rule(8, 8);

    pdf.setFont(10, true);
    pdf.text('FISCAL RECEIPT — MoR E-INVOICING');
    pdf.setFont(9);
    pdf.text(`RRN (Receipt Reference Number): ${str(receipt.receiptIrn)}`);
    pdf.text(`Receipt Type: SALES`);
    pdf.text(`Status: ${str(receipt.status)}`);
    pdf.addQrImage(qr.toString('base64'), 110);
    pdf.setFont(8);
    pdf.text('Verify this receipt on the MoR e-invoicing platform using the RRN above.', { gapBefore: 118 });

    return pdf.build();
  }

  /**
   * Render a withholding-tax receipt PDF (FR-DOC-1): withheld amount,
   * rate, base and RRN.
   */
  async generateWithholdingReceiptPdf(
    receipt: PdfReceiptLike,
    invoice: PdfInvoiceLike,
  ): Promise<Buffer> {
    const qr = await this.qrFor(receipt.receiptIrn);
    const pdf = new PdfWriter();
    const seller = this.sellerBlock(invoice);

    pdf.setFont(18, true);
    pdf.text(str(invoice.company?.name || 'WITHHOLDING RECEIPT'), { align: 'center' });
    pdf.setFont(14, true);
    pdf.text('WITHHOLDING TAX RECEIPT', { align: 'center' });
    pdf.setFont(9);
    pdf.text(`Receipt No: ${str(receipt.receiptNumber)}    Date: ${this.dateOf(receipt.registeredAt)}`, { align: 'center' });
    pdf.rule(8, 8);

    pdf.setFont(11, true);
    pdf.text('WITHHOLDING AGENT');
    pdf.setFont(9);
    for (const line of seller) pdf.text(line);
    pdf.rule(4, 4);

    pdf.setFont(11, true);
    pdf.text('WITHHELD FROM INVOICE');
    pdf.setFont(9);
    pdf.text(`Invoice No: ${str(invoice.invoiceNumber)}`);
    pdf.text(`Customer (payee): ${str(invoice.customerName)}`);
    pdf.text(`Customer TIN: ${str(invoice.customerTin || invoice.customer?.tin)}`);
    pdf.rule(4, 6);

    pdf.setFont(12, true);
    pdf.text(`WITHHELD AMOUNT: ${this.money(num(receipt.collectedAmount))} ${str(invoice.currencyCode || 'ETB')}`, { align: 'right' });
    pdf.setFont(9);
    pdf.text(`Invoice gross value: ${this.money(num(invoice.totalAmount))}`);
    pdf.text(`Withholding (WHT) charged on invoice: ${this.money(num(invoice.whtAmount))}`);
    pdf.rule(8, 8);

    pdf.setFont(10, true);
    pdf.text('FISCAL RECEIPT — MoR E-INVOICING');
    pdf.setFont(9);
    pdf.text(`RRN (Receipt Reference Number): ${str(receipt.receiptIrn)}`);
    pdf.text(`Receipt Type: WITHHOLDING`);
    pdf.text(`Status: ${str(receipt.status)}`);
    pdf.addQrImage(qr.toString('base64'), 110);
    pdf.setFont(8);
    pdf.text('Verify this withholding receipt on the MoR e-invoicing platform using the RRN above.', { gapBefore: 118 });

    return pdf.build();
  }

  /** Generate a QR PNG buffer from the MoR signed QR payload. */
  private async qrFor(payload: string | null | undefined): Promise<Buffer> {
    const value = payload ? String(payload) : 'https://mor.gov.et';
    try {
      return await toBuffer(value, { width: 220, margin: 1, errorCorrectionLevel: 'M' });
    } catch {
      // Fall back to a QR of a constant so the document always carries
      // a verifiable marker.
      return await toBuffer('https://mor.gov.et', { width: 220, margin: 1 });
    }
  }

  private dateOf(value: Date | string | null | undefined): string {
    if (!value) return '';
    const d = value instanceof Date ? value : new Date(value);
    return Number.isNaN(d.getTime()) ? String(value) : d.toISOString().slice(0, 10);
  }

  private money(value: number): string {
    return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  private sellerBlock(invoice: PdfInvoiceLike): string[] {
    const company = invoice.company ?? {};
    const lines = [
      `Name: ${str(company.name)}`,
      `TIN: ${str(company.tin)}`,
      `VAT No: ${str(company.vatNumber)}`,
    ];
    if (company.location) lines.push(`Address: ${str(company.location)}`);
    if (company.phone) lines.push(`Phone: ${str(company.phone)}`);
    if (company.email) lines.push(`Email: ${str(company.email)}`);
    return lines;
  }

  private buyerBlock(invoice: PdfInvoiceLike): string[] {
    const details = parseBuyerDetails(invoice.buyerDetails);
    const customer = invoice.customer ?? {};
    const name = details?.legalName ?? details?.name ?? str(customer.name ?? invoice.customerName);
    const lines = [
      `Name: ${name}`,
      `TIN: ${str(details?.tin ?? customer.tin ?? invoice.customerTin)}`,
      `VAT No: ${str(details?.vatNumber ?? customer.vatNumber)}`,
    ];
    const addressParts = [
      details?.city,
      details?.subCity,
      details?.wereda,
      details?.kebele,
      details?.zone,
      details?.region,
      details?.country,
    ].filter(Boolean) as string[];
    if (addressParts.length > 0) lines.push(`Address: ${addressParts.join(', ')}`);
    else if (invoice.customerAddress) lines.push(`Address: ${str(invoice.customerAddress)}`);
    const phone = details?.phone ?? customer.phone ?? invoice.customerPhone;
    if (phone) lines.push(`Phone: ${str(phone)}`);
    const email = details?.email ?? customer.email ?? invoice.customerEmail;
    if (email) lines.push(`Email: ${str(email)}`);
    return lines;
  }
}
