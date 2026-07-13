$ErrorActionPreference = "Continue"

$RootPath = (
    Resolve-Path (
        Join-Path $PSScriptRoot ".."
    )
).Path

Set-Location $RootPath

$Passed = $true

function Pass {
    param([string]$Message)

    Write-Host "[PASSED] $Message" -ForegroundColor Green
}

function Fail {
    param([string]$Message)

    Write-Host "[FAILED] $Message" -ForegroundColor Red
    $script:Passed = $false
}

function Require-File {
    param([string]$Path)

    if (Test-Path -LiteralPath $Path) {
        Pass "Found $Path"
    }
    else {
        Fail "Missing $Path"
    }
}

function Require-Text {
    param(
        [string]$Path,
        [string]$Text,
        [string]$Label
    )

    if (-not (Test-Path -LiteralPath $Path)) {
        Fail "Missing file $Path"
        return
    }

    $Match = Select-String `
        -Path $Path `
        -Pattern $Text `
        -SimpleMatch

    if ($Match) {
        Pass $Label
    }
    else {
        Fail "$Label is missing"
    }
}

Write-Host ""
Write-Host "==============================================" -ForegroundColor Cyan
Write-Host " CLIENT KUDOS LEVEL 3 VERIFICATION" -ForegroundColor Cyan
Write-Host "==============================================" -ForegroundColor Cyan

Write-Host ""
Write-Host "===== REPOSITORY =====" -ForegroundColor Cyan

$Remote = git remote get-url origin
$Branch = git branch --show-current
$GitName = git config --local user.name
$GitEmail = git config --local user.email

if ($Remote -eq "https://github.com/toangnar/client_kudos.git") {
    Pass "Correct GitHub repository"
}
else {
    Fail "Incorrect GitHub repository"
}

if ($Branch -in @("level-3-upgrade", "main")) {
    Pass "Valid Git branch"
}
else {
    Fail "Unexpected Git branch"
}

if (
    $GitName -eq "toangnar" -and
    $GitEmail -eq "toangnah@gmail.com"
) {
    Pass "Correct Git identity"
}
else {
    Fail "Incorrect Git identity"
}

$Authors = @(
    git log --all --format="%an <%ae>" |
        Sort-Object -Unique
)

$UnexpectedAuthors = @(
    $Authors |
        Where-Object {
            $_ -ne "toangnar <toangnah@gmail.com>"
        }
)

if ($UnexpectedAuthors.Count -eq 0) {
    Pass "All commits belong to the repository owner"
}
else {
    Fail "Unexpected commit author detected"
}

$CommitCount = [int](git rev-list --count HEAD)

if ($CommitCount -ge 10) {
    Pass "At least 10 meaningful commits"
}
else {
    Fail "Fewer than 10 commits"
}

Write-Host ""
Write-Host "===== PROJECT STRUCTURE =====" -ForegroundColor Cyan

$RequiredFiles = @(
    ".github\workflows\ci.yml",
    ".gitattributes",
    ".gitignore",
    "Cargo.toml",
    "Cargo.lock",
    "CONTRACT_ID.txt",
    "BADGE_CONTRACT_ID.txt",
    "DEPLOYMENT.md",
    "README.md",
    "contracts\client_kudos\Cargo.toml",
    "contracts\client_kudos\src\lib.rs",
    "contracts\client_kudos\src\test.rs",
    "contracts\kudos_badge\Cargo.toml",
    "contracts\kudos_badge\src\lib.rs",
    "contracts\kudos_badge\src\test.rs",
    "frontend\package.json",
    "frontend\package-lock.json",
    "frontend\src\App.tsx",
    "frontend\src\App.css",
    "frontend\src\index.css",
    "frontend\src\contractConfig.ts",
    "frontend\src\vite-env.d.ts",
    "frontend\src\services\wallet.ts",
    "frontend\src\services\contract.ts",
    "frontend\src\services\contract.test.ts",
    "frontend\vitest.config.ts",
    "scripts\deploy-and-save.ps1",
    "scripts\verify-level3.ps1"
)

foreach ($File in $RequiredFiles) {
    Require-File $File
}

Write-Host ""
Write-Host "===== CONTRACT IDS =====" -ForegroundColor Cyan

$ClientId = (
    Get-Content ".\CONTRACT_ID.txt" -Raw
).Trim()

$BadgeId = (
    Get-Content ".\BADGE_CONTRACT_ID.txt" -Raw
).Trim()

if ($ClientId -match "^C[A-Z2-7]{55}$") {
    Pass "Valid Client Kudos Contract ID"
}
else {
    Fail "Invalid Client Kudos Contract ID"
}

if ($BadgeId -match "^C[A-Z2-7]{55}$") {
    Pass "Valid Kudos Badge Contract ID"
}
else {
    Fail "Invalid Kudos Badge Contract ID"
}

$Config = Get-Content `
    ".\frontend\src\contractConfig.ts" `
    -Raw

if (
    $Config.Contains($ClientId) -and
    $Config.Contains($BadgeId)
) {
    Pass "Frontend contains both Contract IDs"
}
else {
    Fail "Frontend Contract IDs are incomplete"
}

Write-Host ""
Write-Host "===== WALLET INTEGRATION =====" -ForegroundColor Cyan

$WalletFile = ".\frontend\src\services\wallet.ts"

foreach ($Text in @(
    "requestAccess",
    "setAllowed",
    "getAddress",
    "signTransaction",
    "signedTxXdr"
)) {
    Require-Text `
        -Path $WalletFile `
        -Text $Text `
        -Label "Wallet function $Text"
}

Write-Host ""
Write-Host "===== SOROBAN SERVICE =====" -ForegroundColor Cyan

$ServiceFile = ".\frontend\src\services\contract.ts"

foreach ($Text in @(
    "Contract",
    "TransactionBuilder",
    "simulateTransaction",
    "prepareTransaction",
    "sendTransaction",
    "pollTransaction",
    "nativeToScVal",
    "scValToNative",
    "publish_kudos",
    "verify_kudos",
    "get_kudos",
    "get_freelancer_kudos",
    "get_client_kudos",
    "get_freelancer_stats",
    "get_total_kudos",
    "get_profile",
    "get_level"
)) {
    Require-Text `
        -Path $ServiceFile `
        -Text $Text `
        -Label "Contract service $Text"
}

Write-Host ""
Write-Host "===== CONTRACT CODE =====" -ForegroundColor Cyan

$MainContract = ".\contracts\client_kudos\src\lib.rs"

foreach ($Text in @(
    "contractclient",
    "KudosBadgeClient",
    "record_kudos",
    "current_contract_address",
    "persistent()",
    "instance()",
    "require_auth",
    "contractevent",
    "KudosRecord",
    "FreelancerStats"
)) {
    Require-Text `
        -Path $MainContract `
        -Text $Text `
        -Label "Main contract architecture $Text"
}

Write-Host ""
Write-Host "===== CONTRACT TESTS =====" -ForegroundColor Cyan

cargo fmt --all -- --check
$FormatResult = $LASTEXITCODE

cargo test --workspace --locked --no-fail-fast
$TestResult = $LASTEXITCODE

cargo build --workspace --locked --release --target wasm32v1-none
$BuildResult = $LASTEXITCODE

if ($FormatResult -eq 0) {
    Pass "Rust formatting"
}
else {
    Fail "Rust formatting"
}

if ($TestResult -eq 0) {
    Pass "All smart contract tests"
}
else {
    Fail "Smart contract tests"
}

if ($BuildResult -eq 0) {
    Pass "Both contract WASM builds"
}
else {
    Fail "Contract WASM builds"
}

Write-Host ""
Write-Host "===== FRONTEND CHECKS =====" -ForegroundColor Cyan

Push-Location ".\frontend"

npm ci
$InstallResult = $LASTEXITCODE

npm run type-check
$TypeResult = $LASTEXITCODE

npm test
$FrontendTestResult = $LASTEXITCODE

npm run build
$FrontendBuildResult = $LASTEXITCODE

npm audit
$AuditResult = $LASTEXITCODE

Pop-Location

if ($InstallResult -eq 0) {
    Pass "Frontend dependency installation"
}
else {
    Fail "Frontend dependency installation"
}

if ($TypeResult -eq 0) {
    Pass "Frontend type-check"
}
else {
    Fail "Frontend type-check"
}

if ($FrontendTestResult -eq 0) {
    Pass "Frontend tests"
}
else {
    Fail "Frontend tests"
}

if ($FrontendBuildResult -eq 0) {
    Pass "Frontend production build"
}
else {
    Fail "Frontend production build"
}

if ($AuditResult -eq 0) {
    Pass "Zero npm vulnerabilities"
}
else {
    Fail "npm vulnerabilities detected"
}

Write-Host ""
Write-Host "===== CI WORKFLOW =====" -ForegroundColor Cyan

$CiFile = ".\.github\workflows\ci.yml"

foreach ($Text in @(
    "cargo test --workspace --locked",
    "wasm32v1-none",
    "npm ci",
    "npm run type-check",
    "npm test",
    "npm run build",
    "npm audit",
    "Level 3 quality gate"
)) {
    Require-Text `
        -Path $CiFile `
        -Text $Text `
        -Label "CI workflow $Text"
}

Write-Host ""
Write-Host "==============================================" -ForegroundColor Cyan
Write-Host " FINAL RESULT" -ForegroundColor Cyan
Write-Host "==============================================" -ForegroundColor Cyan

if ($Passed) {
    Write-Host ""
    Write-Host "ALL REQUIRED LEVEL 3 CHECKS PASSED." -ForegroundColor Green
}
else {
    Write-Host ""
    Write-Host "ONE OR MORE LEVEL 3 CHECKS FAILED." -ForegroundColor Red
}