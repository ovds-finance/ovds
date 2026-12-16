import Dexie, { Table } from 'dexie';
import type { OfflineOperation, SyncBatch } from './types';

export class OfflineDB extends Dexie {
  operations!: Table<OfflineOperation>;
  batches!: Table<SyncBatch>;
  entities!: Table<{ id: string; entity: string; data: unknown; updatedAt: number }>;
  settings!: Table<{ key: string; value: unknown }>;

  constructor() {
    super('ovds-offline-db');
    
    this.version(1).stores({
      operations: 'id, type, entity, idempotencyKey, timestamp, status',
      batches: 'id, status, createdAt',
      entities: 'id, entity, updatedAt',
      settings: 'key',
    });

    this.version(2).stores({
      operations: 'id, type, entity, idempotencyKey, timestamp, status',
      batches: 'id, status, createdAt',
      entities: 'id, entity, updatedAt',
      settings: 'key',
    }).upgrade(async (_tx) => {
      // Migration from v1 to v2 if needed
    });
  }

  async addOperation(operation: OfflineOperation): Promise<string> {
    await this.operations.add(operation);
    return operation.id;
  }

  async getOperation(id: string): Promise<OfflineOperation | undefined> {
    return this.operations.get(id);
  }

  async getPendingOperations(limit = 100): Promise<OfflineOperation[]> {
    const pending = await this.operations
      .where('status')
      .anyOf(['PENDING', 'FAILED'])
      .sortBy('timestamp');
    return pending.slice(0, limit);
  }

  async getOperationsByIdempotencyKey(idempotencyKey: string): Promise<OfflineOperation[]> {
    return this.operations.where('idempotencyKey').equals(idempotencyKey).toArray();
  }

  async updateOperationStatus(id: string, status: OfflineOperation['status'], error?: string, serverResponse?: Record<string, unknown>): Promise<void> {
    await this.operations.update(id, { status, error, serverResponse });
  }

  async incrementRetryCount(id: string): Promise<void> {
    const op = await this.operations.get(id);
    if (op) {
      await this.operations.update(id, { retryCount: op.retryCount + 1 });
    }
  }

  async addBatch(batch: SyncBatch): Promise<string> {
    await this.batches.add(batch);
    return batch.id;
  }

  async getBatch(id: string): Promise<SyncBatch | undefined> {
    return this.batches.get(id);
  }

  async updateBatch(batch: Partial<SyncBatch> & { id: string }): Promise<void> {
    await this.batches.update(batch.id, batch);
  }

  async getPendingBatches(): Promise<SyncBatch[]> {
    return this.batches.where('status').anyOf(['PENDING', 'SENDING']).toArray();
  }

  async upsertEntity(id: string, entity: string, data: unknown): Promise<void> {
    await this.entities.put({ id, entity, data, updatedAt: Date.now() });
  }

  async getEntity(id: string, entity: string): Promise<{ data: unknown } | undefined> {
    return this.entities.where({ id, entity }).first();
  }

  async getEntities(entity: string): Promise<{ id: string; data: unknown }[]> {
    return this.entities.where('entity').equals(entity).toArray();
  }

  async deleteEntity(id: string, entity: string): Promise<void> {
    await this.entities.where({ id, entity }).delete();
  }

  async setSetting(key: string, value: unknown): Promise<void> {
    await this.settings.put({ key, value });
  }

  async getSetting(key: string): Promise<unknown> {
    const setting = await this.settings.get(key);
    return setting?.value;
  }

  async clearAll(): Promise<void> {
    await this.transaction('rw', this.operations, this.batches, this.entities, async () => {
      await this.operations.clear();
      await this.batches.clear();
      await this.entities.clear();
    });
  }
}

export const offlineDB = new OfflineDB();