#!/usr/bin/env node
/**
 * ovds-cli — manage OVDS Companies and Modules/Apps from the terminal.
 *
 * Zero-dependency (Node >= 18, global fetch). Talks to the NestJS API
 * (global prefix `api`, default http://localhost:4000/api).
 *
 *   OVDS_API_URL=http://localhost:4000/api OVDS_TOKEN=<jwt> \
 *     node scripts/ovds-cli.mjs company list
 *
 * Commands (space and artisan-style `:` forms are equivalent):
 *   company list|show|create|update|delete
 *   module  list|show|enable|disable|check
 *   app     list|install|uninstall|installations
 *   license status|verify
 *   health
 */
import { execSync } from 'node:child_process';

const DEFAULT_API_URL = 'http://localhost:4000/api';

function parseArgs(argv) {
  const out = { _: [], flags: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) { out.flags[key] = next; i++; }
      else out.flags[key] = true;
    } else if (a === '-h') {
      out.flags.help = true;
    } else {
      out._.push(a);
    }
  }
  return out;
}

const HELP = `ovds-cli — OVDS Companies & Modules administration

Usage:
  node scripts/ovds-cli.mjs [options] <command> [args]

Global options:
  --api-url <url>        API base incl. prefix (env OVDS_API_URL, default http://localhost:4000/api)
  --token <jwt>          Bearer token (env OVDS_TOKEN)
  --company-id <id>      Send as x-company-id header (env OVDS_COMPANY_ID; super-admins may target any tenant)
  --json                 Print raw JSON response
  -h, --help             Show this help

Companies (canonical API: GET/POST/PATCH/DELETE /api/companies):
  company list [--page 1] [--limit 25] [--search <text>]
  company show <id>
  company create --name "<name>" --type PLC [--tin <10-digit>] [--currency ETB] [--language en] [--location <text>]
  company update <id> [--name <name>] [--tin <tin>] [--currency ETB] [--location <text>] ...
  company delete <id> [--yes]          (super-admin only on the server)
company disable <id> / company enable <id>     (super-admin only)
company bulk <id,id,...> --disable|--enable    (super-admin only)
company members <id> [--add <userId> [--role <ROLE>] | --remove <userId>]
  company modules <id>                 List system modules enabled for a company

Modules / system modules (GET /api/system/modules, POST /api/system/modules/toggle):
  module list [--enabled-only]         (add --enabled-only to show only enabled modules)
  module show <alias>
  module enable <alias>                --company-id <id> to target a tenant (super-admin)
  module disable <alias>
  module check <alias>                 (GET /api/settings/modules/check)
  module register <alias> [--name "<Display Name>"] [--description <text>] [--icon <name>] [--core]
  module create <alias> ["<Display Name>"] [--execute]   Scaffold Nx libs (packages/modules/<alias>)
                                       + register in catalog. Without --execute, prints commands only.

Apps / App Store (GET/POST/DELETE /api/appstore/...):
  app list [--category <cat>] [--search <text>] [--free]
  app installations
  app install <appIdOrSlug>
  app uninstall <installationId>
  app buy <slug> --phone <+251…> --first <name> --last <name> --email <e@mail>
                    [--gateway chapa|telebirr] [--company-id <id>]
                    Starts a paid checkout; prints the gateway checkoutUrl.

Licensing:
  license status [--company-id <id>]   license verify
  license refresh [--company-id <id>]  Re-verify + re-apply entitlements (optional central sync)

Diagnostics:
  doctor                               Probe API reachability + token validity, print checklist

Artisan-style aliases: company:list, module:enable <alias> [companyId], module:disable, ...

Examples:
  OVDS_TOKEN=... node scripts/ovds-cli.mjs company list --json
  node scripts/ovds-cli.mjs module:enable payroll --company-id <company-uuid>
  node scripts/ovds-cli.mjs app install telebirr-pay --company-id <company-uuid>
`;

let cfg = { apiUrl: DEFAULT_API_URL, token: '', companyId: '', json: false };
function resolveCfg(flags) {
  cfg = {
    apiUrl: (flags['api-url'] || process.env.OVDS_API_URL || DEFAULT_API_URL).replace(/\/+$/, ''),
    token: flags.token || process.env.OVDS_TOKEN || '',
    companyId: flags['company-id'] || process.env.OVDS_COMPANY_ID || '',
    json: !!flags.json,
  };
}

async function request(method, path, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (cfg.token) headers.Authorization = `Bearer ${cfg.token}`;
  if (cfg.companyId) headers['x-company-id'] = cfg.companyId;
  let res;
  try {
    res = await fetch(`${cfg.apiUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (e) {
    throw new Error(`Cannot reach API at ${cfg.apiUrl} (${e.message}). Is the backend running?`);
  }
  const text = await res.text();
  let parsed = null;
  try { parsed = JSON.parse(text); } catch { parsed = { raw: text }; }
  if (!res.ok) {
    const msg = parsed?.message || parsed?.error || text || res.statusText;
    throw new Error(`${method} ${path} -> HTTP ${res.status}: ${msg}`);
  }
  return parsed;
}

function print(data) {
  if (cfg.json) { console.log(JSON.stringify(data, null, 2)); return; }
  const payload = data?.data ?? data;
  if (Array.isArray(payload)) {
    if (payload.length === 0) { console.log('(empty)'); return; }
    const keys = Object.keys(payload[0]).slice(0, 7);
    const width = (k) => Math.max(k.length, ...payload.map((r) => String(r?.[k] ?? '').length));
    const cols = keys.map((k) => ({ k, w: Math.min(width(k), 42) }));
    console.log(cols.map((c) => String(c.k).padEnd(c.w)).join('  '));
    console.log(cols.map((c) => '-'.repeat(c.w)).join('  '));
    for (const row of payload) {
      console.log(cols.map((c) => String(row?.[c.k] ?? '').slice(0, c.w).padEnd(c.w)).join('  '));
    }
    return;
  }
  console.log(JSON.stringify(payload, null, 2));
}

const WRITABLE = ['name', 'type', 'tin', 'vatNumber', 'language', 'currencyCode', 'location', 'industry', 'businessType', 'subdomain', 'environment'];

async function cmdCompany(action, args, flags) {
  if (action === 'list') {
    const q = new URLSearchParams();
    if (flags.page) q.set('page', flags.page);
    if (flags.limit) q.set('limit', flags.limit);
    if (flags.search) q.set('search', flags.search);
    const qs = q.toString();
    return request('GET', `/companies${qs ? `?${qs}` : ''}`);
  }
  if (action === 'show') {
    if (!args[0]) throw new Error('Usage: company show <id>');
    return request('GET', `/companies/${encodeURIComponent(args[0])}`);
  }
  if (action === 'create') {
    const body = {};
    for (const k of WRITABLE) if (flags[k] !== undefined) body[k] = flags[k];
    if (flags.currency) body.currencyCode = flags.currency;
    if (!body.name || !body.type) throw new Error('Usage: company create --name "<name>" --type PLC [--tin ...] [--currency ETB]');
    return request('POST', '/companies', body);
  }
  if (action === 'update') {
    if (!args[0]) throw new Error('Usage: company update <id> [--name ...] [--tin ...]');
    const body = {};
    for (const k of WRITABLE) if (flags[k] !== undefined) body[k] = flags[k];
    if (flags.currency) body.currencyCode = flags.currency;
    if (Object.keys(body).length === 0) throw new Error('Nothing to update — pass --name/--tin/--currency/...');
    return request('PATCH', `/companies/${encodeURIComponent(args[0])}`, body);
  }
  if (action === 'modules') {
    const id = args[0] || cfg.companyId;
    if (!id) throw new Error('Usage: company modules <id>');
    cfg.companyId = id;
    return request('GET', '/system/modules');
  }
  if (action === 'disable' || action === 'enable') {
    if (!args[0]) throw new Error(`Usage: company ${action} <id> (super-admin only)`);
    return request('POST', `/companies/${encodeURIComponent(args[0])}/${action}`);
  }
  if (action === 'bulk') {
    const ids = (args[0] || flags.ids || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!ids.length || (!flags.disable && !flags.enable)) {
      throw new Error('Usage: company bulk <id,id,...> (--disable|--enable) (super-admin only)');
    }
    return request('POST', '/companies/bulk', { ids, isActive: !!flags.enable });
  }
  if (action === 'members') {
    const id = args[0];
    if (!id) throw new Error('Usage: company members <id> [--add <userId> [--role <ROLE>] | --remove <userId>]');
    if (flags.add) {
      return request('POST', `/companies/${encodeURIComponent(id)}/members`, {
        userId: flags.add,
        ...(flags.role ? { role: flags.role } : {}),
      });
    }
    if (flags.remove) {
      return request('DELETE', `/companies/${encodeURIComponent(id)}/members/${encodeURIComponent(flags.remove)}`);
    }
    return request('GET', `/companies/${encodeURIComponent(id)}/members`);
  }
  if (action === 'delete') {
    if (!args[0]) throw new Error('Usage: company delete <id> [--yes]');
    if (!flags.yes) throw new Error(`Refusing to delete ${args[0]} without --yes (hard delete, cascades to tenant data; server also requires super-admin).`);
    return request('DELETE', `/companies/${encodeURIComponent(args[0])}`);
  }
  throw new Error(`Unknown company action "${action}". Try: list|show|create|update|delete|modules|disable|enable|bulk|members`);
}

async function cmdModule(action, args, flags) {
  if (action === 'list') {
    const res = await request('GET', '/system/modules');
    if (flags['enabled-only'] || flags.enabled) {
      const rows = Array.isArray(res?.data) ? res.data : [];
      return { success: true, data: rows.filter((m) => m?.isEnabled) };
    }
    return res;
  }
  if (action === 'show') {
    if (!args[0]) throw new Error('Usage: module show <alias>');
    return request('GET', `/system/modules/${encodeURIComponent(args[0])}`);
  }
  if (action === 'enable' || action === 'disable') {
    const alias = args[0];
    if (!alias) throw new Error(`Usage: module ${action} <alias> [--company-id <id>]`);
    // Artisan-style positional company id: module:enable payroll <companyId>
    if (args[1] && !cfg.companyId) cfg.companyId = args[1];
    return request('POST', '/system/modules/toggle', { moduleName: alias, enabled: action === 'enable' });
  }
  if (action === 'check') {
    const alias = args[0];
    if (!alias) throw new Error('Usage: module check <alias> [--company-id <id>]');
    const q = new URLSearchParams({ moduleKey: alias });
    if (cfg.companyId) q.set('companyId', cfg.companyId);
    return request('GET', `/settings/modules/check?${q}`);
  }
  if (action === 'register') {
    const alias = (args[0] || '').toLowerCase();
    if (!alias) throw new Error('Usage: module register <alias> [--name "<Display Name>"] [--core]');
    const body = { key: alias };
    if (flags.name) body.displayName = flags.name;
    if (flags.description) body.description = flags.description;
    if (flags.icon) body.icon = flags.icon;
    if (flags.core) body.isCore = true;
    return request('POST', '/system/modules/register', body);
  }
  if (action === 'create') {
    const alias = (args[0] || '').toLowerCase();
    if (!/^[a-z][a-z0-9-]*$/.test(alias)) {
      throw new Error('Usage: module create <alias> ["<Display Name>"] [--execute]  (alias: ^[a-z][a-z0-9-]*$)');
    }
    const displayName = args[1] || flags.name || alias.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    const cmds = [
      `npx nx g @nx/nest:library ${alias}-api --directory=packages/modules/${alias}-api --no-interactive`,
      `npx nx g @nx/react:library ${alias}-ui --directory=packages/modules/${alias}-ui --no-interactive`,
    ];
    if (flags.execute) {
      for (const c of cmds) { console.log(`> ${c}`); execSync(c, { stdio: 'inherit' }); }
    } else {
      console.log('Dry run — scaffold commands (pass --execute to run):');
      for (const c of cmds) console.log(`  ${c}`);
    }
    const body = { key: alias, displayName };
    if (flags.description) body.description = flags.description;
    if (flags.icon) body.icon = flags.icon;
    if (flags.core) body.isCore = true;
    const registered = await request('POST', '/system/modules/register', body);
    console.log(`Registered module "${alias}" (${displayName}) in catalog.`);
    console.log('Next: add @RequireModule(\'' + alias + '\') + ModuleGuard to its controllers,');
    console.log('      wire its lazy route in apps/frontend/src/app.tsx, then `module enable ' + alias + '`.');
    return registered;
  }
  throw new Error(`Unknown module action "${action}". Try: list|show|enable|disable|check|register|create`);
}

async function cmdApp(action, args, flags) {
  if (action === 'list') {
    const q = new URLSearchParams();
    if (flags.category) q.set('category', flags.category);
    if (flags.search) q.set('search', flags.search);
    if (flags.free) q.set('free', 'true');
    const qs = q.toString();
    return request('GET', `/appstore/apps${qs ? `?${qs}` : ''}`);
  }
  if (action === 'install') {
    if (!args[0]) throw new Error('Usage: app install <appIdOrSlug> [--company-id <id>]');
    return request('POST', '/appstore/installations', { appId: args[0] });
  }
  if (action === 'installations') return request('GET', '/appstore/installations');
  if (action === 'uninstall') {
    if (!args[0]) throw new Error('Usage: app uninstall <installationId>');
    return request('DELETE', `/appstore/installations/${encodeURIComponent(args[0])}`);
  }
  if (action === 'buy') {
    const slug = args[0];
    if (!slug || !flags.phone || !flags.first || !flags.last || !flags.email) {
      throw new Error('Usage: app buy <slug> --phone <+251…> --first <name> --last <name> --email <e@mail> [--gateway chapa|telebirr]');
    }
    const gateway = (flags.gateway || 'chapa').toLowerCase();
    const body = { appSlug: slug, customerPhone: flags.phone, firstName: flags.first, lastName: flags.last, email: flags.email };
    if (flags['return-url']) body.returnUrl = flags['return-url'];
    if (gateway === 'telebirr') {
      const { firstName, lastName, returnUrl, ...tb } = body;
      return request('POST', '/payments/telebirr/module-checkout', { ...tb, customerEmail: flags.email });
    }
    if (gateway !== 'chapa') throw new Error(`Unknown gateway "${gateway}" (expected chapa|telebirr)`);
    return request('POST', '/payments/chapa/module-checkout', body);
  }
  throw new Error(`Unknown app action "${action}". Try: list|install|uninstall|installations|buy`);
}

async function cmdLicense(action, flags) {
  const q = cfg.companyId ? `?companyId=${encodeURIComponent(cfg.companyId)}` : '';
  if (action === 'status') return request('GET', `/platform/license/status${q}`);
  if (action === 'verify') return request('GET', `/platform/license/verify${q}`);
  if (action === 'refresh') return request('POST', `/platform/license/refresh${q}`, {});
  throw new Error(`Unknown license action "${action}". Try: status|verify|refresh`);
}

async function cmdDoctor() {
  const checks = [];
  const add = (name, ok, detail) => checks.push({ name, ok, detail });

  add('node', process.versions.node && Number(process.versions.node.split('.')[0]) >= 18, `v${process.versions.node} (>=18 required)`);
  add('api-url', !!cfg.apiUrl, cfg.apiUrl);
  add('token', !!cfg.token, cfg.token ? `present (${cfg.token.length} chars)` : 'missing — set OVDS_TOKEN or pass --token');

  // Decode (not verify) JWT payload for a role/expiry hint.
  if (cfg.token) {
    try {
      const payload = JSON.parse(Buffer.from(cfg.token.split('.')[1], 'base64url').toString('utf8'));
      const exp = payload.exp ? new Date(payload.exp * 1000).toISOString() : 'n/a';
      add('token-payload', true, `role=${payload.role || payload.realm_role || '—'} exp=${exp}`);
      if (payload.exp && payload.exp * 1000 <= Date.now()) add('token-expiry', false, 'EXPIRED — log in again and refresh OVDS_TOKEN');
    } catch {
      add('token-payload', false, 'token is not a decodable JWT');
    }
  }

  const probe = async (label, url, headers = {}) => {
    try {
      const res = await fetch(url, { headers });
      add(label, res.ok, `HTTP ${res.status} ${url}`);
      return res.status;
    } catch (e) {
      add(label, false, `unreachable: ${e.message} (${url})`);
      return 0;
    }
  };

  const base = cfg.apiUrl.replace(/\/api$/, '');
  await probe('health-live', `${base}/health/live`);
  if (cfg.token) {
    const auth = { Authorization: `Bearer ${cfg.token}` };
    if (cfg.companyId) auth['x-company-id'] = cfg.companyId;
    const status = await probe('companies-list', `${cfg.apiUrl}/companies?limit=1`, auth);
    if (status === 401 || status === 403) add('token-validity', false, 'API rejected the token (401/403) — re-login as ADMIN+ and refresh OVDS_TOKEN');
    const modStatus = await probe('modules-list', `${cfg.apiUrl}/system/modules`, auth);
    if (modStatus === 401 || modStatus === 403) add('modules-access', false, 'token lacks module-read roles (ADMIN/FINANCE/EMPLOYEE or super-admin)');
  }

  const ok = checks.every((c) => c.ok);
  if (!cfg.json) {
    for (const c of checks) console.log(`${c.ok ? '✓' : '✗'} ${c.name} — ${c.detail}`);
    console.log(ok ? '\nDoctor: all checks passed.' : '\nDoctor: issues found (see ✗ above).');
  }
  if (!ok) process.exitCode = 1;
  return { ok, checks };
}

async function main() {
  const { _, flags } = parseArgs(process.argv.slice(2));
  resolveCfg(flags);
  if (flags.help || _.length === 0) { console.log(HELP); return; }

  // Normalise artisan-style "module:enable" / "company:list" forms.
  if (_[0] && _[0].includes(':')) {
    const [g, a] = _[0].split(':');
    _[0] = g;
    _.splice(1, 0, a);
  }
  const [group, action, ...rest] = _;

  let result;
  switch (group) {
    case 'company': result = await cmdCompany(action, rest, flags); break;
    case 'module': result = await cmdModule(action, rest, flags); break;
    case 'app': result = await cmdApp(action, rest, flags); break;
    case 'license': result = await cmdLicense(action, flags); break;
    case 'doctor': result = await cmdDoctor(); break;
    case 'health': {
      const base = cfg.apiUrl.replace(/\/api$/, '');
      result = await request('GET', '/health/live').catch(async () => {
        const r = await fetch(`${base}/health/live`);
        return { status: r.status, note: `probed ${base}/health/live (no /api prefix)` };
      });
      break;
    }
    default:
      console.log(HELP);
      throw new Error(`Unknown command "${group}".`);
  }
  if (group !== 'doctor' || cfg.json) print(result);
}

main().catch((e) => { console.error(`Error: ${e.message}`); process.exit(1); });
