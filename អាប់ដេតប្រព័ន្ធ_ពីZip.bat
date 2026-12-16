@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
set "NSK_ROOT=%~dp0"
if "!NSK_ROOT:~-1!"=="\" set "NSK_ROOT=!NSK_ROOT:~0,-1!"

echo ========================================================
echo   ប្រព័ន្ធអាប់ដេតកម្មវិធី (រក្សាទិន្នន័យ និង License ដដែល ១០០%)
echo ========================================================
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "Add-Type -AssemblyName System.Windows.Forms;" ^
  "$root = $env:NSK_ROOT;" ^
  "$autoZip = Get-ChildItem -LiteralPath $root -Filter '*.zip' | Select-Object -First 1;" ^
  "$zipPath = $null;" ^
  "if ($autoZip) { $zipPath = $autoZip.FullName } else {" ^
  "  $dlg = New-Object System.Windows.Forms.OpenFileDialog;" ^
  "  $dlg.Title = 'Select Update (.zip)';" ^
  "  $dlg.Filter = 'Zip Files (*.zip)|*.zip';" ^
  "  if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { $zipPath = $dlg.FileName }" ^
  "}" ^
  "if (-not $zipPath) { Write-Host 'Cancelled.'; exit 0 };" ^
  "$tmp = Join-Path $env:TEMP ('nsk_upd_' + [guid]::NewGuid().ToString('N'));" ^
  "Expand-Archive -LiteralPath $zipPath -DestinationPath $tmp -Force;" ^
  "$inner = Get-ChildItem -LiteralPath $tmp -Directory | Select-Object -First 1;" ^
  "$src = if ((Test-Path -LiteralPath (Join-Path $tmp 'index.html'))) { $tmp } elseif ($inner -and (Test-Path -LiteralPath (Join-Path $inner.FullName 'index.html'))) { $inner.FullName } else { $null };" ^
  "if (-not $src) { Remove-Item -LiteralPath $tmp -Recurse -Force; Write-Host 'Invalid Update zip (index.html not found)!'; exit 1 };" ^
  "Get-ChildItem -LiteralPath $src -Force | Where-Object { $_.Name -notlike '_ADMIN_*' } | ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $root -Recurse -Force };" ^
  "Remove-Item -LiteralPath $tmp -Recurse -Force;" ^
  "Write-Host 'SUCCESS: Updated! Please refresh (F5) your browser.'"

if errorlevel 1 (
  echo Update failed!
) else (
  echo.
  echo អាប់ដេតរួចរាល់! សូមបើក ឬ Refresh ^(F5^) កម្មវិធីក្នុង Browser ។
)
pause
