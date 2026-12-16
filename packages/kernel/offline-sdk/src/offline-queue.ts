import { offlineDB } from './offline-db';
import type { OfflineOperation, QueuedOperation } from './types';
import { randomUUID } from 'crypto';

export class OfflineQueue {
  private static instance: OfflineQueue;
  private processing = false;

  static getInstance(): OfflineQueue {
    if (!OfflineQueue.instance) {
      OfflineQueue.instance = new OfflineQueue();
    }
    return OfflineQueue.instance;
  }

  async enqueue(operation: Omit<OfflineOperation, 'id' | 'timestamp' | 'retryCount' | 'status'>): Promise<string> {
    const id = randomUUID();
    const fullOperation: OfflineOperation = {
      ...operation,
      id,
      timestamp: Date.now(),
      retryCount: 0,
      status: 'PENDING',
    };

    await offlineDB.addOperation(fullOperation);
    return id;
  }

  async enqueueJournalPosting(ctx: {
    tenantId: string;
    companyId: string;
    entryDate: Date;
    description: string;
    sourceModule: string;
    sourceDocumentId: string;
    sourceSector?: string;
    lines: Array<{ accountId: string; debit?: unknown; credit?: unknown; [key: string]: unknown }>;
    idempotencyKey: string;
    morIrn?: string;
  }): Promise<string> {
    return this.enqueue({
      type: 'POST_JOURNAL',
      entity: 'journalEntry',
      payload: ctx,
      idempotencyKey: ctx.idempotencyKey,
    });
  }

  async enqueueEimsSigning(document: {
    id: string;
    type: 'INVOICE' | 'CREDIT_NOTE' | 'DEBIT_NOTE' | 'RECEIPT' | 'FILING';
    content: string;
    timestamp: Date;
    tenantId: string;
    companyId: string;
  }): Promise<string> {
    return this.enqueue({
      type: 'SIGN_EIMS',
      entity: 'eimsDocument',
      payload: document,
      idempotencyKey: `eims-${document.id}`,
    });
  }

  async getPendingOperations(limit = 50): Promise<QueuedOperation[]> {
    const operations = await offlineDB.getPendingOperations(limit);
    return operations.map(op => ({
      ...op,
      localId: op.id,
    }));
  }

  async markSyncing(ids: string[]): Promise<void> {
    for (const id of ids) {
      await offlineDB.updateOperationStatus(id, 'SYNCING');
    }
  }

  async markSynced(id: string, serverResponse?: unknown): Promise<void> {
    await offlineDB.updateOperationStatus(
      id,
      'SYNCED',
      undefined,
      serverResponse != null && typeof serverResponse === 'object'
        ? (serverResponse as Record<string, unknown>)
        : undefined,
    );
  }

  async markFailed(id: string, error: string): Promise<void> {
    const op = await offlineDB.getOperation(id);
    if (op && op.retryCount < 3) {
      await offlineDB.incrementRetryCount(id);
      await offlineDB.updateOperationStatus(id, 'PENDING', error);
    } else {
      await offlineDB.updateOperationStatus(id, 'FAILED', error);
    }
  }

  async markConflict(id: string, serverData: unknown, localData: unknown): Promise<void> {
    await offlineDB.updateOperationStatus(id, 'CONFLICT', 'Conflict detected', { serverData, localData });
  }

  async processQueue(processor: (operation: QueuedOperation) => Promise<unknown>): Promise<{ processed: number; succeeded: number; failed: number }> {
    if (this.processing) return { processed: 0, succeeded: 0, failed: 0 };
    
    this.processing = true;
    let processed = 0;
    let succeeded = 0;
    let failed = 0;

    try {
      const operations = await this.getPendingOperations(100);
      
      for (const op of operations) {
        await this.markSyncing([op.id]);
        processed++;

        try {
          const result = await processor(op);
          await this.markSynced(op.id, result);
          succeeded++;
        } catch (error) {
          await this.markFailed(op.id, error instanceof Error ? error.message : String(error));
          failed++;
        }
      }
    } finally {
      this.processing = false;
    }

    return { processed, succeeded, failed };
  }

  async clearSynced(): Promise<void> {
    const synced = await offlineDB.operations.where('status').equals('SYNCED').toArray();
    for (const op of synced) {
      await offlineDB.operations.delete(op.id);
    }
  }
}