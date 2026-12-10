#!/usr/bin/env node
/**
 * sync-nx-tags.mjs
 *
 * Automatically audits and applies OVDS architectural tags (`type:*`, `platform:*`,
 * `scope:*`, `install:*`) to every `project.json` in `apps/`, `packages/`, and
 * `packages/modules/` so `@nx/enforce-module-boundaries` stays synchronized.
 *
 * Usage:
 *   node tools/scripts/sync-nx-tags.mjs          # Apply tags
 *   node tools/scripts/sync-nx-tags.mjs --check  # CI dry-run verification
 */

import fs from 'node:fs';
import path from 'node:path';

const WORKSPACE_ROOT = process.cwd();
const CHECK_ONLY = process.argv.includes('--check');

const TAG_REGISTRY = {
  // =========================================================================
  // 10 APPLICATIONS (apps/*)
  // =========================================================================
  'apps/backend': ['type:app', 'platform:server', 'scope:backend'],
  'apps/pos-pwa': ['type:app', 'platform:server', 'scope:backend'],
  'apps/frontend': ['type:app', 'platform:web', 'scope:frontend'],
  'apps/portal': ['type:app', 'platform:web', 'scope:portal'],
  'apps/ovds-mor': ['type:app', 'platform:web', 'scope:mor'],
  'apps/bank': ['type:app', 'platform:web', 'scope:bank'],
  'apps/external-auditor': ['type:app', 'platform:web', 'scope:external-auditor'],
  'apps/developer': ['type:app', 'platform:web', 'scope:developer'],
  'apps/public': ['type:app', 'platform:web', 'scope:public'],
  'apps/mobile': ['type:app', 'platform:mobile', 'scope:mobile'],

  // =========================================================================
  // 19 PACKAGES (packages/*)
  // =========================================================================
  // Core Infrastructure
  'packages/core': ['type:lib', 'platform:server', 'scope:core'],
  'packages/database': ['type:lib', 'platform:server', 'scope:database'],
  'packages/shared': ['type:lib', 'platform:universal', 'scope:shared'],
  'packages/ui': ['type:lib', 'platform:web', 'scope:ui'],
  'packages/design-system': ['type:lib', 'platform:universal', 'scope:design'],
  'packages/design-tokens': ['type:lib', 'platform:universal', 'scope:design'],
  'packages/contracts': ['type:lib', 'platform:universal', 'scope:contracts'],
  'packages/shared-domains': ['type:lib', 'platform:server', 'scope:infra'],

  // Domain Libraries
  'packages/tax-engine': ['type:lib', 'platform:server', 'scope:domain'],
  'packages/ledger': ['type:lib', 'platform:server', 'scope:domain'],
  'packages/banking': ['type:lib', 'platform:server', 'scope:domain'],
  'packages/declaration': ['type:lib', 'platform:server', 'scope:domain'],
  'packages/integration': ['type:lib', 'platform:server', 'scope:domain'],
  'packages/audit-trail': ['type:lib', 'platform:server', 'scope:domain'],
  'packages/accounting': ['type:lib', 'platform:server', 'scope:domain'],

  // Feature / UI / DDD Packages
  'packages/features': ['type:lib', 'platform:web', 'scope:feature'],
  'packages/domains': ['type:lib', 'platform:universal', 'scope:ddd'],

  // Internal Tooling
  'packages/codename-suite': ['type:lib', 'platform:node', 'scope:tooling'],
  'packages/ovds-mcp': ['type:lib', 'platform:node', 'scope:tooling'],

  // =========================================================================
  // 17 MODULE APPS (packages/modules/*)
  // =========================================================================
  // Core Modules (installType: 'core') — 10
  'packages/modules/accounting': ['type:module', 'platform:server', 'scope:module', 'install:core'],
  'packages/modules/auth': ['type:module', 'platform:server', 'scope:module', 'install:core'],
  'packages/modules/banking': ['type:module', 'platform:server', 'scope:module', 'install:core'],
  'packages/modules/common': ['type:module', 'platform:server', 'scope:module', 'install:core'],
  'packages/modules/items': ['type:module', 'platform:server', 'scope:module', 'install:core'],
  'packages/modules/ledger': ['type:module', 'platform:server', 'scope:module', 'install:core'],
  'packages/modules/purchases': ['type:module', 'platform:server', 'scope:module', 'install:core'],
  'packages/modules/reports': ['type:module', 'platform:server', 'scope:module', 'install:core'],
  'packages/modules/sales': ['type:module', 'platform:server', 'scope:module', 'install:core'],
  'packages/modules/settings': ['type:module', 'platform:server', 'scope:module', 'install:core'],

  // App Modules (installType: 'app') — 7
  'packages/modules/compliance': ['type:module', 'platform:server', 'scope:module', 'install:app'],
  'packages/modules/hr': ['type:module', 'platform:server', 'scope:module', 'install:app'],
  'packages/modules/maintenance': ['type:module', 'platform:server', 'scope:module', 'install:app'],
  'packages/modules/ovds': ['type:module', 'platform:server', 'scope:module', 'install:app'],
  'packages/modules/platform': ['type:module', 'platform:server', 'scope:module', 'install:app'],
  'packages/modules/projects': ['type:module', 'platform:server', 'scope:module', 'install:app'],
  'packages/modules/security': ['type:module', 'platform:server', 'scope:module', 'install:app'],
};

const MANAGED_PREFIXES = ['type:', 'platform:', 'scope:', 'install:'];

function findProjectFiles(baseDir) {
  const results = [];
  if (!fs.existsSync(baseDir)) return results;

  for (const entry of fs.readdirSync(baseDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const fullPath = path.join(baseDir, entry.name);
    const projectJsonPath = path.join(fullPath, 'project.json');
    if (fs.existsSync(projectJsonPath)) {
      results.push(projectJsonPath);
    }
    // Check nested modules (packages/modules/*)
    if (baseDir.endsWith('packages') && entry.name === 'modules') {
      results.push(...findProjectFiles(fullPath));
    }
  }
  return results;
}

function main() {
  const projectFiles = [
    ...findProjectFiles(path.join(WORKSPACE_ROOT, 'apps')),
    ...findProjectFiles(path.join(WORKSPACE_ROOT, 'packages')),
  ];

  let updatedCount = 0;
  let driftCount = 0;
  const unregistered = [];

  for (const filePath of projectFiles) {
    const relDir = path.relative(WORKSPACE_ROOT, path.dirname(filePath)).replace(/\\/g, '/');
    const expectedTags = TAG_REGISTRY[relDir];

    if (!expectedTags) {
      unregistered.push(relDir);
      continue;
    }

    const raw = fs.readFileSync(filePath, 'utf8');
    const json = JSON.parse(raw);
    const existingTags = Array.isArray(json.tags) ? json.tags : [];

    // Preserve any custom non-managed tags while replacing managed prefix tags
    const customTags = existingTags.filter(
      (tag) => !MANAGED_PREFIXES.some((prefix) => tag.startsWith(prefix))
    );
    const nextTags = [...expectedTags, ...customTags];

    const isEqual =
      existingTags.length === nextTags.length &&
      existingTags.every((val, idx) => val === nextTags[idx]);

    if (!isEqual) {
      driftCount++;
      if (CHECK_ONLY) {
        console.error(`[DRIFT] ${relDir}/project.json -> expected [${nextTags.join(', ')}], got [${existingTags.join(', ')}]`);
      } else {
        json.tags = nextTags;
        fs.writeFileSync(filePath, `${JSON.stringify(json, null, 2)}\n`, 'utf8');
        updatedCount++;
        console.log(`[UPDATED] ${relDir}/project.json -> [${nextTags.join(', ')}]`);
      }
    }
  }

  if (unregistered.length > 0) {
    console.warn('\n[WARN] Unregistered Nx projects (add them to TAG_REGISTRY):');
    for (const dir of unregistered) {
      console.warn(`  - ${dir}`);
    }
  }

  if (CHECK_ONLY) {
    if (driftCount > 0 || unregistered.length > 0) {
      console.error(`\nTag check failed: ${driftCount} drifted, ${unregistered.length} unregistered.`);
      process.exit(1);
    }
    console.log('\nAll Nx project tags match OVDS architectural boundaries.');
    return;
  }

  console.log(`\nDone. Updated ${updatedCount} project.json file(s).`);
}

main();
