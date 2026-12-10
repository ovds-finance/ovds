import { useCallback, useEffect, useRef, useState } from 'react';
import {
  OfflineReceiptBatchRequestSchema,
  OfflineReceiptItemSchema,
  type OfflineReceiptItem,
} from '@ovds/contracts';

/**
 * Storage adapter interface for React Native (`apps/mobile`).
 * Backed by encrypted SQLite / MMKV on iOS & Android.
 * Never import `@ovds/database`, `@ovds/tax-engine`, or `@ovds/ledger` in `apps/mobile`.
 */
export interface MobileReceiptOutboxStorage {
  listPending(tenantId: string, deviceId: string): Promise<OfflineReceiptItem[]>;
  appendReceipt(tenantId: string, deviceId: string, receipt: OfflineReceiptItem): Promise<void>;
  markSynced(tenantId: string, deviceId: string, sequences: number[]): Promise<void>;
  getLastSequence(tenantId: string, deviceId: string): Promise<number>;
}

export interface MobileSyncTransport {
  isOnline(): Promise<boolean>;
  postBatch(
    payload: unknown,
    idempotencyKey: string,
  ): Promise<{ acceptedSequences: number[]; rejectedSequences: Array<{ sequence: number; reason: string }> }>;
}

export interface UseMobileOfflineSyncOptions {
  tenantId: string;
  deviceId: string;
  storage: MobileReceiptOutboxStorage;
  transport: MobileSyncTransport;
  batchSize?: number;
  pollIntervalMs?: number;
}

/**
 * React Native Offline Fiscal Receipt Queue & Sync Hook (`apps/mobile`).
 * Maintains monotonic receipt sequences, validates payloads against `@ovds/contracts`,
 * and flushes idempotent batches to `apps/pos-pwa` (port 3002) when connectivity resumes.
 */
export function useMobileOfflineSync({
  tenantId,
  deviceId,
  storage,
  transport,
  batchSize = 50,
  pollIntervalMs = 15_000,
}: UseMobileOfflineSyncOptions) {
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const syncInFlightRef = useRef(false);

  const refreshQueueCount = useCallback(async () => {
    const items = await storage.listPending(tenantId, deviceId);
    setPendingCount(items.length);
  }, [storage, tenantId, deviceId]);

  const enqueueOfflineReceipt = useCallback(
    async (draft: Omit<OfflineReceiptItem, 'sequence'>) => {
      const lastSeq = await storage.getLastSequence(tenantId, deviceId);
      const candidate = OfflineReceiptItemSchema.parse({
        ...draft,
        sequence: lastSeq + 1,
      });
      await storage.appendReceipt(tenantId, deviceId, candidate);
      await refreshQueueCount();
      return candidate;
    },
    [storage, tenantId, deviceId, refreshQueueCount],
  );

  const flushOutbox = useCallback(async () => {
    if (syncInFlightRef.current) return;
    const online = await transport.isOnline();
    if (!online) return;

    syncInFlightRef.current = true;
    setIsSyncing(true);

    try {
      const pending = await storage.listPending(tenantId, deviceId);
      if (pending.length === 0) {
        setPendingCount(0);
        setLastSyncError(null);
        return;
      }

      // Enforce monotonic ascending sequence order required by `apps/pos-pwa`
      const orderedBatch = [...pending]
        .sort((a, b) => a.sequence - b.sequence)
        .slice(0, batchSize);

      const firstSeq = orderedBatch[0].sequence;
      const lastSeq = orderedBatch[orderedBatch.length - 1].sequence;
      const idempotencyKey = `mobile-sync:${tenantId}:${deviceId}:${firstSeq}-${lastSeq}`;

      const validatedPayload = OfflineReceiptBatchRequestSchema.parse({
        tenantId,
        deviceId,
        receipts: orderedBatch,
      });

      const response = await transport.postBatch(validatedPayload, idempotencyKey);

      if (response.acceptedSequences.length > 0) {
        await storage.markSynced(tenantId, deviceId, response.acceptedSequences);
      }

      if (response.rejectedSequences.length > 0) {
        const firstRejection = response.rejectedSequences[0];
        setLastSyncError(
          `Receipt #${firstRejection.sequence} rejected: ${firstRejection.reason}`,
        );
      } else {
        setLastSyncError(null);
      }

      setLastSyncedAt(new Date().toISOString());
      await refreshQueueCount();
    } catch (err) {
      setLastSyncError(err instanceof Error ? err.message : 'Offline sync failed');
    } finally {
      syncInFlightRef.current = false;
      setIsSyncing(false);
    }
  }, [transport, storage, tenantId, deviceId, batchSize, refreshQueueCount]);

  useEffect(() => {
    void refreshQueueCount();
    const timer = setInterval(() => {
      void flushOutbox();
    }, pollIntervalMs);

    return () => clearInterval(timer);
  }, [refreshQueueCount, flushOutbox, pollIntervalMs]);

  return {
    pendingCount,
    isSyncing,
    lastSyncError,
    lastSyncedAt,
    enqueueOfflineReceipt,
    flushOutbox,
  };
}
