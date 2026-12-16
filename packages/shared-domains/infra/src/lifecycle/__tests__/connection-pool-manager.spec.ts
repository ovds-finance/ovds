import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

import { ConnectionPoolManager } from '../connection-pool-manager';

describe('ConnectionPoolManager', () => {
  let poolManager: ConnectionPoolManager;

  beforeEach(() => { vi.useFakeTimers(); poolManager = new ConnectionPoolManager(); });
  afterEach(async () => { await poolManager.onModuleDestroy(); vi.useRealTimers(); vi.clearAllMocks(); });

  it('should keep active pools during routine sweeps', async () => {
    await poolManager.getClientForTenant('t1', 'postgresql://u:p@localhost:5432/db');
    await vi.advanceTimersByTimeAsync(4 * 60 * 1000);
    const pools = (poolManager as unknown as { activePools: Map<string, unknown> }).activePools;
    expect(pools.has('t1')).toBe(true);
  });

  it('should reclaim idle connections past timeout', async () => {
    const client = await poolManager.getClientForTenant('t2', 'postgresql://u:p@localhost:5432/db');
    const spy = vi.spyOn(client, '$disconnect');
    await vi.advanceTimersByTimeAsync(21 * 60 * 1000);
    const pools = (poolManager as unknown as { activePools: Map<string, unknown> }).activePools;
    expect(pools.has('t2')).toBe(false);
    expect(spy).toHaveBeenCalled();
  });
});
