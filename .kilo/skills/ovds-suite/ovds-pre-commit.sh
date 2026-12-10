#!/usr/bin/env bash
# ==============================================================================
# OVDS Pre-Commit & Pre-Push Verification Hook
# Target path: .husky/pre-commit or .git/hooks/pre-commit (chmod +x)
#
# Runs fast, targeted architectural, boundary, and schema-drift checks on staged
# files before commits land in the OVDS Nx monorepo.
# ==============================================================================
set -euo pipefail

ROOT_DIR="$(git rev-parse --show-toplevel)"
cd "$ROOT_DIR"

STAGED_FILES="$(git diff --cached --name-only --diff-filter=ACMR)"

if [ -z "$STAGED_FILES" ]; then
  exit 0
fi

echo "==> [OVDS Hook] Checking staged files against monorepo guardrails..."

# 1. Prevent accidental modifications to generated Prisma client or contracts without source changes
if echo "$STAGED_FILES" | grep -q "^packages/database/prisma/schema.prisma$"; then
  echo "--> Detected change in packages/database/prisma/schema.prisma"
  if ! echo "$STAGED_FILES" | grep -q "^packages/contracts/"; then
    echo "ERROR: schema.prisma was modified, but no files in packages/contracts/ are staged."
    echo "Run: npx nx run database:generate && npx nx run contracts:build"
    exit 1
  fi
fi

# 2. Verify Nx project tags if any project.json changed
if echo "$STAGED_FILES" | grep -q "project.json$"; then
  echo "--> Detected project.json change; verifying Nx boundary tags..."
  node tools/scripts/sync-nx-tags.mjs --check
fi

# 3. Block direct PrismaClient instantiation outside packages/database
BAD_PRISMA=$(echo "$STAGED_FILES" | grep -E "^(apps|packages)/" | grep -v "^packages/database/" | xargs -r grep -l "new PrismaClient" || true)
if [ -n "$BAD_PRISMA" ]; then
  echo "ERROR: Direct 'new PrismaClient' instantiation detected outside packages/database:"
  echo "$BAD_PRISMA"
  echo "Inject PrismaService from @ovds/database instead."
  exit 1
fi

# 4. Block floating-point Number() casts on money/tax fields in domain/ledger/tax-engine
if echo "$STAGED_FILES" | grep -qE "^packages/(tax-engine|ledger|declaration|accounting)/"; then
  BAD_FLOAT=$(echo "$STAGED_FILES" | grep -E "^packages/(tax-engine|ledger|declaration|accounting)/.*\.ts$" | xargs -r grep -nE "parseFloat\(|Number\(.*(amount|tax|vat|wht|tot|pit|bit|drrf|balance)" || true)
  if [ -n "$BAD_FLOAT" ]; then
    echo "WARNING: Potential floating-point coercion on financial/tax values detected:"
    echo "$BAD_FLOAT"
    echo "Ensure Decimal.js or integer santim units are used for all monetary math."
  fi
fi

# 5. Run fast Nx affected lint on staged projects
echo "--> Running Nx affected lint..."
npx nx affected -t lint --uncommitted --parallel=3

echo "==> [OVDS Hook] All pre-commit checks passed."
