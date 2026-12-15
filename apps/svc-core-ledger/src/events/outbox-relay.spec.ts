import { describe, expect, it, vi } from 'vitest';

import { OutboxPublisherPort, OutboxRelayPort, OutboxRow, OutboxRelayService, nextBackoffMs } from './outbox-relay.service';

import type { PrismaService } from '../prisma/prisma.service';

const now = new Date('2026-01-15T12:00:00.000Z');

function row(overrides: Partial<OutboxRow> = {}): OutboxRow {
  return {
    id: 'ob-1',
    eventId: 'evt-1',
    eventType: 'ledger.journal.posted.v1',
    aggregateType: 'JournalEntry',
    aggregateId: 'je-1',
    payload: { totalDebit: '115.0000' },
    tenantId: 'tenant-1',
    organizationUnitId: 'org-1',
    attempts: 0,
    ...overrides,
  };
}

function fakePort(rows: OutboxRow[]) {
  const updates: { where: { id: string }; data: Record<string, unknown> }[] = [];
  const port: OutboxRelayPort = {
    findMany: vi.fn(async () => rows),
    update: vi.fn(async (args) => {
      updates.push(args);
      return {};
    }),
  };
  return { port, updates };
}

const okPublisher: OutboxPublisherPort = {
  isConfigured: () => true,
  publish: vi.fn(async () => undefined),
};

describe('nextBackoffMs', () => {
  it('doubles per attempt and caps at 5 minutes', () => {
    expect(nextBackoffMs(0)).toBe(1000);
    expect(nextBackoffMs(1)).toBe(2000);
    expect(nextBackoffMs(3)).toBe(8000);
    expect(nextBackoffMs(30)).toBe(300_000);
  });
});

describe('OutboxRelayService.relayOnce', () => {
  it('publishes and marks rows PUBLISHED with tenant context in the payload', async () => {
    const { port, updates } = fakePort([row()]);
    const relay = new OutboxRelayService(okPublisher);

    const result = await relay.relayOnce(port, now);

    expect(result.published).toEqual(['ob-1']);
    expect(okPublisher.publish).toHaveBeenCalledWith('ledger.journal.posted.v1', 'je-1', {
      totalDebit: '115.0000',
      eventId: 'evt-1',
      eventType: 'ledger.journal.posted.v1',
      aggregateType: 'JournalEntry',
      aggregateId: 'je-1',
      tenantId: 'tenant-1',
      organizationUnitId: 'org-1',
    });
    expect(updates[0].data).toMatchObject({ status: 'PUBLISHED', attempts: 1 });
  });

  it('backs off with availableAt in the future on transient failure', async () => {
    const { port, updates } = fakePort([row()]);
    const failing: OutboxPublisherPort = {
      isConfigured: () => true,
      publish: vi.fn(async () => {
        throw new Error('kafka unavailable');
      }),
    };
    const relay = new OutboxRelayService(failing);

    const result = await relay.relayOnce(port, now);

    expect(result.retrying).toEqual(['ob-1']);
    expect(updates[0].data.status).toBe('PENDING');
    expect((updates[0].data.availableAt as Date).getTime()).toBe(now.getTime() + 2000);
    expect(updates[0].data.lastError).toBe('kafka unavailable');
  });

  it('dead-letters (FAILED) once attempts reach the cap', async () => {
    const { port, updates } = fakePort([row({ attempts: 4 })]);
    const failing: OutboxPublisherPort = {
      isConfigured: () => true,
      publish: vi.fn(async () => {
        throw new Error('poison message');
      }),
    };
    const relay = new OutboxRelayService(failing, undefined, 5);

    const result = await relay.relayOnce(port, now);

    expect(result.deadLettered).toEqual(['ob-1']);
    expect(updates[0].data).toMatchObject({ status: 'FAILED', attempts: 5 });
  });
});

describe('OutboxRelayService.scheduledRelay', () => {
  it('unwraps the outboxEvent delegate from the system transaction client', async () => {
    const { port, updates } = fakePort([row()]);
    const publisher: OutboxPublisherPort = {
      isConfigured: () => true,
      publish: vi.fn(async () => undefined),
    };
    const prisma = {
      runSystemTransaction: vi.fn(async (fn: (tx: { outboxEvent: OutboxRelayPort }) => Promise<unknown>) =>
        fn({ outboxEvent: port }),
      ),
    };
    const relay = new OutboxRelayService(publisher, prisma as unknown as PrismaService);

    await relay.scheduledRelay();

    expect(prisma.runSystemTransaction).toHaveBeenCalledTimes(1);
    expect(publisher.publish).toHaveBeenCalledTimes(1);
    expect(updates[0].data).toMatchObject({ status: 'PUBLISHED', attempts: 1 });
  });
});
