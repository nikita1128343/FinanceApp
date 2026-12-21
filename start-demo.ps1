param([string]$LanAddress)

$ErrorActionPreference = 'Stop'
$logs = New-Item -ItemType Directory -Force "$PSScriptRoot/.local"
$python = Join-Path $PSScriptRoot 'receipt-service/.venv/Scripts/python.exe'
if (!(Test-Path $python)) { throw 'Set up receipt-service/.venv first (see receipt-service/README.md).' }

function Test-DemoPort([int]$Port) {
    return [bool](Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
}

function Start-DemoService($Name, $Executable, $Arguments, $Directory, $Port) {
    if (Test-DemoPort $Port) {
        Write-Host "$Name port $Port is already in use. Skipping startup."
        return
    }
    $process = Start-Process -FilePath $Executable -ArgumentList $Arguments -WorkingDirectory $Directory -WindowStyle Hidden -PassThru -RedirectStandardOutput "$logs/$Name.log" -RedirectStandardError "$logs/$Name.err.log"
    foreach ($attempt in 1..60) {
        Start-Sleep -Seconds 1
        if ($process.HasExited) { throw "$Name failed. See .local/$Name.err.log" }
        if (Test-DemoPort $Port) {
            Write-Host "$Name started on port $Port"
            return
        }
    }
    throw "$Name startup timed out. See .local/$Name.err.log"
}

if (!(Test-DemoPort 27017)) {
    $mongo = Get-ChildItem "$PSScriptRoot/.local/mongodb" -Filter mongod.exe -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
    if (!$mongo) { throw 'Start local MongoDB or extract the Windows MongoDB archive into .local/mongodb.' }
    New-Item -ItemType Directory -Force "$PSScriptRoot/.local/data" | Out-Null
    Start-DemoService 'database' $mongo.FullName '--dbpath .local/data --bind_ip 127.0.0.1 --port 27017 --logpath .local/mongo.log --logappend' $PSScriptRoot 27017
}

Start-DemoService 'ocr' $python '-X utf8 -m uvicorn main:app --host 127.0.0.1 --port 8765' "$PSScriptRoot/receipt-service" 8765
$health = Invoke-RestMethod 'http://127.0.0.1:8765/health' -TimeoutSec 10
Write-Host "OCR: $($health.device) / $($health.gpu)"

if (!(Test-DemoPort 5000)) {
    Push-Location "$PSScriptRoot/backend"
    try {
        npm.cmd run build
        if ($LASTEXITCODE) { throw 'Backend build failed.' }
    } finally { Pop-Location }
    $previousUri = $env:MONGO_URI
    try {
        $env:MONGO_URI = 'mongodb://127.0.0.1:27017/finance_receipt_demo'
        Start-DemoService 'api' 'node.exe' 'dist/server.js' "$PSScriptRoot/backend" 5000
    } finally { $env:MONGO_URI = $previousUri }
} else {
    Write-Host 'Using the existing API on port 5000. Check its database before testing.'
}

$previousHost = $env:REACT_NATIVE_PACKAGER_HOSTNAME
$previousOffline = $env:EXPO_OFFLINE
try {
    if ($LanAddress) { $env:REACT_NATIVE_PACKAGER_HOSTNAME = $LanAddress }
    $env:EXPO_OFFLINE = '1'
    Start-DemoService 'expo' 'node.exe' 'node_modules/expo/bin/cli start --lan --port 8081' "$PSScriptRoot/mobile" 8081
} finally {
    $env:REACT_NATIVE_PACKAGER_HOSTNAME = $previousHost
    $env:EXPO_OFFLINE = $previousOffline
}
Write-Host 'Web: http://127.0.0.1:8081'
if ($LanAddress) { Write-Host "Expo Go: exp://$($LanAddress):8081" }
