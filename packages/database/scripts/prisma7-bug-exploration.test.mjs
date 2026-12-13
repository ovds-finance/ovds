/**
 * prisma7-bug-exploration.test.mjs — Bug Condition Exploration Tests
 *
 * Task 1: Surface counterexamples confirming both Prisma 7 build blockers exist
 * before any fix is applied.
 *
 * Bug 1 (P1012): schema.prisma must NOT contain a `url =` field in the
 *   datasource block when prisma.config.cjs is present.
 *
 * Bug 2 (Unbounded spawnSync): spawnSync calls in run-generate.mjs must carry
 *   a timeout option so a hanging child process cannot freeze the build forever.
 *
 * Run with:
 *   node scripts/prisma7-bug-exploration.test.mjs
 *
 * EXPECTED OUTCOME before fix:
 *   Bug 1 — FAILS (url field present, P1012 triggered)
 *   Bug 2 — FAILS (no timeout on spawnSync)
 *
 * EXPECTED OUTCOME after fix:
 *   Both — PASS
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

// ── Bug 1 — P1012: url field in datasource block ─────────────────────────────
console.log('\n[Bug 1] P1012 — url field in datasource block');

test('schema.prisma does NOT contain `url = ` in datasource block', () => {
  const schemaPath = resolve(dbPkg, 'prisma', 'schema.prisma');
  assert.ok(existsSync(schemaPath), `schema.prisma not found at ${schemaPath}`);
  const schema = readFileSync(schemaPath, 'utf8');

  // Extract datasource block content
  const dsMatch = schema.match(/datasource\s+db\s*\{([^}]*)\}/s);
  assert.ok(dsMatch, 'datasource db block not found in schema.prisma');
  const dsBlock = dsMatch[1];

  // Bug condition: url = line present
  assert.ok(
    !dsBlock.includes('url ') && !dsBlock.match(/^\s*url\s*=/m),
    'BUG CONFIRMED: datasource block contains `url =` — this triggers P1012 with prisma.config.cjs present.\n' +
      `    Datasource block content:\n${dsBlock.trim()}`,
  );
});

test('prisma.config.cjs is present in packages/database', () => {
  const configPath = resolve(dbPkg, 'prisma.config.cjs');
  assert.ok(
    existsSync(configPath),
    `prisma.config.cjs not found at ${configPath} — P1012 bug only manifests when this file exists`,
  );
});

// ── Bug 2 — Unbounded spawnSync ───────────────────────────────────────────────
console.log('\n[Bug 2] Unbounded spawnSync in run-generate.mjs');

test('run-generate.mjs spawnSync call(s) include a timeout option', () => {
  const scriptPath = resolve(dbPkg, 'scripts', 'run-generate.mjs');
  assert.ok(existsSync(scriptPath), `run-generate.mjs not found at ${scriptPath}`);
  const src = readFileSync(scriptPath, 'utf8');

  // Find all spawnSync call sites
  const spawnCalls = [...src.matchAll(/spawnSync\s*\(/g)];
  assert.ok(spawnCalls.length > 0, 'No spawnSync calls found in run-generate.mjs');

  // For each spawnSync, verify the options object includes a timeout key.
  // Strategy: extract the text between spawnSync( and the matching ) and check
  // it contains "timeout:".
  //
  // We use a simple heuristic: scan forward from each spawnSync( position,
  // count brace/paren depth, and capture the full call.
  let missingTimeout = 0;
  for (const match of spawnCalls) {
    const callStart = match.index;
    let depth = 0;
    let inCall = false;
    let callText = '';
    for (let i = callStart; i < src.length; i++) {
      const ch = src[i];
      if (ch === '(') { depth++; inCall = true; }
      if (ch === ')') { depth--; }
      callText += ch;
      if (inCall && depth === 0) break;
    }
    if (!/timeout\s*:/.test(callText)) {
      console.log(
        `    BUG CONFIRMED: spawnSync call at char ${callStart} has no timeout:\n` +
          callText.slice(0, 200).replace(/\n/g, '\n      '),
      );
      missingTimeout++;
    }
  }

  assert.strictEqual(
    missingTimeout,
    0,
    `${missingTimeout} spawnSync call(s) are missing a timeout option — ` +
      'a hanging child process will freeze the build indefinitely',
  );
});

test('run-generate.mjs handles SIGTERM/ETIMEDOUT signal from spawnSync', () => {
  const scriptPath = resolve(dbPkg, 'scripts', 'run-generate.mjs');
  const src = readFileSync(scriptPath, 'utf8');

  const hasSigtermCheck = /SIGTERM/.test(src) || /ETIMEDOUT/.test(src);
  assert.ok(
    hasSigtermCheck,
    'BUG CONFIRMED: run-generate.mjs does not check for SIGTERM or ETIMEDOUT after spawnSync — ' +
      'a timed-out child is indistinguishable from a process that exited with status null',
  );
});

// ── Summary ───────────────────────────────────────────────────────────────────
console.log(`\n${'─'.repeat(60)}`);
console.log(`Exploration tests: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  console.log(
    '\n✔ Bug condition(s) CONFIRMED — failures above are expected on unfixed code.',
  );
  console.log(
    '  Apply the fixes in tasks 3.1–3.3, then re-run this file to verify.\n',
  );
} else {
  console.log('\n✔ All bug conditions are resolved — no P1012 risk, spawnSync is bounded.\n');
}

// Exit non-zero if running pre-fix (expected), 0 if post-fix (expected).
// Callers can check exit code to distinguish the two states.
process.exit(failed > 0 ? 1 : 0);
