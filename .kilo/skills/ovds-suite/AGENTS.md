--- # OVDS Monorepo — AI Agent Instructions (`AGENTS.md` / `CLAUDE.md`)

This repository is an **Nx Monorepo** powering the **OVDS** fiscal, accounting, and tax compliance platform. Follow all architectural boundaries, skill triggers, and verification commands strictly.

---

## 1. Active Agent Skills (Load on Match)

Before editing files in a specialized domain, load the corresponding skill from `.agents/skills/`:

| Skill File | Trigger Conditions |
| :--- | :--- |
| `.agents/skills/nx-fullstack-stack/SKILL.md` *(from `SKILL-v2.md`)* | Any feature work across `apps/`, `packages/`, or `packages/modules/`; Nx generators; `ModuleApp` lifecycle; multi-portal React rules. |
| `.agents/skills/ovds-tax-ledger/SKILL.md` | Changes to `tax-engine` (VAT, WHT, TOT, PIT, BIT, DRRF), `ledger` (`LedgerEngineService`), `declaration`, `accounting`, `banking` (Telebirr/CBE webhooks), or `pos-pwa`. |
| `.agents/skills/ovds-prisma-contracts/SKILL.md` | Any edit to `packages/database/prisma/schema.prisma`, database migrations, or `packages/contracts` (`zod-prisma-types`). |

---

## 2. MCP & Internal Tooling First

1. **`ovds-mcp` (`packages/ovds-mcp`)**: Always prefer `ovds-mcp` workspace introspection tools over brute-force `grep` across the ~11.2k-line `schema.prisma` or 46 Nx projects.
2. **`@ovds/codename-suite` (`packages/codename-suite`)**: Use workspace scaffolding commands rather than hand-crafting boilerplate:
   - New `ModuleApp`: `node tools/scripts/scaffold-module-app.mjs <name> --type=core|app`
   - Sync Nx project tags: `node tools/scripts/sync-nx-tags.mjs`

---

## 3. Architecture & Port Quick Reference

### Applications (`apps/`)
- **Backend APIs**: `backend` (`:3000`, Main NestJS API), `pos-pwa` (`:3002`, Offline-Sync Microservice)
- **Web Portals**: `frontend` (`:5174`, Main SPA), `portal` (`:4200`, Taxpayer Portal), `ovds-mor` (`:4201`, Ministry of Revenue Dashboard), `bank` (`:4202`, Bank Integration), `external-auditor` (`:4203`, Regulatory Admin), `developer` (`:4204`, OIDC Developer Portal), `public` (Marketing)
- **Mobile**: `mobile` (React Native iOS & Android)

### Hard Boundary Rules (Enforced by `eslint.config.mjs`)
- **Zero Backend Leaks**: Frontend/mobile apps (`platform:web`, `platform:mobile`) must NEVER import `database`, `tax-engine`, `ledger`, `banking`, `declaration`, `accounting`, or `shared-domains` (`@ovds/infra`).
- **Shared Contracts**: Frontend apps share types and Zod validation exclusively via `@ovds/contracts` and `@ovds/shared`.
- **ModuleApp Hierarchy**: `install:core` modules (10) cannot import `install:app` modules (7).
- **Double-Entry & Tax Precision**: Never use JS `number` floats for currency or tax rates; use `Decimal` / integer minor units and post exclusively via `LedgerEngineService`.

---

## 4. Mandatory Pre-Completion Checklist

Before concluding any task, run and verify:
1. **Schema & Contracts** *(if `schema.prisma` changed)*:
   ```bash
   npx nx run database:generate
   npx nx run contracts:build
   ```
2. **Tag & Boundary Verification**:
   ```bash
   node tools/scripts/sync-nx-tags.mjs --check
   npx nx affected -t lint --base=origin/main
   ```
3. **Tests & Build**:
   ```bash
   npx nx affected -t test build --base=origin/main
   ```
