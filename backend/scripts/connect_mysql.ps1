# Royal Care Clinic — Local MySQL 8.0 Guided Setup (PowerShell)
$ErrorActionPreference = "Stop"

$backendDir = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $backendDir ".env"

$mysqlUser = Read-Host -Prompt "MySQL username (press Enter for 'root')"
if ([string]::IsNullOrWhiteSpace($mysqlUser)) { $mysqlUser = "root" }

$secPass = Read-Host -Prompt "Enter MySQL 8.0 password for '$mysqlUser'" -AsSecureString
$bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secPass)
try {
  $plainPass = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
} finally {
  [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
}

if ([string]::IsNullOrWhiteSpace($plainPass)) {
  Write-Error "Password cannot be empty."
  exit 1
}

$existingSecret = ""
if (Test-Path $envFile) {
  $match = Select-String -Path $envFile -Pattern "^RCC_AUTH_SECRET=(.+)$"
  if ($match) { $existingSecret = $match.Matches[0].Groups[1].Value.Trim() }
}
if ([string]::IsNullOrWhiteSpace($existingSecret)) {
  $existingSecret = -join ((1..64) | ForEach-Object { '{0:x}' -f (Get-Random -Maximum 16) })
}

$content = @"
# Local Development Environment (git-ignored)
RCC_ENV=development
RCC_ALLOW_DEMO_LOGIN=true
RCC_AUTH_SECRET=$existingSecret

DB_ENGINE=mysql
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=$mysqlUser
MYSQL_PASSWORD=$plainPass
MYSQL_DATABASE=royal_care_clinic

RCC_CORS_ORIGINS=http://127.0.0.1:5173,http://localhost:5173
"@

Set-Content -Path $envFile -Value $content -Encoding UTF8
Write-Host "Updated backend/.env safely. Verifying MySQL 8.0 connection..." -ForegroundColor Cyan

Push-Location $backendDir
try {
  python scripts\verify_mysql.py
  exit $LASTEXITCODE
} finally {
  Pop-Location
}
