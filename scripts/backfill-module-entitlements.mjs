#!/usr/bin/env node
/**
 * backfill-module-entitlements.mjs — G5 pre-rollout backfill (dry-run default)
 *
 * Ensures every company's CORE system modules are enabled, matching
 * ModuleBootstrapService.DEFAULT_MODULES (isCore: sales, purchases,
 * banking, items, double-entry, tax — seeded enabled at company creation).
 * Companies created before seeding, restored from backups, or with drifted
 * rows may have disabled/missing core rows; once ModuleGuard is applied to
 * core-backed controllers those companies would 403. Run this BEFORE
 * enabling ModuleGuard enforcement.
 *
 * Dry-run (default): prints the per-company plan, changes nothing.
 *   OVDS_TOKEN=<superadmin-jwt> node scripts/backfill-module-entitlements.mjs
 * Apply:
 *   OVDS_TOKEN=<superadmin-jwt> node scripts/backfill-module-entitlements.mjs --apply
 * Non-core waves (e.g. before ModuleGuard rollout to hr/payroll):
 *   OVDS_TOKEN=… node scripts/backfill-module-entitlements.mjs --modules hr,payroll,employees [--apply]
 *
 * Requires a SUPERADMIN/SPURADMIN token (lists all companies and toggles
 * modules across tenants via x-company-id).
 */
const CORE_MODULES = ['sales', 'purchases', 'banking', 'items', 'double-entry', 'tax'];

function parseArgs(argv) {
  const out = { _: [], flags: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) { out.flags[key] = next; i++; }
      else out.flags[key] = true;
    } else out._.push(a);
  }
  return out;
}

const { flags } = parseArgs(process.argv.slice(2));
const apiUrl = (flags['api-url'] || process.env.OVDS_API_URL || 'http://localhost:4000/api').replace(/\/+$/, '');
const token = flags.token || process.env.OVDS_TOKEN || '';
const apply = !!flags.apply;
const onlyCompany = flags['company-id'] || '';
const TARGET_MODULES = flags.modules
  ? String(flags.modules).split(',').map((s) => s.trim()).filter(Boolean)
  : CORE_MODULES;

if (!token) {
  console.error('Error: OVDS_TOKEN (super-admin JWT) is required.  Usage: OVDS_TOKEN=… node scripts/backfill-module-entitlements.mjs [--apply]');
  process.exit(1);
}

async function request(method, path, body, extraHeaders = {}) {
  const res = await fetch(`${apiUrl}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...extraHeaders },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let parsed = null;
  try { parsed = JSON.parse(text); } catch { parsed = { raw: text }; }
  if (!res.ok) throw new Error(`${method} ${path} -> HTTP ${res.status}: ${parsed?.message || text}`);
  return parsed;
}

/** Dual-shape unwrap: {data:[…]} | {data:{data:[…],pagination}} | […]. */
function unwrapList(body) {
  const payload = body?.data ?? body;
  if (Array.isArray(payload)) return { rows: payload, pagination: body?.pagination ?? null };
  if (Array.isArray(payload?.data)) return { rows: payload.data, pagination: payload.pagination ?? body?.pagination ?? null };
  return { rows: [], pagination: null };
}

async function listAllCompanies() {
  const all = [];
  let page = 1;
  for (;;) {
    const body = await request('GET', `/companies?page=${page}&limit=100`);
    const { rows, pagination } = unwrapList(body);
    all.push(...rows);
    const pages = pagination?.pages ?? 1;
    if (page >= pages || rows.length === 0) break;
    page++;
  }
  return all;
}

async function main() {
  console.log(`Backfill module entitlements — ${apply ? 'APPLY' : 'DRY RUN'} (api: ${apiUrl})`);
  console.log(`Modules ensured enabled: ${TARGET_MODULES.join(', ')}\n`);

  const companies = (await listAllCompanies()).filter((c) => !onlyCompany || c.id === onlyCompany);
  console.log(`Companies: ${companies.length}\n`);

  let companiesToChange = 0;
  let togglesApplied = 0;

  for (const company of companies) {
    const body = await request('GET', '/system/modules', undefined, { 'x-company-id': company.id });
    const { rows } = unwrapList(body);
    const enabled = new Set(rows.filter((m) => m?.isEnabled).map((m) => m.name));
    const missing = TARGET_MODULES.filter((k) => !enabled.has(k));

    if (missing.length === 0) {
      console.log(`  ✓ ${company.name} (${company.id}) — core modules already enabled`);
      continue;
    }

    companiesToChange++;
    console.log(`  • ${company.name} (${company.id}) — enable: ${missing.join(', ')}`);

    if (apply) {
      for (const moduleName of missing) {
        await request('POST', '/system/modules/toggle', { moduleName, enabled: true }, { 'x-company-id': company.id });
        togglesApplied++;
      }
    }
  }

  console.log(
    apply
      ? `\nDone. ${companiesToChange} compan${companiesToChange === 1 ? 'y' : 'ies'} updated, ${togglesApplied} toggle(s) applied.`
      : `\nDry run complete. ${companiesToChange} compan${companiesToChange === 1 ? 'y' : 'ies'} would change. Re-run with --apply to enable core modules.`,
  );
}

main().catch((e) => { console.error(`Error: ${e.message}`); process.exit(1); });
