import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

import { PrismaService } from '../prisma/prisma.service';

import { KafkaPublisherService } from './kafka-publisher.service';

export interface OutboxRow {
  id: string;
  eventId: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  payload: Record<string, unknown>;
  tenantId: string;
  organizationUnitId: string;
  attempts: number;
}

export interface OutboxRelayPort {
  findMany(args: { where: Record<string, unknown>; orderBy?: unknown; take?: number }): Promise<OutboxRow[]>;
  update(args: { where: { id: string }; data: Record<string, unknown> }): Promise<unknown>;
}

export interface OutboxPublisherPort {
  isConfigured(): boolean;
  publish(topic: string, key: string, payload: Record<string, unknown>): Promise<void>;
}

export const MAX_BACKOFF_MS = 300_000;

// Primitive tuning values need explicit tokens: bare `number` params get
// `Object` design-type metadata, which Nest tries (and fails) to resolve
// as a provider. Defaults keep direct construction in specs working.
export const OUTBOX_MAX_ATTEMPTS = 'OUTBOX_MAX_ATTEMPTS';
export const OUTBOX_BATCH_SIZE = 'OUTBOX_BATCH_SIZE';

export function nextBackoffMs(attempts: number, baseMs = 1000): number {
  return Math.min(baseMs * 2 ** attempts, MAX_BACKOFF_MS);
}

export interface RelayResult {
  published: string[];
  retrying: string[];
  deadLettered: string[];
}

// Polling relay for the Transactional Outbox (§3.2): PENDING rows become Kafka
// messages; failures back off exponentially; after maxAttempts the row is marked
// FAILED — that is the Dead Letter Queue (§7.3), inspected/replayed by operators,
// never silently dropped. This worker is intentionally cross-tenant: it reads the
// BASE Prisma client (no AsyncLocalStorage tenant) and every emitted payload
// carries its tenantId/organizationUnitId from the row itself.
@Injectable()
export class OutboxRelayService {
  private readonly logger = new Logger(OutboxRelayService.name);

  constructor(
    @Inject(KafkaPublisherService) private readonly publisher: OutboxPublisherPort,
    @Optional() private readonly prisma?: PrismaService,
    @Inject(OUTBOX_MAX_ATTEMPTS) private readonly maxAttempts = 5,
    @Inject(OUTBOX_BATCH_SIZE) private readonly batchSize = 50,
  ) {}

  @Cron(CronExpression.EVERY_10_SECONDS)
  async scheduledRelay(): Promise<void> {
    if (!this.prisma || !this.publisher.isConfigured()) {
      return;
    }
    // One system-job transaction (app.is_system_job GUC, prisma/rls.sql) for
    // the whole batch: under FORCE RLS the root client would otherwise see
    // zero rows. Publishing inside the tx is at-least-once — consumers
    // dedupe via claimEvent(), so a rollback after publish is safe.
    const prisma = this.prisma;
    const result = await prisma.runSystemTransaction((tx) =>
      this.relayOnce((tx as unknown as { outboxEvent: OutboxRelayPort }).outboxEvent, new Date()),
    );
    if (result.published.length > 0 || result.deadLettered.length > 0) {
      this.logger.log(
        `outbox relay: published=${result.published.length} retrying=${result.retrying.length} dlq=${result.deadLettered.length}`,
      );
    }
  }

  async relayOnce(port: OutboxRelayPort, now: Date = new Date()): Promise<RelayResult> {
    const rows = await port.findMany({
      where: { status: 'PENDING', availableAt: { lte: now }, deletedAt: null },
      orderBy: { createdAt: 'asc' },
      take: this.batchSize,
    });

    const result: RelayResult = { published: [], retrying: [], deadLettered: [] };

    for (const row of rows) {
      const attempts = row.attempts + 1;
      try {
        await this.publisher.publish(row.eventType, row.aggregateId, {
          ...row.payload,
          eventId: row.eventId,
          eventType: row.eventType,
          aggregateType: row.aggregateType,
          aggregateId: row.aggregateId,
          tenantId: row.tenantId,
          organizationUnitId: row.organizationUnitId,
        });
        await port.update({
          where: { id: row.id },
          data: { status: 'PUBLISHED', publishedAt: now, attempts },
        });
        result.published.push(row.id);
      } catch (err) {
        const lastError = err instanceof Error ? err.message : String(err);
        if (attempts >= this.maxAttempts) {
          await port.update({ where: { id: row.id }, data: { status: 'FAILED', attempts, lastError } });
          result.deadLettered.push(row.id);
          this.logger.error(`outbox event ${row.eventId} dead-lettered after ${attempts} attempts: ${lastError}`);
        } else {
          await port.update({
            where: { id: row.id },
            data: { status: 'PENDING', attempts, lastError, availableAt: new Date(now.getTime() + nextBackoffMs(attempts)) },
          });
          result.retrying.push(row.id);
        }
      }
    }

    return result;
  }
}
