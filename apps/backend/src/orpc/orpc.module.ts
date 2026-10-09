import { Module } from '@nestjs/common';
import { OrpcController } from './orpc.controller';
import { OrpcBackendHandler } from './orpc-backend-handler.service';
import { PrismaModule } from '../common/prisma.module';
import { SettingsModule } from '../settings/settings.module';

@Module({
  imports: [PrismaModule, SettingsModule],
  controllers: [OrpcController],
  providers: [OrpcBackendHandler],
  exports: [OrpcBackendHandler],
})
export class OrpcModule {}
