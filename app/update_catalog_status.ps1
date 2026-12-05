# ==============================================================================
# AEGIS // Refresh Catalog Status Manifest (catalog_status.js)
# Generates window.AEGIS_LOCAL_MANIFEST mapping for offline dashboard
# ==============================================================================

param(
    [string]$DriveRoot = "D:\"
)

$manifestFile = Join-Path $DriveRoot "archives\catalog_status.js"
$destDir = Split-Path -Parent $manifestFile
if (-not (Test-Path $destDir)) {
    New-Item -ItemType Directory -Path $destDir -Force | Out-Null
}

$rootNorm = $DriveRoot.TrimEnd('\', '/')

Write-Host "Scanning $rootNorm for installed modules..." -ForegroundColor Cyan

$files = Get-ChildItem -Path $DriveRoot -Recurse -File -ErrorAction SilentlyContinue | Where-Object {
    $_.FullName -notmatch '\\\.git' -and 
    $_.FullName -notmatch '\\\.gemini' -and
    $_.FullName -notmatch '\\\$RECYCLE\.BIN' -and
    $_.FullName -notmatch '\\System Volume Information'
}

$entries = [System.Collections.Generic.List[string]]::new()

foreach ($f in $files) {
    if ($f.Length -gt 0) {
        $rel = $f.FullName.Substring($rootNorm.Length).TrimStart('\', '/').Replace('\', '/')
        $entries.Add("  `"$rel`": true")
    }
}

$dirs = Get-ChildItem -Path $DriveRoot -Recurse -Directory -ErrorAction SilentlyContinue | Where-Object {
    $_.FullName -notmatch '\\\.git' -and 
    $_.FullName -notmatch '\\\.gemini' -and
    $_.FullName -notmatch '\\\$RECYCLE\.BIN' -and
    $_.FullName -notmatch '\\System Volume Information' -and
    ((Get-ChildItem -Path $_.FullName -Recurse -File -ErrorAction SilentlyContinue | Measure-Object).Count -gt 0)
}

foreach ($d in $dirs) {
    $rel = $d.FullName.Substring($rootNorm.Length).TrimStart('\', '/').Replace('\', '/') + "/"
    $entries.Add("  `"$rel`": true")
}

$sb = [System.Text.StringBuilder]::new()
[void]$sb.AppendLine("// Auto-generated AEGIS Cold Storage Inventory Manifest")
[void]$sb.AppendLine("// Timestamp: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')")
[void]$sb.AppendLine("window.AEGIS_LOCAL_MANIFEST = {")
[void]$sb.AppendLine(($entries -join ",`n"))
[void]$sb.AppendLine("};")

[System.IO.File]::WriteAllText($manifestFile, $sb.ToString(), [System.Text.Encoding]::UTF8)

Write-Host "[OK] Catalog manifest updated successfully ($($entries.Count) items indexed)." -ForegroundColor Green
Write-Host "     Saved to: $manifestFile" -ForegroundColor DarkGray
