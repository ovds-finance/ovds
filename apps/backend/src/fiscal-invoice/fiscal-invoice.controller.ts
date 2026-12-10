import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

import {
  GenerateInvoiceRequestDto,
  GenerateInvoiceResponseDto,
  InvoiceVerificationDto,
  InvoiceVerificationResponseDto,
} from './dto/fiscal-invoice.dto';
import { FiscalInvoiceService } from './fiscal-invoice.service';

/**
 * Roles permitted to render a fiscal invoice.
 *
 * A fiscal invoice exposes seller identity, buyer identity, every line item and
 * the payable total, so rendering is a tenant-scoped read. The public
 * `/verify` routes below are the deliberately unauthenticated surface: they
 * return only the verification verdict and headline totals needed by a QR scan,
 * and they require the invoice verification code.
 */
const FISCAL_INVOICE_ROLES = [
  'SPURADMIN',
  'SUPERADMIN',
  'ADMIN',
  'FINANCE',
  'ACCOUNTING',
  'SALES',
  'TAXPAYER',
];

@ApiTags('Fiscal Invoice')
@Controller('fiscal-invoices')
export class FiscalInvoiceController {
  constructor(private readonly fiscalInvoiceService: FiscalInvoiceService) {}

  @Post('generate')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...FISCAL_INVOICE_ROLES)
  @ApiOperation({ summary: 'Generate a fiscal invoice PDF for an existing invoice' })
  @ApiResponse({ status: HttpStatus.OK, type: GenerateInvoiceResponseDto })
  async generate(@Body() request: GenerateInvoiceRequestDto): Promise<GenerateInvoiceResponseDto> {
    return this.fiscalInvoiceService.generate(request);
  }

  @Get(':id/pdf')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(...FISCAL_INVOICE_ROLES)
  @ApiOperation({ summary: 'Download a generated fiscal invoice PDF' })
  @ApiResponse({ status: HttpStatus.OK, description: 'application/pdf binary' })
  async downloadPdf(@Param('id') id: string, @Res() response: Response): Promise<void> {
    const result = await this.fiscalInvoiceService.render(id);
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader('Content-Disposition', `attachment; filename="${result.invoiceNumber}.pdf"`);
    response.setHeader('Cache-Control', 'private, no-store');
    response.status(HttpStatus.OK).send(result.pdf);
  }

  // ─── Public QR verification surface ─────────────────────────────────────────
  // Intentionally unauthenticated: this is the taxpayer-facing "is this invoice
  // genuine?" link. It exposes a verification verdict only, and the invoice must
  // still be matched by its verification code.

  @Post('verify')
  @ApiOperation({ summary: 'Verify a fiscal invoice using its invoice number and verification code' })
  @ApiResponse({ status: HttpStatus.OK, type: InvoiceVerificationResponseDto })
  async verify(@Body() request: InvoiceVerificationDto): Promise<InvoiceVerificationResponseDto> {
    return this.fiscalInvoiceService.verify(request);
  }

  @Get('verify')
  @ApiOperation({ summary: 'Verify a fiscal invoice from a QR verification link' })
  @ApiQuery({ name: 'invoiceNumber', required: true })
  @ApiQuery({ name: 'verificationCode', required: true })
  @ApiResponse({ status: HttpStatus.OK, type: InvoiceVerificationResponseDto })
  async verifyFromQuery(
    @Query('invoiceNumber') invoiceNumber: string,
    @Query('verificationCode') verificationCode: string,
  ): Promise<InvoiceVerificationResponseDto> {
    return this.fiscalInvoiceService.verify({ invoiceNumber, verificationCode });
  }
}
