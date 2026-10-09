import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { PrismaModule } from '../common/prisma.module';
import { EimsModule } from '../eims/eims.module';
import { FiscalInvoiceController } from '../fiscal-invoice/fiscal-invoice.controller';
import { FiscalInvoiceService } from '../fiscal-invoice/fiscal-invoice.service';

import { EstimatesService } from './estimates.service';
import { InvoiceDomainEventService } from './invoice-domain-event.service';
import { InvoiceSchedulerService } from './invoice-scheduler.service';
import { SalesController } from './sales.controller';
import { SalesOrderFiscalService } from './sales-order.service';
import { SalesService } from './sales.service';

@Module({
  imports: [PrismaModule, ConfigModule, EimsModule],
  controllers: [SalesController, FiscalInvoiceController],
  providers: [
    SalesService,
    EstimatesService,
    InvoiceDomainEventService,
    InvoiceSchedulerService,
    FiscalInvoiceService,
    SalesOrderFiscalService,
  ],
  exports: [SalesService, EstimatesService, SalesOrderFiscalService],
})
export class SalesModule {}
