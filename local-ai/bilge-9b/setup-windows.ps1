<#
  SurHatti 2053 - Yerel Bilge-9B kurulumu (Windows + NVIDIA GPU)

  Calistirma (repo klasorunde, PowerShell):
    powershell -ExecutionPolicy Bypass -File .\local-ai\bilge-9b\setup-windows.ps1

  Yaptiklari:
    1. server.py dosyasini model klasorune kopyalar
    2. Model klasorunde .venv olusturur; CUDA destekli torch + fastapi, uvicorn,
       transformers, accelerate, bitsandbytes kurar ve GPU'yu dogrular
    3. Next.js projesinin .env.local dosyasina BILGEM_AI_* degiskenlerini yazar
    4. Sunucuyu ayri bir pencerede baslatir, /health "ready" olana kadar bekler
       ve ornek bir sohbet istegiyle dogrular
#>
param(
  [string]$ModelDir = "$env:USERPROFILE\Desktop\Bilge-9B-base",
  [string]$ProjectDir = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path,
  [string]$TorchIndex = "https://download.pytorch.org/whl/cu121",
  [int]$ReadyTimeoutMin = 30,
  [switch]$SkipInstall,
  [switch]$NoStart
)

$ErrorActionPreference = "Stop"
$ApiUrl = "http://localhost:8000/v1/chat/completions"
$ApiKey = "local-bilge-9b"
$ModelId = "bilge-9b"

function Step($n, $text) { Write-Host "`n[$n/4] $text" -ForegroundColor Cyan }
function Ok($text) { Write-Host "  OK  $text" -ForegroundColor Green }
function Fail($text) { Write-Host "  HATA  $text" -ForegroundColor Red; exit 1 }

function Find-Python {
  foreach ($v in @("3.12", "3.11", "3.10")) {
    try {
      $exe = (& py "-$v" -c "import sys; print(sys.executable)" 2>$null)
      if ($LASTEXITCODE -eq 0 -and $exe) { return $exe.Trim() }
    } catch {}
  }
  $cmd = Get-Command python -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  return $null
}

# ---------------------------------------------------------------- 1
Step 1 "server.py -> $ModelDir"
if (-not (Test-Path (Join-Path $ModelDir "config.json"))) {
  Fail "Model klasorunde config.json bulunamadi: $ModelDir  (-ModelDir ile dogru klasoru verin)"
}
Copy-Item (Join-Path $PSScriptRoot "server.py") (Join-Path $ModelDir "server.py") -Force
Ok "server.py kopyalandi"

$venvPy = Join-Path $ModelDir ".venv\Scripts\python.exe"
$serverPy = Join-Path $ModelDir "server.py"

# ---------------------------------------------------------------- 2
Step 2 "Python paketleri (CUDA torch, fastapi, uvicorn, transformers, accelerate, bitsandbytes)"
if (-not $SkipInstall) {
  if (-not (Test-Path $venvPy)) {
    $py = Find-Python
    if (-not $py) { Fail "Python bulunamadi. Python 3.10-3.12 kurun: https://www.python.org/downloads/" }
    Write-Host "  Python: $py"
    & $py -m venv (Join-Path $ModelDir ".venv")
    if ($LASTEXITCODE -ne 0) { Fail "venv olusturulamadi" }
  }
  & $venvPy -m pip install --upgrade pip
  & $venvPy -m pip install torch --index-url $TorchIndex
  if ($LASTEXITCODE -ne 0) { Fail "torch kurulamadi" }
  & $venvPy -m pip install -r (Join-Path $PSScriptRoot "requirements.txt")
  if ($LASTEXITCODE -ne 0) { Fail "Paketler kurulamadi" }
} else {
  Write-Host "  -SkipInstall: kurulum atlandi"
}
$gpu = & $venvPy -c "import torch; print(torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'YOK')"
if ($gpu -eq "YOK") {
  Fail "torch CUDA'yi goremiyor. NVIDIA surucusunu guncelleyin (nvidia-smi) ve betigi tekrar calistirin."
}
Ok "GPU: $gpu"

# ---------------------------------------------------------------- 3
Step 3 ".env.local -> $ProjectDir"
$envFile = Join-Path $ProjectDir ".env.local"
$values = [ordered]@{ BILGEM_AI_API_URL = $ApiUrl; BILGEM_AI_API_KEY = $ApiKey; BILGEM_AI_MODEL = $ModelId }
$lines = New-Object System.Collections.Generic.List[string]
if (Test-Path $envFile) {
  foreach ($line in [IO.File]::ReadAllLines($envFile)) {
    $key = ($line -split "=", 2)[0].Trim()
    if (-not $values.Contains($key)) { $lines.Add($line) }
  }
}
foreach ($k in $values.Keys) { $lines.Add("$k=$($values[$k])") }
[IO.File]::WriteAllLines($envFile, $lines, (New-Object Text.UTF8Encoding $false))
Ok ".env.local guncellendi (Next.js'i yeniden baslatin: npm run dev)"

if ($NoStart) { Write-Host "`n-NoStart: sunucu baslatilmadi."; exit 0 }

# ---------------------------------------------------------------- 4
Step 4 "Bilge-9B sunucusu ayri pencerede baslatiliyor"
$already = $false
try {
  $h = Invoke-RestMethod "http://127.0.0.1:8000/health" -TimeoutSec 3
  if ($h.status -eq "ready") { Ok "Sunucu zaten calisiyor ($($h.device))"; $already = $true }
} catch {}

if (-not $already) {
  $proc = Start-Process cmd -ArgumentList "/k", "title Bilge-9B && `"$venvPy`" `"$serverPy`"" -WorkingDirectory $ModelDir -PassThru
  Write-Host "  Model 4-bit NF4 ile yukleniyor; ilk acilis birkac dakika surebilir..."
  $deadline = (Get-Date).AddMinutes($ReadyTimeoutMin)
  $ready = $false
  while ((Get-Date) -lt $deadline) {
    Start-Sleep -Seconds 5
    if ($proc.HasExited) { Fail "Sunucu penceresi kapandi. Hata icin pencereyi elle calistirin: `"$venvPy`" `"$serverPy`"" }
    try {
      $h = Invoke-RestMethod "http://127.0.0.1:8000/health" -TimeoutSec 3
      if ($h.status -eq "ready") { $ready = $true; break }
    } catch {}
    Write-Host "  ...bekleniyor"
  }
  if (-not $ready) { Fail "$ReadyTimeoutMin dakikada hazir olmadi. 'Bilge-9B' penceresindeki hatayi kontrol edin." }
  Ok "Sunucu hazir: $($h.device), yukleme $($h.load_seconds) sn, GPU bellegi $($h.gpu_memory_mib) MiB"
}

$body = @{
  model = $ModelId
  messages = @(@{ role = "user"; content = "Merhaba! Kendini tek cumleyle tanit." })
  max_tokens = 64
  temperature = 0.3
} | ConvertTo-Json -Depth 5
$started = Get-Date
$res = Invoke-RestMethod $ApiUrl -Method Post -ContentType "application/json; charset=utf-8" `
  -Headers @{ Authorization = "Bearer $ApiKey" } -Body ([Text.Encoding]::UTF8.GetBytes($body)) -TimeoutSec 600
$secs = [math]::Round(((Get-Date) - $started).TotalSeconds, 1)
Ok "Ornek yanit ($secs sn, $($res.usage.completion_tokens) token):"
Write-Host "  $($res.choices[0].message.content)" -ForegroundColor White
Write-Host "`nHazir. Next.js tarafi: http://localhost:3000/api/bilge (GET = durum, POST = sohbet)" -ForegroundColor Green
