import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';

import { ApprovalLimitGuard } from './approval-limit.guard';
import { runWithTenant, TenantContext } from './tenant-context';

function guardFor(field: string | undefined): ApprovalLimitGuard {
  const reflector = { getAllAndOverride: () => field } as unknown as Reflector;
  return new ApprovalLimitGuard(reflector);
}

function contextFor(req: Record<string, unknown>): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => req }),
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
  } as unknown as ExecutionContext;
}

function ctxWithLimit(approvalLimit: string | null): TenantContext {
  return {
    tenantId: 'tenant-1',
    organizationUnitId: 'org-1',
    userId: 'user-1',
    correlationId: null,
    roles: ['BOOKKEEPER'],
    approvalLimit,
  };
}

describe('ApprovalLimitGuard', () => {
  it('passes when the endpoint has no approval-limit metadata', () => {
    const guard = guardFor(undefined);
    expect(guard.canActivate(contextFor({ body: { amount: '999999' } }))).toBe(true);
  });

  it('allows amounts at or under the limit', () => {
    const guard = guardFor('amount');
    runWithTenant(ctxWithLimit('1000'), () => {
      expect(guard.canActivate(contextFor({ body: { amount: '999.9999' } }))).toBe(true);
      expect(guard.canActivate(contextFor({ body: { amount: '1000' } }))).toBe(true);
    });
  });

  it('denies amounts over the limit with 403', () => {
    const guard = guardFor('amount');
    runWithTenant(ctxWithLimit('1000'), () => {
      expect(() => guard.canActivate(contextFor({ body: { amount: '1000.0001' } }))).toThrow(ForbiddenException);
    });
  });

  it('denies any positive amount when no limit was granted', () => {
    const guard = guardFor('amount');
    runWithTenant(ctxWithLimit(null), () => {
      expect(() => guard.canActivate(contextFor({ body: { amount: '0.0001' } }))).toThrow(ForbiddenException);
      expect(guard.canActivate(contextFor({ body: { amount: '0' } }))).toBe(true);
    });
  });

  it('reads the limit from the x-approval-limit header before ALS exists', () => {
    const guard = guardFor('amount');
    const req = { body: { amount: '50' }, headers: { 'x-approval-limit': '40' } };
    expect(() => guard.canActivate(contextFor(req))).toThrow(ForbiddenException);
  });

  it('defers unparseable/missing amounts to DTO validation', () => {
    const guard = guardFor('amount');
    runWithTenant(ctxWithLimit('10'), () => {
      expect(guard.canActivate(contextFor({ body: {} }))).toBe(true);
      expect(guard.canActivate(contextFor({ body: { amount: 'not-a-number' } }))).toBe(true);
    });
  });
});
