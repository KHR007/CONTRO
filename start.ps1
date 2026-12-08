$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$candidates=@((Get-Command node -ErrorAction SilentlyContinue).Source)
$candidates+=@(Get-ChildItem 'C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime*\dependencies\node\bin\node.exe' -ErrorAction SilentlyContinue | ForEach-Object FullName)
foreach($candidate in $candidates){
 if(!$candidate){continue}
 & $candidate --disable-warning=ExperimentalWarning -e "require('node:sqlite')" 2>$null
 if($LASTEXITCODE -eq 0){
  $url='http://127.0.0.1:8765'
  $alreadyRunning=$false
  try{$feed=Invoke-RestMethod "$url/api/feed" -TimeoutSec 1; $alreadyRunning=$null -ne $feed.posts}catch{}
  if($alreadyRunning){Start-Process $url; exit 0}
  Start-Process $url
  & $candidate local.mjs
  exit $LASTEXITCODE
 }
}
Write-Host 'Node.js 24 or newer is required.'
exit 1

