import { Module } from '@nestjs/common';

import { PrismaModule } from '../common/prisma.module';
import { ModuleBootstrapService } from '../core/module-bootstrap.service';

import { CrmController } from './crm.controller';
import { CrmService } from './crm.service';
import { LoyaltyController } from './loyalty.controller';

@Module({
  imports: [PrismaModule],
  controllers: [CrmController, LoyaltyController],
  providers: [CrmService, ModuleBootstrapService],
  exports: [CrmService, ModuleBootstrapService],
})
export class CrmModule {}
