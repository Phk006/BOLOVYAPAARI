[CmdletBinding()]
param(
  [string]$BindAddress = "127.0.0.1",
  [ValidateRange(1, 65535)][int]$Port = 8001
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
$serviceRoot = Join-Path $projectRoot "speech-service"
$envFile = Join-Path $projectRoot ".env"
$requirementsFile = Join-Path $serviceRoot "requirements.txt"
$venvPython = Join-Path $serviceRoot ".venv\Scripts\python.exe"
$pythonProbe = 'import json,sys; print(json.dumps({"major":sys.version_info.major,"minor":sys.version_info.minor,"micro":sys.version_info.micro,"executable":sys.executable}))'
$pythonCandidates = [System.Collections.Generic.List[object]]::new()

function Add-PythonCandidate([string]$Executable, [string[]]$VersionArguments) {
  if (-not $Executable -or $Executable -match '[\\/]WindowsApps[\\/]') { return }
  if (-not (Test-Path -LiteralPath $Executable) -and -not (Get-Command $Executable -ErrorAction SilentlyContinue)) { return }
  $pythonCandidates.Add([pscustomobject]@{ Executable = $Executable; Arguments = $VersionArguments })
}

Write-Host "Searching for a genuine Python 3.11+ interpreter..." -ForegroundColor Cyan
$launcher = Get-Command py.exe -ErrorAction SilentlyContinue
if ($launcher) {
  foreach ($version in @("-3.12", "-3.11", "-3")) {
    Add-PythonCandidate $launcher.Source @($version)
  }
}

foreach ($commandName in @("python.exe", "python3.exe", "python3.12.exe", "python3.11.exe")) {
  $command = Get-Command $commandName -ErrorAction SilentlyContinue
  if ($command) { Add-PythonCandidate $command.Source @() }
}

$installRoots = @(
  "HKCU:\Software\Python\PythonCore",
  "HKLM:\Software\Python\PythonCore",
  "HKLM:\Software\WOW6432Node\Python\PythonCore"
)
foreach ($root in $installRoots) {
  if (Test-Path $root) {
    Get-ChildItem $root -ErrorAction SilentlyContinue | ForEach-Object {
      $installKey = Join-Path $_.PSPath "InstallPath"
      if (Test-Path $installKey) {
        $install = Get-ItemProperty $installKey -ErrorAction SilentlyContinue
        $executable = $install.ExecutablePath
        if (-not $executable -and $install.'(default)') { $executable = Join-Path $install.'(default)' "python.exe" }
        Add-PythonCandidate $executable @()
      }
    }
  }
}

foreach ($base in @($env:LocalAppData, $env:ProgramFiles, ${env:ProgramFiles(x86)})) {
  if (-not $base) { continue }
  foreach ($version in @("Python312", "Python311", "Python313", "Python314")) {
    Add-PythonCandidate (Join-Path $base "$version\python.exe") @()
  }
}
foreach ($version in @("311", "312", "313", "314")) {
  Add-PythonCandidate "C:\Python$version\python.exe" @()
}

$verifiedPython = [System.Collections.Generic.List[object]]::new()
$seen = @{}
foreach ($candidate in $pythonCandidates) {
  $key = "$($candidate.Executable)|$($candidate.Arguments -join ' ')"
  if ($seen.ContainsKey($key)) { continue }
  $seen[$key] = $true
  try {
    $candidateArgs = @($candidate.Arguments) + @("-c", $pythonProbe)
    $probeOutput = & $candidate.Executable @candidateArgs 2>$null
    if ($LASTEXITCODE -ne 0 -or -not $probeOutput) { continue }
    $details = ($probeOutput | Select-Object -Last 1 | Out-String).Trim() | ConvertFrom-Json -ErrorAction Stop
    if ($details.major -eq 3 -and $details.minor -ge 11) {
      $verifiedPython.Add([pscustomobject]@{
        Executable = $candidate.Executable
        Arguments = $candidate.Arguments
        Major = [int]$details.major
        Minor = [int]$details.minor
        Micro = [int]$details.micro
        ResolvedPath = [string]$details.executable
      })
    }
  } catch { continue }
}

if ($verifiedPython.Count -eq 0) {
  throw "No compatible Python interpreter was found. Install Python 3.11 or 3.12 from python.org with the Python Launcher, then reopen PowerShell. WindowsApps execution aliases are ignored because they may only open the Microsoft Store."
}
$selectedPython = $verifiedPython | Sort-Object Major, Minor, Micro -Descending | Select-Object -First 1
Write-Host "Using Python $($selectedPython.Major).$($selectedPython.Minor).$($selectedPython.Micro) at $($selectedPython.ResolvedPath)" -ForegroundColor Green

if (-not (Test-Path $envFile)) {
  throw "Project .env was not found. Copy .env.example to .env and set a private SPEECH_SERVICE_TOKEN before starting Whisper."
}
$settings = @{}
foreach ($line in [System.IO.File]::ReadAllLines($envFile)) {
  if ($line -match '^\s*(SPEECH_SERVICE_TOKEN|WHISPER_MODEL|WHISPER_DEVICE|WHISPER_COMPUTE_TYPE|WHISPER_DOWNLOAD_ROOT)\s*=(.*)$') {
    $settings[$Matches[1]] = $Matches[2].Trim().Trim('"').Trim("'")
  }
}
$serviceToken = [string]$settings["SPEECH_SERVICE_TOKEN"]
if (-not $serviceToken -or $serviceToken.Length -lt 32 -or $serviceToken.ToLowerInvariant() -match '^(change-me|replace-me|replace-with|placeholder|your-|example)') {
  throw "SPEECH_SERVICE_TOKEN is missing or too short. Set a private token of at least 32 characters in the project .env. Its value is never displayed by this script."
}

$env:SPEECH_SERVICE_TOKEN = $serviceToken
$env:WHISPER_MODEL = if ($settings["WHISPER_MODEL"]) { $settings["WHISPER_MODEL"] } else { "small" }
$env:WHISPER_DEVICE = if ($settings["WHISPER_DEVICE"]) { $settings["WHISPER_DEVICE"] } else { "cpu" }
$env:WHISPER_COMPUTE_TYPE = if ($settings["WHISPER_COMPUTE_TYPE"]) { $settings["WHISPER_COMPUTE_TYPE"] } else { "int8" }
if ($settings["WHISPER_DOWNLOAD_ROOT"]) { $env:WHISPER_DOWNLOAD_ROOT = $settings["WHISPER_DOWNLOAD_ROOT"] }

if (-not (Test-Path $venvPython)) {
  Write-Host "Creating the speech-service virtual environment..." -ForegroundColor Cyan
  $venvArgs = @($selectedPython.Arguments) + @("-m", "venv", (Join-Path $serviceRoot ".venv"))
  & $selectedPython.Executable @venvArgs
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path $venvPython)) {
    throw "Python could not create speech-service/.venv. Check write permissions and the selected Python installation."
  }
} else {
  Write-Host "Reusing speech-service/.venv..." -ForegroundColor Cyan
}

$venvInfo = & $venvPython -c $pythonProbe 2>$null
if ($LASTEXITCODE -ne 0 -or -not $venvInfo) {
  throw "The existing speech-service/.venv is incomplete. Remove that virtual environment folder and rerun this script."
}
$venvDetails = ($venvInfo | Select-Object -Last 1 | Out-String).Trim() | ConvertFrom-Json
if ($venvDetails.major -ne 3 -or $venvDetails.minor -lt 11) {
  throw "The existing speech-service/.venv uses Python $($venvDetails.major).$($venvDetails.minor). Install Python 3.11+ and recreate speech-service/.venv."
}

Write-Host "Upgrading pip in the speech-service virtual environment..." -ForegroundColor Cyan
& $venvPython -m pip install --upgrade pip
if ($LASTEXITCODE -ne 0) { throw "pip could not be upgraded. Check internet access and retry." }
Write-Host "Installing FastAPI, Uvicorn and faster-whisper dependencies..." -ForegroundColor Cyan
& $venvPython -m pip install -r $requirementsFile
if ($LASTEXITCODE -ne 0) { throw "Speech dependencies could not be installed. Check internet access and the Python version, then retry." }

Write-Host "Starting local Whisper on http://${BindAddress}:${Port} (model: $env:WHISPER_MODEL, device: $env:WHISPER_DEVICE)..." -ForegroundColor Green
Write-Host "The first start downloads the model once. Keep this PowerShell window open." -ForegroundColor Yellow
Push-Location $serviceRoot
try {
  & $venvPython -m uvicorn app.main:app --host $BindAddress --port $Port
  if ($LASTEXITCODE -ne 0) { throw "Uvicorn exited with an error. Check that port $Port is available and read the service log above." }
} finally {
  Pop-Location
}
