# DREAMR — AI-látvány próbakör egy lépésben (Windows PowerShell).
# Futtatás a projekt mappájából:  powershell -ExecutionPolicy Bypass -File tools\ai-proba.ps1 [--models nano,seedream]
# A kulcsot rejtve kéri be, csak ennek a futásnak a memóriájában él, a végén törlődik. Fájlba és naplóba nem kerül.
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

Write-Host ''
Write-Host 'DREAMR — AI-látvány próbakör' -ForegroundColor Yellow
# A kulcs a VÁGÓLAPRÓL jön (a Replicate oldalán a másolás gombbal másold ki, mielőtt elindítod ezt) — így nem kell
# beilleszteni sehova, nem jelenik meg, és nem kerül a PowerShell előzményei közé. Utána a vágólapot kiürítjük.
$bstr = [IntPtr]::Zero
$clip = (Get-Clipboard -Raw -ErrorAction SilentlyContinue)
if ($clip) { $clip = $clip.Trim() }
if ($clip -and $clip -match '^r8_\S{20,}$') {
  $tokFromClip = $clip
  Set-Clipboard -Value ' '
  Write-Host 'A kulcsot a vágólapról olvastam be (a vágólapot kiürítettem).'
} else {
  Write-Host 'A vágólapon nincs Replicate-kulcs (r8_ kezdetű). Másold ki a replicate.com → Account → API tokens oldalon a másolás gombbal, majd futtasd újra ezt a parancsot.' -ForegroundColor Red
  exit 1
}
try {
  $tok = $tokFromClip; Remove-Variable tokFromClip, clip
  if (-not $tok) { Write-Host 'Nem adtál meg kulcsot. Kilépés.' -ForegroundColor Red; exit 1 }
  # a kulcs alakja (maga a kulcs nem jelenik meg): a Replicate-kulcsok „r8_” előtaggal kezdődnek, kb. 40 karakteresek
  $shape = "hossza: $($tok.Length) karakter, előtag: " + ($(if ($tok.StartsWith('r8_')) { 'r8_ (rendben)' } else { 'NEM r8_ — valószínűleg nem a teljes vagy nem a jó kulcs' }))
  Write-Host "Kulcs beolvasva ($shape)."
  # ellenőrzés a Replicate-nél, mielőtt bármi elindulna
  try {
    $acc = Invoke-RestMethod -Uri 'https://api.replicate.com/v1/account' -Headers @{ Authorization = "Bearer $tok" } -TimeoutSec 20
    Write-Host "A Replicate elfogadta a kulcsot (fiók: $($acc.username))." -ForegroundColor Green
  } catch {
    Write-Host 'A Replicate NEM fogadta el a kulcsot (érvénytelen vagy hiányos).' -ForegroundColor Red
    Write-Host 'Teendő: a replicate.com → Account → API tokens oldalon a másolás gombbal másold ki újra a kulcsot (vagy hozz létre újat), és futtasd újra.'
    exit 1
  }
  $env:REPLICATE_API_TOKEN = $tok
  Remove-Variable tok

  Write-Host ''
  Write-Host '1/2 Előnézet (még nem kerül pénzbe):' -ForegroundColor Yellow
  node tools/ai-bakeoff.mjs @args
  if ($LASTEXITCODE -ne 0) { Write-Host 'Az előnézet hibával állt le — másold be a fenti üzenetet a chatbe.' -ForegroundColor Red; exit 1 }

  Write-Host ''
  $ok = Read-Host 'Indulhat a generálás a fenti becsült költséggel? (i / n)'
  if ($ok -ne 'i') { Write-Host 'Rendben, nem indult el. Semmi nem került pénzbe.'; exit 0 }

  Write-Host ''
  Write-Host '2/2 Generálás (képenként fél-egy perc is lehet)...' -ForegroundColor Yellow
  node tools/ai-bakeoff.mjs --run @args
  if ($LASTEXITCODE -ne 0) { Write-Host 'A generálás hibával állt le — másold be a fenti üzenetet a chatbe.' -ForegroundColor Red; exit 1 }
  $latest = Get-ChildItem '.ai-proba\eredmeny' -Directory -ErrorAction SilentlyContinue | Where-Object { Test-Path (Join-Path $_.FullName 'index.html') } | Sort-Object Name | Select-Object -Last 1
  if ($latest) {
    Write-Host "Eredmény: $($latest.FullName)\index.html" -ForegroundColor Green
    Start-Process (Join-Path $latest.FullName 'index.html')
  }
} finally {
  Remove-Item Env:REPLICATE_API_TOKEN -ErrorAction SilentlyContinue
  if ($bstr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
  Write-Host 'A kulcs törölve a memóriából.'
}
