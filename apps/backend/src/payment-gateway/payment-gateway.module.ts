import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';

import { NotificationsModule } from '../notifications/notifications.module';
import { TelebirrCryptoService, TelebirrConfigService } from './telebirr-crypto.service';
import { TelebirrController } from './telebirr.controller';
import { TelebirrService } from './telebirr.service';
import { PaymentEventListener } from './payment-event.listener';

@Module({
  imports: [
    HttpModule.register({
      timeout: 30000,
      maxRedirects: 5,
    }),
    NotificationsModule,
  ],
  controllers: [TelebirrController],
  providers: [
    TelebirrService,
    TelebirrCryptoService,
    TelebirrConfigService,
    PaymentEventListener,
  ],
  exports: [
    TelebirrService,
    TelebirrCryptoService,
    TelebirrConfigService,
  ],
})
export class TelebirrModule {}