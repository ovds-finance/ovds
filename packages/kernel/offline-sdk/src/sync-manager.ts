import { offlineDB } from './offline-db';
import { OfflineQueue } from './offline-queue';
import type { SyncBatch, SyncResult, OfflineOperation } from './types';
import { randomUUID } from 'crypto';

export interface SyncManagerConfig {
  apiEndpoint: string;
  /** Path of the ovds-sync ingest endpoint. Tenant is pinned server-side from the M2M key. */
  syncPath: string;
  /** M2M API key (x-api-key header). Falls back to the stored `apiKey` setting. */
  apiKey?: string;
  batchSize: number;
  maxRetries: number;
  retryDelay: number;
  onProgress?: (progress: { batchId: string; completed: number; total: number }) => void;
  onComplete?: (result: SyncResult) => void;
  onError?: (error: Error) => void;
}

interface SyncBatchLine {
  accountId: string;
  debit?: unknown;
  credit?: unknown;
  vatAmount?: unknown;
  description?: string;
}

interface SyncBatchPayload {
  referenceNumber: string;
  type: string;
  narration: string;
  idempotencyKey: string;
  deviceFingerprint?: string;
  vectorClock?: Record<string, number>;
  lines: SyncBatchLine[];
}

function toSyncBatch(op: OfflineOperation): SyncBatchPayload {
  const payload = (op.payload ?? {}) as Record<string, unknown>;
  const rawLines = (Array.isArray(payload.lines) ? payload.lines : []) as Array<Record<string, unknown>>;
  const lines: SyncBatchLine[] = rawLines.map((line) => ({
    accountId: line.accountId as string,
    ...(line.debit != null ? { debit: line.debit } : {}),
    ...(line.credit != null ? { credit: line.credit } : {}),
    ...(line.vatAmount != null ? { vatAmount: line.vatAmount } : {}),
    ...(line.description != null ? { description: line.description as string } : {}),
  }));

  return {
    referenceNumber: String(payload.referenceNumber ?? op.idempotencyKey),
    type: String(payload.type ?? payload.sourceModule ?? 'JOURNAL'),
    narration: String(payload.narration ?? payload.description ?? op.entity),
    idempotencyKey: op.idempotencyKey,
    ...(payload.deviceFingerprint != null ? { deviceFingerprint: payload.deviceFingerprint as string } : {}),
    ...(payload.vectorClock != null ? { vectorClock: payload.vectorClock as Record<string, number> } : {}),
    lines,
  };
}

export class SyncManager {
  private config: SyncManagerConfig;
  private queue: OfflineQueue;
  private syncing = false;

  constructor(config: Partial<SyncManagerConfig> & { apiEndpoint: string }) {
    this.config = {
      syncPath: '/v1/sync/batch',
      batchSize: 50,
      maxRetries: 3,
      retryDelay: 5000,
      ...config,
    };
    this.queue = OfflineQueue.getInstance();
  }

  async sync(): Promise<SyncResult> {
    if (this.syncing) {
      throw new Error('Sync already in progress');
    }

    this.syncing = true;
    const batchId = randomUUID();
    const operations = await this.queue.getPendingOperations(this.config.batchSize);
    const journalOps = operations.filter(op => op.type === 'POST_JOURNAL');
    const skippedOperations = operations.filter(op => op.type !== 'POST_JOURNAL').map(op => op.id);

    if (journalOps.length === 0) {
      this.syncing = false;
      const empty: SyncResult = {
        batchId,
        success: true,
        syncedOperations: [],
        failedOperations: [],
        conflicts: [],
        skippedOperations,
      };
      this.config.onComplete?.(empty);
      return empty;
    }

    const batch: SyncBatch = {
      id: batchId,
      operations: journalOps,
      createdAt: Date.now(),
      status: 'SENDING',
    };

    await offlineDB.addBatch(batch);

    const syncedOperations: string[] = [];
    const failedOperations: { id: string; error: string }[] = [];

    try {
      const apiKey = await this.getApiKey();
      if (!apiKey) {
        throw new Error('No M2M API key configured for offline sync (see setApiKey)');
      }

      const byReference = new Map<string, OfflineOperation>();
      const batches = journalOps.map(op => {
        const payload = toSyncBatch(op);
        byReference.set(payload.referenceNumber, op);
        return payload;
      });

      const response = await fetch(`${this.config.apiEndpoint}${this.config.syncPath}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
        },
        body: JSON.stringify({ batches }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: 'Sync failed' }));
        throw new Error((error as { message?: string }).message || `HTTP ${response.status}`);
      }

      const result = (await response.json()) as {
        success?: boolean;
        results?: Array<Record<string, unknown>>;
      };
      const entries = Array.isArray(result.results) ? result.results : [];

      let completed = 0;
      for (const entry of entries) {
        const op = byReference.get(String(entry.referenceNumber));
        if (!op) continue;
        byReference.delete(String(entry.referenceNumber));

        if (entry.status === 'rejected') {
          const message = String(entry.reason ?? 'Batch rejected by server');
          failedOperations.push({ id: op.id, error: message });
          await this.queue.markFailed(op.id, message);
        } else {
          syncedOperations.push(op.id);
          await this.queue.markSynced(op.id, entry);
        }

        completed++;
        this.config.onProgress?.({ batchId, completed, total: journalOps.length });
      }

      // Any op the server did not report back stays retryable.
      for (const op of byReference.values()) {
        const message = 'Server did not acknowledge batch';
        failedOperations.push({ id: op.id, error: message });
        await this.queue.markFailed(op.id, message);
      }

      const success = failedOperations.length === 0;

      await offlineDB.updateBatch({
        id: batchId,
        status: success ? 'COMPLETED' : syncedOperations.length > 0 ? 'PARTIAL' : 'FAILED',
        sentAt: Date.now(),
        completedAt: Date.now(),
      });

      const syncResult: SyncResult = {
        batchId,
        success,
        syncedOperations,
        failedOperations,
        conflicts: [],
        skippedOperations,
      };

      this.config.onComplete?.(syncResult);
      return syncResult;
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      for (const op of journalOps) {
        failedOperations.push({ id: op.id, error: err.message });
        await this.queue.markFailed(op.id, err.message);
      }

      await offlineDB.updateBatch({
        id: batchId,
        status: 'FAILED',
        sentAt: Date.now(),
        completedAt: Date.now(),
      });

      this.config.onError?.(err);
      return {
        batchId,
        success: false,
        syncedOperations,
        failedOperations,
        conflicts: [],
        skippedOperations,
      };
    } finally {
      this.syncing = false;
    }
  }

  private async getApiKey(): Promise<string> {
    if (this.config.apiKey) return this.config.apiKey;
    const token = await offlineDB.getSetting('apiKey');
    return (token as string) || '';
  }

  setApiKey(apiKey: string): void {
    this.config.apiKey = apiKey;
    offlineDB.setSetting('apiKey', apiKey);
  }

  /** Back-compat alias: the sync endpoint authenticates with an M2M API key, not a JWT. */
  setAuthToken(token: string): void {
    this.setApiKey(token);
  }

  isSyncing(): boolean {
    return this.syncing;
  }

  async getPendingCount(): Promise<number> {
    return offlineDB.operations.where('status').equals('PENDING').count();
  }

  async retryFailed(): Promise<void> {
    const failedOps = await offlineDB.operations.where('status').equals('FAILED').toArray();
    for (const op of failedOps) {
      await offlineDB.updateOperationStatus(op.id, 'PENDING');
    }
  }
}
