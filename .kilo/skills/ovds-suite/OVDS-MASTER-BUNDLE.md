# OVDS Monorepo — Complete AI Agent Skill & Governance Bundle

This bundle consolidates the complete OVDS AI coding agent skill set, architecture rules, and verification commands into a single portable document. Use it to onboard new engineers, configure AI editors (Claude Code, Cursor, Codex, Windsurf), or audit your Nx monorepo.

---

## 1. Monorepo Topology Summary

* **Apps (10):**
  * **Backend Services:** `backend` (`3000`), `pos-pwa` (`3002`)
  * **Web Portals:** `frontend` (`5174`), `portal` (`4200`), `ovds-mor` (`4201`), `bank` (`4202`), `external-auditor` (`4203`), `developer` (`4204`), `public` (marketing)
  * **Mobile:** `mobile` (React Native iOS & Android)
* **Packages (19):**
  * **Core Infra:** `core` (`@ovds/core`), `database` (MySQL Prisma ~11.2k lines), `shared`, `ui`, `design-system`, `design-tokens`, `contracts` (`zod-prisma-types`), `shared-domains` (`@ovds/infra`)
  * **Domain Libraries:** `tax-engine`, `ledger`, `banking`, `declaration`, `integration`, `audit-trail`, `accounting`
  * **Feature / DDD Libraries:** `features`, `domains`
  * **Internal Tooling:** `codename-suite` (`@ovds/codename-suite`), `ovds-mcp`
* **Modules (`packages/modules/*`, 17 `ModuleApp` units):**
  * **Core (`installType: 'core'` — 10):** `accounting`, `auth`, `banking`, `common`, `items`, `ledger`, `purchases`, `reports`, `sales`, `settings`
  * **App (`installType: 'app'` — 7):** `compliance`, `hr`, `maintenance`, `ovds`, `platform`, `projects`, `security`

---

## 2. Master Routing Rules (`AGENTS.md` / `CLAUDE.md`)

1. **Tooling First:** Use `ovds-mcp` to inspect Prisma models (`~11.2k` lines) and `@ovds/codename-suite` to scaffold new modules or contracts rather than writing boilerplate manually.
2. **Backend-Only Domains:** Never import `database`, `tax-engine`, `ledger`, `banking`, `declaration`, `accounting`, `audit-trail`, `integration`, `shared-domains`, or `packages/modules/*` into frontend or mobile apps.
3. **Contract Bridge:** Every API payload, form, and mobile outbox item must validate against Zod schemas from `@ovds/contracts`.
4. **Database & Prisma Pipeline:**
   * Keep `packages/database/prisma/schema.prisma` as the sole MySQL schema source.
   * Use `Decimal(19, 4)` for ETB/currency amounts and `Decimal(7, 4)` for tax rates.
   * Always run `npx nx run database:generate` followed by `npx nx run contracts:build` after schema edits.
5. **Financial & Ledger Invariants:**
   * All tax rules (VAT, WHT, TOT, PIT, BIT, DRRF) live exclusively in `@ovds/tax-engine` as pure functions.
   * All ledger postings go through `LedgerEngineService` (`@ovds/ledger`) with balanced debits/credits (`sum(debits) === sum(credits)`), append-only reversals, and `Idempotency-Key` enforcement.
6. **Multi-Portal Frontend Isolation:**
   * Namespace all TanStack Query keys by `['ovds', portalId, tenantId, domain, ...]`.
   * Style strictly with `@ovds/design-tokens` CSS variables and `@ovds/ui` primitives.

---

## 3. Complete File Manifest

| File | Target Path in Repo | Purpose |
| :--- | :--- | :--- |
| `AGENTS.md` | `./AGENTS.md` & `./CLAUDE.md` | Root agent instruction router |
| `SKILL-v2.md` | `.agents/skills/ovds-fullstack/SKILL.md` | Full-stack Nx, NestJS, React & module boundaries |
| `ovds-tax-ledger-SKILL.md` | `.agents/skills/ovds-tax-ledger/SKILL.md` | Ethiopian tax engine, ledger & sync invariants |
| `ovds-prisma-contracts-SKILL.md` | `.agents/skills/ovds-prisma-contracts/SKILL.md` | MySQL Prisma & `zod-prisma-types` workflow |
| `eslint.config.mjs` | `./eslint.config.mjs` | `@nx/enforce-module-boundaries` rules |
| `sync-nx-tags.mjs` | `tools/scripts/sync-nx-tags.mjs` | Syncs tags across all 46 Nx projects |
| `scaffold-module-app.mjs` | `tools/scripts/scaffold-module-app.mjs` | Scaffolds `core` and `app` `ModuleApp` packages |
| `ovds-boundaries.yml` | `.github/workflows/ovds-boundaries.yml` | CI boundary, tag & contract drift checks |
| `ovds-mcp-tools.ts` | `packages/ovds-mcp/src/tools/ovds-mcp-tools.ts` | MCP server tools for schema & boundary queries |
| `portal-feature-slice.tsx` | `packages/features/invoices/` | Base portal-scoped TanStack Query feature slice |
| `ovds-mor-audit-workbench.tsx` | `packages/features/compliance-audit/` | Ministry of Revenue (`ovds-mor`, 4201) audit queue |
| `bank-reconciliation-slice.tsx` | `packages/features/banking-reconciliation/` | Bank Portal (`bank`, 4202) Telebirr/CBE reconciliation |
| `pos-pwa-receipt-controller.ts` | `apps/pos-pwa/src/receipts/` | Offline-Sync (`pos-pwa`, 3002) receipt ingestion |
| `taxpayer-vat-wizard.tsx` | `packages/features/taxpayer-vat/` | Taxpayer Portal (`portal`, 4200) VAT return wizard |
| `use-mobile-offline-sync.ts` | `apps/mobile/src/sync/` | React Native (`mobile`) monotonic offline queue |
| `external-auditor-governance-panel.tsx` | `packages/features/external-auditor-governance/` | external-auditor Panel (`external-auditor`, 4203) dual-approval |
| `developer-oidc-console.tsx` | `packages/features/developer-oidc/` | Developer Portal (`developer`, 4204) OIDC manager |
| `setup-ovds-skills.sh` | `tools/scripts/setup-ovds-skills.sh` | One-command installer & symlink setup |
| `OVDS-SKILLS-INDEX.md` | `docs/ai/OVDS-SKILLS-INDEX.md` | Master architectural index |
| `OVDS-COOKBOOK.md` | `docs/ai/OVDS-COOKBOOK.md` | Step-by-step feature & schema playbooks |
| `OVDS-CHEATSHEET.md` | `docs/ai/OVDS-CHEATSHEET.md` | One-page quick reference card |

---

## 4. Quick Verification Commands

```bash
# 1. Verify all 46 Nx project tags match architecture rules
node tools/scripts/sync-nx-tags.mjs --check

# 2. Regenerate MySQL Prisma client & Zod contracts after schema edits
npx nx run database:generate
npx nx run contracts:build

# 3. Run Nx boundary linting & affected test/build suite
npx nx affected -t lint test build
```
