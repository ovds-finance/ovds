/**
 * EimsPublicController — unauthenticated endpoints for customer document downloads.
 *
 * Implements FR-NOT-3: tokenized download links allowing customers to download
 * fiscal documents (invoices, receipts) without an OVDS login.
 *
 * Security (NFR-4):
 * - Every endpoint requires a possession-based token (EimsDocumentToken)
 * - Tokens are single-use, time-limited (default 7 days)
 * - Token validation consumes the token (marks downloadedAt)
 * - Rate limiting via IP + token correlation
 */
import {
  Controller,
  Get,
  Param,
  Query,
  Res,
  HttpCode,
  HttpStatus,
  Logger,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { Response } from 'express';

import { PrismaService } from '../../common/prisma.service';
import { EimsService } from '../eims.service';

import { DocumentTokenService } from './document-token.service';

@ApiTags('eims-public')
@Controller('eims/public')
export class EimsPublicController {
  private readonly logger = new Logger(EimsPublicController.name);

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly tokenService: DocumentTokenService,
    private readonly eimsService: EimsService,
  ) {}

  /**
   * GET /eims/public/download/:token
   * Download a fiscal document (invoice PDF, sales receipt PDF, withholding receipt PDF)
   * using a one-time token sent via SMS/email.
   *
   * Flow:
   * 1. Validate token (check exists, not expired, not used)
   * 2. Load the document (EimsRegistration or EimsReceipt)
   * 3. Generate PDF on-the-fly
   * 4. Stream PDF to client with Content-Disposition attachment
   * 5. Mark token as consumed
   */
  @Get('invoice/download/:invoiceId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Download invoice PDF via tokenized link (design-specified route)' })
  @ApiParam({ name: 'invoiceId', description: 'OVDS invoice ID' })
  @ApiParam({ name: 'token', description: 'Secure download token from SMS/email notification' })
  @ApiResponse({ status: 200, description: 'PDF document streamed', content: { 'application/pdf': {} } })
  @ApiResponse({ status: 404, description: 'Invalid or expired token' })
  @ApiResponse({ status: 403, description: 'Token already used or expired' })
  async downloadInvoice(
    @Param('invoiceId') invoiceId: string,
    @Query('token') token: string,
    @Res() res: Response,
  ): Promise<void> {
    if (!token) throw new NotFoundException('token query parameter is required');
    const validation = await this.tokenService.validateAndConsumeToken(token, true);
    if (validation.documentType !== 'REGISTRATION') {
      throw new ForbiddenException('Token is not valid for invoice download');
    }
    const pdfBuffer = await this.generateInvoicePdf(validation.companyId, validation.documentId);
    this.streamPdf(res, pdfBuffer, `invoice-${invoiceId}.pdf`);
  }

  @Get('receipt/download/:invoiceId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Download receipt PDF via tokenized link (design-specified route)' })
  @ApiParam({ name: 'invoiceId', description: 'OVDS invoice ID' })
  @ApiParam({ name: 'token', description: 'Secure download token from SMS/email notification' })
  @ApiResponse({ status: 200, description: 'PDF document streamed', content: { 'application/pdf': {} } })
  @ApiResponse({ status: 404, description: 'Invalid or expired token' })
  @ApiResponse({ status: 403, description: 'Token already used or expired' })
  async downloadReceipt(
    @Param('invoiceId') invoiceId: string,
    @Query('token') token: string,
    @Res() res: Response,
  ): Promise<void> {
    if (!token) throw new NotFoundException('token query parameter is required');
    const validation = await this.tokenService.validateAndConsumeToken(token, true);
    if (validation.documentType !== 'RECEIPT_SALES' && validation.documentType !== 'RECEIPT_WITHHOLDING') {
      throw new ForbiddenException('Token is not valid for receipt download');
    }
    const pdfBuffer =
      validation.documentType === 'RECEIPT_WITHHOLDING'
        ? await this.generateWithholdingReceiptPdf(validation.companyId, validation.documentId)
        : await this.generateSalesReceiptPdf(validation.companyId, validation.documentId);
    this.streamPdf(res, pdfBuffer, `receipt-${invoiceId}.pdf`);
  }

  @Get('download/:token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Download fiscal document via tokenized link (no auth required)' })
  @ApiParam({ name: 'token', description: 'Secure download token from SMS/email notification' })
  @ApiResponse({ status: 200, description: 'PDF document streamed', content: { 'application/pdf': {} } })
  @ApiResponse({ status: 404, description: 'Invalid or expired token' })
  @ApiResponse({ status: 403, description: 'Token already used or expired' })
  async downloadDocument(@Param('token') token: string, @Res() res: Response): Promise<void> {
    // 1. Validate and consume token
    let validation;
    try {
      validation = await this.tokenService.validateAndConsumeToken(token, true);
    } catch (err) {
      if (err instanceof NotFoundException || err instanceof ForbiddenException) {
        throw err;
      }
      this.logger.error(`Token validation error: ${String(err)}`);
      throw new NotFoundException('Invalid or expired download link');
    }

    // 2. Load the document based on type
    let pdfBuffer: Buffer;
    let filename: string;
    const contentType = 'application/pdf';

    try {
      switch (validation.documentType) {
        case 'REGISTRATION':
          pdfBuffer = await this.generateInvoicePdf(validation.companyId, validation.documentId);
          filename = `invoice-${validation.documentId.slice(0, 8)}.pdf`;
          break;
        case 'RECEIPT_SALES':
          pdfBuffer = await this.generateSalesReceiptPdf(validation.companyId, validation.documentId);
          filename = `sales-receipt-${validation.documentId.slice(0, 8)}.pdf`;
          break;
        case 'RECEIPT_WITHHOLDING':
          pdfBuffer = await this.generateWithholdingReceiptPdf(validation.companyId, validation.documentId);
          filename = `withholding-receipt-${validation.documentId.slice(0, 8)}.pdf`;
          break;
        default:
          throw new NotFoundException(`Unknown document type: ${validation.documentType}`);
      }
    } catch (err) {
      this.logger.error(`PDF generation failed for ${validation.documentType} ${validation.documentId}: ${String(err)}`);
      throw new NotFoundException('Unable to generate document');
    }

    // 3. Stream PDF
    res.set({
      'Content-Type': contentType,
      'Content-Length': pdfBuffer.length,
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'private, no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
    });

    res.send(pdfBuffer);
    this.logger.log(`Document downloaded: ${validation.documentType} ${validation.documentId} via token`);
  }

  private streamPdf(res: Response, pdfBuffer: Buffer, filename: string): void {
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Length': pdfBuffer.length,
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'private, no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
    });
    res.send(pdfBuffer);
  }

  /**
   * Generate tax invoice PDF from EimsRegistration.
   * Uses the same template as the backend PDF service but generates on-demand.
   */
  private async generateInvoicePdf(companyId: string, registrationId: string): Promise<Buffer> {
    const registration = await this.prisma.eimsRegistration.findFirst({
      where: { id: registrationId, companyId },
      include: { sourceSystem: true },
    });

    if (!registration) {
      throw new NotFoundException('Registration not found');
    }

    // Load the original invoice for full details
    const invoice = await this.prisma.invoice.findFirst({
      where: { id: registration.invoiceId ?? '', companyId },
      include: { invoiceItem: true, company: true, customer: true },
    });

    if (!invoice) {
      throw new NotFoundException('Source invoice not found');
    }

    // Dynamic import to avoid circular dependency
    const { PdfGenerationService } = await import('../../pdf/pdf-generation.service');
    const pdfService = new PdfGenerationService(this.config);
    return pdfService.generateTaxInvoicePdf(invoice, registration);
  }

  private async generateSalesReceiptPdf(companyId: string, receiptId: string): Promise<Buffer> {
    const receipt = await this.prisma.eimsReceipt.findFirst({
      where: { id: receiptId, companyId },
    });

    if (!receipt) {
      throw new NotFoundException('Sales receipt not found');
    }

    const invoice = await this.prisma.invoice.findFirst({
      where: { id: receipt.invoiceId ?? '', companyId },
      include: { company: true, customer: true },
    });

    if (!invoice) {
      throw new NotFoundException('Source invoice not found');
    }

    const { PdfGenerationService } = await import('../../pdf/pdf-generation.service');
    const pdfService = new PdfGenerationService(this.config);
    return pdfService.generateSalesReceiptPdf(receipt, invoice);
  }

  private async generateWithholdingReceiptPdf(companyId: string, receiptId: string): Promise<Buffer> {
    const receipt = await this.prisma.eimsReceipt.findFirst({
      where: { id: receiptId, companyId, receiptType: 'WITHHOLDING' },
    });

    if (!receipt) {
      throw new NotFoundException('Withholding receipt not found');
    }

    const invoice = await this.prisma.invoice.findFirst({
      where: { id: receipt.invoiceId ?? '', companyId },
      include: { company: true, customer: true },
    });

    if (!invoice) {
      throw new NotFoundException('Source invoice not found');
    }

    const { PdfGenerationService } = await import('../../pdf/pdf-generation.service');
    const pdfService = new PdfGenerationService(this.config);
    return pdfService.generateWithholdingReceiptPdf(receipt, invoice);
  }
}