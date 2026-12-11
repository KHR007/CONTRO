$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$env:CONTRO_PORT = '8766'
$url = 'http://127.0.0.1:8766'
$node = Join-Path $PSScriptRoot 'runtime\node.exe'
function Test-Contro {
    try {
        $feed = Invoke-RestMethod "$url/api/feed" -TimeoutSec 1
        return ($null -ne $feed.posts -and $null -ne $feed.categories)
    } catch { return $false }
}
function Open-Contro {
    Write-Host "CONTRO: $url"
    try { Start-Process $url } catch { Write-Host "Open this address in your browser: $url" }
}
if (Test-Contro) { Open-Contro; exit 0 }
if (!(Test-Path -LiteralPath $node)) {
    $installedNode = Get-Command node -ErrorAction SilentlyContinue
    if (!$installedNode) { throw 'Node.js 24 or newer is required. Install Node.js and retry.' }
    $node = $installedNode.Source
}
& $node --disable-warning=ExperimentalWarning -e "require('node:sqlite')" 2>$null
if ($LASTEXITCODE -ne 0) { throw 'Node.js 24 or newer with node:sqlite is required.' }
$server = Start-Process -FilePath $node -ArgumentList 'local.mjs' -WorkingDirectory $PSScriptRoot -NoNewWindow -PassThru
try {
    $deadline = (Get-Date).AddSeconds(20)
    while (!(Test-Contro)) {
        if ($server.HasExited) { throw "CONTRO server exited (code $($server.ExitCode))." }
        if ((Get-Date) -gt $deadline) { throw "CONTRO server did not respond at $url." }
        Start-Sleep -Milliseconds 200
    }
    Open-Contro
    $server.WaitForExit()
    exit $server.ExitCode
} finally {
    if (!$server.HasExited) { $server.Kill() }
}
