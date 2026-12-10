# OVDS Quick-Reference Cheat Sheet

> **One-page operational card** for engineers and AI coding agents working across the **10 apps**, **19 packages**, and **17 ModuleApps** in the OVDS Nx monorepo.

---

## 1. Applications & Local Ports

| App | Port | Runtime | Allowed Internal Dependencies |
| :--- | :--- | :--- | :--- |
| `apps/backend` | `3000` | NestJS | `core`, `database`, `shared`, `shared-domains`, `contracts`, domain packages, `modules/*` |
| `apps/pos-pwa` | `3002` | NestJS | `core`, `database`, `shared`, `shared-domains`, `contracts`, `tax-engine`, `ledger`, `audit-trail` |
| `apps/frontend` | `5174` | React SPA | `shared`, `contracts`, `ui`, `design-system`, `design-tokens`, `features` |
| `apps/portal` | `4200` | React SPA | `shared`, `contracts`, `ui`, `design-system`, `design-tokens`, `features` |
| `apps/ovds-mor` | `4201` | React SPA | `shared`, `contracts`, `ui`, `design-system`, `design-tokens`, `features` |
| `apps/bank` | `4202` | React SPA | `shared`, `contracts`, `ui`, `design-system`, `design-tokens`, `features` |
| `apps/external-auditor` | `4203` | React SPA | `shared`, `contracts`, `ui`, `design-system`, `design-tokens`, `features` |
| `apps/developer` | `4204` | React SPA | `shared`, `contracts`, `ui`, `design-system`, `design-tokens`, `features` |
| `apps/mobile` | — | React Native | `shared`, `contracts`, `design-tokens` |
| `apps/public` | — | Marketing | `shared`, `ui`, `design-system`, `design-tokens` |

---

## 2. Non-Negotiable Architecture Rules

1. **No Backend Leakage:** `database`, `tax-engine`, `ledger`, `banking`, `declaration`, `integration`, `audit-trail`, `accounting`, `shared-domains`, and `packages/modules/*` must **never** be imported by any React or React Native app.
2. **MySQL Money Precision:** Every currency column in `packages/database/prisma/schema.prisma` must use `@db.Decimal(19, 4)` (never `Float`) with explicit `@@index` on foreign keys and tenant IDs.
3. **Contract Sync:** After editing `schema.prisma`, always run `npx nx run database:generate && npx nx run contracts:build` (`zod-prisma-types`).
4. **Immutable Double-Entry Ledger:** Never `UPDATE` or `DELETE` posted journal rows; post compensating reversal entries via `LedgerEngineService` in `packages/ledger` with a unique `idempotencyKey`.
5. **Pure Tax Engine:** `packages/tax-engine` (VAT, WHT, TOT, PIT, BIT, DRRF) performs deterministic integer/decimal math only—no HTTP calls, no Prisma imports, no side effects.
6. **ModuleApp Lifecycle:** `install:core` modules (`accounting`, `auth`, `banking`, `common`, `items`, `ledger`, `purchases`, `reports`, `sales`, `settings`) may never depend on `install:app` modules (`compliance`, `hr`, `maintenance`, `ovds`, `platform`, `projects`, `security`).
7. **Portal-Scoped Query Keys:** Prefix every TanStack Query key in `packages/features` with `['ovds', portalId, tenantId, domain, ...]`.

---

## 3. Essential Commands

| Task | Command |
| :--- | :--- |
| **Install all agent skills** | `bash setup-ovds-skills.sh` |
| **Sync all 46 Nx project tags** | `node tools/scripts/sync-nx-tags.mjs` |
| **Verify Nx tags (CI check)** | `node tools/scripts/sync-nx-tags.mjs --check` |
| **Scaffold a new `ModuleApp`** | `node tools/scripts/scaffold-module-app.mjs <name> --type=core\|app` |
| **Regenerate Prisma & Zod contracts** | `npx nx run database:generate && npx nx run contracts:build` |
| **Lint module boundaries (affected)** | `npx nx affected -t lint` |
| **Run affected tests & builds** | `npx nx affected -t test build` |
| **Run financial engine test suite** | `npx nx run-many -t test -p tax-engine,ledger,declaration,accounting,banking,pos-pwa` |

---

## 4. Skill Routing Matrix

| Working In... | Load Skill |
| :--- | :--- |
| Any app, package, or `ModuleApp` | `.agents/skills/ovds-fullstack/SKILL.md` (`SKILL-v2.md`) |
| `tax-engine`, `ledger`, `banking`, `declaration`, `accounting`, `pos-pwa` | `.agents/skills/ovds-tax-ledger/SKILL.md` |
| `database` (`schema.prisma`) or `contracts` (`zod-prisma-types`) | `.agents/skills/ovds-prisma-contracts/SKILL.md` |

