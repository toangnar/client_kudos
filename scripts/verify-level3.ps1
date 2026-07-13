$ErrorActionPreference = "Stop"

$RootPath = (
    Resolve-Path (
        Join-Path $PSScriptRoot ".."
    )
).Path

Set-Location $RootPath

$Passed = $true

function Show-Pass {
    param([string]$Message)

    Write-Host "[PASSED] $Message" -ForegroundColor Green
}

function Show-Fail {
    param([string]$Message)

    Write-Host "[FAILED] $Message" -ForegroundColor Red
    $script:Passed = $false
}

function Require-Pattern {
    param(
        [string]$Path,
        [string]$Pattern,
        [string]$Label
    )

    if (-not (Test-Path -LiteralPath $Path)) {
        Show-Fail "Missing file: $Path"
        return
    }

    $Match = Select-String `
        -Path $Path `
        -Pattern $Pattern `
        -SimpleMatch

    if ($Match) {
        Show-Pass $Label
    }
    else {
        Show-Fail "$Label is missing."
    }
}

Write-Host ""
Write-Host "==============================================" -ForegroundColor Cyan
Write-Host " CLIENT KUDOS LEVEL 3 VERIFIER" -ForegroundColor Cyan
Write-Host "==============================================" -ForegroundColor Cyan

Write-Host ""
Write-Host "===== REPOSITORY IDENTITY =====" -ForegroundColor Cyan

$Remote = git remote get-url origin
$Branch = git branch --show-current
$GitName = git config --local user.name
$GitEmail = git config --local user.email

Write-Host "Remote: $Remote"
Write-Host "Branch: $Branch"
Write-Host "Git user: $GitName"
Write-Host "Git email: $GitEmail"

if ($Remote -eq "https://github.com/toangnar/client_kudos.git") {
    Show-Pass "Correct GitHub repository."
}
else {
    Show-Fail "Incorrect GitHub repository."
}

if ($Branch -in @("level-3-upgrade", "main")) {
    Show-Pass "Valid project branch."
}
else {
    Show-Fail "Unexpected Git branch."
}

if (
    $GitName -eq "toangnar" -and
    $GitEmail -eq "toangnah@gmail.com"
) {
    Show-Pass "Correct Git identity."
}
else {
    Show-Fail "Incorrect Git identity."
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
    Show-Pass "All commits belong to the repository owner."
}
else {
    Show-Fail "Unexpected commit author detected."

    foreach ($Author in $UnexpectedAuthors) {
        Write-Host " - $Author" -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "===== REQUIRED PROJECT STRUCTURE =====" -ForegroundColor Cyan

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
    if (Test-Path -LiteralPath $File) {
        Show-Pass "Found $File"
    }
    else {
        Show-Fail "Missing $File"
    }
}

Write-Host ""
Write-Host "===== DEPLOYED CONTRACTS =====" -ForegroundColor Cyan

$ClientContractId = ""

if (Test-Path -LiteralPath ".\CONTRACT_ID.txt") {
    $ClientContractId = (
        Get-Content ".\CONTRACT_ID.txt" -Raw
    ).Trim()
}

$BadgeContractId = ""

if (Test-Path -LiteralPath ".\BADGE_CONTRACT_ID.txt") {
    $BadgeContractId = (
        Get-Content ".\BADGE_CONTRACT_ID.txt" -Raw
    ).Trim()
}

Write-Host "Client Kudos: $ClientContractId"
Write-Host "Kudos Badge:  $BadgeContractId"

if ($ClientContractId -match "^C[A-Z2-7]{55}$") {
    Show-Pass "Valid Client Kudos Contract ID."
}
else {
    Show-Fail "Invalid Client Kudos Contract ID."
}

if ($BadgeContractId -match "^C[A-Z2-7]{55}$") {
    Show-Pass "Valid Kudos Badge Contract ID."
}
else {
    Show-Fail "Invalid Kudos Badge Contract ID."
}

$ConfigContent = ""

if (Test-Path -LiteralPath ".\frontend\src\contractConfig.ts") {
    $ConfigContent = Get-Content `
        ".\frontend\src\contractConfig.ts" `
        -Raw
}

if (
    $ConfigContent.Contains($ClientContractId) -and
    $ConfigContent.Contains($BadgeContractId)
) {
    Show-Pass "Frontend contains both deployed Contract IDs."
}
else {
    Show-Fail "Frontend does not contain both Contract IDs."
}

$DeploymentContent = ""

if (Test-Path -LiteralPath ".\DEPLOYMENT.md") {
    $DeploymentContent = Get-Content `
        ".\DEPLOYMENT.md" `
        -Raw
}

if (
    $DeploymentContent.Contains($ClientContractId) -and
    $DeploymentContent.Contains($BadgeContractId)
) {
    Show-Pass "Deployment document contains both Contract IDs."
}
else {
    Show-Fail "Deployment document is incomplete."
}

Write-Host ""
Write-Host "===== WALLET INTEGRATION =====" -ForegroundColor Cyan

$WalletPath = ".\frontend\src\services\wallet.ts"

$WalletPatterns = @(
    "requestAccess",
    "setAllowed",
    "getAddress",
    "signTransaction",
    "signedTxXdr",
    "Networks.TESTNET"
)

foreach ($Pattern in $WalletPatterns) {
    Require-Pattern `
        -Path $WalletPath `
        -Pattern $Pattern `
        -Label "Wallet integration: $Pattern"
}

Write-Host ""
Write-Host "===== SOROBAN RPC SERVICE =====" -ForegroundColor Cyan

$ServicePath = ".\frontend\src\services\contract.ts"

$ServicePatterns = @(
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
)

foreach ($Pattern in $ServicePatterns) {
    Require-Pattern `
        -Path $ServicePath `
        -Pattern $Pattern `
        -Label "Contract service: $Pattern"
}

Write-Host ""
Write-Host "===== MAIN CONTRACT FUNCTIONS =====" -ForegroundColor Cyan

$MainContractPath = ".\contracts\client_kudos\src\lib.rs"

$MainFunctions = @(
    "pub fn initialize",
    "pub fn publish_kudos",
    "pub fn verify_kudos",
    "pub fn get_kudos",
    "pub fn get_freelancer_kudos",
    "pub fn get_client_kudos",
    "pub fn get_freelancer_stats",
    "pub fn get_total_kudos",
    "pub fn get_badge_contract",
    "pub fn get_admin"
)

foreach ($Function in $MainFunctions) {
    Require-Pattern `
        -Path $MainContractPath `
        -Pattern $Function `
        -Label "Main contract: $Function"
}

Write-Host ""
Write-Host "===== BADGE CONTRACT FUNCTIONS =====" -ForegroundColor Cyan

$BadgeContractPath = ".\contracts\kudos_badge\src\lib.rs"

$BadgeFunctions = @(
    "pub fn initialize",
    "pub fn record_kudos",
    "pub fn get_profile",
    "pub fn get_level",
    "pub fn get_authorized_caller",
    "pub fn get_admin"
)

foreach ($Function in $BadgeFunctions) {
    Require-Pattern `
        -Path $BadgeContractPath `
        -Pattern $Function `
        -Label "Badge contract: $Function"
}

Write-Host ""
Write-Host "===== CROSS-CONTRACT COMMUNICATION =====" -ForegroundColor Cyan

$CrossContractPatterns = @(
    "contractclient",
    "KudosBadgeClient",
    "record_kudos",
    "get_authorized_caller",
    "current_contract_address"
)

foreach ($Pattern in $CrossContractPatterns) {
    Require-Pattern `
        -Path $MainContractPath `
        -Pattern $Pattern `
        -Label "Cross-contract logic: $Pattern"
}

Write-Host ""
Write-Host "===== CONTRACT STORAGE AND EVENTS =====" -ForegroundColor Cyan

$ContractArchitecturePatterns = @(
    "persistent()",
    "instance()",
    "require_auth",
    "contractevent",
    "KudosRecord",
    "FreelancerStats",
    "KudosPublished",
    "KudosVerified"
)

foreach ($Pattern in $ContractArchitecturePatterns) {
    Require-Pattern `
        -Path $MainContractPath `
        -Pattern $Pattern `
        -Label "Contract architecture: $Pattern"
}

Write-Host ""
Write-Host "===== README REQUIREMENTS =====" -ForegroundColor Cyan

$ReadmePath = ".\README.md"

$ReadmePatterns = @(
    "Core User Flow",
    "Real Wallet Integration",
    "Soroban Project Structure",
    "Advanced Smart Contracts",
    "Testnet Deployment",
    "Real Soroban RPC Integration",
    "Matching Frontend and Contract Functions",
    "Repository Structure",
    "Cross-contract",
    $ClientContractId,
    $BadgeContractId
)

foreach ($Pattern in $ReadmePatterns) {
    Require-Pattern `
        -Path $ReadmePath `
        -Pattern $Pattern `
        -Label "README: $Pattern"
}

Write-Host ""
Write-Host "===== CONTRACT TESTS AND BUILDS =====" -ForegroundColor Cyan

cargo fmt --all -- --check
$FormatExitCode = $LASTEXITCODE

cargo test --workspace --locked --no-fail-fast
$ContractTestExitCode = $LASTEXITCODE

cargo build --workspace --locked --release --target wasm32v1-none
$ContractBuildExitCode = $LASTEXITCODE

if ($FormatExitCode -eq 0) {
    Show-Pass "Rust formatting."
}
else {
    Show-Fail "Rust formatting failed."
}

if ($ContractTestExitCode -eq 0) {
    Show-Pass "All smart contract tests."
}
else {
    Show-Fail "Smart contract tests failed."
}

if ($ContractBuildExitCode -eq 0) {
    Show-Pass "Both contract WASM builds."
}
else {
    Show-Fail "Contract WASM build failed."
}

$WasmFiles = @(
    ".\target\wasm32v1-none\release\client_kudos.wasm",
    ".\target\wasm32v1-none\release\kudos_badge.wasm"
)

foreach ($WasmFile in $WasmFiles) {
    if (
        (Test-Path -LiteralPath $WasmFile) -and
        (Get-Item -LiteralPath $WasmFile).Length -gt 0
    ) {
        Show-Pass "WASM artifact: $WasmFile"
    }
    else {
        Show-Fail "Missing WASM artifact: $WasmFile"
    }
}

Write-Host ""
Write-Host "===== FRONTEND CHECKS =====" -ForegroundColor Cyan

Push-Location ".\frontend"

try {
    npm ci
    $InstallExitCode = $LASTEXITCODE

    npm run type-check
    $TypeCheckExitCode = $LASTEXITCODE

    npm test
    $FrontendTestExitCode = $LASTEXITCODE

    npm run build
    $FrontendBuildExitCode = $LASTEXITCODE

    npm audit
    $AuditExitCode = $LASTEXITCODE
}
finally {
    Pop-Location
}

if ($InstallExitCode -eq 0) {
    Show-Pass "Frontend dependency installation."
}
else {
    Show-Fail "Frontend dependency installation failed."
}

if ($TypeCheckExitCode -eq 0) {
    Show-Pass "Frontend TypeScript check."
}
else {
    Show-Fail "Frontend TypeScript check failed."
}

if ($FrontendTestExitCode -eq 0) {
    Show-Pass "Frontend tests."
}
else {
    Show-Fail "Frontend tests failed."
}

if ($FrontendBuildExitCode -eq 0) {
    Show-Pass "Frontend production build."
}
else {
    Show-Fail "Frontend production build failed."
}

if ($AuditExitCode -eq 0) {
    Show-Pass "npm audit reports zero vulnerabilities."
}
else {
    Show-Fail "npm audit found vulnerabilities."
}

Write-Host ""
Write-Host "===== CI WORKFLOW =====" -ForegroundColor Cyan

$CiPath = ".\.github\workflows\ci.yml"

$CiPatterns = @(
    "cargo test --workspace --locked",
    "wasm32v1-none",
    "npm ci",
    "npm run type-check",
    "npm test",
    "npm run build",
    "npm audit",
    "Level 3 quality gate"
)

foreach ($Pattern in $CiPatterns) {
    Require-Pattern `
        -Path $CiPath `
        -Pattern $Pattern `
        -Label "CI workflow: $Pattern"
}

Write-Host ""
Write-Host "===== WHITESPACE CHECK =====" -ForegroundColor Cyan

git diff --check

if ($LASTEXITCODE -eq 0) {
    Show-Pass "No whitespace errors."
}
else {
    Show-Fail "Whitespace errors detected."
}

Write-Host ""
Write-Host "==============================================" -ForegroundColor Cyan
Write-Host " FINAL RESULT" -ForegroundColor Cyan
Write-Host "==============================================" -ForegroundColor Cyan

if ($Passed) {
    Write-Host ""
    Write-Host "ALL REQUIRED LEVEL 3 CHECKS PASSED." -ForegroundColor Green

    Write-Host ""
    Write-Host "Client Kudos Contract:"
    Write-Host $ClientContractId

    Write-Host ""
    Write-Host "Kudos Badge Contract:"
    Write-Host $BadgeContractId
}
else {
    Write-Host ""
    Write-Host "ONE OR MORE REQUIRED LEVEL 3 CHECKS FAILED." -ForegroundColor Red

    throw "Level 3 verification failed."
}