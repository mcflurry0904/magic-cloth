<#
.SYNOPSIS
    Zero-API-cost offline verification script for Magic Cloth MVP.
.DESCRIPTION
    Runs Python ruff + pytest (all mocked), static redline_gate on all cloths,
    React Native TypeScript type-check (tsc --noEmit), and Jest unit tests.
    Guarantees 0 real Volcengine API calls by enabling MAGIC_CLOTH_OFFLINE=1 and checking api_usage.json delta.
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$pipelineDir = Join-Path $repoRoot 'pipeline'
$appDir = Join-Path $repoRoot 'app'
$venvScripts = Join-Path $pipelineDir '.venv\Scripts'
$usagePath = Join-Path $repoRoot 'workspace\api_usage.json'

function Get-ApiCallCount {
    param([string]$Path)
    if (Test-Path $Path) {
        try {
            $json = Get-Content $Path -Raw | ConvertFrom-Json
            return [int]$json.total_calls
        } catch {
            return -1
        }
    }
    return 0
}

$callsBefore = Get-ApiCallCount -Path $usagePath

# Enforce strict offline mode for all child commands
$env:MAGIC_CLOTH_OFFLINE = '1'
$env:VOLCENGINE_API_KEY = ''
$env:VOLCENGINE_MAX_CALLS = ''
$env:PYTHONPATH = $pipelineDir
$env:npm_config_offline = 'true'
$env:EXPO_OFFLINE = '1'

Write-Host "=== [1/5] Python Ruff Lint ===" -ForegroundColor Cyan
& (Join-Path $venvScripts 'ruff.exe') check $pipelineDir
if ($LASTEXITCODE -ne 0) { throw "Ruff check failed (exit $LASTEXITCODE)" }

Write-Host "=== [2/5] Python Offline Pytest ===" -ForegroundColor Cyan
& (Join-Path $venvScripts 'pytest.exe') (Join-Path $pipelineDir 'tests') -v
if ($LASTEXITCODE -ne 0) { throw "Pytest failed (exit $LASTEXITCODE)" }

Write-Host "=== [3/5] Static Redline Gate (all cloths) ===" -ForegroundColor Cyan
& (Join-Path $venvScripts 'python.exe') -m common.redline_gate `
    (Join-Path $repoRoot 'app\src\cloths')
if ($LASTEXITCODE -ne 0) { throw "Redline gate failed (exit $LASTEXITCODE)" }

Write-Host "=== [4/5] React Native TypeScript Check (tsc --noEmit) ===" -ForegroundColor Cyan
Push-Location $appDir
try {
    & npx tsc --noEmit
    if ($LASTEXITCODE -ne 0) { throw "TypeScript check failed (exit $LASTEXITCODE)" }

    Write-Host "=== [5/5] React Native Jest Unit Tests ===" -ForegroundColor Cyan
    & npm test -- --watchAll=false
    if ($LASTEXITCODE -ne 0) { throw "Jest tests failed (exit $LASTEXITCODE)" }
} finally {
    Pop-Location
}

$callsAfter = Get-ApiCallCount -Path $usagePath
$delta = $callsAfter - $callsBefore
if ($callsBefore -lt 0 -or $callsAfter -lt 0) { throw 'Invalid API ledger' }
if ($delta -ne 0) {
    throw "Offline verification unexpectedly changed api_usage.json by $delta calls!"
}

Write-Host ""
Write-Host "[VERIFY MVP PASSED] All 5 offline gates succeeded (API calls delta: 0)." -ForegroundColor Green
exit 0
