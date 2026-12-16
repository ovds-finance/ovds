import { describe, it, expect, vi } from 'vitest';
import type { PrismaClient } from '@ovds/database';

import { ResilientConnector } from '@ovds/infra/lifecycle/resilient-connector';

function mockClient(connect: ReturnType<typeof vi.fn>): PrismaClient {
  return { $connect: connect } as unknown as PrismaClient;
}

describe('ResilientConnector', () => {
  it('connects on first attempt when the client is healthy', async () => {
    const connect = vi.fn().mockResolvedValue(undefined);
    await ResilientConnector.connectWithRetry(mockClient(connect), 3, 1);
    expect(connect).toHaveBeenCalledTimes(1);
  });

  it('retries with backoff until the client connects', async () => {
    const connect = vi.fn()
      .mockRejectedValueOnce(new Error('down'))
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValue(undefined);
    await ResilientConnector.connectWithRetry(mockClient(connect), 5, 1);
    expect(connect).toHaveBeenCalledTimes(3);
  });

  it('throws after exhausting retries', async () => {
    const connect = vi.fn().mockRejectedValue(new Error('down'));
    await expect(ResilientConnector.connectWithRetry(mockClient(connect), 3, 1))
      .rejects.toThrow('DB connection failed after 3 attempts.');
    expect(connect).toHaveBeenCalledTimes(3);
  });
});
