-- PostgreSQL Row-Level Security for svc-core-ledger (SKILL.md §2.1).
--
-- Apply AFTER `prisma migrate deploy` creates the tables, e.g.:
--   psql "$DATABASE_URL" -f apps/svc-core-ledger/prisma/rls.sql
--
-- Defense in depth: the Prisma $extends client already scopes every query
-- by tenantId/organizationUnitId (src/common/tenant-scope.ts); these
-- policies make a cross-tenant leak impossible even if application code
-- forgets a where clause.
--
-- Prerequisites / contract:
-- * The application database role must NOT be a superuser and must NOT
--   have BYPASSRLS (RLS, including FORCE below, is skipped for superusers).
-- * Every transaction must set transaction-local GUCs first —
--   PrismaService.runInTransaction does this via src/prisma/rls-context.ts:
--     set_config('app.tenant_id', <uuid>, true)
--     set_config('app.organization_unit_id', <uuid>, true)
--   System jobs (outbox relay, recurring sweep) instead set
--   set_config('app.is_system_job', 'true', true) via runSystemTransaction.
-- * Unset GUCs fail closed: NULLIF(...,'')::uuid is NULL, comparisons are
--   never true, and no rows are visible or writable.

DO $$
DECLARE
  t text;
  -- Tables carrying both tenantId and organizationUnitId (see schema.prisma).
  tenant_tables text[] := ARRAY[
    'accounts', 'bank_accounts', 'fiscal_periods', 'contacts', 'tax_rates',
    'items', 'documents', 'document_items', 'document_item_taxes',
    'transactions', 'journal_entries', 'journal_lines',
    'recurring_schedules', 'outbox_events', 'processed_events', 'audit_logs'
  ];
BEGIN
  FOREACH t IN ARRAY tenant_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);

    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I '
      || 'USING ("tenantId" = NULLIF(current_setting(''app.tenant_id'', true), '''')::uuid '
      || '   AND "organizationUnitId" = NULLIF(current_setting(''app.organization_unit_id'', true), '''')::uuid) '
      || 'WITH CHECK ("tenantId" = NULLIF(current_setting(''app.tenant_id'', true), '''')::uuid '
      || '   AND "organizationUnitId" = NULLIF(current_setting(''app.organization_unit_id'', true), '''')::uuid)',
      t
    );

    -- Permissive bypass for cross-tenant system jobs only (see header).
    EXECUTE format(
      'CREATE POLICY system_job_bypass ON %I '
      || 'USING (current_setting(''app.is_system_job'', true) = ''true'') '
      || 'WITH CHECK (current_setting(''app.is_system_job'', true) = ''true'')',
      t
    );
  END LOOP;
END
$$;

-- organization_units is the unit itself: scoped by tenantId only.
ALTER TABLE organization_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_units FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON organization_units
  USING ("tenantId" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenantId" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

CREATE POLICY system_job_bypass ON organization_units
  USING (current_setting('app.is_system_job', true) = 'true')
  WITH CHECK (current_setting('app.is_system_job', true) = 'true');
