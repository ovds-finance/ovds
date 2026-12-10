import { Module } from '@nestjs/common';

import { ModuleGuard } from '../common/guards/module.guard';
import { PrismaModule } from '../common/prisma.module';

import { InventoryController } from './inventory.controller';
import { ItemsController } from './items.controller';
import { ItemsService } from './items.service';
import { ManufacturingController } from './manufacturing.controller';


@Module({
  imports: [PrismaModule],
  controllers: [ItemsController, InventoryController, ManufacturingController],
  providers: [ItemsService, ModuleGuard],
  exports: [ItemsService],
})
export class ItemsModule {}
