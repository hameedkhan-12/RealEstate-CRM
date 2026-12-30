<#
Runs the sales app on this PC. From infra\local:

  .\sales-app.ps1 backup                 Save Twenty's database (and the app's) to backups\
  .\sales-app.ps1 start                  Check the API key, then build and start the app
  .\sales-app.ps1 restore -File <file>   Put Twenty's database back to a backup

If Windows blocks the script, run it as:
  powershell -ExecutionPolicy Bypass -File .\sales-app.ps1 backup
#>
param(
  [Parameter(Mandatory)][ValidateSet('backup', 'start', 'restore')][string]$Action,
  [string]$File
)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

function Invoke-Compose {
  # Compose writes progress to stderr, which must not count as a failure.
  $ErrorActionPreference = 'Continue'
  & docker compose --profile app @args
  if ($LASTEXITCODE -ne 0) { throw "This step failed: docker compose $args" }
}

# Dumps are written inside the container and copied out. Piping them through
# PowerShell 5.1 damages every character that is not plain English.
function Backup-Database([string]$Service) {
  New-Item -ItemType Directory -Force backups | Out-Null
  $target = "backups/$Service-$(Get-Date -Format 'yyyyMMdd-HHmmss').dump"
  Invoke-Compose exec -T $Service sh -c 'pg_dump -U $POSTGRES_USER -d $POSTGRES_DB -Fc -f /tmp/backup.dump && pg_restore -l /tmp/backup.dump > /dev/null'
  Invoke-Compose cp "${Service}:/tmp/backup.dump" $target
  Invoke-Compose exec -T $Service rm /tmp/backup.dump
  Write-Host "Saved $target ($([math]::Round((Get-Item $target).Length / 1KB)) KB)" -ForegroundColor Green
}

function Get-RunningServices { @(& docker compose --profile app ps --services --status running) }

# Twenty can take minutes to start, longer on a PC short of memory.
function Wait-Twenty {
  Invoke-Compose up -d server worker
  Write-Host 'Waiting for Twenty...'
  $giveUp = (Get-Date).AddMinutes(8)
  while ((& docker inspect -f '{{.State.Health.Status}}' (& docker compose ps -q server)) -ne 'healthy') {
    if ((Get-Date) -gt $giveUp) { throw 'Twenty did not start. See: docker compose logs server' }
    Start-Sleep 3
  }
}

if ($Action -eq 'backup') {
  Backup-Database db
  if ((Get-RunningServices) -contains 'bff-db') { Backup-Database bff-db }
}

if ($Action -eq 'restore') {
  if (-not $File -or -not (Test-Path $File)) { throw 'Name the backup: .\sales-app.ps1 restore -File backups\db-....dump' }
  Write-Host "This replaces ALL of Twenty's data with $File. Anything added since then is lost."
  if ((Read-Host 'Type RESTORE to continue') -cne 'RESTORE') { Write-Host 'Nothing was changed.'; exit 1 }
  # Everything that can go wrong with the file is checked before deleting.
  Invoke-Compose cp $File db:/tmp/restore.dump
  Invoke-Compose exec -T db sh -c 'pg_restore -l /tmp/restore.dump > /dev/null'
  Backup-Database db
  Invoke-Compose stop server worker
  Invoke-Compose exec -T db sh -c 'dropdb -U $POSTGRES_USER --force $POSTGRES_DB && createdb -U $POSTGRES_USER $POSTGRES_DB && pg_restore -U $POSTGRES_USER -d $POSTGRES_DB --exit-on-error /tmp/restore.dump && rm /tmp/restore.dump'
  Invoke-Compose up -d server worker
  Write-Host 'Restored. Twenty is starting.' -ForegroundColor Green
}

if ($Action -eq 'start') {
  $envFile = Join-Path $PSScriptRoot '.env'
  if (-not (Test-Path $envFile)) { throw 'infra\local\.env is missing. This PC has no Twenty set up yet.' }
  $lines = @([IO.File]::ReadAllLines($envFile))
  if (-not ($lines -match '^TWENTY_API_KEY=\S')) {
    Write-Host 'In Twenty: Settings > API keys > create a key with the role "BFF Service", and copy it.'
    $key = (Read-Host 'Paste the key here').Trim()
    if ($key -notmatch '^[\w.-]{20,}$') { throw 'That does not look like an API key.' }
    $lines = @($lines -notmatch '^TWENTY_API_KEY=') + "TWENTY_API_KEY=$key"
    [IO.File]::WriteAllLines($envFile, [string[]]$lines) # UTF-8 without BOM
    Write-Host 'Saved in .env'
  }

  Write-Host 'Building (a few minutes the first time)...'
  Invoke-Compose build bff
  if (-not ($lines -match '^VAPID_PUBLIC_KEY=\S')) {
    $keys = @(Invoke-Compose run --rm --no-deps -T bff node dist/vapid.js) -match '^VAPID_'
    if ($keys.Count -ne 2) { throw 'Could not create the notification keys.' }
    $lines = @($lines -notmatch '^VAPID_') + 'VAPID_SUBJECT=https://example.com' + $keys
    [IO.File]::WriteAllLines($envFile, [string[]]$lines)
    Write-Host 'Created keys for phone notifications in .env'
  }
  Wait-Twenty
  Write-Host 'Checking the API key...'
  try { Invoke-Compose run --rm --no-deps bff node dist/check.js }
  catch { throw 'The key check failed; see the FAIL lines above. To use another key, clear TWENTY_API_KEY in .env and run this again.' }
  Invoke-Compose up -d --wait bff

  $ip = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway } | Select-Object -First 1
  Write-Host 'The sales app is running:' -ForegroundColor Green
  Write-Host '  this PC   http://localhost:4000'
  if ($ip) { Write-Host "  phone     http://$($ip.IPv4Address[0].IPAddress):4000  (same Wi-Fi)" }
  Start-Process 'http://localhost:4000'
}
