import { Module } from '@nestjs/common';

import { PrismaModule } from '../common/prisma.module';
import { SettingsModule } from '../settings/settings.module';

import { OrpcBackendHandler } from './orpc-backend-handler.service';
import { OrpcController } from './orpc.controller';

@Module({
  imports: [PrismaModule, SettingsModule],
  controllers: [OrpcController],
  providers: [OrpcBackendHandler],
  exports: [OrpcBackendHandler],
})
export class OrpcModule {}
