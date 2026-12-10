import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ThreeWayReconciliationService } from '@ovds/shared-domains-accounting';

import { PrismaService } from '../common/prisma.service';
import { NotificationsModule } from '../notifications/notifications.module';

import { ChapaController } from './chapa.controller';
import { ChapaService } from './chapa.service';
import { PaymentEventListener } from './payment-event.listener';
import { TelebirrCryptoService, TelebirrConfigService } from './telebirr-crypto.service';
import { TelebirrController } from './telebirr.controller';
import { TelebirrService } from './telebirr.service';


@Module({
  imports: [
    HttpModule.register({
      timeout: 30000,
      maxRedirects: 5,
    }),
    NotificationsModule,
  ],
  controllers: [TelebirrController, ChapaController],
  providers: [
    TelebirrService,
    TelebirrCryptoService,
    TelebirrConfigService,
    ChapaService,
    // Three-way reconciliation (universal transaction bus): constructed via
    // factory with the backend's concrete PrismaService.
    {
      provide: ThreeWayReconciliationService,
      useFactory: (prisma: PrismaService) =>
        new ThreeWayReconciliationService(prisma as any),
      inject: [PrismaService],
    },
    PaymentEventListener,
  ],
  exports: [
    TelebirrService,
    TelebirrCryptoService,
    TelebirrConfigService,
    ChapaService,
    ThreeWayReconciliationService,
  ],
})
export class TelebirrModule {}