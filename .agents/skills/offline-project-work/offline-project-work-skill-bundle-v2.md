# Offline Project Work — Complete Agent Skill Bundle

This single Markdown bundle contains the complete `.agent/skills/offline-project-work/` directory—including `SKILL.md`, `AGENTS.md` snippet, reference guides, `offline-preflight.ps1`, the `unpack-offline-skill.ps1` unpacker, offline test fixtures for NestJS and React, and `seed.offline.ts`.

---

## Directory Tree

```text
.agent/skills/offline-project-work/
├── SKILL.md
├── AGENTS-snippet.md
├── references/
│   ├── offline-checklist.md
│   └── local-env-template.env
├── scripts/
│   ├── offline-preflight.ps1
│   ├── unpack-offline-skill.ps1
│   └── seed.offline.ts
└── fixtures/
    ├── retry-queue.fixtures.ts
    ├── retry-worker.service.spec.ts
    └── offline-ui.fixtures.ts
```

---

## 1. `.agent/skills/offline-project-work/SKILL.md`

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

## Bundled Resources
- Run `scripts/offline-preflight.ps1` before starting work to verify local caches, PostgreSQL, signing certs, and Ollama.
- Run `scripts/seed.offline.ts` to populate deterministic offline queue fixtures into local PostgreSQL.
- Consult `references/offline-checklist.md` for step-by-step offline verification.
- Use `references/local-env-template.env` for zero-network environment variables.
- Use `fixtures/` for deterministic NestJS retry queue and React offline status UI tests.

## Handling Network Blockers
- If a command attempts to fetch external URLs, packages, or remote models, **stop and switch to local alternatives** (local env vars, mock adapters, cached fixtures, or local LLM/runtime endpoints).
- Clearly flag any feature that requires a live connection to verify end-to-end once connectivity returns.
```

---

## 2. `.agent/skills/offline-project-work/AGENTS-snippet.md`

```markdown
## Offline & Local Development
- When external APIs are unreachable, sandbox credentials are absent, or offline sync/retry queues are modified, load and follow `.agent/skills/offline-project-work/SKILL.md`.
- Prefer local binaries (`./node_modules/.bin/nx`) and offline Prisma/Nx caches over network commands.
```

---

## 3. `.agent/skills/offline-project-work/references/offline-checklist.md`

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

## 4. `.agent/skills/offline-project-work/references/local-env-template.env`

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

## 5. `.agent/skills/offline-project-work/scripts/offline-preflight.ps1`

```powershell
<#
.SYNOPSIS
    Offline Pre-Flight Check for Nx (React, NestJS, Prisma), PostgreSQL, and Local AI (Ollama).
.DESCRIPTION
    Verifies local caches, binaries, database connectivity, local signing keys, and Ollama
    readiness without making any external internet calls.
.EXAMPLE
    .\offline-preflight.ps1
#>

[CmdletBinding()]
param(
    [string]$PostgresHost = "127.0.0.1",
    [int]$PostgresPort = 5432,
    [string]$OllamaUrl = "http://127.0.0.1:11434",
    [string]$EnvFile = ".env.local"
)

$ErrorActionPreference = "Continue"
$script:PassCount = 0
$script:WarnCount = 0
$script:FailCount = 0

function Write-Check {
    param(
        [string]$Status,
        [string]$Category,
        [string]$Message
    )
    switch ($Status) {
        "PASS" {
            Write-Host "[PASS] " -ForegroundColor Green -NoNewline
            $script:PassCount++
        }
        "WARN" {
            Write-Host "[WARN] " -ForegroundColor Yellow -NoNewline
            $script:WarnCount++
        }
        "FAIL" {
            Write-Host "[FAIL] " -ForegroundColor Red -NoNewline
            $script:FailCount++
        }
    }
    Write-Host "[$Category] $Message"
}

Write-Host "`n=======================================================" -ForegroundColor Cyan
Write-Host "   OFFLINE DEVELOPMENT PRE-FLIGHT CHECK (Nx / Local AI)" -ForegroundColor Cyan
Write-Host "=======================================================`n" -ForegroundColor Cyan

# 1. Node & Package Manager Local Cache Check
if (Get-Command node -ErrorAction SilentlyContinue) {
    $nodeVer = (node -v).Trim()
    Write-Check "PASS" "Node" "Node.js found ($nodeVer)"
} else {
    Write-Check "FAIL" "Node" "Node.js is not in PATH"
}

if (Get-Command pnpm -ErrorAction SilentlyContinue) {
    $pnpmStore = (pnpm store path 2>$null)
    if ($pnpmStore -and (Test-Path $pnpmStore)) {
        Write-Check "PASS" "Cache" "pnpm store verified at $pnpmStore"
    } else {
        Write-Check "WARN" "Cache" "pnpm found, but store path was not verified"
    }
} elseif (Get-Command npm -ErrorAction SilentlyContinue) {
    $npmCache = (npm config get cache 2>$null)
    if ($npmCache -and (Test-Path $npmCache)) {
        Write-Check "PASS" "Cache" "npm cache verified at $npmCache"
    } else {
        Write-Check "WARN" "Cache" "npm cache directory not found"
    }
} else {
    Write-Check "FAIL" "Cache" "Neither pnpm nor npm found in PATH"
}

# 2. Local Nx & Prisma Binaries / Engines
$nxBin = ".\node_modules\.bin\nx.cmd"
if (Test-Path $nxBin) {
    Write-Check "PASS" "Nx" "Local Nx binary found ($nxBin)"
} elseif (Test-Path ".\node_modules\nx") {
    Write-Check "PASS" "Nx" "Local Nx package installed in node_modules"
} else {
    Write-Check "FAIL" "Nx" "Local Nx binary missing. Run install while online first."
}

$prismaClientPath = ".\node_modules\.prisma\client"
if (Test-Path $prismaClientPath) {
    Write-Check "PASS" "Prisma" "Generated Prisma client found at $prismaClientPath"
} else {
    Write-Check "WARN" "Prisma" "Generated Prisma client not found. Run 'npx prisma generate' using cached engines."
}

# 3. Environment & Offline Mock Flag Check
if (Test-Path $EnvFile) {
    $envContent = Get-Content $EnvFile -Raw
    if ($envContent -match "OFFLINE_MOCK_MODE\s*=\s*true") {
        Write-Check "PASS" "Env" "OFFLINE_MOCK_MODE=true is enabled in $EnvFile"
    } else {
        Write-Check "WARN" "Env" "OFFLINE_MOCK_MODE=true not found in $EnvFile"
    }
} elseif (Test-Path ".env") {
    $envContent = Get-Content ".env" -Raw
    if ($envContent -match "OFFLINE_MOCK_MODE\s*=\s*true") {
        Write-Check "PASS" "Env" "OFFLINE_MOCK_MODE=true is enabled in .env"
    } else {
        Write-Check "WARN" "Env" "OFFLINE_MOCK_MODE=true not found in .env"
    }
} else {
    Write-Check "WARN" "Env" "No $EnvFile or .env file found in current directory"
}

# 4. Local Signing Keys Check
if ((Test-Path ".\certs\private.pem") -and (Test-Path ".\certs\public.pem")) {
    Write-Check "PASS" "Crypto" "Local PEM signing keys found in .\certs\"
} else {
    Write-Check "WARN" "Crypto" "Local signing keys (.\certs\private.pem / public.pem) not found"
}

# 5. PostgreSQL Local Port & Service Check
try {
    $tcpTest = Test-NetConnection -ComputerName $PostgresHost -Port $PostgresPort -WarningAction SilentlyContinue -InformationLevel Quiet
    if ($tcpTest) {
        Write-Check "PASS" "Postgres" "PostgreSQL reachable on ${PostgresHost}:${PostgresPort}"
    } else {
        Write-Check "FAIL" "Postgres" "PostgreSQL is NOT listening on ${PostgresHost}:${PostgresPort}"
    }
} catch {
    Write-Check "FAIL" "Postgres" "Failed to test PostgreSQL port ${PostgresPort}: $($_.Exception.Message)"
}

# 6. Ollama Local Server & Cached Models Check
try {
    $tagsResponse = Invoke-RestMethod -Uri "$OllamaUrl/api/tags" -Method Get -TimeoutSec 3 -ErrorAction Stop
    $modelNames = @()
    if ($tagsResponse.models) {
        $modelNames = $tagsResponse.models | ForEach-Object { $_.name }
    }
    if ($modelNames.Count -gt 0) {
        $joinedModels = $modelNames -join ", "
        Write-Check "PASS" "Ollama" "Ollama running at $OllamaUrl with local models: $joinedModels"
    } else {
        Write-Check "WARN" "Ollama" "Ollama running at $OllamaUrl, but 0 local models are pulled"
    }
} catch {
    Write-Check "WARN" "Ollama" "Ollama server not reachable at $OllamaUrl (start 'ollama serve' if using local AI)"
}

# 7. Agent Skill File Check
$skillPath = ".\.agent\skills\offline-project-work\SKILL.md"
if (Test-Path $skillPath) {
    Write-Check "PASS" "AgentSkill" "Offline skill loaded at $skillPath"
} else {
    Write-Check "WARN" "AgentSkill" "Skill file not found at $skillPath"
}

Write-Host "`n-------------------------------------------------------" -ForegroundColor Cyan
Write-Host ("Summary: {0} Passed | {1} Warnings | {2} Failed" -f $script:PassCount, $script:WarnCount, $script:FailCount) -ForegroundColor Cyan
Write-Host "-------------------------------------------------------`n" -ForegroundColor Cyan

if ($script:FailCount -gt 0) {
    exit 1
} else {
    exit 0
}
```

---

## 6. `.agent/skills/offline-project-work/scripts/unpack-offline-skill.ps1`

```powershell
<#
.SYNOPSIS
    Unpacks offline-project-work-skill-bundle.md into its exact folder structure on disk.
.DESCRIPTION
    Parses the markdown sections in offline-project-work-skill-bundle.md and writes each
    embedded code block to its target path (e.g., .agent/skills/offline-project-work/SKILL.md).
.EXAMPLE
    .\unpack-offline-skill.ps1
    .\unpack-offline-skill.ps1 -BundlePath ".\offline-project-work-skill-bundle-v2.md" -TargetRoot "." -Force
#>

[CmdletBinding()]
param(
    [string]$BundlePath = ".\offline-project-work-skill-bundle-v2.md",
    [string]$TargetRoot = ".",
    [switch]$Force
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $BundlePath)) {
    Write-Host "[ERROR] Bundle file not found at: $BundlePath" -ForegroundColor Red
    exit 1
}

$content = Get-Content -Path $BundlePath -Raw -Encoding UTF8

$pattern = '(?ms)^##\s+\d+\.\s+`([^`]+)`[^
]*?
?
```[a-zA-Z0-9_-]*?
(.*?)?
```'
$matches = [regex]::Matches($content, $pattern)

if ($matches.Count -eq 0) {
    Write-Host "[ERROR] No unpackable file sections found in $BundlePath." -ForegroundColor Red
    exit 1
}

Write-Host "`n=======================================================" -ForegroundColor Cyan
Write-Host "   UNPACKING OFFLINE-PROJECT-WORK SKILL BUNDLE" -ForegroundColor Cyan
Write-Host "=======================================================`n" -ForegroundColor Cyan

$writtenCount = 0

foreach ($match in $matches) {
    $relativePath = $match.Groups[1].Value.Trim()
    $fileBody = $match.Groups[2].Value

    $normalizedRelPath = $relativePath -replace '/', '\'
    $fullTargetPath = Join-Path -Path $TargetRoot -ChildPath $normalizedRelPath
    $parentDir = Split-Path -Path $fullTargetPath -Parent

    if (-not (Test-Path $parentDir)) {
        New-Item -ItemType Directory -Path $parentDir -Force | Out-Null
    }

    if ((Test-Path $fullTargetPath) -and (-not $Force)) {
        Write-Host "[SKIP] " -ForegroundColor Yellow -NoNewline
        Write-Host "$normalizedRelPath (already exists; use -Force to overwrite)"
        continue
    }

    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($fullTargetPath, ($fileBody + "`n"), $utf8NoBom)

    Write-Host "[OK]   " -ForegroundColor Green -NoNewline
    Write-Host "$normalizedRelPath"
    $writtenCount++
}

Write-Host "`n-------------------------------------------------------" -ForegroundColor Cyan
Write-Host "Done! Extracted $writtenCount of $($matches.Count) files into '$TargetRoot'." -ForegroundColor Cyan
Write-Host "Next step: Run .\.agent\skills\offline-project-work\scripts\offline-preflight.ps1" -ForegroundColor Cyan
Write-Host "-------------------------------------------------------`n" -ForegroundColor Cyan
```

---

## 7. `.agent/skills/offline-project-work/scripts/seed.offline.ts`

```typescript
import { PrismaClient } from '@prisma/client';
import {
  offlineQueueFixtures,
  OfflineQueueRecordFixture,
} from '../fixtures/retry-queue.fixtures';

const prisma = new PrismaClient();

function assertLocalDatabase(): void {
  const dbUrl = process.env.DATABASE_URL ?? '';
  const isLocal =
    dbUrl.includes('localhost') ||
    dbUrl.includes('127.0.0.1') ||
    dbUrl.includes('host.docker.internal');

  if (!isLocal) {
    throw new Error(
      `[ABORT] Refusing to run offline seed against non-local DATABASE_URL: "${dbUrl}". ` +
        `Ensure DATABASE_URL points to localhost or 127.0.0.1.`
    );
  }
}

async function seedOfflineQueue(): Promise<void> {
  assertLocalDatabase();

  console.log('=======================================================');
  console.log('   SEEDING LOCAL POSTGRESQL WITH OFFLINE QUEUE FIXTURES');
  console.log('=======================================================');

  const records: OfflineQueueRecordFixture[] = Object.values(offlineQueueFixtures);

  for (const item of records) {
    const upserted = await (prisma as any).fiscalSyncQueue.upsert({
      where: { invoiceNumber: item.invoiceNumber },
      update: {
        tin: item.tin,
        totalAmount: item.totalAmount,
        status: item.status,
        retryCount: item.retryCount,
        maxRetries: item.maxRetries,
        nextRetryAt: item.nextRetryAt,
        lastError: item.lastError,
        irn: item.irn,
        qrPayload: item.qrPayload,
        updatedAt: item.updatedAt,
      },
      create: {
        id: item.id,
        invoiceNumber: item.invoiceNumber,
        tin: item.tin,
        totalAmount: item.totalAmount,
        status: item.status,
        retryCount: item.retryCount,
        maxRetries: item.maxRetries,
        nextRetryAt: item.nextRetryAt,
        lastError: item.lastError,
        irn: item.irn,
        qrPayload: item.qrPayload,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      },
    });

    console.log(
      `[UPSERTED] ${upserted.invoiceNumber} | Status: ${upserted.status} | Retries: ${upserted.retryCount}/${upserted.maxRetries}`
    );
  }

  console.log('-------------------------------------------------------');
  console.log(`Completed seeding ${records.length} deterministic offline records.`);
  console.log('-------------------------------------------------------');
}

seedOfflineQueue()
  .catch((error) => {
    console.error('[SEED ERROR]', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

---

## 8. `.agent/skills/offline-project-work/fixtures/retry-queue.fixtures.ts`

```typescript
export enum QueueSyncStatus {
  PENDING = 'PENDING',
  RETRYING = 'RETRYING',
  FAILED = 'FAILED',
  SYNCED = 'SYNCED',
}

export interface OfflineQueueRecordFixture {
  id: string;
  invoiceNumber: string;
  tin: string;
  totalAmount: string;
  status: QueueSyncStatus;
  retryCount: number;
  maxRetries: number;
  nextRetryAt: Date | null;
  lastError: string | null;
  irn: string | null;
  qrPayload: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export const BASE_MOCK_NOW = new Date('2026-12-10T16:00:00.000Z');

export const offlineQueueFixtures: Record<string, OfflineQueueRecordFixture> = {
  duePendingInvoice: {
    id: 'q-rec-001',
    invoiceNumber: 'INV-2026-000101',
    tin: '0012345678',
    totalAmount: '1150.00',
    status: QueueSyncStatus.PENDING,
    retryCount: 0,
    maxRetries: 5,
    nextRetryAt: new Date('2026-12-10T15:59:00.000Z'),
    lastError: null,
    irn: null,
    qrPayload: null,
    createdAt: new Date('2026-12-10T15:58:00.000Z'),
    updatedAt: new Date('2026-12-10T15:58:00.000Z'),
  },

  dueRetryingInvoice: {
    id: 'q-rec-002',
    invoiceNumber: 'INV-2026-000102',
    tin: '0098765432',
    totalAmount: '4600.50',
    status: QueueSyncStatus.RETRYING,
    retryCount: 2,
    maxRetries: 5,
    nextRetryAt: new Date('2026-12-10T15:55:00.000Z'),
    lastError: 'ETIMEDOUT: Upstream gateway unreachable while offline',
    irn: null,
    qrPayload: null,
    createdAt: new Date('2026-12-10T15:30:00.000Z'),
    updatedAt: new Date('2026-12-10T15:50:00.000Z'),
  },

  notYetDueInvoice: {
    id: 'q-rec-003',
    invoiceNumber: 'INV-2026-000103',
    tin: '0045678912',
    totalAmount: '890.00',
    status: QueueSyncStatus.RETRYING,
    retryCount: 1,
    maxRetries: 5,
    nextRetryAt: new Date('2026-12-10T16:15:00.000Z'),
    lastError: 'ECONNREFUSED: Local offline mode active',
    irn: null,
    qrPayload: null,
    createdAt: new Date('2026-12-10T15:59:00.000Z'),
    updatedAt: new Date('2026-12-10T15:59:30.000Z'),
  },

  exhaustedFailedInvoice: {
    id: 'q-rec-004',
    invoiceNumber: 'INV-2026-000104',
    tin: '0076543210',
    totalAmount: '12500.00',
    status: QueueSyncStatus.FAILED,
    retryCount: 5,
    maxRetries: 5,
    nextRetryAt: null,
    lastError: 'Max retry attempts (5) exceeded: Offline queue locked',
    irn: null,
    qrPayload: null,
    createdAt: new Date('2026-12-10T14:00:00.000Z'),
    updatedAt: new Date('2026-12-10T15:45:00.000Z'),
  },

  syncedInvoice: {
    id: 'q-rec-005',
    invoiceNumber: 'INV-2026-000105',
    tin: '0011223344',
    totalAmount: '2300.00',
    status: QueueSyncStatus.SYNCED,
    retryCount: 1,
    maxRetries: 5,
    nextRetryAt: null,
    lastError: null,
    irn: 'IRN-MOCK-20261210-000105',
    qrPayload: 'OFFLINE-MOCK-SIG::INV-2026-000105::2300.00',
    createdAt: new Date('2026-12-10T15:10:00.000Z'),
    updatedAt: new Date('2026-12-10T15:12:00.000Z'),
  },
};

export const mockOfflineGatewaySuccess = (invoiceNumber: string, amount: string) => ({
  acknowledged: true,
  mode: 'OFFLINE_MOCK',
  irn: `IRN-MOCK-${invoiceNumber}`,
  qrPayload: `OFFLINE-MOCK-SIG::${invoiceNumber}::${amount}`,
  signedAt: BASE_MOCK_NOW.toISOString(),
});
```

---

## 9. `.agent/skills/offline-project-work/fixtures/retry-worker.service.spec.ts`

```typescript
import {
  BASE_MOCK_NOW,
  QueueSyncStatus,
  offlineQueueFixtures,
} from './retry-queue.fixtures';

describe('OfflineRetryWorker (Offline Unit Tests)', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(BASE_MOCK_NOW);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('selects only PENDING/RETRYING items whose nextRetryAt <= now', () => {
    const allItems = Object.values(offlineQueueFixtures);
    const eligible = allItems.filter(
      (item) =>
        (item.status === QueueSyncStatus.PENDING ||
          item.status === QueueSyncStatus.RETRYING) &&
        item.nextRetryAt !== null &&
        item.nextRetryAt.getTime() <= BASE_MOCK_NOW.getTime()
    );

    expect(eligible.map((i) => i.id)).toEqual(['q-rec-001', 'q-rec-002']);
  });

  it('marks item as FAILED when retryCount reaches maxRetries', () => {
    const item = { ...offlineQueueFixtures.dueRetryingInvoice, retryCount: 4 };
    const nextCount = item.retryCount + 1;
    const isExhausted = nextCount >= item.maxRetries;

    expect(isExhausted).toBe(true);
    expect(isExhausted ? QueueSyncStatus.FAILED : QueueSyncStatus.RETRYING).toBe(
      QueueSyncStatus.FAILED
    );
  });
});
```

---

## 10. `.agent/skills/offline-project-work/fixtures/offline-ui.fixtures.ts`

```typescript
export interface OfflineUiQueueItem {
  id: string;
  invoiceNumber: string;
  amountFormatted: string;
  status: 'PENDING' | 'RETRYING' | 'FAILED' | 'SYNCED';
  retryCount: number;
  maxRetries: number;
  errorMessage?: string;
  irn?: string;
}

export interface OfflineStatusBannerState {
  isOnline: boolean;
  isMockMode: boolean;
  queuedCount: number;
  failedCount: number;
  lastSyncAttempt: string | null;
  items: OfflineUiQueueItem[];
}

export const reactOfflineUiFixtures: Record<string, OfflineStatusBannerState> = {
  offlineQueuedState: {
    isOnline: false,
    isMockMode: false,
    queuedCount: 2,
    failedCount: 0,
    lastSyncAttempt: '2026-12-10T15:55:00.000Z',
    items: [
      {
        id: 'q-rec-001',
        invoiceNumber: 'INV-2026-000101',
        amountFormatted: 'ETB 1,150.00',
        status: 'PENDING',
        retryCount: 0,
        maxRetries: 5,
      },
      {
        id: 'q-rec-002',
        invoiceNumber: 'INV-2026-000102',
        amountFormatted: 'ETB 4,600.50',
        status: 'RETRYING',
        retryCount: 2,
        maxRetries: 5,
        errorMessage: 'Network offline — waiting for connection',
      },
    ],
  },

  localMockDevState: {
    isOnline: false,
    isMockMode: true,
    queuedCount: 0,
    failedCount: 0,
    lastSyncAttempt: '2026-12-10T16:00:00.000Z',
    items: [
      {
        id: 'q-rec-005',
        invoiceNumber: 'INV-2026-000105',
        amountFormatted: 'ETB 2,300.00',
        status: 'SYNCED',
        retryCount: 0,
        maxRetries: 5,
        irn: 'IRN-MOCK-INV-2026-000105',
      },
    ],
  },

  requiresManualRetryState: {
    isOnline: true,
    isMockMode: false,
    queuedCount: 0,
    failedCount: 1,
    lastSyncAttempt: '2026-12-10T16:00:00.000Z',
    items: [
      {
        id: 'q-rec-004',
        invoiceNumber: 'INV-2026-000104',
        amountFormatted: 'ETB 12,500.00',
        status: 'FAILED',
        retryCount: 5,
        maxRetries: 5,
        errorMessage: 'Max retry attempts reached. Click Retry Now to resubmit.',
      },
    ],
  },
};
```
