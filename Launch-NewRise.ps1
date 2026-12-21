# Launch one local New Rise server and open the same Opera GX save each time.
param([switch]$ServerOnly)

$ErrorActionPreference = 'Stop'
$port = 5230
if ($ServerOnly -and $env:NEW_RISE_PORT) {
    $port = [uint16]$env:NEW_RISE_PORT
}
$address = "http://127.0.0.1:$port/"
$opera = Join-Path $env:LOCALAPPDATA 'Programs\Opera GX\opera.exe'
$node = Join-Path $env:ProgramFiles 'nodejs\node.exe'

function Test-NewRiseListener {
    $listeners = [System.Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()
    foreach ($listener in $listeners) {
        if ($listener.Port -eq $port -and $listener.Address.ToString() -in '127.0.0.1','0.0.0.0') { return $true }
    }
    return $false
}

function Get-NewRisePage([string]$Path) {
    $request = [System.Net.HttpWebRequest]::Create($address + $Path)
    $request.Proxy = $null
    $request.AllowAutoRedirect = $false
    $request.Timeout = 2000
    $request.ReadWriteTimeout = 2000
    if ($Path -eq 'farm') {
        $request.Headers.Add('X-Farm-Id', [guid]::NewGuid().ToString())
    }
    try {
        $response = $request.GetResponse()
    } catch [System.Net.WebException] {
        if ($_.Exception.Status -eq [System.Net.WebExceptionStatus]::ConnectFailure) { return }
        throw
    }
    try {
        $reader = [System.IO.StreamReader]::new($response.GetResponseStream())
        try { return $reader.ReadToEnd() } finally { $reader.Dispose() }
    } finally { $response.Dispose() }
}

try {
    if (-not (Test-Path -LiteralPath $opera -PathType Leaf)) {
        throw 'Opera GX was not found. Check the Opera GX installation.'
    }
    if (-not (Test-NewRiseListener)) {
        if (-not (Test-Path -LiteralPath $node -PathType Leaf)) {
            $node = (Get-Command node.exe -CommandType Application).Source
        }
        if (-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'serve.js') -PathType Leaf)) {
            throw 'The New Rise server file is missing.'
        }
        # Use the regular database even if a test shell set these variables.
        if (-not $ServerOnly) {
            $env:NEW_RISE_PORT = '5230'
            $env:NEW_RISE_DATA = Join-Path $env:LOCALAPPDATA 'New Rise'
        }
        $server = Start-Process -FilePath $node -ArgumentList 'serve.js' -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru
        $timer = [System.Diagnostics.Stopwatch]::StartNew()
        do {
            Start-Sleep -Milliseconds 200
            if ((Test-NewRiseListener) -or $server.HasExited) { break }
        } while ($timer.Elapsed.TotalSeconds -lt 15)
    }
    if (-not (Test-NewRiseListener)) {
        throw 'The local server did not start. Check that Node.js 24 is installed and your New Rise data folder is writable.'
    }
    $page = Get-NewRisePage ''
    if ($page -notlike '*<title>New Rise*' -or $page -notlike '*id="saveFarm"*' -or (Get-NewRisePage 'farm') -ne 'null') {
        throw "Port $port is in use by another app or an older version of New Rise. No game was opened."
    }
    if ($ServerOnly) { Write-Output "$opera $address"; return }
    Start-Process -FilePath $opera -ArgumentList $address
} catch {
    if ($ServerOnly) { throw }
    Add-Type -AssemblyName System.Windows.Forms
    [void][System.Windows.Forms.MessageBox]::Show($_.Exception.Message, 'New Rise - Unable to launch', 'OK', 'Error')
    exit 1
}
