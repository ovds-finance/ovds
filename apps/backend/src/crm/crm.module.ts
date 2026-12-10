import { Module } from '@nestjs/common';

import { ModuleGuard } from '../common/guards/module.guard';
import { PrismaModule } from '../common/prisma.module';
import { ModuleBootstrapService } from '../core/module-bootstrap.service';

import { CrmController } from './crm.controller';
import { CrmService } from './crm.service';
import { LoyaltyController } from './loyalty.controller';

@Module({
  imports: [PrismaModule],
  controllers: [CrmController, LoyaltyController],
  providers: [CrmService, ModuleBootstrapService, ModuleGuard],
  exports: [CrmService, ModuleBootstrapService],
})
export class CrmModule {}
