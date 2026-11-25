param(
    [string]$OutputDir = "backups"
)

$ErrorActionPreference = "Stop"

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$BackupFolder = Join-Path $ProjectRoot $OutputDir
$TempStaging = Join-Path $env:TEMP "SalesHub_Backup_$Timestamp"
$ZipPath = Join-Path $BackupFolder "SalesHub_Source_$Timestamp.zip"

if (-not (Test-Path $BackupFolder)) {
    New-Item -ItemType Directory -Path $BackupFolder | Out-Null
}

if (Test-Path $TempStaging) {
    Remove-Item -Path $TempStaging -Recurse -Force
}
New-Item -ItemType Directory -Path $TempStaging | Out-Null

Write-Host "Dang dong goi ma nguon SalesHub (bo qua node_modules, dist, .git, backups)..." -ForegroundColor Cyan

# Danh sach thu muc va tep can loai tru de giu file nen gon nhe & an toan bao mat
$ExcludeDirs = @("node_modules", "dist", ".git", "backups", ".vite", ".vercel", ".wrangler")
$ExcludeFiles = @(".env", ".env.local", ".env.production.local")

$RoboArgs = @(
    $ProjectRoot,
    $TempStaging,
    "/E",
    "/XD"
) + $ExcludeDirs + @("/XF") + $ExcludeFiles + @("/NFL", "/NDL", "/NJH", "/NJS", "/NC", "/NS", "/NP")

& robocopy @RoboArgs | Out-Null
# Robocopy tra ve exit code 0-7 cho thanh cong
if ($LASTEXITCODE -ge 8) {
    throw "Robocopy that bai voi ma loi $LASTEXITCODE"
}

if (Test-Path $ZipPath) {
    Remove-Item -Path $ZipPath -Force
}

Compress-Archive -Path "$TempStaging\*" -DestinationPath $ZipPath -CompressionLevel Optimal
Remove-Item -Path $TempStaging -Recurse -Force

$FileSizeMB = [math]::Round((Get-Item $ZipPath).Length / 1MB, 2)
Write-Host "Hoan tat! Da tao ban sao luu ma nguon:" -ForegroundColor Green
Write-Host " -> $ZipPath ($FileSizeMB MB)" -ForegroundColor Yellow
Write-Host "Hay tai tep .zip nay len thu muc Google Drive Backup cung voi ban sao luu Database." -ForegroundColor Gray
