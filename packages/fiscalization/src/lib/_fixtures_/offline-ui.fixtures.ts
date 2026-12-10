export interface OfflineUiQueueItem {
  id: string;
  invoiceNumber: string;
  amountFormatted: string;
  status: 'PENDING' | 'RETRYING' | 'FAILED' | 'SYNCED';
  retryCount: number;
  maxRetries: number;
  errorMessage?: string;
  irn?: string;
}

export interface OfflineStatusBannerState {
  isOnline: boolean;
  isMockMode: boolean;
  queuedCount: number;
  failedCount: number;
  lastSyncAttempt: string | null;
  items: OfflineUiQueueItem[];
}

export const reactOfflineUiFixtures: Record<string, OfflineStatusBannerState> = {
  // Scenario A: Device offline, 2 invoices safely queued locally
  offlineQueuedState: {
    isOnline: false,
    isMockMode: false,
    queuedCount: 2,
    failedCount: 0,
    lastSyncAttempt: '2026-12-10T15:55:00.000Z',
    items: [
      {
        id: 'q-rec-001',
        invoiceNumber: 'INV-2026-000101',
        amountFormatted: 'ETB 1,150.00',
        status: 'PENDING',
        retryCount: 0,
        maxRetries: 5,
      },
      {
        id: 'q-rec-002',
        invoiceNumber: 'INV-2026-000102',
        amountFormatted: 'ETB 4,600.50',
        status: 'RETRYING',
        retryCount: 2,
        maxRetries: 5,
        errorMessage: 'Network offline — waiting for connection',
      },
    ],
  },

  // Scenario B: Offline Mock Mode active for local development
  localMockDevState: {
    isOnline: false,
    isMockMode: true,
    queuedCount: 0,
    failedCount: 0,
    lastSyncAttempt: '2026-12-10T16:00:00.000Z',
    items: [
      {
        id: 'q-rec-005',
        invoiceNumber: 'INV-2026-000105',
        amountFormatted: 'ETB 2,300.00',
        status: 'SYNCED',
        retryCount: 0,
        maxRetries: 5,
        irn: 'IRN-MOCK-INV-2026-000105',
      },
    ],
  },

  // Scenario C: Reconnected, but 1 item needs manual retry
  requiresManualRetryState: {
    isOnline: true,
    isMockMode: false,
    queuedCount: 0,
    failedCount: 1,
    lastSyncAttempt: '2026-12-10T16:00:00.000Z',
    items: [
      {
        id: 'q-rec-004',
        invoiceNumber: 'INV-2026-000104',
        amountFormatted: 'ETB 12,500.00',
        status: 'FAILED',
        retryCount: 5,
        maxRetries: 5,
        errorMessage: 'Max retry attempts reached. Click Retry Now to resubmit.',
      },
    ],
  },
};
