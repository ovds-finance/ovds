export enum QueueSyncStatus {
  PENDING = 'PENDING',
  RETRYING = 'RETRYING',
  FAILED = 'FAILED',
  SYNCED = 'SYNCED',
}

export interface OfflineQueueRecordFixture {
  id: string;
  invoiceNumber: string;
  tin: string;
  totalAmount: string; // String/Decimal-safe representation
  status: QueueSyncStatus;
  retryCount: number;
  maxRetries: number;
  nextRetryAt: Date | null;
  lastError: string | null;
  irn: string | null;
  qrPayload: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export const BASE_MOCK_NOW = new Date('2026-12-10T16:00:00.000Z');

export const offlineQueueFixtures: Record<string, OfflineQueueRecordFixture> = {
  // 1. Ready for immediate pickup (due now)
  duePendingInvoice: {
    id: 'q-rec-001',
    invoiceNumber: 'INV-2026-000101',
    tin: '0012345678',
    totalAmount: '1150.00',
    status: QueueSyncStatus.PENDING,
    retryCount: 0,
    maxRetries: 5,
    nextRetryAt: new Date('2026-12-10T15:59:00.000Z'),
    lastError: null,
    irn: null,
    qrPayload: null,
    createdAt: new Date('2026-12-10T15:58:00.000Z'),
    updatedAt: new Date('2026-12-10T15:58:00.000Z'),
  },

  // 2. Previously failed with network timeout, due for retry #3
  dueRetryingInvoice: {
    id: 'q-rec-002',
    invoiceNumber: 'INV-2026-000102',
    tin: '0098765432',
    totalAmount: '4600.50',
    status: QueueSyncStatus.RETRYING,
    retryCount: 2,
    maxRetries: 5,
    nextRetryAt: new Date('2026-12-10T15:55:00.000Z'),
    lastError: 'ETIMEDOUT: Upstream gateway unreachable while offline',
    irn: null,
    qrPayload: null,
    createdAt: new Date('2026-12-10T15:30:00.000Z'),
    updatedAt: new Date('2026-12-10T15:50:00.000Z'),
  },

  // 3. Scheduled in the future (should be skipped by current cron tick)
  notYetDueInvoice: {
    id: 'q-rec-003',
    invoiceNumber: 'INV-2026-000103',
    tin: '0045678912',
    totalAmount: '890.00',
    status: QueueSyncStatus.RETRYING,
    retryCount: 1,
    maxRetries: 5,
    nextRetryAt: new Date('2026-12-10T16:15:00.000Z'),
    lastError: 'ECONNREFUSED: Local offline mode active',
    irn: null,
    qrPayload: null,
    createdAt: new Date('2026-12-10T15:59:00.000Z'),
    updatedAt: new Date('2026-12-10T15:59:30.000Z'),
  },

  // 4. Exhausted max retries (dead-letter / manual intervention required)
  exhaustedFailedInvoice: {
    id: 'q-rec-004',
    invoiceNumber: 'INV-2026-000104',
    tin: '0076543210',
    totalAmount: '12500.00',
    status: QueueSyncStatus.FAILED,
    retryCount: 5,
    maxRetries: 5,
    nextRetryAt: null,
    lastError: 'Max retry attempts (5) exceeded: Offline queue locked',
    irn: null,
    qrPayload: null,
    createdAt: new Date('2026-12-10T14:00:00.000Z'),
    updatedAt: new Date('2026-12-10T15:45:00.000Z'),
  },

  // 5. Successfully synced via local mock or recovered connection
  syncedInvoice: {
    id: 'q-rec-005',
    invoiceNumber: 'INV-2026-000105',
    tin: '0011223344',
    totalAmount: '2300.00',
    status: QueueSyncStatus.SYNCED,
    retryCount: 1,
    maxRetries: 5,
    nextRetryAt: null,
    lastError: null,
    irn: 'IRN-MOCK-20261210-000105',
    qrPayload: 'OFFLINE-MOCK-SIG::INV-2026-000105::2300.00',
    createdAt: new Date('2026-12-10T15:10:00.000Z'),
    updatedAt: new Date('2026-12-10T15:12:00.000Z'),
  },
};

export const mockOfflineGatewaySuccess = (invoiceNumber: string, amount: string) => ({
  acknowledged: true,
  mode: 'OFFLINE_MOCK',
  irn: `IRN-MOCK-${invoiceNumber}`,
  qrPayload: `OFFLINE-MOCK-SIG::${invoiceNumber}::${amount}`,
  signedAt: BASE_MOCK_NOW.toISOString(),
});
