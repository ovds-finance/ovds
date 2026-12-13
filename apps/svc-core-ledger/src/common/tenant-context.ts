import { AsyncLocalStorage } from 'async_hooks';

// Tenant context propagated by the API gateway (SKILL.md §2.3):
// X-Tenant-ID / X-Organization-Unit-ID / X-User-ID / X-Correlation-Id headers.
// This service NEVER trusts tenant identifiers from request bodies.
export interface TenantContext {
  tenantId: string;
  organizationUnitId: string;
  userId: string | null;
  correlationId: string | null;
  roles: string[];
  // ABAC approval limit (SKILL.md §5.1) as a decimal string, from the
  // gateway-propagated X-Approval-Limit header. Null/absent = no amount is
  // approvable on limit-guarded endpoints.
  approvalLimit?: string | null;
}

export const tenantStorage = new AsyncLocalStorage<TenantContext>();

export function runWithTenant<T>(ctx: TenantContext, fn: () => T): T {
  return tenantStorage.run(ctx, fn);
}

export function getTenantContext(): TenantContext | null {
  return tenantStorage.getStore() ?? null;
}

export function requireTenantContext(): TenantContext {
  const ctx = tenantStorage.getStore();
  if (!ctx?.tenantId || !ctx?.organizationUnitId) {
    throw new Error('Tenant context is missing. Requests must enter through the API gateway with X-Tenant-ID and X-Organization-Unit-ID.');
  }
  return ctx;
}
