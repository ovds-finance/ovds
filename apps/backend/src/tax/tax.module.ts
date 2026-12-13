import { Module } from '@nestjs/common';
import { CqrsModule } from '@ovds/core';
import { PrismaClient } from '@ovds/database';
import { VatService, PrismaVatRepository, VAT_REPOSITORY , SubmitVatDeclarationHandler , GetVatSummaryHandler } from '@ovds/domains-vat';
import type { VatRepository } from '@ovds/domains-vat';

import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../common/prisma.module';
import { PrismaService } from '../common/prisma.service';

import { DrrfController } from './drrf.controller';
import { TaxController } from './tax.controller';
import { TaxPenaltyController } from './tax-penalty.controller';
import { TaxService } from './tax.service';
import { VatController } from './vat.controller';

@Module({
  imports: [PrismaModule, AuditLogModule, AuthModule, CqrsModule.forRoot()],
  controllers: [TaxController, TaxPenaltyController, DrrfController, VatController],
  providers: [
    TaxService,
    PrismaService,
    { provide: PrismaClient, useExisting: PrismaService },
    SubmitVatDeclarationHandler,
    GetVatSummaryHandler,
    {
      provide: VAT_REPOSITORY,
      useExisting: PrismaVatRepository,
    },
    PrismaVatRepository,
    {
      provide: VatService,
      useFactory: (repo: VatRepository) => new VatService(repo),
      inject: [VAT_REPOSITORY],
    },
  ],
  exports: [TaxService, VatService],
})
export class TaxModule {}
