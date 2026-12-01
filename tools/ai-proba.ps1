# DREAMR — AI-látvány próbakör egy lépésben (Windows PowerShell).
# Futtatás a projekt mappájából:  powershell -ExecutionPolicy Bypass -File tools\ai-proba.ps1
# A kulcsot rejtve kéri be, csak ennek a futásnak a memóriájában él, a végén törlődik. Fájlba és naplóba nem kerül.
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

Write-Host ''
Write-Host 'DREAMR — AI-látvány próbakör' -ForegroundColor Yellow
$sec = Read-Host 'Illeszd be a Replicate-kulcsot (nem látszik), majd Enter' -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
try {
  $env:REPLICATE_API_TOKEN = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
  if (-not $env:REPLICATE_API_TOKEN) { Write-Host 'Nem adtál meg kulcsot. Kilépés.' -ForegroundColor Red; exit 1 }

  Write-Host ''
  Write-Host '1/2 Előnézet (még nem kerül pénzbe):' -ForegroundColor Yellow
  node tools/ai-bakeoff.mjs
  if ($LASTEXITCODE -ne 0) { Write-Host 'Az előnézet hibával állt le — másold be a fenti üzenetet a chatbe.' -ForegroundColor Red; exit 1 }

  Write-Host ''
  $ok = Read-Host 'Indulhat a generálás a fenti becsült költséggel? (i / n)'
  if ($ok -ne 'i') { Write-Host 'Rendben, nem indult el. Semmi nem került pénzbe.'; exit 0 }

  Write-Host ''
  Write-Host '2/2 Generálás (képenként fél-egy perc is lehet)...' -ForegroundColor Yellow
  node tools/ai-bakeoff.mjs --run
  $latest = Get-ChildItem '.ai-proba\eredmeny' -Directory -ErrorAction SilentlyContinue | Sort-Object Name | Select-Object -Last 1
  if ($latest) {
    Write-Host "Eredmény: $($latest.FullName)\index.html" -ForegroundColor Green
    Start-Process (Join-Path $latest.FullName 'index.html')
  }
} finally {
  Remove-Item Env:REPLICATE_API_TOKEN -ErrorAction SilentlyContinue
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  Write-Host 'A kulcs törölve a memóriából.'
}
