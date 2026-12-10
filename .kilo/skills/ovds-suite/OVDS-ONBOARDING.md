# OVDS Team Onboarding & AI Agent Adoption Guide

This guide walks new OVDS engineers and tech leads through setting up their local workspace, connecting AI coding agents (Claude Code, Cursor, Codex, Windsurf), and shipping compliant features across the 10-app, 19-package, 17-module Nx monorepo.

---

## 1. First-Time Workspace Bootstrap (10 Minutes)

1. **Install dependencies and generate Prisma/Zod artifacts:**
   ```bash
   pnpm install
   npx nx run database:generate
   npx nx run contracts:build
   ```

2. **Install the OVDS AI Skill & Governance Suite:**
   ```bash
   bash setup-ovds-skills.sh
   ```
   This installs `AGENTS.md` / `CLAUDE.md`, links `.agents/skills/*` and `.claude/skills/*`, places the tag-sync and scaffolding scripts into `tools/scripts/`, and tags all 46 Nx projects.

3. **Activate local pre-commit guardrails:**
   ```bash
   cp ovds-pre-commit.sh .husky/pre-commit
   chmod +x .husky/pre-commit
   ```

4. **Verify your local setup:**
   ```bash
   bash tools/scripts/verify-ovds-setup.sh
   ```

---

## 2. Connecting AI Coding Agents & `ovds-mcp`

| Agent / IDE | Configuration File Read Automatically | MCP Server Registration |
|-------------|--------------------------------------|-------------------------|
| **Claude Code** | `CLAUDE.md` + `.claude/skills/*` | `claude mcp add ovds-mcp -- npx nx run ovds-mcp:serve` |
| **Cursor** | `AGENTS.md` + `.agents/skills/*` | Add `ovds-mcp` stdio command in `.cursor/mcp.json` |
| **OpenAI Codex CLI** | `AGENTS.md` + `.agents/skills/*` | Register `ovds-mcp` in `~/.codex/config.toml` |
| **Windsurf / VS Code** | `AGENTS.md` + `.agents/skills/*` | Register `ovds-mcp` in MCP settings |

### Prompting Best Practices for OVDS Agents
* **Always name the target app/port or package:** e.g., *"Add a WHT withholding certificate lookup slice in `packages/features` for `apps/portal` (4200)"*.
* **Let `ovds-mcp` slice Prisma models:** Never paste the ~11.2k-line `packages/database/prisma/schema.prisma` into chat; ask the agent to call `inspectPrismaModel`.
* **Request `Idempotency-Key` and integer santim arithmetic explicitly** whenever touching `ledger`, `banking`, `declaration`, or `pos-pwa`.

---

## 3. Local Development Ports & Startup Commands

| App | Port | Start Command | Primary Audience |
|-----|------|---------------|------------------|
| `backend` | `3000` | `npx nx serve backend` | Core NestJS API & 17 `ModuleApp`s |
| `pos-pwa` | `3002` | `npx nx serve pos-pwa` | Offline POS / mobile sync microservice |
| `frontend` | `5174` | `npx nx serve frontend` | Main React SPA Engine |
| `portal` | `4200` | `npx nx serve portal` | Taxpayer Self-Service Portal |
| `ovds-mor` | `4201` | `npx nx serve ovds-mor` | Ministry of Revenue Officer Dashboard |
| `bank` | `4202` | `npx nx serve bank` | Bank Integration Portal (Telebirr / CBE) |
| `external-auditor` | `4203` | `npx nx serve external-auditor` | Regulatory external-auditor Admin Panel |
| `developer` | `4204` | `npx nx serve developer` | Invite-Only Developer OIDC Portal |
| `mobile` | Metro | `npx nx start mobile` | React Native (iOS & Android) |
| `public` | Static | `npx nx serve public` | Public Marketing Site |

---

## 4. Pull Request Review Checklist (Human & AI)

Before opening or approving any PR in OVDS, confirm:
- [ ] **No cross-platform leaks:** Zero imports from `tax-engine`, `ledger`, `banking`, `database`, or `shared-domains` inside any React (`5174`, `4200`–`4204`) or React Native (`mobile`) project.
- [ ] **Nx tags up to date:** `node tools/scripts/sync-nx-tags.mjs --check` exits `0`.
- [ ] **Schema & contracts synced:** Any change to `packages/database/prisma/schema.prisma` includes updated `packages/contracts` exports and uses `Decimal(19, 4)` + explicit foreign-key indexes.
- [ ] **Financial & ledger safety:** Monetary math uses integer santim or decimal libraries; ledger entries are append-only, zero-sum, and guarded by `Idempotency-Key`.
- [ ] **Portal-isolated caching:** TanStack Query keys start with the portal slug (`frontend`, `portal`, `ovds-mor`, `bank`, `external-auditor`, `developer`) and `tenantId`.
- [ ] **Affected suite green:** `npx nx affected -t lint test build` passes cleanly.
