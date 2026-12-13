import { describe, expect, it } from 'vitest';

import { TenantContext } from './tenant-context';
import { applyTenantScope } from './tenant-scope';

const ctx: TenantContext = {
  tenantId: 'tenant-1',
  organizationUnitId: 'org-1',
  userId: 'user-1',
  correlationId: 'corr-1',
  roles: ['ACCOUNTANT'],
};

describe('applyTenantScope', () => {
  it('forces tenant/org scope and hides soft-deleted rows on reads', () => {
    const out = applyTenantScope({ where: { status: 'PAID', tenantId: 'evil' } }, ctx, 'findMany');
    expect(out.where).toEqual({
      status: 'PAID',
      tenantId: 'tenant-1',
      organizationUnitId: 'org-1',
      deletedAt: null,
    });
  });

  it('preserves an explicit deletedAt filter', () => {
    const out = applyTenantScope({ where: { deletedAt: { not: null } } }, ctx, 'findMany');
    expect(out.where?.deletedAt).toEqual({ not: null });
  });

  it('stamps tenant/org on create', () => {
    const out = applyTenantScope({ data: { name: 'Cash' } }, ctx, 'create');
    expect(out.data).toEqual({ name: 'Cash', tenantId: 'tenant-1', organizationUnitId: 'org-1' });
  });

  it('stamps every row on createMany', () => {
    const out = applyTenantScope({ data: [{ code: '1000' }, { code: '2000' }] }, ctx, 'createMany');
    expect(out.data).toEqual([
      { code: '1000', tenantId: 'tenant-1', organizationUnitId: 'org-1' },
      { code: '2000', tenantId: 'tenant-1', organizationUnitId: 'org-1' },
    ]);
  });

  it('scopes update where clauses', () => {
    const out = applyTenantScope({ where: { id: 'acc-1' } }, ctx, 'update');
    expect(out.where).toEqual({ id: 'acc-1', tenantId: 'tenant-1', organizationUnitId: 'org-1' });
  });
});
