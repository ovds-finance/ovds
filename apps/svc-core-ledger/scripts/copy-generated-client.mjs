import { cpSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// The service-owned Prisma client is generated into src/generated/ (gitignored).
// Compiled code under dist/ requires it as ../generated/prisma-ledger, so copy it
// beside the build output; without this step `node dist/.../main.js` cannot boot.
const appRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const workspaceRoot = join(appRoot, '..', '..');
const src = join(appRoot, 'src', 'generated');
const dest = join(workspaceRoot, 'dist', 'apps', 'svc-core-ledger', 'generated');

if (!existsSync(src)) {
  console.error(`copy-generated-client: ${src} missing — run prisma generate first.`);
  process.exit(1);
}

cpSync(src, dest, { recursive: true });
console.log(`copy-generated-client: ${src} -> ${dest}`);

// Packaging shim: the generated client's runtime dependency
// (@prisma/client-runtime-utils) is not linked into this app until
// `pnpm install` runs with apps/svc-core-ledger/package.json present.
// Vendor it from the pnpm store so the dist output can actually load.
const generatedPkg = JSON.parse(readFileSync(join(src, 'prisma-ledger', 'package.json'), 'utf8'));
const runtimeUtilsVersion = generatedPkg.dependencies?.['@prisma/client-runtime-utils'];
const storeDir = join(workspaceRoot, 'node_modules', '.pnpm');
if (runtimeUtilsVersion && existsSync(storeDir)) {
  const entry = readdirSync(storeDir).find((d) => d === `@prisma+client-runtime-utils@${runtimeUtilsVersion}`);
  if (entry) {
    const from = join(storeDir, entry, 'node_modules', '@prisma', 'client-runtime-utils');
    const to = join(dest, 'node_modules', '@prisma', 'client-runtime-utils');
    cpSync(from, to, { recursive: true });
    console.log(`copy-generated-client: vendored @prisma/client-runtime-utils@${runtimeUtilsVersion}`);
  } else {
    console.warn(`copy-generated-client: @prisma/client-runtime-utils@${runtimeUtilsVersion} not in pnpm store; run pnpm install.`);
  }
}
