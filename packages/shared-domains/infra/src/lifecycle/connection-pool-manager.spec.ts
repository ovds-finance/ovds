import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ConnectionPoolManager } from '@ovds/infra/lifecycle/connection-pool-manager';

function poolSize(pool: ConnectionPoolManager): number {
  return (pool as unknown as { activePools: Map<string, unknown> }).activePools.size;
}

describe('ConnectionPoolManager', () => {
  let pool: ConnectionPoolManager;

  beforeEach(() => {
    pool = new ConnectionPoolManager();
  });

  afterEach(async () => {
    await pool.onModuleDestroy();
  });

  it('should initialize with empty pool', () => {
    expect(poolSize(pool)).toBe(0);
  });

  it('should create and cache a client per tenant', async () => {
    const client1 = await pool.getClientForTenant('tenant-1', 'postgresql://u:p@localhost:5432/db');
    expect(client1).toBeDefined();
    expect(poolSize(pool)).toBe(1);

    const client2 = await pool.getClientForTenant('tenant-1', 'postgresql://u:p@localhost:5432/db');
    expect(client2).toBe(client1);
    expect(poolSize(pool)).toBe(1);
  });

  it('should create separate clients for different tenants', async () => {
    const client1 = await pool.getClientForTenant('tenant-1', 'postgresql://u:p@localhost:5432/db');
    const client2 = await pool.getClientForTenant('tenant-2', 'postgresql://u:p@localhost:5432/db');
    expect(client2).not.toBe(client1);
    expect(poolSize(pool)).toBe(2);
  });

  it('onModuleDestroy should close all connections', async () => {
    const client1 = await pool.getClientForTenant('tenant-1', 'postgresql://u:p@localhost:5432/db');
    await pool.getClientForTenant('tenant-2', 'postgresql://u:p@localhost:5432/db');
    const disconnectSpy = vi.spyOn(client1, '$disconnect');

    await pool.onModuleDestroy();
    expect(disconnectSpy).toHaveBeenCalled();
    expect(poolSize(pool)).toBe(0);
  });
});
