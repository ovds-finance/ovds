import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../common/prisma.module';
import { PrismaService } from '../common/prisma.service';

import { LedgerController } from './ledger.controller';
import { EstimatesController } from './estimates.controller';
import { IfrsController } from './ifrs.controller';
import { LedgerObserverService } from './ledger-observer.service';
import { LedgerService } from './ledger.service';
import { SupplierPaymentRunController } from './supplier-payment-run.controller';
import { TreasuryController } from './treasury.controller';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [
    LedgerController,
    EstimatesController,
    IfrsController,
    SupplierPaymentRunController,
    TreasuryController,
  ],
  // LedgerObserverService self-registers on the domain EventBus at module init.
  // PrismaService is provided here so IfrsController and TreasuryController can inject it directly.
  // LedgerService implements the core double-entry posting engine ( pattern).
  providers: [LedgerObserverService, LedgerService, PrismaService],
  exports: [LedgerService],
})
export class LedgerModule {}
