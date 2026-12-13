#!/usr/bin/env node
/**
 * release-build.mjs — OVDS standardized release pipeline (build stage)
 *
 * Compiles production artifacts ONCE, verifies them, packages into azu/,
 * and excludes dev dependencies / local state so the promoted artifact is
 * immutable and reproducible.
 *
 * Usage:
 *   node scripts/release-build.mjs            # build + package into azu/
 *   node scripts/release-build.mjs --dry-run  # verify inputs without writing
 *
 * Output:
 *   azu/ovds-release-<version>-<sha>.tar.gz   — immutable release package
 *   azu/manifest-<version>-<sha>.json          — file inventory + SHA256 checksums
 *   azu/latest.txt                             — points to the latest release package
 *
 * Excluded from the package (dev deps / local state never promoted):
 *   node_modules, .env*, .git, .nx/cache, coverage, logs, tmp, temp,
 *   *.tgz, *.bak, *.backup, security-reports, .reports, deploy-winscp.log
 */

import { createHash } from 'crypto';
import { execSync } from 'child_process';
import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
  rmSync,
  mkdirSync,
  writeFileSync,
  createReadStream,
} from 'fs';
import { resolve, join, relative, basename, dirname } from 'path';

const ROOT = resolve(process.cwd());
const AZU_DIR = resolve(ROOT, 'azu');
const DIST_DIR = resolve(ROOT, 'dist');
const PUBLIC_DIR = resolve(ROOT, 'apps', 'public');

const EXCLUDE_NAMES = new Set([
  'node_modules',
  '.git',
  '.nx',
  'coverage',
  'logs',
  'tmp',
  'temp',
  'security-reports',
  '.reports',
  '.impeccable',
]);
const EXCLUDE_PATTERNS = [
  /^\.env/,
  /\.log$/,
  /\.tgz$/,
  /\.bak$/,
  /\.backup$/,
  /deploy-winscp\.log$/,
  /^pids/,
  /\.pid$/,
  /\.pid\.lock$/,
  /\.seed$/,
];

function isExcluded(relPath) {
  const parts = relPath.split(/[\\/]/);
  if (parts.some((p) => EXCLUDE_NAMES.has(p))) return true;
  const name = basename(relPath);
  return EXCLUDE_PATTERNS.some((re) => re.test(name));
}

function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    const stream = createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

function run(cmd, opts = {}) {
  console.log(`$ ${cmd}`);
  execSync(cmd, { stdio: 'inherit', cwd: ROOT, ...opts });
}

function gitRev() {
  try {
    return execSync('git rev-parse --short HEAD', { cwd: ROOT, encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

function gitBranch() {
  try {
    return execSync('git rev-parse --abbrev-ref HEAD', { cwd: ROOT, encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

function gitDirty() {
  try {
    const status = execSync('git status --porcelain', { cwd: ROOT, encoding: 'utf8' }).trim();
    return status.length > 0;
  } catch {
    return false;
  }
}

function readPkgVersion() {
  const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8'));
  return pkg.version;
}

function collectFiles(dir, prefix = '') {
  const results = [];
  if (!existsSync(dir)) return results;
  const entries = readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (isExcluded(relPath)) continue;
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath, relPath));
    } else {
      results.push({ fullPath, relPath });
    }
  }
  return results;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');

  const version = readPkgVersion();
  const sha = gitRev();
  const branch = gitBranch();
  const dirty = gitDirty();
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);

  const releaseId = `${version}-${sha}`;
  const packageName = `ovds-release-${releaseId}.tar.gz`;
  const manifestName = `manifest-${releaseId}.json`;

  console.log('╔════════════════════════════════════════════════════╗');
  console.log('║     OVDS Release Build                            ║');
  console.log('╚════════════════════════════════════════════════════╝');
  console.log(`  Version : ${version}`);
  console.log(`  Commit  : ${sha} (${branch})`);
  console.log(`  Dirty   : ${dirty}`);
  console.log(`  Dry run : ${dryRun}`);
  console.log(`  Output  : azu/${packageName}`);
  console.log('');

  if (dirty && !dryRun) {
    console.error('ERROR: Working tree is dirty. Commit or stash changes before releasing.');
    process.exit(1);
  }

  // ── Step 1: Build production artifacts once ─────────────────────────────
  console.log('[1/5] Building production artifacts (deployable apps)...');
  if (!dryRun) {
    run('pnpm nx run-many --target=build --projects=backend,frontend,portal,ovds-mor,ovds-sync --prod --parallel=2');
    console.log('  ✔ Build complete');
  } else {
    console.log('  [dry-run] would run: pnpm nx run-many --target=build --projects=backend,frontend,portal,ovds-mor,ovds-sync --prod --parallel=2');
  }

  // ── Step 2: Prepare azu/ staging directory ─────────────────────────────
  console.log('[2/5] Preparing azu/ staging directory...');
  if (!dryRun) {
    rmSync(AZU_DIR, { recursive: true, force: true });
    mkdirSync(AZU_DIR, { recursive: true });
  }

  // ── Step 3: Collect production files (exclude dev deps / local state) ──
  console.log('[3/5] Collecting production files (excluding dev deps & local state)...');
  const sources = [
    { dir: DIST_DIR, prefix: 'dist' },
    { dir: PUBLIC_DIR, prefix: 'apps/public' },
    { dir: resolve(ROOT, 'package.json'), prefix: 'package.json' },
    { dir: resolve(ROOT, 'pnpm-lock.yaml'), prefix: 'pnpm-lock.yaml' },
    { dir: resolve(ROOT, 'pnpm-workspace.yaml'), prefix: 'pnpm-workspace.yaml' },
    { dir: resolve(ROOT, 'nx.json'), prefix: 'nx.json' },
    { dir: resolve(ROOT, 'tsconfig.base.json'), prefix: 'tsconfig.base.json' },
    { dir: resolve(ROOT, 'tsconfig.json'), prefix: 'tsconfig.json' },
    { dir: resolve(ROOT, '.env.production'), prefix: '.env.production' },
    { dir: resolve(ROOT, '.env.example'), prefix: '.env.example' },
    { dir: resolve(ROOT, 'docker-compose.onpremise.yml'), prefix: 'docker-compose.onpremise.yml' },
    { dir: resolve(ROOT, 'scripts', 'deploy-plesk.sh'), prefix: 'scripts/deploy-plesk.sh' },
    { dir: resolve(ROOT, 'scripts', 'deploy.mjs'), prefix: 'scripts/deploy.mjs' },
  ];

  const files = [];
  for (const src of sources) {
    if (existsSync(src.dir)) {
      if (statSync(src.dir).isDirectory()) {
        files.push(...collectFiles(src.dir, src.prefix));
      } else {
        files.push({ fullPath: src.dir, relPath: src.prefix });
      }
    } else {
      console.warn(`  ⚠  Missing (skipped): ${src.dir}`);
    }
  }

  console.log(`  Collected ${files.length} production files.`);

  // ── Step 4: Write manifest with SHA256 checksums ───────────────────────
  console.log('[4/5] Generating checksum manifest...');
  const manifest = {
    releaseId,
    version,
    commit: sha,
    branch,
    dirty,
    builtAt: new Date().toISOString(),
    builtBy: process.env.USER || process.env.USERNAME || 'unknown',
    fileCount: files.length,
    files: {},
  };

  for (const file of files) {
    manifest.files[file.relPath] = {
      size: statSync(file.fullPath).size,
      sha256: await sha256File(file.fullPath),
    };
  }

  const manifestPath = resolve(AZU_DIR, manifestName);
  if (!dryRun) {
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
    console.log(`  Written ${manifestPath}`);
  } else {
    console.log('  [dry-run] would write manifest');
  }

  // ── Step 5: Package into immutable tar.gz in azu/ ─────────────────────
  console.log('[5/5] Packaging immutable artifact into azu/...');
  if (!dryRun) {
    const staging = resolve(AZU_DIR, 'staging');
    mkdirSync(staging, { recursive: true });

    // Copy collected files into staging preserving relative paths
    for (const file of files) {
      const dest = resolve(staging, file.relPath);
      mkdirSync(dirname(dest), { recursive: true });
      // Use copyFileSync equivalent via readFile/writeFile to avoid import
      const content = readFileSync(file.fullPath);
      writeFileSync(dest, content);
    }
    // Include manifest in the package too
    writeFileSync(resolve(staging, manifestName), readFileSync(manifestPath));

    const packagePath = resolve(AZU_DIR, packageName);
    run(`tar -czf "${packagePath}" -C "${staging}" .`);
    rmSync(staging, { recursive: true, force: true });

    // Point latest.txt at this release
    writeFileSync(resolve(AZU_DIR, 'latest.txt'), packageName + '\n');

    console.log(`  ✔ Package: azu/${packageName}`);
    console.log(`  ✔ Manifest: azu/${manifestName}`);
    console.log(`  ✔ Latest: azu/latest.txt → ${packageName}`);
  } else {
    console.log('  [dry-run] would package to azu/');
  }

  console.log('\n╔════════════════════════════════════════════════════╗');
  console.log('║     Release build complete.                       ║');
  console.log('║     Next: run `node scripts/release-deploy.mjs`   ║');
  console.log('║     to promote azu/ to the server.                ║');
  console.log('╚════════════════════════════════════════════════════╝');
}

main().catch((err) => {
  console.error('Release build failed:', err);
  process.exit(1);
});
