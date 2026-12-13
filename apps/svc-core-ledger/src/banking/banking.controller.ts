import { Body, Controller, Get, Param, Post, UseInterceptors } from '@nestjs/common';

import { CompanyRole, RequireRoles } from '../common/rbac';
import { requireTenantContext } from '../common/tenant-context';
import { TenantInterceptor } from '../common/tenant.interceptor';
import { CreateTransferDtoSchema } from '../documents/dto/document.contracts';
import { Scope } from '../events/domain-events';
import { PrismaService } from '../prisma/prisma.service';

import { BankingService, BankingTxPort } from './banking.service';

@Controller('banking')
@UseInterceptors(TenantInterceptor)
export class BankingController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly banking: BankingService,
  ) {}

  private scope(): Scope {
    const ctx = requireTenantContext();
    return { tenantId: ctx.tenantId, organizationUnitId: ctx.organizationUnitId };
  }

  @Post('transfers')
  @RequireRoles(CompanyRole.OWNER, CompanyRole.ACCOUNTANT, CompanyRole.BOOKKEEPER)
  async createTransfer(@Body() body: unknown) {
    const dto = CreateTransferDtoSchema.parse(body);
    const scope = this.scope();
    const entry = await this.prisma.runInTransaction((tx) =>
      this.banking.createTransfer(tx as unknown as BankingTxPort, scope, {
        fromBankAccountId: dto.fromBankAccountId,
        toBankAccountId: dto.toBankAccountId,
        amount: dto.amount,
        exchangeRate: dto.exchangeRate,
        destinationAmount: dto.destinationAmount,
        destinationExchangeRate: dto.destinationExchangeRate,
        transferredAt: new Date(dto.transferredAt),
        reference: dto.reference,
        description: dto.description,
      }),
    );
    return { journalEntryId: entry.id };
  }

  @Get('bank-accounts/:id/balance')
  @RequireRoles(CompanyRole.OWNER, CompanyRole.ACCOUNTANT, CompanyRole.BOOKKEEPER, CompanyRole.VIEWER)
  getBalance(@Param('id') id: string) {
    return this.banking.getBankAccountBalance(
      this.prisma.tenantClient as unknown as BankingTxPort,
      this.scope(),
      id,
    );
  }
}
