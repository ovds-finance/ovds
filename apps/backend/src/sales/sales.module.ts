import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { PrismaModule } from '../common/prisma.module';
import { EimsModule } from '../eims/eims.module';
import { FiscalInvoiceController } from '../fiscal-invoice/fiscal-invoice.controller';
import { FiscalInvoiceService } from '../fiscal-invoice/fiscal-invoice.service';

import { EstimatesService } from './estimates.service';
import { InvoiceDomainEventService } from './invoice-domain-event.service';
import { InvoicePaymentService } from './invoice-payment.service';
import { InvoiceSchedulerService } from './invoice-scheduler.service';
import { InvoiceUtilityService } from './invoice-utility.service';
import { ReceiptService } from './receipt.service';
import { SalesOrderFiscalService } from './sales-order.service';
import { SalesController } from './sales.controller';
import { SalesService } from './sales.service';

@Module({
  imports: [PrismaModule, ConfigModule, EimsModule],
  controllers: [SalesController, FiscalInvoiceController],
  providers: [
    InvoicePaymentService,
    InvoiceUtilityService,
    SalesService,
    EstimatesService,
    InvoiceDomainEventService,
    InvoiceSchedulerService,
    FiscalInvoiceService,
    SalesOrderFiscalService,
    ReceiptService,
  ],
  exports: [SalesService, EstimatesService, SalesOrderFiscalService, ReceiptService, InvoicePaymentService, InvoiceUtilityService],
})
export class SalesModule {}
