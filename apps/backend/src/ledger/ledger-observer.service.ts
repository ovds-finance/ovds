/**
 * LedgerObserverService (NestJS adapter)
 * ────────────────────────────────────────
 * Bridges the framework-agnostic @ovds/domains-accounting LedgerObserver
 * with the NestJS Prisma + EventEmitter runtime.
 *
 * On module init it registers itself on the @ovds/core EventBus so that
 * invoice domain events dispatched from SalesService are automatically
 * handled here — with zero coupling between the Sales and Ledger modules.
 *
 * Sector posting rules (from sector ModuleApps) are applied on top of
 * base journal lines before persistence.
 */

import { randomUUID } from 'crypto';

import { Injectable, OnModuleInit, OnModuleDestroy, Logger, BadRequestException, Inject, forwardRef } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import Decimal from 'decimal.js';
import { EventBus, SectorRuleRegistry } from '@ovds/core';
import {
  LedgerObserver,
  type LedgerPersistence,
  type JournalEntryInput,
  type JournalLineInput,
} from '@ovds/domains-accounting';
import {
  INVOICE_EVENTS,
  type InvoiceSentPayload,
  type PaymentReceivedPayload,
} from '@ovds/domains-invoice';

import { PrismaService } from '../common/prisma.service';
import { SectorConfigurationService } from '../core/sector-configuration.service';

const EVENT_TO_SECTOR_TRIGGER: Record<string, string> = {
  [INVOICE_EVENTS.SENT]: 'REVENUE',
  [INVOICE_EVENTS.PAYMENT_RECEIVED]: 'PAYMENT',
  [INVOICE_EVENTS.VOIDED]: 'REVERSAL',
};

@Injectable()
export class LedgerObserverService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LedgerObserverService.name);
  private observer!: LedgerObserver;
  private readonly sectorRegistry = SectorRuleRegistry.getInstance();

  constructor(
    private readonly prisma: PrismaService,
    private readonly emitter: EventEmitter2,
    @Inject(forwardRef(() => SectorConfigurationService))
    private readonly sectorConfig: SectorConfigurationService,
  ) {}

  onModuleInit(): void {
    const persistence = this.buildPersistence();

    this.observer = new LedgerObserver(EventBus.getInstance(), persistence);
    this.observer.register();

    this.logger.log('LedgerObserver registered on the domain EventBus with sector rule support');
  }

  onModuleDestroy(): void {
    this.observer?.unregister();
  }

  @OnEvent(INVOICE_EVENTS.SENT)
  async handleInvoiceSentPlatformEvent(payload: InvoiceSentPayload): Promise<void> {
    await EventBus.getInstance().dispatch({
      name: INVOICE_EVENTS.SENT,
      payload,
      timestamp: new Date(),
      source: 'nestjs-event-bridge',
      payloadVersion: '1.0',
    });
  }

  @OnEvent(INVOICE_EVENTS.PAYMENT_RECEIVED)
  async handlePaymentReceivedPlatformEvent(payload: PaymentReceivedPayload): Promise<void> {
    await EventBus.getInstance().dispatch({
      name: INVOICE_EVENTS.PAYMENT_RECEIVED,
      payload,
      timestamp: new Date(),
      source: 'nestjs-event-bridge',
      payloadVersion: '1.0',
    });
  }

  private buildPersistence(): LedgerPersistence {
    const prisma = this.prisma;
    const logger = this.logger;
    const sectorRegistry = this.sectorRegistry;
    const sectorConfig = this.sectorConfig;

    return {
      async findAccount(companyId: string, code: string) {
        return prisma.account.findFirst({
          where: { companyId, code, isActive: true },
          select: { id: true },
        });
      },

      async createJournalEntry(entry: JournalEntryInput) {
        const baseLines = entry.lines;

        // Apply sector posting rules
        const sectorLines = await applySectorRules(
          sectorConfig,
          sectorRegistry,
          prisma,
          entry.companyId,
          entry.reference,
          baseLines,
          entry.date,
        );

        const allLines = [...baseLines, ...sectorLines];

        // Balance validation on combined lines
        let totalDebit = new Decimal(0);
        let totalCredit = new Decimal(0);
        for (const line of allLines) {
          let debit: Decimal;
          let credit: Decimal;
          try {
            debit = new Decimal(String(line.debit ?? 0));
            credit = new Decimal(String(line.credit ?? 0));
          } catch {
            throw new BadRequestException(`Invalid journal line amount for entry ${entry.reference ?? ''}`);
          }
          if (!debit.isFinite() || !credit.isFinite() || debit.lt(0) || credit.lt(0)) {
            throw new BadRequestException(`Negative/invalid journal line amount for entry ${entry.reference ?? ''}`);
          }
          if (debit.gt(0) && credit.gt(0)) {
            throw new BadRequestException(`Dual-sided journal line for entry ${entry.reference ?? ''}`);
          }
          totalDebit = totalDebit.plus(debit);
          totalCredit = totalCredit.plus(credit);
        }
        if (totalDebit.isZero() || !totalDebit.equals(totalCredit)) {
          throw new BadRequestException(
            `Unbalanced journal entry ${entry.reference ?? ''}: debits ${totalDebit.toString()} != credits ${totalCredit.toString()}`,
          );
        }

        return prisma.journalEntry.create({
          data: {
            entryNumber: randomUUID(),
            companyId: entry.companyId,
            date: entry.date,
            description: entry.description,
            reference: entry.reference,
            status: entry.status,
            journalLine: {
              create: allLines.map((line: JournalLineInput) => ({
                accountId: line.accountId,
                companyId: line.companyId,
                debit: String(line.debit ?? 0),
                credit: String(line.credit ?? 0),
                description: line.description,
              })),
            },
          },
          select: { id: true },
        });
      },

      async linkJournalToInvoice(invoiceId: string, journalEntryId: string) {
        await prisma.invoice.update({
          where: { id: invoiceId },
          data: { journalEntryId },
        });
      },

      warn(message: string) {
        logger.warn(message);
      },
    };
  }
}

/**
 * Resolves the company's active sector and applies its posting rules
 * for the given event trigger. Returns additional sector lines.
 */
async function applySectorRules(
  sectorConfig: SectorConfigurationService,
  sectorRegistry: SectorRuleRegistry,
  prisma: PrismaService,
  companyId: string,
  reference: string,
  baseLines: JournalLineInput[],
  entryDate: Date,
): Promise<JournalLineInput[]> {
  const companySector = await sectorConfig.getCompanySectorTemplate(companyId);
  if (!companySector) return [];

  const descriptor = sectorRegistry.get(companySector.key);
  if (!descriptor) return [];

  const trigger = EVENT_TO_SECTOR_TRIGGER[reference] ?? 'UNKNOWN';
  const matchingRules = descriptor.postingRules.filter((rule) => rule.on === trigger);
  if (!matchingRules.length) return [];

  // Build context for rule evaluation
  const totalAmount = baseLines.reduce((sum, l) => sum + Number(l.debit ?? 0) + Number(l.credit ?? 0), 0);
  const ctx = {
    companyId,
    sector: descriptor.sector,
    trigger,
    aggregateId: reference,
    amount: String(totalAmount),
    date: entryDate,
    dimensions: trigger === 'PAYMENT' ? { earlyDiscount: 'true' } : undefined,
  };

  // Resolve systemCode → accountId for this tenant
  const accountCodes = new Set<string>();
  for (const rule of matchingRules) {
    for (const line of rule.lines(ctx)) {
      if (line.systemCode) accountCodes.add(line.systemCode);
    }
  }

  const accounts = await prisma.account.findMany({
    where: { companyId, code: { in: Array.from(accountCodes) } },
    select: { id: true, code: true },
  });
  const accountIdByCode = new Map(accounts.map((a) => [a.code, a.id]));
  const systemCodeToCode = new Map(
    descriptor.chartOfAccountsSeed
      .filter((a) => a.systemCode)
      .map((a) => [a.systemCode as string, a.code]),
  );

  const sectorLines: JournalLineInput[] = [];
  for (const rule of matchingRules) {
    for (const line of rule.lines(ctx)) {
      if (!line.accountId && !line.systemCode) continue;
      const code = systemCodeToCode.get(line.systemCode as string) ?? '';
      const resolvedAccountId = (line.accountId ?? accountIdByCode.get(code)) as string;
      if (!resolvedAccountId) continue;

      const debit = new Decimal(String(line.debit ?? 0));
      const credit = new Decimal(String(line.credit ?? 0));
      if (debit.isZero() && credit.isZero()) continue;

      sectorLines.push({
        accountId: resolvedAccountId,
        companyId,
        debit: Number(debit),
        credit: Number(credit),
        description: line.description ?? `Sector rule: ${trigger}`,
      });
    }
  }

  return sectorLines;
}

