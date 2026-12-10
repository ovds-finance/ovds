#!/usr/bin/env bash
# ==============================================================================
# OVDS Repository Verification & Healthcheck Script
# Target path: tools/scripts/verify-ovds-setup.sh
# ==============================================================================
set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

PASS=0
FAIL=0

check_file() {
  local path="$1"
  local label="$2"
  if [[ -f "$path" ]]; then
    echo -e "${GREEN}[PASS]${NC} $label ($path)"
    PASS=$((PASS + 1))
  else
    echo -e "${RED}[FAIL]${NC} Missing $label ($path)"
    FAIL=$((FAIL + 1))
  fi
}

echo "=== OVDS AI Agent Governance & Monorepo Verification ==="
echo ""

echo "1. Checking Agent Skills & Root Router..."
check_file "AGENTS.md" "Root Agent Router"
check_file ".agents/skills/ovds-fullstack/SKILL.md" "Full-Stack Monorepo Skill"
check_file ".agents/skills/ovds-tax-ledger/SKILL.md" "Tax & Double-Entry Ledger Skill"
check_file ".agents/skills/ovds-prisma-contracts/SKILL.md" "Prisma & Zod Contracts Skill"

echo ""
echo "2. Checking Governance & CI Scripts..."
check_file "eslint.config.mjs" "Nx Module Boundary Rules"
check_file "tools/scripts/sync-nx-tags.mjs" "Nx Project Tags Sync Script"
check_file "tools/scripts/scaffold-module-app.mjs" "ModuleApp Scaffold Generator"
check_file ".github/workflows/ovds-boundaries.yml" "GitHub Actions Boundary Workflow"

echo ""
echo "3. Running Automated Checks (if inside Nx workspace)..."
if [[ -f "tools/scripts/sync-nx-tags.mjs" ]] && command -v node >/dev/null 2>&1; then
  if node tools/scripts/sync-nx-tags.mjs --check; then
    echo -e "${GREEN}[PASS]${NC} All 46 Nx projects match expected tags."
    PASS=$((PASS + 1))
  else
    echo -e "${RED}[FAIL]${NC} Nx project tag drift detected. Run: node tools/scripts/sync-nx-tags.mjs"
    FAIL=$((FAIL + 1))
  fi
fi

if [[ -f "nx.json" ]] && command -v npx >/dev/null 2>&1; then
  echo -e "${YELLOW}[INFO]${NC} Checking Nx project graph integrity..."
  if npx nx graph --file=temp/nx-graph-check.json >/dev/null 2>&1; then
    rm -f temp/nx-graph-check.json
    echo -e "${GREEN}[PASS]${NC} Nx project graph resolved cleanly."
    PASS=$((PASS + 1))
  else
    echo -e "${RED}[FAIL]${NC} Nx project graph failed to resolve."
    FAIL=$((FAIL + 1))
  fi
fi

echo ""
echo "======================================================"
echo -e "Verification Summary: ${GREEN}${PASS} passed${NC}, ${RED}${FAIL} failed${NC}"
echo "======================================================"

if [[ "$FAIL" -gt 0 ]]; then
  exit 1
fi
