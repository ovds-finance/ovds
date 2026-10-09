import { Module } from '@nestjs/common';
import { PrismaModule } from '../common/prisma.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AccountingController } from './accounting.controller';
import { AccountingService } from './accounting.service';
import { AccountingDeclarationService } from '@ovds/domains-accounting';

@Module({
  imports: [PrismaModule, AuditLogModule],
  controllers: [AccountingController],
  providers: [AccountingService, AccountingDeclarationService],
  exports: [AccountingService],
})
export class AccountingModule {}
