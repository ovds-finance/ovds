import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';

import { AuditInterceptor } from './common/audit.interceptor';
import { ApprovalLimitGuard } from './common/approval-limit.guard';
import { RolesGuard } from './common/rbac';
import { BankingController } from './banking/banking.controller';
import { BankingService } from './banking/banking.service';
import { BillPostingService } from './documents/bill-posting.service';
import { DocumentPostingService } from './documents/document-posting.service';
import { DocumentsController } from './documents/documents.controller';
import { DocumentEmailService, NodemailerTransportService } from './documents/email.service';
import { InvoicePdfService } from './documents/pdf.service';
import { KafkaPublisherService } from './events/kafka-publisher.service';
import { OUTBOX_BATCH_SIZE, OUTBOX_MAX_ATTEMPTS, OutboxRelayService } from './events/outbox-relay.service';
import { HealthController } from './health.controller';
import { LedgerService } from './ledger/ledger.service';
import { ReversalService } from './ledger/reversal.service';
import { PrismaService } from './prisma/prisma.service';
import { RecurringService } from './recurring/recurring.service';
import { ReportingService } from './reporting/reporting.service';
import { ReportsController } from './reporting/reports.controller';

@Module({
  imports: [ScheduleModule.forRoot()],
  controllers: [HealthController, DocumentsController, ReportsController, BankingController],
  providers: [
    PrismaService,
    // APP_GUARD so RolesGuard gets real DI (Reflector); @UseGuards(Class)
    // would instantiate it without dependencies.
    { provide: APP_GUARD, useClass: RolesGuard },
    // ABAC approval limits (SKILL.md §5.1) after RBAC: no-op unless the
    // handler carries @RequireApprovalLimit.
    { provide: APP_GUARD, useClass: ApprovalLimitGuard },
    // Immutable audit trail (SKILL.md §5.2): AFTER snapshots for mutations.
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
    LedgerService,
    DocumentPostingService,
    BillPostingService,
    BankingService,
    ReversalService,
    ReportingService,
    RecurringService,
    InvoicePdfService,
    DocumentEmailService,
    NodemailerTransportService,
    KafkaPublisherService,
    { provide: OUTBOX_MAX_ATTEMPTS, useValue: 5 },
    { provide: OUTBOX_BATCH_SIZE, useValue: 50 },
    OutboxRelayService,
  ],
  exports: [PrismaService, LedgerService, ReportingService],
})
export class SvcCoreLedgerModule {}
