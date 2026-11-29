param(
  [string]$OutputPath = (Join-Path (Get-Location) 'sobhakrita-godaddy-deployment.zip')
)

$ErrorActionPreference = 'Stop'
$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$TempRoot = Join-Path ([System.IO.Path]::GetTempPath()) ("sobhakrita-deploy-" + [guid]::NewGuid().ToString('N'))
$Stage = Join-Path $TempRoot 'package'
New-Item -ItemType Directory -Path $Stage -Force | Out-Null

$ExcludedDirectories = @('.git', 'node_modules', 'private-storage', 'review-output', 'email-test', 'sfspvtltd', 'src', 'tools', 'scripts', 'spreadsheet-templates', 'uploads', '__pycache__', '.pytest_cache', 'coverage', 'tests', 'database', 'api', 'integrations')
$ExcludedFiles = @('.env', '.mcp.json', 'Modelfile', 'api/private-config.php', 'GODADDY_SQL_IMPORT_README.txt', 'LEAD-DASHBOARD-REPAIR-NOTES.txt', 'LEAD-INTELLIGENCE-CHART-REDESIGN-NOTES.txt', 'LEAD-INTELLIGENCE-FOLLOWUP-REVISION-NOTES.txt', 'LEAD-INVENTORY-BREACH-FOLLOWUP-IMPLEMENTATION-NOTES.txt', 'PATCH-MANIFEST-BREACH-FOLLOWUP.txt', 'PATCH-MANIFEST-CHART-REDESIGN.txt', 'PATCH-MANIFEST-LEAD-FOLLOWUP-NULL-REFERENCE-FIX.txt', 'PATCH-MANIFEST-LEAD-INTELLIGENCE-AND-UX.txt', 'PATCH-MANIFEST-LEAD-INVENTORY-FOLLOWUP-UI.txt', 'PATCH-MANIFEST-LEAD-OPERATIONS-PAGES.txt', 'PATCH-MANIFEST-MANAGEMENT-FOLLOWUPS.txt', 'PATCH-MANIFEST-NAVIGATION-REORDER.txt', 'PATCH-MANIFEST-REVISION.txt', 'PATCH-MANIFEST-ROLE-BASED-LEAD-GOVERNANCE.txt', 'PATCH-MANIFEST-SCHEDULED-MANAGEMENT-REPORTS-V2.txt', 'PATCH-MANIFEST-SOD.txt', 'PATCH-MANIFEST.txt', 'PATCH-README.txt', 'SOD-ROLE-MATRIX-IMPLEMENTATION-NOTES.txt', 'portal/setup-admin.html')
$ExcludedPatterns = @('*.log', '*.dump', '*.sql', '*.sql.bak', '*.bak', '*.backup', '*.old', '*.orig', '*.swp', '*.tmp', '*.jsonl', '*.zip', '*.ps1', '*.py', '*.php', '*.md', '*.txt')

try {
  Get-ChildItem -LiteralPath $ProjectRoot -Force -Recurse -File | ForEach-Object {
    $source = $_.FullName
    $relative = $source.Substring($ProjectRoot.Length).TrimStart([IO.Path]::DirectorySeparatorChar)
    $parts = $relative -split '[\\/]'
    if ($parts | Where-Object { $ExcludedDirectories -contains $_ }) { return }
    $normalizedRelative = $relative -replace '\\','/'
    if ($ExcludedFiles -contains $normalizedRelative) { return }
    foreach ($pattern in $ExcludedPatterns) { if ($_.Name -like $pattern) { return } }
    if ($relative -match '(^|[\\/])\.env(\.|$)' -and $relative -ne '.env.example') { return }

    $destination = Join-Path $Stage $relative
    $parent = Split-Path -Parent $destination
    New-Item -ItemType Directory -Path $parent -Force | Out-Null
    Copy-Item -LiteralPath $source -Destination $destination -Force
  }

  Copy-Item -LiteralPath (Join-Path $ProjectRoot 'robots.txt') -Destination (Join-Path $Stage 'robots.txt') -Force

  $faqSource = Join-Path $ProjectRoot 'data'
  $faqDestination = Join-Path $Stage 'data'
  New-Item -ItemType Directory -Path $faqDestination -Force | Out-Null
  Get-ChildItem -LiteralPath $faqSource -Filter 'chat-faqs*.txt' -File -ErrorAction SilentlyContinue | Copy-Item -Destination $faqDestination -Force

  foreach ($required in @('package.json','package-lock.json','server.js','node-api.js','.env.example')) {
    if (-not (Test-Path (Join-Path $Stage $required))) { throw "Required deployment file missing: $required" }
  }
  $forbiddenDirectories = @('node_modules', 'private-storage', 'review-output', 'tests', 'database', 'src', 'tools', 'scripts', 'api', 'integrations', 'uploads', 'email-test', 'spreadsheet-templates')
  $forbidden = Get-ChildItem -LiteralPath $Stage -Force -Recurse | Where-Object {
    $_.Name -eq '.env' -or $_.Name -eq 'private-config.php' -or $_.Name -eq 'setup-admin.html' -or
    ($_.PSIsContainer -and $_.Name -in $forbiddenDirectories) -or
    ($_.Extension -match '^\.(sql|md|bak|backup|old|orig|swp|tmp|log|jsonl|zip|ps1|py|php)$') -or
    ($_.Extension -eq '.txt' -and $_.FullName -notmatch '[/\\]robots\.txt$|[/\\]data[/\\]chat-faqs[^/\\]*\.txt$')
  }
  if ($forbidden) { throw 'Deployment staging contains a forbidden secret, private-data, source, test or development artifact.' }
  if (-not (Test-Path (Join-Path $Stage 'robots.txt')) -or -not (Test-Path (Join-Path $Stage 'data/chat-faqs.txt'))) {
    throw 'Deployment staging is missing robots.txt or the public Sobhi FAQ content.'
  }

  $resolvedOutput = [IO.Path]::GetFullPath($OutputPath)
  if (Test-Path $resolvedOutput) { Remove-Item -LiteralPath $resolvedOutput -Force }
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [IO.Compression.ZipFile]::CreateFromDirectory($Stage, $resolvedOutput, [IO.Compression.CompressionLevel]::Optimal, $false)

  $archive = [IO.Compression.ZipFile]::OpenRead($resolvedOutput)
  try {
    $names = @($archive.Entries | ForEach-Object { $_.FullName })
    if (-not ($names -contains 'package.json')) { throw 'ZIP root does not contain package.json.' }
    if ($names | Where-Object { $_ -match '(^|/)\.env$|(^|/)private-config\.php$|(^|/)node_modules/|(^|/)(private-storage|review-output|tests|database|src|tools|scripts|api|integrations|uploads|email-test|spreadsheet-templates)/|(^|/)setup-admin\.html$|\.(sql|md|bak|backup|old|orig|swp|tmp|log|jsonl|zip|ps1|py|php)$' -or ($_.EndsWith('.txt') -and $_ -notmatch '(^|/)robots\.txt$|(^|/)data/chat-faqs[^/]*\.txt$') }) {
      throw 'ZIP contains a forbidden file or directory.'
    }
  } finally { $archive.Dispose() }
  Write-Host "Verified deployment package: $resolvedOutput"
} finally {
  if (Test-Path $TempRoot) { Remove-Item -LiteralPath $TempRoot -Recurse -Force }
}
