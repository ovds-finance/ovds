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

# 4. Local Signing Keys Check (for offline fiscalization / signing workflows)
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
