<#
.SYNOPSIS
    Unpacks offline-project-work-skill-bundle.md into its exact folder structure on disk.
.DESCRIPTION
    Parses the markdown sections in offline-project-work-skill-bundle.md and writes each
    embedded code block to its target path (e.g., .agent/skills/offline-project-work/SKILL.md).
.EXAMPLE
    .\unpack-offline-skill.ps1
    .\unpack-offline-skill.ps1 -BundlePath ".\offline-project-work-skill-bundle.md" -TargetRoot "."
#>

[CmdletBinding()]
param(
    [string]$BundlePath = ".\offline-project-work-skill-bundle.md",
    [string]$TargetRoot = ".",
    [switch]$Force
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $BundlePath)) {
    Write-Host "[ERROR] Bundle file not found at: $BundlePath" -ForegroundColor Red
    exit 1
}

$content = Get-Content -Path $BundlePath -Raw -Encoding UTF8

# Match numbered section headers with backticked target file paths followed by fenced code blocks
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

    # Normalize forward slashes to Windows backslashes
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

    # Write UTF-8 without BOM so Node, Prisma, and Markdown parsers read cleanly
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
