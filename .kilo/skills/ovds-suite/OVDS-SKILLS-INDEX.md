---# OVDS Monorepo Agent Governance & Skills Index

Complete inventory of the AI coding agent skills, static enforcement rules, MCP tools, and portal reference templates generated for the **OVDS** Nx monorepo (`10` apps, `19` shared packages, `17` `ModuleApp` libraries).

---

## 1. Quick Installation

Place all downloaded files into a temporary directory (e.g., `./ovds-skills-drop/`) inside your workspace root, then run:

```bash
bash ./ovds-skills-drop/setup-ovds-skills.sh ./ovds-skills-drop
```

This creates `.agents/skills/*`, symlinks `.claude/skills/*`, installs the Nx tag sync and scaffolding scripts into `tools/scripts/`, adds the GitHub Actions workflow, and runs `node tools/scripts/sync-nx-tags.mjs`.

---

## 2. File Inventory & Target Repository Paths

### Core Agent Skills & Router
| Generated File | Target Repository Path | Purpose |
| :--- | :--- | :--- |
| `AGENTS.md` | `AGENTS.md` & `CLAUDE.md` | Root agent instruction router, port map, and pre-completion checklist |
| `SKILL-v2.md` | `.agents/skills/ovds-fullstack/SKILL.md` | Master Nx workspace boundaries, `ModuleApp` lifecycle, and multi-portal React rules |
| `ovds-tax-ledger-SKILL.md` | `.agents/skills/ovds-tax-ledger/SKILL.md` | Double-entry ledger immutability, Ethiopian tax regimes (`VAT`, `WHT`, `TOT`, `PIT`, `BIT`, `DRRF`), Telebirr/CBE webhooks, and `pos-pwa` rules |
| `ovds-prisma-contracts-SKILL.md` | `.agents/skills/ovds-prisma-contracts/SKILL.md` | Safe querying of the ~11.2k-line MySQL `schema.prisma` and `zod-prisma-types` generation in `@ovds/contracts` |

### Governance, Automation & CI
| Generated File | Target Repository Path | Purpose |
| :--- | :--- | :--- |
| `eslint.config.mjs` | `eslint.config.mjs` (merge boundary rules) | Enforces `@nx/enforce-module-boundaries` across `type:*`, `platform:*`, `scope:*`, and `install:*` tags |
| `sync-nx-tags.mjs` | `tools/scripts/sync-nx-tags.mjs` | Applies & audits Nx tags across all `46` apps, packages, and `ModuleApp` projects (`--check` in CI) |
| `scaffold-module-app.mjs` | `tools/scripts/scaffold-module-app.mjs` | Scaffolds new `installType: 'core' | 'app'` `ModuleApp` packages with `@ovds/core` & `@ovds/infra` wiring |
| `ovds-boundaries.yml` | `.github/workflows/ovds-boundaries.yml` | CI pipeline validating Nx tags, `database` -> `contracts` schema sync, boundary lints, and financial engine tests |
| `ovds-mcp-tools.ts` | `packages/ovds-mcp/src/tools/ovds-mcp-tools.ts` | MCP server tools (`inspectPrismaModel`, `inspectModuleApp`, `getDomainGuardrails`, `runBoundaryVerification`) |
| `setup-ovds-skills.sh` | `tools/scripts/setup-ovds-skills.sh` | Automated installer script for skills, symlinks, scripts, and initial Nx tag sync |

### Full-Stack Reference Templates (All Apps & Portals)
| Generated File | Target App / Package | Port | Domain Coverage |
| :--- | :--- | :--- | :--- |
| `portal-feature-slice.tsx` | `packages/features/*` (`frontend` & shared) | `5174` | Generic portal-scoped TanStack Query + `@ovds/contracts` + `@ovds/design-tokens` template |
| `taxpayer-vat-wizard.tsx` | `packages/features/taxpayer-vat` (`portal`) | `4200` | 3-step Taxpayer Self-Service Monthly VAT Return filing wizard |
| `ovds-mor-audit-workbench.tsx` | `packages/features/compliance-audit` (`ovds-mor`) | `4201` | Ministry of Revenue Officer Compliance & Variance Audit queue |
| `bank-reconciliation-slice.tsx` | `packages/features/banking-reconciliation` (`bank`) | `4202` | Telebirr, CBE, and partner bank webhook reconciliation & settlement retry |
| `external-auditor-governance-panel.tsx` | `packages/features/external-auditor-governance` (`external-auditor`) | `4203` | Regulatory external-auditor dual-approval controls, tax-rate schedules & module provisioning |
| `developer-oidc-console.tsx` | `packages/features/developer-oidc` (`developer`) | `4204` | Invite-only OIDC client registration & one-time ephemeral secret rotation |
| `pos-pwa-receipt-controller.ts` | `apps/pos-pwa` | `3002` | Offline fiscal receipt batch ingestion, hash-chain verification, server tax recomputation & ledger posting |
| `use-mobile-offline-sync.ts` | `apps/mobile` | — | React Native iOS/Android monotonic sequence outbox & automatic `pos-pwa` batch flush |

---

## 3. Daily Verification Commands

```bash
# 1. Verify all 46 Nx projects carry required architectural tags
node tools/scripts/sync-nx-tags.mjs --check

# 2. Regenerate Prisma client and Zod contracts after schema edits
npx nx run database:generate && npx nx run contracts:build

# 3. Run affected boundary lint, unit tests, and builds
npx nx affected -t lint test build

# 4. Scaffold a new ModuleApp (installType: core or app)
node tools/scripts/scaffold-module-app.mjs <module-name> --type=app
```
