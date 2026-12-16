import { describe, it, expect, beforeEach, vi } from 'vitest';

import { ShardBalancerService } from '../shard-balancer.service';

const redisMocks = vi.hoisted(() => ({
  set: vi.fn(),
  del: vi.fn(),
}));

vi.mock('ioredis', () => ({
  default: class {
    set = redisMocks.set;
    del = redisMocks.del;
  },
}));

describe('ShardBalancerService', () => {
  let balancer: ShardBalancerService;

  beforeEach(() => {
    vi.clearAllMocks();
    redisMocks.set.mockResolvedValue('OK');
    redisMocks.del.mockResolvedValue(1);
    balancer = new ShardBalancerService();
  });

  it('should abort migration and release lock on destination failure', async () => {
    const command = { tenantId: 't-fail', sourceShardHostId: 'shard-node-01', targetShardHostId: 'shard-node-02', targetConnectionString: 'postgresql://user:pass@localhost:5434/shard-node-02' };
    const outcome = await balancer.executeLiveMigration(command);
    expect(outcome).toBe(false);
    expect(redisMocks.del).toHaveBeenCalledWith('tenant:t-fail:write_lock');
  });
});
