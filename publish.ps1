#requires -Version 5.1
# Creates Artha-Android on the authenticated user's GitHub account.
# This script is deliberately scoped to the supplied public portfolio files.
# It never uploads signing keys, APKs, local backups, build outputs or IDE settings.
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

function Invoke-Git([string[]] $Arguments) {
    & git @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Git command failed: $($Arguments -join ' ')" }
}
function Get-GhValue([string] $Query) {
    $result = & gh api user --jq $Query
    if ($LASTEXITCODE -ne 0 -or -not $result) { throw "Could not read authenticated GitHub account." }
    return ($result | Out-String).Trim()
}
function Assert-AllowedFiles {
    $tracked = @(& git -c core.quotepath=false ls-files)
    if ($LASTEXITCODE -ne 0) { throw "Could not inspect Git index." }
    $unexpected = @($tracked | Where-Object { $_ -notin $Allowed })
    if ($unexpected.Count -gt 0) { throw ("Unexpected tracked files; stop and inspect: " + ($unexpected -join ', ')) }
}

if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw "Git is required. Install Git for Windows." }
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) { throw "GitHub CLI is required. Install gh, then run gh auth login." }

& gh auth status --hostname github.com
if ($LASTEXITCODE -ne 0) { throw "Log in first: gh auth login --hostname github.com --git-protocol https --web" }
$owner = Get-GhValue '.login'
$ownerId = Get-GhValue '.id'
$displayName = Get-GhValue '.name // .login'
if ($owner -notmatch '^[A-Za-z0-9-]+$' -or $ownerId -notmatch '^\d+$') { throw "Unexpected GitHub account identity." }
$repoName = 'Artha-Android'
$slug = "$owner/$repoName"
$expectedUrl = "https://github.com/$slug.git"

Write-Host "Publishing the public portfolio repository: https://github.com/$slug" -ForegroundColor Cyan
$answer = Read-Host "Confirm the displayed GitHub account and PUBLIC visibility (type YES)"
if ($answer -cne 'YES') { Write-Host 'Cancelled. No repository was created.'; exit 0 }

# Create meaningful, present-day import commits. Do not fabricate past dates.
$application = @(
    '.gitignore', 'build.gradle', 'settings.gradle', 'gradlew', 'gradlew.bat',
    'gradle/wrapper/gradle-wrapper.jar', 'gradle/wrapper/gradle-wrapper.properties',
    'app/build.gradle', 'app/src/main/AndroidManifest.xml',
    'app/src/main/assets/app.js', 'app/src/main/assets/index.html',
    'app/src/main/assets/ledger.js', 'app/src/main/assets/style.css',
    'app/src/main/java/com/artha/finance/BudgetWidget.java',
    'app/src/main/java/com/artha/finance/ExportFiles.java',
    'app/src/main/java/com/artha/finance/MainActivity.java',
    'app/src/main/java/com/artha/finance/ShareProvider.java',
    'app/src/main/res/drawable/ic_artha.xml',
    'app/src/main/res/layout/budget_widget.xml',
    'app/src/main/res/values/styles.xml',
    'app/src/main/res/xml/budget_widget_info.xml',
    'app/src/main/res/xml/shortcuts.xml',
    'build-apk.sh'
)
$tests = @('tests/ledger.test.js','tests/ui.test.js','tests/capture-demo.js')
$documentation = @('README.md','docs/INTERVIEW_GUIDE.md',
    'docs/screenshots/home.png','docs/screenshots/quick-expense.png',
    'docs/screenshots/wealth.png','docs/screenshots/reports.png','publish.ps1')
$Allowed = @($application + $tests + $documentation)
foreach ($file in $Allowed) {
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { throw "Missing expected source file: $file" }
}

if (-not (Test-Path -LiteralPath '.git')) {
    # Reject accidentally operating inside some parent repository.
    $ancestor = (Get-Item -LiteralPath $PSScriptRoot).Parent
    while ($null -ne $ancestor) {
        if (Test-Path -LiteralPath (Join-Path $ancestor.FullName '.git')) { throw "Extract the project into a fresh directory outside other Git repositories." }
        $ancestor = $ancestor.Parent
    }

    Invoke-Git @('init','-b','main')
    # Repository-local identity only. GitHub's account-specific no-reply address avoids publishing a personal email.
    Invoke-Git @('config','--local','user.name',$displayName)
    Invoke-Git @('config','--local','user.email',"${ownerId}+${owner}@users.noreply.github.com")
    Invoke-Git (@('add','--') + $application)
    Assert-AllowedFiles
    Invoke-Git @('commit','-m','feat: import offline-first Android finance beta')
    Invoke-Git (@('add','--') + $tests)
    Assert-AllowedFiles
    Invoke-Git @('commit','-m','test: add synthetic ledger and mobile UI coverage')
    Invoke-Git (@('add','--') + $documentation)
    Assert-AllowedFiles
    Invoke-Git @('commit','-m','docs: add portfolio README, architecture, roadmap and interview guide')
} else {
    # Resume safely after a failed push. Never rewrite or force-push unrelated history.
    $messages = @(& git log -3 --format=%s)
    if ($LASTEXITCODE -ne 0 -or $messages.Count -ne 3 -or
        $messages[0] -ne 'docs: add portfolio README, architecture, roadmap and interview guide' -or
        $messages[1] -ne 'test: add synthetic ledger and mobile UI coverage' -or
        $messages[2] -ne 'feat: import offline-first Android finance beta') {
        throw "This is not a fresh or previously prepared publication. Review the existing Git history manually."
    }
    $count = & git rev-list --count HEAD
    if ($LASTEXITCODE -ne 0 -or [int]$count -ne 3) { throw "Unexpected existing history. Review manually." }
}
Assert-AllowedFiles
$branch = & git branch --show-current
if ($LASTEXITCODE -ne 0 -or $branch -ne 'main') { throw "Expected main branch." }
$changes = @(& git status --porcelain --untracked-files=no)
if ($LASTEXITCODE -ne 0 -or $changes.Count -gt 0) { throw "Committed source has changes. Review git status before uploading." }
Write-Host 'Reviewed import commits:' -ForegroundColor Cyan
Invoke-Git @('log','--oneline','-3')

& gh auth setup-git
if ($LASTEXITCODE -ne 0) { throw "Could not configure GitHub authentication." }

# Existing repository with no matching local origin is not overwritten.
$origin = @(& git remote | Where-Object { $_ -eq 'origin' })
if ($origin.Count -gt 0) {
    $url = & git remote get-url origin
    if ($LASTEXITCODE -ne 0 -or $url -notin @($expectedUrl,"https://github.com/$slug")) {
        throw "Unexpected origin remote; no push was performed."
    }
    $visibility = & gh repo view $slug --json visibility --jq .visibility
    if ($LASTEXITCODE -ne 0 -or $visibility -ne 'PUBLIC') { throw "Could not verify a public repository at the expected origin." }
    Invoke-Git @('push','-u','origin','main')
} else {
    $priorPreference = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        & gh repo view $slug --json nameWithOwner 2>$null | Out-Null
        $alreadyExists = ($LASTEXITCODE -eq 0)
    } finally { $ErrorActionPreference = $priorPreference }
    if ($alreadyExists) { throw "A repository named $slug already exists. Review it before adding a remote or pushing." }
    & gh repo create $slug --public --description 'Offline-first Android personal finance manager: expenses, budgets, wallets, investments and exports' --source . --remote origin --push
    if ($LASTEXITCODE -ne 0) { throw "GitHub creation/push failed. Your local commits remain intact; review gh status and rerun." }
}
& gh repo view $slug --json url,visibility,defaultBranchRef
if ($LASTEXITCODE -ne 0) { throw "Push attempted; could not verify repository details." }
Write-Host "Repository available at https://github.com/$slug" -ForegroundColor Green
