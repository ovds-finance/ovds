import { Module } from '@nestjs/common';

import { ModuleGuard } from './guards/module.guard';
import { PrismaModule } from './prisma.module';
import { TenantContextService } from './tenant-context.service';

@Module({
  imports: [PrismaModule],
  providers: [TenantContextService, ModuleGuard],
  exports: [PrismaModule, TenantContextService, ModuleGuard],
})
export class CommonModule {}
