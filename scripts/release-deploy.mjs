#!/usr/bin/env node
/**
 * release-deploy.mjs — OVDS standardized release pipeline (deploy stage)
 *
 * Promotes the immutable artifact from azu/ to the target server:
 *   1. Reads azu/latest.txt (or --package) to locate the release package
 *   2. Verifies the package + manifest checksums exist locally
 *   3. SCP/SFTP uploads the package to the server
 *   4. SSHes in, extracts, runs deploy-plesk.sh, verifies health
 *
 * Usage:
 *   node scripts/release-deploy.mjs                    # deploy latest from azu/
 *   node scripts/release-deploy.mjs --package <file>   # deploy specific package
 *   node scripts/release-deploy.mjs --dry-run          # verify without uploading
 *
 * Required env (prompted if missing):
 *   DEPLOY_HOST, DEPLOY_USER, DEPLOY_PASS, DEPLOY_PORT (default 22),
 *   DEPLOY_ROOT (remote install dir, default /var/www/vhosts/ovds.com.et/httpdocs)
 */

import { execSync } from 'child_process';
import {
  existsSync,
  readFileSync,
  statSync,
} from 'fs';
import { resolve, basename, join } from 'path';

const ROOT = resolve(process.cwd());
const AZU_DIR = resolve(ROOT, 'azu');

function prompt(msg) {
  const readline = require('readline');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(msg, (ans) => { rl.close(); resolve(ans); }));
}

function run(cmd, opts = {}) {
  console.log(`$ ${cmd}`);
  execSync(cmd, { stdio: 'inherit', cwd: ROOT, ...opts });
}

function sshCmd(cmd, { host, user, pass, port } = {}) {
  const sshpass = `SSHPASS=${pass}`;
  return `sshpass -p "${pass}" ssh -o StrictHostKeyChecking=no -p ${port} ${user}@${host} "${cmd}"`;
}

function scpCmd(local, remote, { host, user, pass, port } = {}) {
  return `sshpass -p "${pass}" scp -o StrictHostKeyChecking=no -P ${port} "${local}" ${user}@${host}:${remote}`;
}

function hasScp() {
  try {
    execSync('which scp || which sftp', { stdio: 'pipe', encoding: 'utf8' });
    return true;
  } catch {
    return false;
  }
}

function hasSshpass() {
  try {
    execSync('which sshpass', { stdio: 'pipe', encoding: 'utf8' });
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const pkgArg = args.find((a) => a.startsWith('--package='));
  const packageName = pkgArg ? pkgArg.split('=')[1] : null;

  console.log('╔════════════════════════════════════════════════════╗');
  console.log('║     OVDS Release Deploy                           ║');
  console.log('╚════════════════════════════════════════════════════╝');
  console.log(`  Dry run : ${dryRun}`);
  console.log('');

  // ── Locate package ─────────────────────────────────────────────────────
  let packageFile;
  if (packageName) {
    packageFile = resolve(AZU_DIR, packageName);
  } else if (existsSync(resolve(AZU_DIR, 'latest.txt'))) {
    packageName = readFileSync(resolve(AZU_DIR, 'latest.txt'), 'utf8').trim();
    packageFile = resolve(AZU_DIR, packageName);
  } else {
    console.error('ERROR: No package specified and azu/latest.txt not found.');
    console.error('  Run `node scripts/release-build.mjs` first, or pass --package=<file>');
    process.exit(1);
  }

  if (!existsSync(packageFile)) {
    console.error(`ERROR: Package not found: ${packageFile}`);
    process.exit(1);
  }

  const manifestFile = resolve(AZU_DIR, `manifest-${basename(packageFile, '.tar.gz')}.json`);
  if (!existsSync(manifestFile)) {
    console.error(`ERROR: Manifest not found: ${manifestFile}`);
    process.exit(1);
  }

  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
  console.log(`  Package : ${basename(packageFile)}`);
  console.log(`  Version : ${manifest.version}`);
  console.log(`  Commit  : ${manifest.commit}`);
  console.log(`  Files   : ${manifest.fileCount}`);
  console.log(`  Built   : ${manifest.builtAt}`);

  // ── Gather deploy credentials ──────────────────────────────────────────
  const env = {
    host: process.env.DEPLOY_HOST,
    user: process.env.DEPLOY_USER,
    pass: process.env.DEPLOY_PASS,
    port: process.env.DEPLOY_PORT || '22',
    root: process.env.DEPLOY_ROOT || '/var/www/vhosts/ovds.com.et/httpdocs',
  };

  for (const key of ['host', 'user', 'pass']) {
    if (!env[key]) {
      env[key] = await prompt(`Enter DEPLOY_${key.toUpperCase()}: `);
    }
  }

  if (!hasScp() || !hasSshpass()) {
    console.error('ERROR: scp and sshpass are required for deployment.');
    console.error('  Install OpenSSH client and sshpass (or use WinSCP manually).');
    process.exit(1);
  }

  const remotePackage = join(env.root, 'azu-deploy', basename(packageFile));
  const remoteManifest = join(env.root, 'azu-deploy', basename(manifestFile));

  if (dryRun) {
    console.log('\n[dry-run] Would:');
    console.log(`  scp ${basename(packageFile)} → ${env.user}@${env.host}:${remotePackage}`);
    console.log(`  ssh   → extract + run deploy-plesk.sh + health check`);
    console.log('\n[dry-run] Complete.');
    return;
  }

  // ── Upload package + manifest ──────────────────────────────────────────
  console.log('\n[1/4] Uploading release package to server...');
  run(`mkdir -p "${resolve(AZU_DIR, 'azu-deploy')}"`);
  // Ensure remote staging dir exists
  run(sshCmd(`mkdir -p "${join(env.root, 'azu-deploy')}"`, env));
  run(scpCmd(packageFile, remotePackage, env));
  run(scpCmd(manifestFile, remoteManifest, env));
  console.log('  ✔ Upload complete');

  // ── Remote deploy ──────────────────────────────────────────────────────
  console.log('\n[2/4] Deploying on server...');
  const remoteDeployScript = `
set -e
REMOTE_ROOT="${env.root}"
DEPLOY_DIR="${join(env.root, 'azu-deploy')}"
PKG="${basename(packageFile)}"
MANIFEST="${basename(manifestFile)}"

echo "== Extracting release package =="
mkdir -p "$DEPLOY_DIR/release"
tar -xzf "$DEPLOY_DIR/$PKG" -C "$DEPLOY_DIR/release"

echo "== Verifying checksums =="
cd "$DEPLOY_DIR/release"
sha256sum -c <(python3 -c "
import json,sys
m=json.load(open('$MANIFEST'))
for f,info in m['files'].items():
    print(f\"{info['sha256']}  {f}\")
") || { echo "CHECKSUM MISMATCH"; exit 1; }

echo "== Syncing to app root =="
rsync -a --delete --exclude='node_modules' --exclude='.env' --exclude='.git' \
  "$DEPLOY_DIR/release/" "$REMOTE_ROOT/"

echo "== Running server deploy =="
chmod +x "$REMOTE_ROOT/scripts/deploy-plesk.sh"
bash "$REMOTE_ROOT/scripts/deploy-plesk.sh"

echo "== Health check =="
sleep 8
curl -sf "http://127.0.0.1:3001/api/health/live" || curl -sf "https://ovds.com.et/api/health/live" || echo "WARNING: health endpoint not responding yet"
echo ""
echo "== Deploy complete =="
`;

  run(sshCmd(remoteDeployScript, env));
  console.log('  ✔ Remote deploy complete');

  // ── Cleanup remote staging ─────────────────────────────────────────────
  console.log('\n[3/4] Cleaning remote staging...');
  run(sshCmd(`rm -rf "${join(env.root, 'azu-deploy')}"`, env));
  console.log('  ✔ Cleaned');

  // ── Verify ─────────────────────────────────────────────────────────────
  console.log('\n[4/4] Final verification...');
  run(sshCmd(`ls -lh "${join(env.root, 'apps', 'backend', 'dist', 'main.js')}" "${join(env.root, 'public', 'index.html')}"`, env));
  console.log('  ✔ Artifacts present on server');

  console.log('\n╔════════════════════════════════════════════════════╗');
  console.log('║     Deployment complete!                          ║');
  console.log(`║     Version ${manifest.version} promoted to server.  ║`);
  console.log('╚════════════════════════════════════════════════════╝');
}

main().catch((err) => {
  console.error('Deploy failed:', err);
  process.exit(1);
});
