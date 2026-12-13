import { Body, Controller, Get, Param, Patch, Post, Res, UseInterceptors } from '@nestjs/common';
import type { Response } from 'express';

import { RequireApprovalLimit } from '../common/approval-limit.guard';
import { CompanyRole, RequireRoles } from '../common/rbac';
import { requireTenantContext } from '../common/tenant-context';
import { TenantInterceptor } from '../common/tenant.interceptor';
import { Scope } from '../events/domain-events';
import { ReversalService, ReversalTxPort } from '../ledger/reversal.service';
import { PrismaService } from '../prisma/prisma.service';

import { BillPostingService } from './bill-posting.service';
import { DocumentPostingService } from './document-posting.service';
import { DocumentTxPort } from './document.types';
import { RecordPaymentDtoSchema, SendDocumentEmailDtoSchema, VoidDocumentDtoSchema } from './dto/document.contracts';
import { DocumentEmailService } from './email.service';
import { InvoicePdfService, PdfPort } from './pdf.service';

// Thin controllers: validate with shared Zod contracts, take tenant scope ONLY
// from the gateway-propagated context, run the domain mutation + journal +
// outbox inside one transaction, and map results to response DTOs (never raw
// Prisma entities — SKILL.md §7.2).
@Controller('documents')
@UseInterceptors(TenantInterceptor)
export class DocumentsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly invoicePosting: DocumentPostingService,
    private readonly billPosting: BillPostingService,
    private readonly reversal: ReversalService,
    private readonly pdf: InvoicePdfService,
    private readonly email: DocumentEmailService,
  ) {}

  private scope(): Scope {
    const ctx = requireTenantContext();
    return { tenantId: ctx.tenantId, organizationUnitId: ctx.organizationUnitId };
  }

  @Get(':id/pdf')
  @RequireRoles(CompanyRole.OWNER, CompanyRole.ACCOUNTANT, CompanyRole.BOOKKEEPER, CompanyRole.VIEWER)
  async downloadPdf(@Param('id') id: string, @Res() res: Response) {
    const buffer = await this.pdf.generateDocumentBuffer(
      this.prisma.tenantClient as unknown as PdfPort,
      this.scope(),
      id,
    );
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="document-${id}.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Post(':id/email')
  @RequireRoles(CompanyRole.OWNER, CompanyRole.ACCOUNTANT, CompanyRole.BOOKKEEPER)
  async emailDocument(@Param('id') id: string, @Body() body: unknown) {
    const dto = SendDocumentEmailDtoSchema.parse(body ?? {});
    return this.email.sendDocumentEmail(
      this.prisma.tenantClient as unknown as PdfPort,
      this.scope(),
      id,
      dto.to,
    );
  }

  @Post(':id/send')
  @RequireRoles(CompanyRole.OWNER, CompanyRole.ACCOUNTANT)
  async sendInvoice(@Param('id') id: string) {
    const scope = this.scope();
    const row = await this.prisma.runInTransaction((tx) =>
      this.invoicePosting.markInvoiceSent(tx as unknown as DocumentTxPort, scope, id),
    );
    return toDocumentResponse(row);
  }

  @Post(':id/receive')
  @RequireRoles(CompanyRole.OWNER, CompanyRole.ACCOUNTANT)
  async receiveBill(@Param('id') id: string) {
    const scope = this.scope();
    const row = await this.prisma.runInTransaction((tx) =>
      this.billPosting.markBillReceived(tx as unknown as DocumentTxPort, scope, id),
    );
    return toDocumentResponse(row);
  }

  @Post(':id/payments/receive')
  @RequireRoles(CompanyRole.OWNER, CompanyRole.ACCOUNTANT, CompanyRole.BOOKKEEPER)
  @RequireApprovalLimit('amount')
  async receivePayment(@Param('id') id: string, @Body() body: unknown) {
    const dto = RecordPaymentDtoSchema.parse(body);
    const scope = this.scope();
    const row = await this.prisma.runInTransaction((tx) =>
      this.invoicePosting.recordInvoicePayment(tx as unknown as DocumentTxPort, scope, id, {
        bankAccountId: dto.bankAccountId,
        amount: dto.amount,
        paidAt: new Date(dto.paidAt),
        reference: dto.reference,
      }),
    );
    return toDocumentResponse(row);
  }

  @Post(':id/payments/pay')
  @RequireRoles(CompanyRole.OWNER, CompanyRole.ACCOUNTANT, CompanyRole.BOOKKEEPER)
  @RequireApprovalLimit('amount')
  async payBill(@Param('id') id: string, @Body() body: unknown) {
    const dto = RecordPaymentDtoSchema.parse(body);
    const scope = this.scope();
    const row = await this.prisma.runInTransaction((tx) =>
      this.billPosting.recordBillPayment(tx as unknown as DocumentTxPort, scope, id, {
        bankAccountId: dto.bankAccountId,
        amount: dto.amount,
        paidAt: new Date(dto.paidAt),
        reference: dto.reference,
      }),
    );
    return toDocumentResponse(row);
  }

  @Patch(':id/void')
  @RequireRoles(CompanyRole.OWNER, CompanyRole.ACCOUNTANT)
  async voidInvoice(@Param('id') id: string, @Body() body: unknown) {
    const dto = VoidDocumentDtoSchema.parse(body ?? {});
    const scope = this.scope();
    const row = await this.prisma.runInTransaction((tx) =>
      this.reversal.cancelInvoice(tx as unknown as ReversalTxPort, scope, id, dto.reason),
    );
    return toDocumentResponse(row);
  }
}

export interface DocumentResponse {
  id: string | null;
  status: string | null;
  amountPaid: string | null;
}

function toDocumentResponse(row: unknown): DocumentResponse {
  const r = (row ?? {}) as Record<string, unknown>;
  return {
    id: typeof r.id === 'string' ? r.id : null,
    status: typeof r.status === 'string' ? r.status : null,
    amountPaid: r.amountPaid === undefined || r.amountPaid === null ? null : String(r.amountPaid),
  };
}
