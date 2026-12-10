---
name: offline-project-work
description: >
  Enforces offline-first workflows, local mock/queue fallbacks, and zero-network
  verification in an Nx (React, NestJS, Prisma) monorepo. Use when developing,
  debugging, or testing without internet access or live external APIs.
---

# Offline Project Work Skill

## Core Rules for Offline Execution
- **Never rely on live external APIs or remote registries** during development or test runs. Default to local mock modes, seeded fixtures, and offline retry queues.
- **Check local caches & binaries first** before running any package, CLI, or model command.
- **Keep changes scoped and deterministic** so local typechecks, builds, and tests pass quickly without network round-trips.

## Project & Monorepo Workflow (Nx + NestJS + React + Prisma)
1. **Local Mock & Offline Queue Mode**
   - Ensure external integrations (e.g., portal/fiscalization clients) support an offline/mock flag or local queue fallback when unreachable.
   - Verify failed/queued items record retry counts, timestamps, and backoff state cleanly in Prisma/database records.
2. **Database & Schema Checks**
   - Run Prisma generation and local migrations/pushes against the local database instance (`npx prisma generate`, `npx prisma db push` or local migrate).
   - Seed deterministic local test data rather than pulling remote snapshots.
3. **Validation Loop (Offline Safe)**
   - Run targeted Nx commands (`npx nx typecheck <project>`, `npx nx lint <project>`, `npx nx test <project>`) instead of uncached full-repo rebuilds when iterating.
   - Use local shell/PowerShell commands to inspect logs, queue rows, and build artifacts directly.

## Handling Network Blockers
- If a command attempts to fetch external URLs, packages, or remote models, **stop and switch to local alternatives** (local env vars, mock adapters, cached fixtures, or local LLM/runtime endpoints).
- Clearly flag any feature that requires a live connection to verify end-to-end once connectivity returns.
