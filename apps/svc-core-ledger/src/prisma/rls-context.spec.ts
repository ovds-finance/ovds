import { describe, expect, it } from 'vitest';

import { applyRlsContext, applySystemJobContext, RlsTxPort } from './rls-context';

function recordingTx(): RlsTxPort & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    $executeRaw: async (query: TemplateStringsArray, ...values: unknown[]) => {
      calls.push(`${query.join('?')} :: ${values.join(',')}`);
      return 1;
    },
  };
}

describe('applyRlsContext', () => {
  it('binds tenant and org unit as transaction-local GUCs', async () => {
    const tx = recordingTx();
    await applyRlsContext(tx, { tenantId: 'tenant-1', organizationUnitId: 'org-1' });

    expect(tx.calls).toEqual([
      "SELECT set_config('app.tenant_id', ?, true) :: tenant-1",
      "SELECT set_config('app.organization_unit_id', ?, true) :: org-1",
    ]);
  });
});

describe('applySystemJobContext', () => {
  it('marks the transaction as a system job', async () => {
    const tx = recordingTx();
    await applySystemJobContext(tx);

    expect(tx.calls).toEqual(["SELECT set_config('app.is_system_job', 'true', true) :: "]);
  });
});
