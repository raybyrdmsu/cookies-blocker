# Run this in PowerShell on Labdesktop to put the project on your PC.
$ErrorActionPreference = "Stop"
$dest = "B:\Documents\Cursor\cookies-blocker"
$branch = "cursor/cookie-consent-blocker-1030"
$repo = "https://github.com/raybyrdmsu/cookies-blocker.git"

New-Item -ItemType Directory -Force -Path "B:\Documents\Cursor" | Out-Null

if (Test-Path (Join-Path $dest ".git")) {
  Set-Location $dest
  git fetch origin
  git checkout $branch
  git pull origin $branch
} else {
  if (Test-Path $dest) { Remove-Item -Recurse -Force $dest }
  git clone -b $branch $repo $dest
  Set-Location $dest
}

$ext = Join-Path $dest "chrome-extension"
$ver = (Get-Content (Join-Path $ext "manifest.json") | ConvertFrom-Json).version
Write-Host ""
Write-Host "DONE"
Write-Host "Chrome Load unpacked folder:"
Write-Host $ext
Write-Host "Version: $ver"
