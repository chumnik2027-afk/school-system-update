@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
set "NSK_ROOT=%~dp0"
if "!NSK_ROOT:~-1!"=="\" set "NSK_ROOT=!NSK_ROOT:~0,-1!"

echo ========================================================
echo   ពិនិត្យ និងអាប់ដេតកំណែថ្មីតាម Internet (Optional)
echo ========================================================
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$root = $env:NSK_ROOT;" ^
  "$cfgFile = Join-Path $root 'update_url.txt';" ^
  "$url = '';" ^
  "if (Test-Path -LiteralPath $cfgFile) {" ^
  "  $line = Get-Content -LiteralPath $cfgFile | Where-Object { $_ -match '^UPDATE_VERSION_URL=(.+)$' } | Select-Object -First 1;" ^
  "  if ($line -match '^UPDATE_VERSION_URL=(.+)$') { $url = $Matches[1].Trim() }" ^
  "};" ^
  "if (-not $url) {" ^
  "  Write-Host 'Not configured yet (update_url.txt is empty). Use zip updater instead.';" ^
  "  exit 0" ^
  "};" ^
  "$localVer = '0.0.0';" ^
  "$localVerFile = Join-Path $root 'version.json';" ^
  "if (Test-Path -LiteralPath $localVerFile) { $localVer = (Get-Content -LiteralPath $localVerFile -Raw | ConvertFrom-Json).version };" ^
  "try {" ^
  "  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12;" ^
  "  $remote = Invoke-RestMethod -Uri $url -UseBasicParsing;" ^
  "  if ($remote.version -eq $localVer) { Write-Host ('Already up to date (v' + $localVer + ')!'); exit 0 };" ^
  "  if (-not $remote.zipUrl) { Write-Host 'Missing zipUrl in remote version.json'; exit 1 };" ^
  "  Write-Host ('Downloading v' + $remote.version + ' ...');" ^
  "  $tmpZip = Join-Path $env:TEMP ('nsk_net_upd_' + [guid]::NewGuid().ToString('N') + '.zip');" ^
  "  $tmpDir = Join-Path $env:TEMP ('nsk_net_ext_' + [guid]::NewGuid().ToString('N'));" ^
  "  Invoke-WebRequest -Uri $remote.zipUrl -OutFile $tmpZip -UseBasicParsing;" ^
  "  Expand-Archive -LiteralPath $tmpZip -DestinationPath $tmpDir -Force;" ^
  "  $inner = Get-ChildItem -LiteralPath $tmpDir -Directory | Select-Object -First 1;" ^
  "  $src = if ((Test-Path -LiteralPath (Join-Path $tmpDir 'index.html'))) { $tmpDir } elseif ($inner -and (Test-Path -LiteralPath (Join-Path $inner.FullName 'index.html'))) { $inner.FullName } else { $null };" ^
  "  if (-not $src) { Remove-Item -LiteralPath $tmpZip -Force; Remove-Item -LiteralPath $tmpDir -Recurse -Force; Write-Host 'Invalid Update zip!'; exit 1 };" ^
  "  Get-ChildItem -LiteralPath $src -Force | Where-Object { $_.Name -notlike '_ADMIN_*' } | ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $root -Recurse -Force };" ^
  "  Remove-Item -LiteralPath $tmpZip -Force; Remove-Item -LiteralPath $tmpDir -Recurse -Force;" ^
  "  Write-Host ('Updated to v' + $remote.version + '! Refresh (F5) your browser.');" ^
  "} catch { Write-Host ('Update failed: ' + $_.Exception.Message); exit 1 }"
pause
