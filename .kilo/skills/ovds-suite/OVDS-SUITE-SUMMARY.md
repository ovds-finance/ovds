# OVDS AI Agent Governance & Monorepo Suite — Complete Package Summary

This document summarizes the **25-file OVDS AI Agent Governance, Boundary Enforcement & Full-Stack Reference Suite** created for your Nx + React + NestJS + Prisma monorepo.

---

## 1. Complete File Inventory (25 Files)

| # | File | Target Repository Path | Purpose |
|---|------|------------------------|---------|
| 1 | `AGENTS.md` | `./AGENTS.md` & `./CLAUDE.md` | Root AI agent router, port map, and pre-completion checklist |
| 2 | `SKILL-v2.md` | `.agents/skills/ovds-fullstack/SKILL.md` | Core Nx monorepo, 10-app, 19-package, and 17-`ModuleApp` conventions |
| 3 | `ovds-tax-ledger-SKILL.md` | `.agents/skills/ovds-tax-ledger/SKILL.md` | Ethiopian tax rules (VAT, WHT, TOT, PIT, BIT, DRRF), double-entry ledger invariants, Telebirr/CBE webhooks, and `pos-pwa` rules |
| 4 | `ovds-prisma-contracts-SKILL.md` | `.agents/skills/ovds-prisma-contracts/SKILL.md` | ~11.2k-line MySQL `schema.prisma` slicing, `Decimal(19, 4)` rules, and `zod-prisma-types` sync |
| 5 | `eslint.config.mjs` | `./eslint.config.mjs` | `@nx/enforce-module-boundaries` rules across `type:*`, `platform:*`, `scope:*`, and `install:*` tags |
| 6 | `sync-nx-tags.mjs` | `tools/scripts/sync-nx-tags.mjs` | Automated tag sync & CI `--check` across all 46 Nx projects |
| 7 | `scaffold-module-app.mjs` | `tools/scripts/scaffold-module-app.mjs` | Generates compliant `install:core` or `install:app` `ModuleApp` packages |
| 8 | `verify-ovds-setup.sh` | `tools/scripts/verify-ovds-setup.sh` | One-command workspace & Nx graph healthcheck |
| 9 | `setup-ovds-skills.sh` | `tools/scripts/setup-ovds-skills.sh` | Automated installer placing skills, symlinks, scripts, and CI workflows |
| 10 | `ovds-pre-commit.sh` | `.husky/pre-commit` | Local Git pre-commit guard for schema-contract sync, tags, and financial precision |
| 11 | `ovds-boundaries.yml` | `.github/workflows/ovds-boundaries.yml` | GitHub Actions CI workflow enforcing tags, contract drift, boundaries, and financial tests |
| 12 | `pull_request_template.md` | `.github/pull_request_template.md` | PR checklist enforcing OVDS architectural and financial invariants |
| 13 | `ovds-mcp-tools.ts` | `packages/ovds-mcp/src/tools/ovds-mcp-tools.ts` | MCP server tools (`inspectPrismaModel`, `inspectModuleApp`, `getDomainGuardrails`, `runBoundaryVerification`) |
| 14 | `portal-feature-slice.tsx` | `packages/features/_templates/portal-feature-slice.tsx` | Base portal-scoped React + TanStack Query + `@ovds/contracts` + `@ovds/design-tokens` template |
| 15 | `ovds-mor-audit-workbench.tsx` | `packages/features/compliance-audit/...` | Reference slice for `apps/ovds-mor` (port `4201`) Ministry of Revenue compliance queue |
| 16 | `bank-reconciliation-slice.tsx` | `packages/features/banking-reconciliation/...` | Reference slice for `apps/bank` (port `4202`) Telebirr/CBE webhook reconciliation |
| 17 | `pos-pwa-receipt-controller.ts` | `apps/pos-pwa/src/receipts/...` | Reference NestJS controller/service for `apps/pos-pwa` (port `3002`) monotonic receipt sync |
| 18 | `taxpayer-vat-wizard.tsx` | `packages/features/taxpayer-vat/...` | Reference 3-step Monthly VAT Return wizard for `apps/portal` (port `4200`) |
| 19 | `use-mobile-offline-sync.ts` | `apps/mobile/src/hooks/use-mobile-offline-sync.ts` | Reference offline receipt queue & batch sync hook for `apps/mobile` |
| 20 | `external-auditor-governance-panel.tsx` | `packages/features/external-auditor-governance/...` | Reference dual-approval governance console for `apps/external-auditor` (port `4203`) |
| 21 | `developer-oidc-console.tsx` | `packages/features/developer-oidc/...` | Reference invite-only OIDC client console for `apps/developer` (port `4204`) |
| 22 | `OVDS-SKILLS-INDEX.md` | `docs/ai/OVDS-SKILLS-INDEX.md` | Master index mapping every skill, script, and template |
| 23 | `OVDS-COOKBOOK.md` | `docs/ai/OVDS-COOKBOOK.md` | 5 step-by-step engineering playbooks |
| 24 | `OVDS-CHEATSHEET.md` | `docs/ai/OVDS-CHEATSHEET.md` | One-page quick-reference lookup card |
| 25 | `OVDS-ONBOARDING.md` | `docs/ai/OVDS-ONBOARDING.md` | 10-minute developer & tech lead onboarding guide |

---

## 2. Quick Installation & Verification Commands

```bash
# 1. Install skills, symlinks, scripts, and CI workflows
bash tools/scripts/setup-ovds-skills.sh

# 2. Install local pre-commit hook
cp ovds-pre-commit.sh .husky/pre-commit && chmod +x .husky/pre-commit

# 3. Verify all 46 Nx project tags, skills, and dependency graph
bash tools/scripts/verify-ovds-setup.sh
```

