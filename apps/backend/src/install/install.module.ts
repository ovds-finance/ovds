import { Module } from '@nestjs/common';

import { InstallController } from './install.controller';
import { InstallService } from './install.service';

// PrismaService comes from the global PrismaModule.
@Module({
  controllers: [InstallController],
  providers: [InstallService],
})
export class InstallModule {}
