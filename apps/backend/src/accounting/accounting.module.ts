import { Module } from '@nestjs/common';
import { AccountingDeclarationService } from '@ovds/domains-accounting';

import { AuditLogModule } from '../audit-log/audit-log.module';
import { PrismaModule } from '../common/prisma.module';

import { AccountingController } from './accounting.controller';
import { AccountingService } from './accounting.service';


@Module({
  imports: [PrismaModule, AuditLogModule],
  controllers: [AccountingController],
  providers: [AccountingService, AccountingDeclarationService],
  exports: [AccountingService],
})
export class AccountingModule {}
