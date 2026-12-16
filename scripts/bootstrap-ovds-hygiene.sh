#!/usr/bin/env bash
set -euo pipefail

echo "🚀 Scaffolding OVDS Workspace Hygiene & Ops Toolkit..."

mkdir -p \
  .agents/skills/ovds-workspace-hygiene \
  scripts \
  deploy/nginx

# 1. Write Agent Skill Specification
cat <<'EOF' > .agents/skills/ovds-workspace-hygiene/SKILL.md
---
name: ovds-workspace-hygiene
description: Safely audit, clean, and reinstall dependencies across the OVDS Nx monorepo (pnpm, NestJS, React/Vite, Prisma 7) using Knip and deterministic cache resets.
---

# OVDS Workspace Hygiene & Dependency Reset Skill

## Safety Invariants (NEVER DELETE)
- Preserve `apps/**`, `libs/**`, `prisma/schema.prisma`, `prisma/migrations/**`.
- Preserve `package.json`, `pnpm-lock.yaml`, `nx.json`, `tsconfig.base.json`, and `.env*`.
- Preserve local SQLite/IndexedDB sync stores or Docker volume data.

## Execution Workflow
1. Audit unused dependencies & dead code: `pnpm dlx knip --config knip.json --reporter compact`
2. Reset Nx cache & purge `node_modules`, `dist`, `tmp`, `.nx/cache`, `.vite`, `coverage`.
3. Prune global pnpm store: `pnpm store prune`
4. Reinstall deterministically: `pnpm install --frozen-lockfile`
5. Regenerate Prisma 7 client: `pnpm prisma generate`
EOF

# 2. Write Monorepo Knip Configuration
cat <<'EOF' > knip.json
{
  "$schema": "https://unpkg.com",
  "nx": {
    "config": ["nx.json", "{apps,libs}/**/project.json"]
  },
  "workspaces": {
    ".": {
      "entry": ["scripts/*.{ts,js,sh}", "prisma/seed.ts"],
      "project": ["scripts/**/*.{ts,js}", "prisma/**/*.ts"],
      "ignoreDependencies": ["@nx/*", "nx", "prisma", "ts-node", "tsx"]
    },
    "apps/backend": {
      "entry": ["src/main.ts", "src/app/app.module.ts", "src/sectors/**/*.module.ts"],
      "project": ["src/**/*.ts"],
      "ignore": ["**/*.spec.ts", "**/*.test.ts"]
    },
    "apps/frontend": {
      "entry": ["src/main.tsx", "src/App.tsx", "src/pages/**/*.tsx"],
      "project": ["src/**/*.{ts,tsx}"]
    },
    "apps/ovds-sync": {
      "entry": ["src/main.ts"],
      "project": ["src/**/*.ts"]
    },
    "libs/*": {
      "entry": ["src/index.ts"],
      "project": ["src/**/*.{ts,tsx}"]
    }
  },
  "ignore": ["**/generated/**", "**/*.d.ts", "prisma/migrations/**"],
  "ignoreExportsUsedInFile": true
}
EOF

# 3. Write Fast-Install .npmrc (append safely if missing)
touch .npmrc
grep -q "package-import-method" .npmrc || cat <<'EOF' >> .npmrc
package-import-method=auto
public-hoist-pattern[]=*prisma*
public-hoist-pattern[]=*nx*
prefer-frozen-lockfile=true
strict-peer-dependencies=false
auto-install-peers=true
EOF

# 4. Write Clean & Reinstall Script
cat <<'EOF' > scripts/ovds-clean-reinstall.sh
#!/usr/bin/env bash
set -euo pipefail

PRUNE_DEPS=false
if [[ "${1:-}" == "--prune-deps" ]]; then
  PRUNE_DEPS=true
fi

echo "=== [1/6] Running Knip Dependency & Dead-Code Audit ==="
pnpm dlx knip --config knip.json --reporter compact || true

if [ "$PRUNE_DEPS" = true ]; then
  echo "=== [1b] Auto-fixing unused dependencies listed in package.json ==="
  pnpm dlx knip --config knip.json --fix --fix-type dependencies
fi

echo "=== [2/6] Stopping Nx Daemon & Resetting Cache ==="
pnpm nx reset || true

echo "=== [3/6] Purging node_modules, dist, tmp, and framework caches ==="
find . -name "node_modules" -type d -prune -exec rm -rf '{}' +
rm -rf dist tmp .nx/cache .vite .turbo coverage
find . \( -name "*.tmp" -o -name "*.bak" -o -name "*.orig" -o -name "*~" -o -name ".DS_Store" \) -type f -delete

echo "=== [4/6] Pruning unreferenced packages from global pnpm store ==="
pnpm store prune

echo "=== [5/6] Executing Fresh Deterministic Reinstall ==="
if [ "$PRUNE_DEPS" = true ]; then
  pnpm install --no-frozen-lockfile
else
  pnpm install --frozen-lockfile
fi

echo "=== [6/6] Regenerating Prisma 7 Client & Verifying Workspace ==="
pnpm prisma generate
pnpm nx show projects > /dev/null

echo "✅ OVDS workspace clean, audited, and reinstalled."
EOF

chmod +x scripts/ovds-clean-reinstall.sh

echo "✅ Bootstrap complete!"
echo "   Run './scripts/ovds-clean-reinstall.sh' to execute your Knip audit and fresh install."
