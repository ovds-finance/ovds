export interface OfflineOperation {
  id: string;
  type: 'CREATE' | 'UPDATE' | 'DELETE' | 'POST_JOURNAL' | 'SIGN_EIMS';
  entity: string;
  payload: Record<string, unknown>;
  idempotencyKey: string;
  timestamp: number;
  retryCount: number;
  status: 'PENDING' | 'SYNCING' | 'SYNCED' | 'FAILED' | 'CONFLICT';
  error?: string;
  serverResponse?: Record<string, unknown>;
}

export interface SyncBatch {
  id: string;
  operations: OfflineOperation[];
  createdAt: number;
  sentAt?: number;
  completedAt?: number;
  status: 'PENDING' | 'SENDING' | 'COMPLETED' | 'PARTIAL' | 'FAILED';
  serverBatchId?: string;
}

export interface SyncResult {
  batchId: string;
  success: boolean;
  syncedOperations: string[];
  failedOperations: { id: string; error: string }[];
  conflicts: { id: string; serverData: unknown; localData: unknown }[];
  /** Ops left PENDING because /v1/sync/batch only accepts journal postings. */
  skippedOperations?: string[];
  serverBatchId?: string;
}

export interface QueuedOperation extends OfflineOperation {
  localId: string;
}