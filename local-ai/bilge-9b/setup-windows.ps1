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
  # Bos birakilirsa nvidia-smi'deki surucu CUDA surumune gore secilir (cu130 / cu126 / cu124 / cu121).
  [string]$TorchIndex = "",
  [int]$ReadyTimeoutMin = 30,
  [switch]$SkipInstall,
  [switch]$NoStart
)

$ErrorActionPreference = "Stop"
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
$ApiUrl = "http://localhost:8000/v1/chat/completions"
$ApiKey = "local-bilge-9b"
$ModelId = "bilge-9b"

function Step($n, $text) { Write-Host "`n[$n/4] $text" -ForegroundColor Cyan }
function Ok($text) { Write-Host "  OK  $text" -ForegroundColor Green }
function Fail($text) { Write-Host "  HATA  $text" -ForegroundColor Red; exit 1 }

# Windows PowerShell 5.1, charset belirtilmeyen yanitlari Latin-1 sanar; govde her zaman UTF-8 cozulur.
function Invoke-Json([string]$Uri, [string]$Method = "Get", [string]$Body = "", [hashtable]$Headers = @{}, [int]$TimeoutSec = 10) {
  $params = @{ Uri = $Uri; Method = $Method; Headers = $Headers; TimeoutSec = $TimeoutSec; UseBasicParsing = $true }
  if ($Body) { $params.Body = [Text.Encoding]::UTF8.GetBytes($Body); $params.ContentType = "application/json; charset=utf-8" }
  $r = Invoke-WebRequest @params
  return ([Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray()) | ConvertFrom-Json)
}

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

function Select-TorchIndex {
  $smi = Get-Command nvidia-smi -ErrorAction SilentlyContinue
  if (-not $smi) { Fail "nvidia-smi bulunamadi. NVIDIA surucusunu kurun: https://www.nvidia.com/Download/index.aspx" }
  $out = ""
  try { $out = (& nvidia-smi 2>&1 | Out-String) } catch { $out = "$_" }
  $cuda = $null
  if ($out -match "CUDA(?: Driver)? Version\s*:\s*([0-9]+)\.([0-9]+)") {
    $cuda = [int]$Matches[1] * 10 + [int]$Matches[2]
    Write-Host "  Surucunun destekledigi CUDA: $($Matches[1]).$($Matches[2])"
  } else {
    # CUDA satiri yoksa surucu surumunden esle (Windows surucu alt sinirlari: 13.0>=580, 12.6>=560, 12.4>=551, 12.1>=531).
    $driver = ""
    try { $driver = (& nvidia-smi --query-gpu=driver_version --format=csv,noheader 2>$null | Select-Object -First 1) } catch {}
    if ("$driver" -match "^\s*([0-9]+)\.") {
      $major = [int]$Matches[1]
      Write-Host "  NVIDIA surucu surumu: $($driver.Trim())"
      $cuda = if ($major -ge 580) { 130 } elseif ($major -ge 560) { 126 } elseif ($major -ge 551) { 124 } elseif ($major -ge 531) { 121 } else { 0 }
    } else {
      Write-Host "  UYARI: nvidia-smi ciktisi okunamadi, cu126 deneniyor. nvidia-smi ciktisi:" -ForegroundColor Yellow
      ($out -split "`n" | Select-Object -First 12) | ForEach-Object { Write-Host "    $_" }
      return "https://download.pytorch.org/whl/cu126"
    }
  }
  foreach ($c in @(@{ min = 130; tag = "cu130" }, @{ min = 126; tag = "cu126" }, @{ min = 124; tag = "cu124" }, @{ min = 121; tag = "cu121" })) {
    if ($cuda -ge $c.min) { return "https://download.pytorch.org/whl/$($c.tag)" }
  }
  Fail "NVIDIA surucusu cok eski. Surucuyu guncelleyin: https://www.nvidia.com/Download/index.aspx"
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
  if (-not $TorchIndex) { $TorchIndex = Select-TorchIndex }
  Write-Host "  torch indeksi: $TorchIndex"

  # PyPI'daki Windows torch'u yalnizca CPU'dur; venv'de CUDA'siz torch varsa kaldir.
  $torchState = "missing"
  try {
    $torchCuda = (& $venvPy -c "import torch; print(torch.version.cuda or 'cpu')" 2>$null)
    if ($LASTEXITCODE -eq 0 -and $torchCuda) { $torchState = $torchCuda.Trim() }
  } catch {}
  if ($torchState -eq "cpu") {
    Write-Host "  CUDA'siz torch bulundu, kaldiriliyor"
    & $venvPy -m pip uninstall -y torch
  }
  & $venvPy -m pip install torch --index-url $TorchIndex
  if ($LASTEXITCODE -ne 0) { Fail "torch kurulamadi" }

  # Diger paketler (ozellikle accelerate) torch'u PyPI'daki CPU surumuyle degistirmesin diye surum sabitlenir.
  $torchVersion = (& $venvPy -c "import torch; print(torch.__version__)").Trim()
  $constraints = Join-Path $env:TEMP "bilge-torch-constraint.txt"
  [IO.File]::WriteAllText($constraints, "torch==$torchVersion`n")
  Write-Host "  torch $torchVersion sabitlendi"
  & $venvPy -m pip install -r (Join-Path $PSScriptRoot "requirements.txt") -c $constraints --extra-index-url $TorchIndex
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
  $h = Invoke-Json "http://127.0.0.1:8000/health" -TimeoutSec 3
  if ($h.status -eq "ready") { Ok "Sunucu zaten calisiyor ($($h.device))"; $already = $true }
} catch {}

if (-not $already) {
  # safetensors dosyalari kopyala-yaz (copy-on-write) olarak eslenir; Windows dosya boyutu kadar sanal bellek ayirir.
  $weightsBytes = (Get-ChildItem (Join-Path $ModelDir "*.safetensors") -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum
  $os = Get-CimInstance Win32_OperatingSystem
  $commitLimit = [double]$os.TotalVirtualMemorySize * 1KB
  $needed = [double]$weightsBytes + 12GB
  if ($weightsBytes -and $commitLimit -lt $needed) {
    Write-Host ("  UYARI: Sanal bellek sinirlari dar olabilir: {0:N1} GB mevcut, onerilen en az {1:N1} GB." -f ($commitLimit / 1GB), ($needed / 1GB)) -ForegroundColor Yellow
    Write-Host "  'os error 1450' alirsaniz sayfalama dosyasini buyutun: Gelismis sistem ayarlari > Performans > Gelismis > Sanal bellek" -ForegroundColor Yellow
  }
  $proc = Start-Process cmd -ArgumentList "/k", "title Bilge-9B && `"$venvPy`" `"$serverPy`"" -WorkingDirectory $ModelDir -PassThru
  Write-Host "  Model 4-bit NF4 ile yukleniyor; ilk acilis birkac dakika surebilir..."
  $deadline = (Get-Date).AddMinutes($ReadyTimeoutMin)
  $ready = $false
  while ((Get-Date) -lt $deadline) {
    Start-Sleep -Seconds 5
    if ($proc.HasExited) { Fail "Sunucu penceresi kapandi. Hata icin pencereyi elle calistirin: `"$venvPy`" `"$serverPy`"" }
    try {
      $h = Invoke-Json "http://127.0.0.1:8000/health" -TimeoutSec 3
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
$res = Invoke-Json $ApiUrl -Method Post -Headers @{ Authorization = "Bearer $ApiKey" } -Body $body -TimeoutSec 900
$secs = [math]::Round(((Get-Date) - $started).TotalSeconds, 1)
Ok "Ornek yanit ($secs sn, $($res.usage.completion_tokens) token):"
Write-Host "  $($res.choices[0].message.content)" -ForegroundColor White
Write-Host "`nHazir. Next.js tarafi: http://localhost:3000/api/bilge (GET = durum, POST = sohbet)" -ForegroundColor Green
