import { Module } from '@nestjs/common';

import { PrismaService } from '../common/prisma.service';
import { TaxModule } from '../tax/tax.module';

import { DashboardAggregatesService } from './dashboard-aggregates.service';
import { DashboardController } from './dashboard.controller';
import { DashboardWidgetsController } from './dashboard-widgets.controller';

/**
 * DashboardModule — owns DashboardController and DashboardWidgetsController.
 *
 * AGENTS.md §1 controller ownership:
 *   DashboardController      → DashboardModule  ✓
 *   DashboardWidgetsController → DashboardModule  ✓
 *
 * AppModule must import this module and must NOT list either controller in its
 * own controllers array.
 */
@Module({
  imports: [TaxModule],
  controllers: [DashboardController, DashboardWidgetsController],
  providers: [DashboardAggregatesService, PrismaService],
  exports: [DashboardAggregatesService],
})
export class DashboardModule {}
