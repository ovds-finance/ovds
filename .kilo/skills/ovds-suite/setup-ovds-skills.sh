#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# OVDS Monorepo AI Agent Skills & Governance Bootstrapper
# Installs directory structure, agent skill files, Nx tag sync, scaffolding,
# and CI workflows across the 10-app / 19-package / 17-module OVDS workspace.
# ==============================================================================

REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$REPO_ROOT"

echo "Initializing OVDS AI Agent Skills & Governance in: $REPO_ROOT"

# 1. Create canonical directories
mkdir -p .agents/skills/ovds-fullstack
mkdir -p .agents/skills/ovds-tax-ledger
mkdir -p .agents/skills/ovds-prisma-contracts
mkdir -p .claude/skills
mkdir -p tools/scripts
mkdir -p .github/workflows

# 2. Symlink .claude/skills to .agents/skills so Claude Code, Cursor, and Codex share one source of truth
ln -sfn ../../.agents/skills/ovds-fullstack .claude/skills/ovds-fullstack
ln -sfn ../../.agents/skills/ovds-tax-ledger .claude/skills/ovds-tax-ledger
ln -sfn ../../.agents/skills/ovds-prisma-contracts .claude/skills/ovds-prisma-contracts

# 3. Copy generated artifacts into place if present in ./generated or current directory
copy_if_exists() {
  local src="$1"
  local dest="$2"
  if [ -f "./generated/$src" ]; then
    cp "./generated/$src" "$dest"
    echo "  [OK] Installed $dest"
  elif [ -f "./$src" ]; then
    cp "./$src" "$dest"
    echo "  [OK] Installed $dest"
  else
    echo "  [SKIP] $src not found in ./generated or ./ (copy manually to $dest)"
  fi
}

copy_if_exists "AGENTS.md" "AGENTS.md"
copy_if_exists "AGENTS.md" "CLAUDE.md"
copy_if_exists "SKILL.md" ".agents/skills/ovds-fullstack/SKILL.md"
copy_if_exists "ovds-tax-ledger-SKILL.md" ".agents/skills/ovds-tax-ledger/SKILL.md"
copy_if_exists "ovds-prisma-contracts-SKILL.md" ".agents/skills/ovds-prisma-contracts/SKILL.md"
copy_if_exists "sync-nx-tags.mjs" "tools/scripts/sync-nx-tags.mjs"
copy_if_exists "scaffold-module-app.mjs" "tools/scripts/scaffold-module-app.mjs"
copy_if_exists "ovds-boundaries.yml" ".github/workflows/ovds-boundaries.yml"

chmod +x tools/scripts/sync-nx-tags.mjs 2>/dev/null || true
chmod +x tools/scripts/scaffold-module-app.mjs 2>/dev/null || true

# 4. Run Nx tag synchronization if project.json files exist
if [ -f "tools/scripts/sync-nx-tags.mjs" ] && [ -d "apps" ] && [ -d "packages" ]; then
  echo "Synchronizing Nx project.json tags across 10 apps, 19 packages, and 17 ModuleApps..."
  node tools/scripts/sync-nx-tags.mjs
fi

echo ""
echo "OVDS Skill & Governance setup complete."
echo "Next steps:"
echo "  1. Review eslint.config.mjs and merge @nx/enforce-module-boundaries rules."
echo "  2. Wire ovds-mcp-tools.ts into packages/ovds-mcp/src/tools/."
echo "  3. Verify boundaries with: npx nx affected -t lint test"
