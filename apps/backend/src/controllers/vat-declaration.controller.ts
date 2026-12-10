import { randomUUID } from 'crypto';

import { Controller, Post, Body, UseGuards, Req, HttpCode, HttpStatus } from '@nestjs/common';
import { AccountingService } from '@ovds/accounting';
import { JwtAuthGuard, RolesGuard, Roles } from '@ovds/shared-domains-infra';

interface DeclInboundDto {
  invoiceRef: string;
  netAmountCents: string;
  vatRatePercent: string;
}

@Controller('v1/declarations')
@UseGuards(JwtAuthGuard, RolesGuard)
export class VatDeclarationController {
  constructor(private accountingService: AccountingService) {}

  @Post('record')
  @Roles('TAXPAYER', 'THIRD_PARTY')
  @HttpCode(HttpStatus.ACCEPTED)
  async recordTaxpayerEntry(@Body() dto: DeclInboundDto, @Req() req: any) {
    const tenantId = req.user.tenantId;
    return this.accountingService.recordVatTransaction({
      tenantId,
      netAmountCents: BigInt(dto.netAmountCents),
      vatRatePercent: dto.vatRatePercent,
    }, dto.invoiceRef);
  }

  @Post('audit/initiate')
  @Roles('MOR')
  @HttpCode(HttpStatus.OK)
  async initiateRegulatoryInvestigation(@Body() _dto: { targetTenantId: string }) {
    return {
      status: 'AUDIT_LOCK_PROVENANCE_ENGAGED',
      timestamp: new Date().toISOString(),
      correlationId: randomUUID()
    };
  }
}