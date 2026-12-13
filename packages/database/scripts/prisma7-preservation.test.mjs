/**
 * prisma7-preservation.test.mjs — Preservation Property Tests
 *
 * Task 2: Verify that existing correct behaviors are unchanged by the fix.
 *
 * These tests MUST PASS on both unfixed and fixed code — they encode the
 * baseline behaviors that must be preserved throughout the fix.
 *
 * Run with:
 *   node scripts/prisma7-preservation.test.mjs
 *
 * EXPECTED OUTCOME (both before and after fix):
 *   All tests PASS
 */

import assert from 'assert/strict';
import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbPkg = resolve(__dirname, '..');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✔ ${name}`);
    passed++;
  } catch (err) {
    console.log(`  ✖ ${name}`);
    console.log(`    ${err.message}`);
    failed++;
  }
}

// ── P1: schema.prisma preserves datasource provider ──────────────────────────
console.log('\n[Preservation 1] datasource block provider is unchanged');

test('datasource block still contains `provider = "mysql"`', () => {
  const schemaPath = resolve(dbPkg, 'prisma', 'schema.prisma');
  assert.ok(existsSync(schemaPath), `schema.prisma not found at ${schemaPath}`);
  const schema = readFileSync(schemaPath, 'utf8');
  const dsMatch = schema.match(/datasource\s+db\s*\{([^}]*)\}/s);
  assert.ok(dsMatch, 'datasource db block not found in schema.prisma');
  assert.ok(
    /provider\s*=\s*["']mysql["']/.test(dsMatch[1]),
    'datasource block must still declare `provider = "mysql"`',
  );
});

test('datasource block is clean — no extra url/host fields beyond provider', () => {
  const schemaPath = resolve(dbPkg, 'prisma', 'schema.prisma');
  const schema = readFileSync(schemaPath, 'utf8');
  const dsMatch = schema.match(/datasource\s+db\s*\{([^}]*)\}/s);
  assert.ok(dsMatch, 'datasource db block not found');
  const dsBlock = dsMatch[1];
  // The only required field is provider; no url/directUrl/shadowDatabaseUrl in the block
  const nonCommentLines = dsBlock
    .split('\n')
    .map(l => l.replace(/\/\/.*$/, '').trim())
    .filter(Boolean);
  assert.ok(
    nonCommentLines.every(l => /^provider\s*=/.test(l)),
    `datasource block should only have a provider field (got non-comment lines: ${nonCommentLines.join(', ')})`,
  );
});

// ── P2: prisma.config.cjs remains the sole URL supplier ──────────────────────
console.log('\n[Preservation 2] prisma.config.cjs continues to supply datasource URL');

test('prisma.config.cjs exports a defineConfig with datasource.url', () => {
  const configPath = resolve(dbPkg, 'prisma.config.cjs');
  assert.ok(existsSync(configPath), `prisma.config.cjs not found at ${configPath}`);
  const src = readFileSync(configPath, 'utf8');
  assert.ok(
    src.includes('defineConfig'),
    'prisma.config.cjs must still export defineConfig',
  );
  assert.ok(
    /datasource\s*:\s*\{/.test(src),
    'prisma.config.cjs must still configure a datasource block',
  );
  assert.ok(
    /url\s*:\s*datasourceUrl|url\s*:\s*process\.env/.test(src),
    'prisma.config.cjs must still supply datasource.url from PRISMA_DATABASE_URL',
  );
});

// ── P3: run-generate.mjs stash/restore logic is intact ───────────────────────
console.log('\n[Preservation 3] stash/restore safety net in run-generate.mjs');

test('run-generate.mjs still stashes the zod output directory before generate', () => {
  const scriptPath = resolve(dbPkg, 'scripts', 'run-generate.mjs');
  assert.ok(existsSync(scriptPath), `run-generate.mjs not found at ${scriptPath}`);
  const src = readFileSync(scriptPath, 'utf8');
  assert.ok(
    src.includes('renameSync') && src.includes('stash'),
    'run-generate.mjs must still use renameSync to stash generated output',
  );
});

test('run-generate.mjs still restores stash on non-zero exit code', () => {
  const src = readFileSync(resolve(dbPkg, 'scripts', 'run-generate.mjs'), 'utf8');
  assert.ok(
    src.includes('renameSync(backup, target)'),
    'run-generate.mjs must still restore the stash backup on failure',
  );
});

test('run-generate.mjs still removes stash on success (exit 0)', () => {
  const src = readFileSync(resolve(dbPkg, 'scripts', 'run-generate.mjs'), 'utf8');
  // On success, rmSync is used to drop the backup
  assert.ok(
    src.includes('rmSync(backup'),
    'run-generate.mjs must still drop the stash backup on success',
  );
});

// ── P4: run-generate.mjs spawnSync still uses stdio: inherit ─────────────────
console.log('\n[Preservation 4] spawnSync stdio configuration is unchanged');

test('spawnSync call in run-generate.mjs still passes `stdio: "inherit"`', () => {
  const src = readFileSync(resolve(dbPkg, 'scripts', 'run-generate.mjs'), 'utf8');
  assert.ok(
    /stdio\s*:\s*['"]inherit['"]/.test(src),
    'spawnSync must still use `stdio: "inherit"` to forward generator output',
  );
});

test('spawnSync call still passes the envFile argument to prisma-run.mjs', () => {
  const src = readFileSync(resolve(dbPkg, 'scripts', 'run-generate.mjs'), 'utf8');
  assert.ok(
    src.includes('envFile'),
    'run-generate.mjs must still forward the envFile argument to the spawnSync child',
  );
});

// ── P5: run-generate.mjs exits non-zero on client generator failure ───────────
console.log('\n[Preservation 5] orchestrator exit code behavior preserved');

test('run-generate.mjs exits with the client generator exit code', () => {
  const src = readFileSync(resolve(dbPkg, 'scripts', 'run-generate.mjs'), 'utf8');
  // The script should end with process.exit(exitCode) for the client result
  assert.ok(
    /process\.exit\(exitCode\)/.test(src),
    'run-generate.mjs must still call `process.exit(exitCode)` to propagate the client generator result',
  );
});

test('run-generate.mjs still accepts an envFile CLI argument', () => {
  const src = readFileSync(resolve(dbPkg, 'scripts', 'run-generate.mjs'), 'utf8');
  assert.ok(
    /process\.argv/.test(src),
    'run-generate.mjs must still read the envFile from process.argv',
  );
  assert.ok(
    src.includes('Usage: node scripts/run-generate.mjs'),
    'run-generate.mjs must still print usage when envFile is missing',
  );
});

// ── P6: prisma.config.js (ESM) is also still present and valid ───────────────
console.log('\n[Preservation 6] prisma.config.js (ESM) is intact');

test('prisma.config.js (ESM) exports a defineConfig with datasource', () => {
  const configPath = resolve(dbPkg, 'prisma.config.js');
  assert.ok(existsSync(configPath), `prisma.config.js not found at ${configPath}`);
  const src = readFileSync(configPath, 'utf8');
  assert.ok(src.includes('defineConfig'), 'prisma.config.js must export defineConfig');
  assert.ok(/datasource\s*:/.test(src), 'prisma.config.js must configure datasource');
});

// ── Summary ───────────────────────────────────────────────────────────────────
console.log(`\n${'─'.repeat(60)}`);
console.log(`Preservation tests: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  console.log('\n✖ REGRESSION DETECTED — preservation tests failing.');
  console.log('  This should not happen. Investigate before proceeding with fixes.\n');
} else {
  console.log('\n✔ All preservation properties hold — baseline behavior confirmed.\n');
}

process.exit(failed > 0 ? 1 : 0);
