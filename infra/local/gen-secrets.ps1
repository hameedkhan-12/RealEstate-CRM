# Creates infra/local/.env from .env.example with freshly generated secrets.
# Refuses to overwrite an existing .env. Works in Windows PowerShell 5.1 and PowerShell 7.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

if (Test-Path .env) {
    Write-Error '.env already exists - not overwriting.'
    exit 1
}

function New-RandomBytes([int]$Count) {
    $bytes = New-Object byte[] $Count
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    return $bytes
}

$pgPassword    = (New-RandomBytes 32 | ForEach-Object { $_.ToString('x2') }) -join ''
$encryptionKey = [Convert]::ToBase64String((New-RandomBytes 32))

$content = Get-Content .env.example -Raw
$content = $content.Replace('PG_DATABASE_PASSWORD=__GENERATED__', "PG_DATABASE_PASSWORD=$pgPassword")
$content = $content.Replace('ENCRYPTION_KEY=__GENERATED__', "ENCRYPTION_KEY=$encryptionKey")

# UTF-8 without BOM so Docker Compose reads the file cleanly.
[System.IO.File]::WriteAllText((Join-Path $PSScriptRoot '.env'), $content, (New-Object System.Text.UTF8Encoding($false)))

Write-Host 'Created infra/local/.env - back up ENCRYPTION_KEY somewhere safe.'
