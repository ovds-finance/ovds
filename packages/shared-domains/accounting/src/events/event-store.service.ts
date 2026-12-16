// apps/shared-domains/accounting/src/events/event-store.service.ts
import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaClient } from '@ovds/database';
import { createTenantClient } from '@ovds/shared-domains-infra';

export interface LedgerEventEnvelope { eventType: string; tenantId: string; aggregateId: string; payload: unknown; actorId: string; }

export interface LedgerEventStreamRow { id: string; tenantId: string; eventType: string; aggregateId: string; eventPayload: string; recordedBy: string; timestamp: Date; }

// No LedgerEventStream model exists in the Prisma schema yet; this delegate
// shape is the contract the (future) table must satisfy.
interface LedgerEventStreamDelegate {
  create(args: { data: { tenantId: string; eventType: string; aggregateId: string; eventPayload: string; recordedBy: string; timestamp: Date } }): Promise<unknown>;
  findMany(args: { where: { tenantId: string; aggregateId: string }; orderBy: { timestamp: 'asc' } }): Promise<LedgerEventStreamRow[]>;
}

@Injectable()
export class EventStoreService {
  private readonly basePrisma = new PrismaClient();

  async appendEvent(envelope: LedgerEventEnvelope): Promise<void> {
    const tenant = await this.basePrisma.company.findUnique({ where: { id: envelope.tenantId }, select: { subdomain: true } });
    if (!tenant) throw new BadRequestException(`Tenant [${envelope.tenantId}] not found`);
    const prisma = createTenantClient(new PrismaClient(), { tenantId: envelope.tenantId, subdomain: tenant.subdomain ?? '' });
    const stream = (prisma as unknown as { ledgerEventStream: LedgerEventStreamDelegate }).ledgerEventStream;
    try {
      await stream.create({ data: { tenantId: envelope.tenantId, eventType: envelope.eventType, aggregateId: envelope.aggregateId, eventPayload: JSON.stringify(envelope.payload), recordedBy: envelope.actorId, timestamp: new Date() } });
    } catch (fault) { throw new BadRequestException(`Event commit failed: ${(fault as Error).message}`); }
  }

  async getEventStream(tenantId: string, aggregateId: string): Promise<LedgerEventStreamRow[]> {
    const tenant = await this.basePrisma.company.findUnique({ where: { id: tenantId }, select: { subdomain: true } });
    if (!tenant) throw new BadRequestException(`Tenant [${tenantId}] not found`);
    const prisma = createTenantClient(new PrismaClient(), { tenantId, subdomain: tenant.subdomain ?? '' });
    const stream = (prisma as unknown as { ledgerEventStream: LedgerEventStreamDelegate }).ledgerEventStream;
    return await stream.findMany({ where: { tenantId, aggregateId }, orderBy: { timestamp: 'asc' } });
  }
}
