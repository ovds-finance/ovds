import { Injectable, Logger, Optional } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

import { DocumentPostingService } from '../documents/document-posting.service';
import { DocumentTxPort } from '../documents/document.types';
import { Scope } from '../events/domain-events';
import { PrismaService } from '../prisma/prisma.service';

export type RecurringFrequencyValue = 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY';

export function advanceDate(date: Date, frequency: RecurringFrequencyValue): Date {
  // UTC arithmetic with day clamping: month/year steps from e.g. Jan 31 land on
  // the target month's last day (Apr 30) instead of overflowing into May, and
  // never drift with the host timezone.
  const next = new Date(date);
  if (frequency === 'WEEKLY') {
    next.setUTCDate(next.getUTCDate() + 7);
    return next;
  }
  const months = frequency === 'MONTHLY' ? 1 : frequency === 'QUARTERLY' ? 3 : 12;
  const day = next.getUTCDate();
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(day, lastDay));
  return next;
}

export interface RecurringScheduleRow {
  id: string;
  tenantId: string;
  organizationUnitId: string;
  templateDocId: string;
  frequency: RecurringFrequencyValue;
  nextRunDate: Date;
  endDate: Date | null;
  autoSend: boolean;
}

export interface RecurringTxPort extends DocumentTxPort {
  recurringSchedule: {
    findMany(args: { where: Record<string, unknown> }): Promise<RecurringScheduleRow[]>;
    findUniqueOrThrow(args: { where: Record<string, unknown> }): Promise<RecurringScheduleRow>;
    update(args: { where: { id: string }; data: Record<string, unknown> }): Promise<unknown>;
  };
  document: DocumentTxPort['document'] & {
    count(args: { where: Record<string, unknown> }): Promise<number>;
    create(args: { data: Record<string, unknown> }): Promise<{ id: string; type: string }>;
    findFirst(args: { where: Record<string, unknown>; include?: unknown }): Promise<unknown>;
  };
}

// Recurring billing engine (Akaunting blueprint): @Cron sweeps due schedules
// daily at 02:00; each run clones its template in its own transaction and
// advances nextRunDate atomically. `processDueSchedules` stays transport-free
// so the sweep logic is unit-testable without the scheduler.
@Injectable()
export class RecurringService {
  private readonly logger = new Logger(RecurringService.name);

  constructor(
    private readonly invoicePosting: DocumentPostingService,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async scheduledRun(): Promise<void> {
    if (!this.prisma) {
      return;
    }
    const prisma = this.prisma;
    await this.processDueSchedules(
      <T,>(fn: (tx: RecurringTxPort) => Promise<T>, scope?: Scope): Promise<T> =>
        prisma.runSystemTransaction((tx) => fn(tx as unknown as RecurringTxPort), scope),
    );
  }

  async processDueSchedules(
    runInTransaction: <T>(fn: (tx: RecurringTxPort) => Promise<T>, scope?: Scope) => Promise<T>,
    now: Date = new Date(),
  ): Promise<void> {
    const due: RecurringScheduleRow[] = await runInTransaction((tx) =>
      tx.recurringSchedule.findMany({ where: { isActive: true, nextRunDate: { lte: now }, deletedAt: null } }),
    );
    for (const schedule of due) {
      try {
        const scope: Scope = { tenantId: schedule.tenantId, organizationUnitId: schedule.organizationUnitId };
        await runInTransaction(async (tx) => {
          const created = await this.generateFromSchedule(tx, scope, schedule, now);
          return created;
        }, scope);
      } catch (err) {
        this.logger.error(`Failed recurring schedule ${schedule.id}`, err instanceof Error ? err.stack : String(err));
      }
    }
  }

  async generateFromSchedule(tx: RecurringTxPort, scope: Scope, schedule: RecurringScheduleRow, runDate: Date) {
    const template = (await tx.document.findFirst({
      where: { id: schedule.templateDocId, tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId },
      include: { items: { include: { taxes: true } } },
    })) as unknown as {
      id: string;
      type: 'INVOICE' | 'BILL';
      contactId: string;
      issueDate: Date;
      dueDate: Date;
      currencyCode: string;
      currencyRate: unknown;
      subtotal: unknown;
      discountTotal: unknown;
      taxTotal: unknown;
      totalAmount: unknown;
      notes: string | null;
      items: Record<string, unknown>[];
    };

    const docCount = await tx.document.count({
      where: { tenantId: scope.tenantId, organizationUnitId: scope.organizationUnitId, type: template.type },
    });
    const prefix = template.type === 'INVOICE' ? 'INV' : 'BILL';
    const documentNumber = `${prefix}-${String(docCount + 1).padStart(5, '0')}`;

    const termMs = new Date(template.dueDate).getTime() - new Date(template.issueDate).getTime();
    const dueDate = new Date(runDate.getTime() + Math.max(0, termMs));

    const created = await tx.document.create({
      data: {
        tenantId: scope.tenantId,
        organizationUnitId: scope.organizationUnitId,
        type: template.type,
        documentNumber,
        status: 'DRAFT',
        contactId: template.contactId,
        issueDate: runDate,
        dueDate,
        currencyCode: template.currencyCode,
        currencyRate: String(template.currencyRate),
        subtotal: String(template.subtotal),
        discountTotal: String(template.discountTotal),
        taxTotal: String(template.taxTotal),
        totalAmount: String(template.totalAmount),
        notes: template.notes,
        items: {
          create: template.items.map((item) => {
            const taxes = (item.taxes as Record<string, unknown>[]) ?? [];
            return {
              tenantId: scope.tenantId,
              organizationUnitId: scope.organizationUnitId,
              itemId: item.itemId,
              accountId: item.accountId,
              name: item.name,
              description: item.description,
              quantity: String(item.quantity),
              unitPrice: String(item.unitPrice),
              discount: String(item.discount),
              taxAmount: String(item.taxAmount),
              lineTotal: String(item.lineTotal),
              taxes: {
                create: taxes.map((t) => ({
                  tenantId: scope.tenantId,
                  organizationUnitId: scope.organizationUnitId,
                  taxRateId: t.taxRateId,
                  name: t.name,
                  amount: String(t.amount),
                })),
              },
            };
          }),
        },
      },
    });

    const nextRunDate = advanceDate(new Date(schedule.nextRunDate), schedule.frequency);
    const isStillActive = !schedule.endDate || nextRunDate <= schedule.endDate;
    await tx.recurringSchedule.update({
      where: { id: schedule.id },
      data: { nextRunDate, isActive: isStillActive },
    });

    if (schedule.autoSend && created.type === 'INVOICE') {
      await this.invoicePosting.markInvoiceSent(tx, scope, created.id);
    }

    return created;
  }
}
