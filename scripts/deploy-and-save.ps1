param(
    [string]$IdentityName = "client-kudos-deployer",
    [string]$Network = "testnet"
)

$ErrorActionPreference = "Stop"

$RootPath = (
    Resolve-Path (
        Join-Path $PSScriptRoot ".."
    )
).Path

Set-Location $RootPath

$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

[Console]::OutputEncoding = $Utf8NoBom
$OutputEncoding = $Utf8NoBom

$DeployLogPath = Join-Path `
    $RootPath `
    "deploy-output.txt"

[System.IO.File]::WriteAllText(
    $DeployLogPath,
    "",
    $Utf8NoBom
)

function Append-DeploymentLog {
    param(
        [string[]]$Lines
    )

    $LogText = (
        $Lines -join [Environment]::NewLine
    ) + [Environment]::NewLine

    [System.IO.File]::AppendAllText(
        $DeployLogPath,
        $LogText,
        $Utf8NoBom
    )
}

function Invoke-StellarCommand {
    param(
        [string[]]$Arguments,
        [string]$Label
    )

    $Token = [Guid]::NewGuid().ToString("N")

    $StdoutPath = Join-Path `
        $env:TEMP `
        "stellar-$Token-stdout.txt"

    $StderrPath = Join-Path `
        $env:TEMP `
        "stellar-$Token-stderr.txt"

    Remove-Item `
        $StdoutPath `
        -Force `
        -ErrorAction SilentlyContinue

    Remove-Item `
        $StderrPath `
        -Force `
        -ErrorAction SilentlyContinue

    Write-Host ""
    Write-Host "===== $Label =====" -ForegroundColor Cyan

    $Process = Start-Process `
        -FilePath "stellar" `
        -ArgumentList $Arguments `
        -Wait `
        -NoNewWindow `
        -PassThru `
        -RedirectStandardOutput $StdoutPath `
        -RedirectStandardError $StderrPath

    [string[]]$OutputLines = @()

    if (Test-Path -LiteralPath $StdoutPath) {
        $OutputLines += @(
            Get-Content `
                -LiteralPath $StdoutPath `
                -Encoding UTF8
        )
    }

    if (Test-Path -LiteralPath $StderrPath) {
        $OutputLines += @(
            Get-Content `
                -LiteralPath $StderrPath `
                -Encoding UTF8
        )
    }

    foreach ($Line in $OutputLines) {
        Write-Host $Line
    }

    [string[]]$LogLines = @(
        "",
        "===== $Label =====",
        "Command: stellar $($Arguments -join ' ')",
        "Exit code: $($Process.ExitCode)"
    )

    $LogLines += $OutputLines

    Append-DeploymentLog `
        -Lines $LogLines

    Remove-Item `
        $StdoutPath `
        -Force `
        -ErrorAction SilentlyContinue

    Remove-Item `
        $StderrPath `
        -Force `
        -ErrorAction SilentlyContinue

    if ($Process.ExitCode -ne 0) {
        throw "$Label failed with exit code $($Process.ExitCode)."
    }

    return $OutputLines
}

function Get-AddressFromOutput {
    param(
        [string[]]$Output,
        [ValidateSet("account", "contract")]
        [string]$AddressType
    )

    $Text = $Output -join "`n"

    if ($AddressType -eq "account") {
        $Pattern = "G[A-Z2-7]{55}"
    }
    else {
        $Pattern = "C[A-Z2-7]{55}"
    }

    $Match = [regex]::Match(
        $Text,
        $Pattern
    )

    if (-not $Match.Success) {
        throw "Could not find a valid $AddressType address in command output."
    }

    return $Match.Value
}

function Deploy-ContractWithRetry {
    param(
        [string]$WasmPath,
        [string]$ContractName
    )

    for ($Attempt = 1; $Attempt -le 3; $Attempt++) {
        try {
            $Output = Invoke-StellarCommand `
                -Arguments @(
                    "contract",
                    "deploy",
                    "--wasm",
                    $WasmPath,
                    "--source-account",
                    $IdentityName,
                    "--network",
                    $Network
                ) `
                -Label "$ContractName deploy attempt $Attempt"

            return Get-AddressFromOutput `
                -Output $Output `
                -AddressType "contract"
        }
        catch {
            Write-Host ""
            Write-Host $_.Exception.Message -ForegroundColor Yellow

            if ($Attempt -eq 3) {
                throw
            }

            Write-Host `
                "$ContractName deploy did not complete. Waiting 20 seconds before retry." `
                -ForegroundColor Yellow

            Start-Sleep -Seconds 20
        }
    }

    throw "$ContractName deployment failed."
}

function Invoke-ContractWithRetry {
    param(
        [string[]]$Arguments,
        [string]$Label
    )

    for ($Attempt = 1; $Attempt -le 3; $Attempt++) {
        try {
            Invoke-StellarCommand `
                -Arguments $Arguments `
                -Label "$Label attempt $Attempt" |
                Out-Null

            return
        }
        catch {
            Write-Host ""
            Write-Host $_.Exception.Message -ForegroundColor Yellow

            if ($Attempt -eq 3) {
                throw
            }

            Write-Host `
                "$Label did not complete. Waiting 15 seconds before retry." `
                -ForegroundColor Yellow

            Start-Sleep -Seconds 15
        }
    }
}

try {
    Write-Host ""
    Write-Host "==============================================" -ForegroundColor Cyan
    Write-Host " CLIENT KUDOS TESTNET DEPLOYMENT" -ForegroundColor Cyan
    Write-Host "==============================================" -ForegroundColor Cyan

    Write-Host ""
    Write-Host "Project: $RootPath"
    Write-Host "Network: $Network"
    Write-Host "Identity: $IdentityName"

    Invoke-StellarCommand `
        -Arguments @(
            "network",
            "health",
            "--network",
            $Network
        ) `
        -Label "Check Stellar network health" |
        Out-Null

    $IdentityOutput = $null

    try {
        $IdentityOutput = Invoke-StellarCommand `
            -Arguments @(
                "keys",
                "public-key",
                $IdentityName
            ) `
            -Label "Read deployment identity"
    }
    catch {
        Write-Host ""
        Write-Host `
            "Deployment identity does not exist. Creating and funding it." `
            -ForegroundColor Yellow

        Invoke-StellarCommand `
            -Arguments @(
                "keys",
                "generate",
                $IdentityName,
                "--network",
                $Network,
                "--fund"
            ) `
            -Label "Create and fund deployment identity" |
            Out-Null

        $IdentityOutput = Invoke-StellarCommand `
            -Arguments @(
                "keys",
                "public-key",
                $IdentityName
            ) `
            -Label "Read new deployment identity"
    }

    $AdminAddress = Get-AddressFromOutput `
        -Output $IdentityOutput `
        -AddressType "account"

    Write-Host ""
    Write-Host "Deployment admin:" -ForegroundColor Green
    Write-Host $AdminAddress

    try {
        Invoke-StellarCommand `
            -Arguments @(
                "keys",
                "fund",
                $IdentityName,
                "--network",
                $Network
            ) `
            -Label "Top up deployment identity" |
            Out-Null
    }
    catch {
        Write-Host ""
        Write-Host `
            "Identity top-up was skipped. Continuing with its existing balance." `
            -ForegroundColor Yellow
    }

    Invoke-StellarCommand `
        -Arguments @(
            "contract",
            "build"
        ) `
        -Label "Build Soroban contracts" |
        Out-Null

    $ClientWasmPath = Join-Path `
        $RootPath `
        "target\wasm32v1-none\release\client_kudos.wasm"

    $BadgeWasmPath = Join-Path `
        $RootPath `
        "target\wasm32v1-none\release\kudos_badge.wasm"

    if (-not (Test-Path -LiteralPath $ClientWasmPath)) {
        throw "client_kudos.wasm was not found."
    }

    if (-not (Test-Path -LiteralPath $BadgeWasmPath)) {
        throw "kudos_badge.wasm was not found."
    }

    $ClientContractId = Deploy-ContractWithRetry `
        -WasmPath $ClientWasmPath `
        -ContractName "Client Kudos Registry"

    Write-Host ""
    Write-Host "Client Kudos Contract ID:" -ForegroundColor Green
    Write-Host $ClientContractId

    $BadgeContractId = Deploy-ContractWithRetry `
        -WasmPath $BadgeWasmPath `
        -ContractName "Kudos Badge"

    Write-Host ""
    Write-Host "Kudos Badge Contract ID:" -ForegroundColor Green
    Write-Host $BadgeContractId

    Invoke-ContractWithRetry `
        -Arguments @(
            "contract",
            "invoke",
            "--id",
            $BadgeContractId,
            "--source-account",
            $IdentityName,
            "--network",
            $Network,
            "--",
            "initialize",
            "--admin",
            $AdminAddress,
            "--authorized_caller",
            $ClientContractId
        ) `
        -Label "Initialize Kudos Badge"

    Invoke-ContractWithRetry `
        -Arguments @(
            "contract",
            "invoke",
            "--id",
            $ClientContractId,
            "--source-account",
            $IdentityName,
            "--network",
            $Network,
            "--",
            "initialize",
            "--admin",
            $AdminAddress,
            "--badge_contract",
            $BadgeContractId
        ) `
        -Label "Initialize Client Kudos Registry"

    Invoke-StellarCommand `
        -Arguments @(
            "contract",
            "invoke",
            "--id",
            $ClientContractId,
            "--source-account",
            $IdentityName,
            "--network",
            $Network,
            "--",
            "get_admin"
        ) `
        -Label "Verify registry admin" |
        Out-Null

    Invoke-StellarCommand `
        -Arguments @(
            "contract",
            "invoke",
            "--id",
            $ClientContractId,
            "--source-account",
            $IdentityName,
            "--network",
            $Network,
            "--",
            "get_badge_contract"
        ) `
        -Label "Verify registry badge contract" |
        Out-Null

    Invoke-StellarCommand `
        -Arguments @(
            "contract",
            "invoke",
            "--id",
            $BadgeContractId,
            "--source-account",
            $IdentityName,
            "--network",
            $Network,
            "--",
            "get_authorized_caller"
        ) `
        -Label "Verify badge authorized caller" |
        Out-Null

    [System.IO.File]::WriteAllText(
        (Join-Path $RootPath "CONTRACT_ID.txt"),
        "$ClientContractId`n",
        $Utf8NoBom
    )

    [System.IO.File]::WriteAllText(
        (Join-Path $RootPath "BADGE_CONTRACT_ID.txt"),
        "$BadgeContractId`n",
        $Utf8NoBom
    )

    $ContractConfig = @"
import { Networks } from "@stellar/stellar-sdk";

export const NETWORK_NAME = "Stellar Testnet";
export const NETWORK_PASSPHRASE = Networks.TESTNET;

export const SOROBAN_RPC_URL =
  "https://soroban-testnet.stellar.org";

export const HORIZON_URL =
  "https://horizon-testnet.stellar.org";

export const DEPLOYED_CLIENT_KUDOS_CONTRACT_ID =
  "$ClientContractId";

export const DEPLOYED_KUDOS_BADGE_CONTRACT_ID =
  "$BadgeContractId";

export const CLIENT_KUDOS_CONTRACT_ID =
  import.meta.env.VITE_CLIENT_KUDOS_CONTRACT_ID?.trim() ||
  DEPLOYED_CLIENT_KUDOS_CONTRACT_ID;

export const KUDOS_BADGE_CONTRACT_ID =
  import.meta.env.VITE_KUDOS_BADGE_CONTRACT_ID?.trim() ||
  DEPLOYED_KUDOS_BADGE_CONTRACT_ID;

export const TRANSACTION_EXPLORER_URL =
  "https://stellar.expert/explorer/testnet/tx/";

export const CONTRACT_EXPLORER_URL =
  "https://stellar.expert/explorer/testnet/contract/";

export function isValidContractId(value: string): boolean {
  return /^C[A-Z2-7]{55}$/.test(value);
}

export const CONTRACTS_CONFIGURED =
  isValidContractId(CLIENT_KUDOS_CONTRACT_ID) &&
  isValidContractId(KUDOS_BADGE_CONTRACT_ID);
"@

    [System.IO.File]::WriteAllText(
        (
            Join-Path `
                $RootPath `
                "frontend\src\contractConfig.ts"
        ),
        $ContractConfig,
        $Utf8NoBom
    )

    $DeploymentDocument = @"
# Client Kudos Testnet Deployment

## Network

- Network: Stellar Testnet
- Deployment identity: ``$IdentityName``
- Deployment admin: ``$AdminAddress``

## Deployed Contracts

### Client Kudos Registry

- Contract ID: ``$ClientContractId``
- Explorer: https://stellar.expert/explorer/testnet/contract/$ClientContractId

### Kudos Badge

- Contract ID: ``$BadgeContractId``
- Explorer: https://stellar.expert/explorer/testnet/contract/$BadgeContractId

## Initialization

The Kudos Badge contract is configured to accept cross-contract updates from:

``$ClientContractId``

The Client Kudos Registry is configured to use:

``$BadgeContractId``

## Deployment Workflow

1. Build both Soroban contracts.
2. Deploy the Client Kudos Registry.
3. Deploy the Kudos Badge contract.
4. Initialize the badge contract with the registry as its authorized caller.
5. Initialize the registry with the badge contract address.
6. Verify both contract configurations.
7. Update the frontend contract runtime configuration.

Generated on $(Get-Date -Format "yyyy-MM-dd HH:mm:ss").
"@

    [System.IO.File]::WriteAllText(
        (Join-Path $RootPath "DEPLOYMENT.md"),
        $DeploymentDocument,
        $Utf8NoBom
    )

    Push-Location (
        Join-Path $RootPath "frontend"
    )

    try {
        Write-Host ""
        Write-Host "===== FRONTEND TYPE CHECK =====" -ForegroundColor Cyan

        & npm run type-check

        if ($LASTEXITCODE -ne 0) {
            throw "Frontend type-check failed after deployment."
        }

        Write-Host ""
        Write-Host "===== FRONTEND TESTS =====" -ForegroundColor Cyan

        & npm test

        if ($LASTEXITCODE -ne 0) {
            throw "Frontend tests failed after deployment."
        }

        Write-Host ""
        Write-Host "===== FRONTEND BUILD =====" -ForegroundColor Cyan

        & npm run build

        if ($LASTEXITCODE -ne 0) {
            throw "Frontend build failed after deployment."
        }
    }
    finally {
        Pop-Location
    }

    Write-Host ""
    Write-Host "==============================================" -ForegroundColor Green
    Write-Host " DEPLOYMENT COMPLETED SUCCESSFULLY" -ForegroundColor Green
    Write-Host "==============================================" -ForegroundColor Green

    Write-Host ""
    Write-Host "Client Kudos Contract:" -ForegroundColor Cyan
    Write-Host $ClientContractId

    Write-Host ""
    Write-Host "Kudos Badge Contract:" -ForegroundColor Cyan
    Write-Host $BadgeContractId

    Write-Host ""
    Write-Host "Deployment admin:" -ForegroundColor Cyan
    Write-Host $AdminAddress

    Write-Host ""
    Write-Host "Generated files:" -ForegroundColor Cyan
    Write-Host "CONTRACT_ID.txt"
    Write-Host "BADGE_CONTRACT_ID.txt"
    Write-Host "DEPLOYMENT.md"
    Write-Host "frontend\src\contractConfig.ts"

    Write-Host ""
    git status
}
catch {
    Set-Location $RootPath

    Write-Host ""
    Write-Host "==============================================" -ForegroundColor Red
    Write-Host " DEPLOYMENT FAILED" -ForegroundColor Red
    Write-Host "==============================================" -ForegroundColor Red

    Write-Host ""
    Write-Host $_.Exception.Message -ForegroundColor Red

    Write-Host ""
    Write-Host "Full command output is saved at:" -ForegroundColor Yellow
    Write-Host $DeployLogPath

    Write-Host ""
    Write-Host `
        "No deployment files should be committed until this passes." `
        -ForegroundColor Yellow
}