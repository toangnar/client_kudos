$ErrorActionPreference = "Stop"

$RootPath = (
    Resolve-Path (
        Join-Path $PSScriptRoot ".."
    )
).Path

Set-Location $RootPath

function Show-Pass {
    param([string]$Message)

    Write-Host "[PASSED] $Message" -ForegroundColor Green
}

function Require-File {
    param([string]$Path)

    if (-not (Test-Path -LiteralPath $Path)) {
        throw "Missing required file: $Path"
    }

    Show-Pass "Found $Path"
}

function Require-Text {
    param(
        [string]$Path,
        [string]$Text
    )

    if (-not (Test-Path -LiteralPath $Path)) {
        throw "Missing required file: $Path"
    }

    $Match = Select-String `
        -Path $Path `
        -Pattern $Text `
        -SimpleMatch

    if (-not $Match) {
        throw "Missing required text '$Text' in $Path"
    }

    Show-Pass "$Path contains $Text"
}

function Run-NativeStep {
    param(
        [string]$Label,
        [scriptblock]$Command
    )

    Write-Host ""
    Write-Host "===== $Label =====" -ForegroundColor Cyan

    & $Command

    if ($LASTEXITCODE -ne 0) {
        throw "$Label failed with exit code $LASTEXITCODE"
    }

    Show-Pass $Label
}

Write-Host ""
Write-Host "==============================================" -ForegroundColor Cyan
Write-Host " CLIENT KUDOS LEVEL 3 VERIFIER" -ForegroundColor Cyan
Write-Host "==============================================" -ForegroundColor Cyan

$Remote = git remote get-url origin
$Branch = git branch --show-current
$GitName = git config --local user.name
$GitEmail = git config --local user.email

if ($Remote -ne "https://github.com/toangnar/client_kudos.git") {
    throw "Incorrect GitHub remote."
}

if ($Branch -notin @("level-3-upgrade", "main")) {
    throw "Unexpected Git branch."
}

if (
    $GitName -ne "toangnar" -or
    $GitEmail -ne "toangnah@gmail.com"
) {
    throw "Incorrect Git identity."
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

if ($UnexpectedAuthors.Count -gt 0) {
    throw "Unexpected commit author detected: $($UnexpectedAuthors -join ', ')"
}

$CommitCount = [int](git rev-list --count HEAD)

if ($CommitCount -lt 10) {
    throw "The repository has fewer than 10 commits."
}

Show-Pass "Repository identity and commit ownership"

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

$ClientId = (
    Get-Content ".\CONTRACT_ID.txt" -Raw
).Trim()

$BadgeId = (
    Get-Content ".\BADGE_CONTRACT_ID.txt" -Raw
).Trim()

if ($ClientId -notmatch "^C[A-Z2-7]{55}$") {
    throw "Invalid Client Kudos Contract ID."
}

if ($BadgeId -notmatch "^C[A-Z2-7]{55}$") {
    throw "Invalid Kudos Badge Contract ID."
}

$ConfigContent = Get-Content `
    ".\frontend\src\contractConfig.ts" `
    -Raw

if (
    -not $ConfigContent.Contains($ClientId) -or
    -not $ConfigContent.Contains($BadgeId)
) {
    throw "Frontend configuration does not contain both Contract IDs."
}

Show-Pass "Deployed Testnet Contract IDs"

foreach ($Text in @(
    "requestAccess",
    "setAllowed",
    "getAddress",
    "signTransaction"
)) {
    Require-Text `
        -Path ".\frontend\src\services\wallet.ts" `
        -Text $Text
}

foreach ($Text in @(
    "Contract",
    "TransactionBuilder",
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
        -Path ".\frontend\src\services\contract.ts" `
        -Text $Text
}

foreach ($Text in @(
    "contractclient",
    "KudosBadgeClient",
    "record_kudos",
    "get_authorized_caller",
    "current_contract_address",
    "persistent()",
    "instance()",
    "require_auth",
    "contractevent",
    "KudosRecord",
    "FreelancerStats"
)) {
    Require-Text `
        -Path ".\contracts\client_kudos\src\lib.rs" `
        -Text $Text
}

foreach ($Text in @(
    "Client Kudos",
    "Cross-Contract Communication",
    "Wallet Integration",
    "Soroban RPC Integration",
    $ClientId,
    $BadgeId
)) {
    Require-Text `
        -Path ".\README.md" `
        -Text $Text
}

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
        -Path ".\.github\workflows\ci.yml" `
        -Text $Text
}

Run-NativeStep `
    -Label "Rust formatting" `
    -Command {
        cargo fmt --all -- --check
    }

Run-NativeStep `
    -Label "Smart contract tests" `
    -Command {
        cargo test --workspace --locked --no-fail-fast
    }

Run-NativeStep `
    -Label "Contract WASM build" `
    -Command {
        cargo build `
            --workspace `
            --locked `
            --release `
            --target wasm32v1-none
    }

Push-Location ".\frontend"

try {
    Run-NativeStep `
        -Label "Frontend dependency installation" `
        -Command {
            npm ci
        }

    Run-NativeStep `
        -Label "Frontend type-check" `
        -Command {
            npm run type-check
        }

    Run-NativeStep `
        -Label "Frontend tests" `
        -Command {
            npm test
        }

    Run-NativeStep `
        -Label "Frontend production build" `
        -Command {
            npm run build
        }

    Run-NativeStep `
        -Label "Frontend dependency audit" `
        -Command {
            npm audit
        }
}
finally {
    Pop-Location
}

Write-Host ""
Write-Host "==============================================" -ForegroundColor Green
Write-Host " ALL REQUIRED LEVEL 3 CHECKS PASSED." -ForegroundColor Green
Write-Host "==============================================" -ForegroundColor Green