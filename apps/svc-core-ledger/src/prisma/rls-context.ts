// PostgreSQL RLS context (SKILL.md §2.1 second layer): every transaction
// sets transaction-local GUCs via set_config(..., is_local=true) so the
// policies in prisma/rls.sql can match rows to the caller's tenant. Values
// are bound parameters — never string-interpolated — and is_local=true
// guarantees they vanish at COMMIT/ROLLBACK, so pooled connections can
// never leak one tenant's context into another tenant's transaction.

export interface RlsTxPort {
  $executeRaw: (query: TemplateStringsArray, ...values: unknown[]) => Promise<number>;
}

export interface RlsScope {
  tenantId: string;
  organizationUnitId: string;
}

export async function applyRlsContext(tx: RlsTxPort, scope: RlsScope): Promise<void> {
  await tx.$executeRaw`SELECT set_config('app.tenant_id', ${scope.tenantId}, true)`;
  await tx.$executeRaw`SELECT set_config('app.organization_unit_id', ${scope.organizationUnitId}, true)`;
}

// System jobs (outbox relay, recurring sweep) run outside any gateway
// request and must touch rows across tenants. prisma/rls.sql grants a
// permissive bypass policy gated on this GUC; only code paths in
// PrismaService.runSystemTransaction may set it.
export async function applySystemJobContext(tx: RlsTxPort): Promise<void> {
  await tx.$executeRaw`SELECT set_config('app.is_system_job', 'true', true)`;
}
