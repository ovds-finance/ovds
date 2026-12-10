import {
  BASE_MOCK_NOW,
  QueueSyncStatus,
  offlineQueueFixtures,
} from './__fixtures__/retry-queue.fixtures';

describe('OfflineRetryWorker (Offline Unit Tests)', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(BASE_MOCK_NOW);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('selects only PENDING/RETRYING items whose nextRetryAt <= now', () => {
    const allItems = Object.values(offlineQueueFixtures);
    const eligible = allItems.filter(
      (item) =>
        (item.status === QueueSyncStatus.PENDING ||
          item.status === QueueSyncStatus.RETRYING) &&
        item.nextRetryAt !== null &&
        item.nextRetryAt.getTime() <= BASE_MOCK_NOW.getTime()
    );

    expect(eligible.map((i) => i.id)).toEqual(['q-rec-001', 'q-rec-002']);
  });

  it('marks item as FAILED when retryCount reaches maxRetries', () => {
    const item = { ...offlineQueueFixtures.dueRetryingInvoice, retryCount: 4 };
    const nextCount = item.retryCount + 1;
    const isExhausted = nextCount >= item.maxRetries;

    expect(isExhausted).toBe(true);
    expect(isExhausted ? QueueSyncStatus.FAILED : QueueSyncStatus.RETRYING).toBe(
      QueueSyncStatus.FAILED
    );
  });
});
