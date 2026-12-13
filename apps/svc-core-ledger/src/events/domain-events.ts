import { randomUUID } from 'crypto';

// Typed domain-event contracts (SKILL.md §3). Payloads carry money as decimal
// strings in base currency — never JS numbers.
export const DomainEventType = {
  JournalPosted: 'ledger.journal.posted.v1',
  JournalReversed: 'ledger.journal.reversed.v1',
  InvoiceSent: 'ledger.invoice.sent.v1',
  InvoicePaid: 'ledger.invoice.paid.v1',
  BillReceived: 'ledger.bill.received.v1',
  BillPaid: 'ledger.bill.paid.v1',
  InvoiceCancelled: 'ledger.invoice.cancelled.v1',
  TransferPosted: 'ledger.transfer.posted.v1',
} as const;

export type DomainEventTypeValue = (typeof DomainEventType)[keyof typeof DomainEventType];

export interface Scope {
  tenantId: string;
  organizationUnitId: string;
}

export interface OutboxCreatePort {
  create(args: { data: Record<string, unknown> }): Promise<unknown>;
}

// Builds (but does not persist) an outbox row. Callers insert it inside the SAME
// prisma.$transaction as the business mutation (Transactional Outbox, §3.2) so
// the relay can never observe a state change without its event.
export function buildOutboxEvent(
  scope: Scope,
  eventType: DomainEventTypeValue,
  aggregateType: string,
  aggregateId: string,
  payload: Record<string, unknown>,
): Record<string, unknown> {
  return {
    tenantId: scope.tenantId,
    organizationUnitId: scope.organizationUnitId,
    eventId: randomUUID(),
    eventType,
    aggregateType,
    aggregateId,
    payload,
    status: 'PENDING',
  };
}

export interface ProcessedEventPort {
  create(args: { data: Record<string, unknown> }): Promise<unknown>;
}

// Exactly-once consumer guard (§3.3): insert-if-absent of eventId inside the
// consumer transaction. Returns false when the event was already processed —
// the caller must then skip all downstream effects.
export async function claimEvent(
  port: ProcessedEventPort,
  scope: Scope,
  consumer: string,
  eventId: string,
): Promise<boolean> {
  try {
    await port.create({
      data: {
        tenantId: scope.tenantId,
        organizationUnitId: scope.organizationUnitId,
        eventId,
        consumer,
      },
    });
    return true;
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === 'P2002') {
      return false;
    }
    throw err;
  }
}
