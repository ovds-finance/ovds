# Offline Project Work — Complete AI Agent Skill Bundle

This single-file Markdown bundle contains the complete directory structure, skill definition, verification checklist, environment template, and `AGENTS.md` integration snippet for offline development in an **Nx + React + NestJS + Prisma** monorepo.

---

## Directory Layout

Unpack or save the sections below into your workspace at `.agent/skills/offline-project-work/`:

```text
.agent/skills/offline-project-work/
├── SKILL.md
└── references/
    ├── offline-checklist.md
    └── local-env-template.env
```

---

## File 1: `.agent/skills/offline-project-work/SKILL.md`

```markdown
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
```

---

## File 2: `.agent/skills/offline-project-work/references/offline-checklist.md`

```markdown
# Offline Verification Checklist

## 1. Environment & Mode Guards
- Confirm `OFFLINE_MOCK_MODE=true` or local fallback flags are set in `.env.local`.
- Confirm database URL points strictly to the local instance (`localhost` / `127.0.0.1`).
- Ensure no `npm install` or `npx` commands attempt remote registry downloads (use `--prefer-offline` or local `./node_modules/.bin/*`).

## 2. Backend & Retry Queue Verification (NestJS + Prisma)
- Generate Prisma client locally without engine downloads if cached: `npx prisma generate`
- Verify offline queue records transition cleanly: `PENDING` -> `RETRYING` -> `FAILED` (with `retryCount` and `nextRetryAt` updated).
- Confirm local mock handlers return valid signed/structured payloads matching production DTOs.

## 3. Frontend Offline Resilience (React)
- Verify UI components handle `navigator.onLine === false` or API timeout errors gracefully without blank screens.
- Confirm queued items display clear status badges (`Queued Offline`, `Pending Sync`, `Synced`) and allow manual retry triggers.

## 4. Fast Local Nx Checks
- Run only affected or targeted checks:
  - `npx nx typecheck backend`
  - `npx nx typecheck frontend`
  - `npx nx test backend --testPathPattern=retry`
```

---

## File 3: `.agent/skills/offline-project-work/references/local-env-template.env`

```env
# Local Database
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/app_local?schema=public"

# Offline & Integration Flags
OFFLINE_MOCK_MODE=true
ENABLE_RETRY_WORKER=true
RETRY_MAX_ATTEMPTS=5
RETRY_BASE_DELAY_MS=5000

# Local Crypto / Signing Paths (Offline Keys)
SIGNING_PRIVATE_KEY_PATH="./certs/private.pem"
SIGNING_PUBLIC_KEY_PATH="./certs/public.pem"

# Local LLM Endpoint (for VS Code Continue / Ollama / LM Studio)
LOCAL_LLM_BASE_URL="http://localhost:11434/v1"
```

---

## File 4: Root `AGENTS.md` Integration Snippet

Append this section to your repository root `AGENTS.md` file:

```markdown
## Offline & Local Development
- When external APIs are unreachable, sandbox credentials are absent, or offline sync/retry queues are modified, load and follow `.agent/skills/offline-project-work/SKILL.md`.
- Prefer local binaries (`./node_modules/.bin/nx`) and offline Prisma/Nx caches over network commands.
```
