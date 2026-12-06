$ErrorActionPreference = "Stop"
$env:PATH = "C:\Program Files\nodejs;$env:APPDATA\npm;$env:LOCALAPPDATA\Programs\gh\bin;" + $env:PATH

$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $projectRoot

Write-Host "=== Royal Care Clinic — Supabase Setup ===" -ForegroundColor Cyan
Write-Host ""

$supabaseUrl = (Read-Host "1. Enter Supabase Project URL (e.g. https://xxxx.supabase.co)").Trim().TrimEnd("/")
if ($supabaseUrl -notmatch "^https://[a-zA-Z0-9.-]+\.supabase\.co$") {
  Write-Error "Invalid Supabase URL. Expected format: https://your-project-ref.supabase.co"
  exit 1
}

$anonKey = (Read-Host "2. Enter Supabase anon public key").Trim()
$serviceKey = (Read-Host "3. Enter Supabase service_role secret key").Trim()

if ([string]::IsNullOrWhiteSpace($anonKey) -or [string]::IsNullOrWhiteSpace($serviceKey)) {
  Write-Error "Both anon public key and service_role key are required."
  exit 1
}

$envLines = @(
  "# Generated locally for Royal Care Clinic (never commit .env.local)"
  "NEXT_PUBLIC_SUPABASE_URL=$supabaseUrl"
  "NEXT_PUBLIC_SUPABASE_ANON_KEY=$anonKey"
  "SUPABASE_SERVICE_ROLE_KEY=$serviceKey"
  "NEXT_PUBLIC_APP_URL=http://localhost:3000"
  "CLINIC_DEFAULT_TIMEZONE=Asia/Yangon"
) -join "`n"

$envPath = Join-Path $projectRoot ".env.local"
[System.IO.File]::WriteAllText($envPath, ($envLines + "`n"), [System.Text.UTF8Encoding]::new($false))
Write-Host "Saved $envPath cleanly." -ForegroundColor Green

Write-Host "Seeding Supabase Auth demo accounts and schedules..." -ForegroundColor Cyan
pnpm exec tsx --env-file=.env.local scripts/seed-supabase-auth.ts
if ($LASTEXITCODE -ne 0) {
  Write-Error "Seeding failed. Verify that supabase/setup_all.sql was executed in Supabase SQL Editor first."
  exit $LASTEXITCODE
}

Write-Host ""
Write-Host "Done! Run 'pnpm dev' and open http://localhost:3000 in your browser." -ForegroundColor Green
