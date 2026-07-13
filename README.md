# Client Kudos

[![Client Kudos CI](https://github.com/toangnar/client_kudos/actions/workflows/ci.yml/badge.svg)](https://github.com/toangnar/client_kudos/actions/workflows/ci.yml)

Client Kudos is a freelancer reputation application built with Soroban smart contracts on Stellar Testnet.

Clients publish verifiable work references for freelancers. The main registry stores every kudos record and calls a separate badge contract to update the freelancer reputation profile.

## Main User Flow

1. Connect Freighter on Stellar Testnet.
2. Enter a freelancer wallet address.
3. Select a rating from 1 to 5.
4. Enter a project reference and public feedback.
5. Approve the Soroban transaction in Freighter.
6. Store the kudos record in the Client Kudos Registry.
7. Update the freelancer badge through a cross-contract call.
8. Display the transaction status and contract data in the frontend.

## Level 3 Requirements

### Real Wallet Integration

The frontend uses `@stellar/freighter-api` and includes:

- `requestAccess`
- `setAllowed`
- `getAddress`
- `signTransaction`

Freighter signs real Soroban transactions before they are submitted to Stellar Testnet.

### Soroban Project Structure

```text
Cargo.toml
Cargo.lock
contracts/client_kudos/Cargo.toml
contracts/client_kudos/src/lib.rs
contracts/client_kudos/src/test.rs
contracts/kudos_badge/Cargo.toml
contracts/kudos_badge/src/lib.rs
contracts/kudos_badge/src/test.rs
```

### Advanced Smart Contracts

The contracts include:

- Custom structs and enums.
- Persistent storage.
- Instance storage.
- Authorization checks.
- Validation rules.
- Contract events.
- Multiple meaningful functions.
- Cross-contract communication.
- Success and rejection tests.

### Testnet Deployment

#### Client Kudos Registry

```text
CD47FUKEERBR7ONHFRFBQTNLW3UOYCP7BNTBXKMPXV5QBLSITVOQ7XIS
```

Explorer:

https://stellar.expert/explorer/testnet/contract/CD47FUKEERBR7ONHFRFBQTNLW3UOYCP7BNTBXKMPXV5QBLSITVOQ7XIS

#### Kudos Badge

```text
CD5QMM4YRYKDCVCGMKZZLJZTEULIZS4ABBSIJLV72U6PBDPHFXPZ5OEG
```

Explorer:

https://stellar.expert/explorer/testnet/contract/CD5QMM4YRYKDCVCGMKZZLJZTEULIZS4ABBSIJLV72U6PBDPHFXPZ5OEG

Network:

```text
Stellar Testnet
```

Deployment admin:

```text
GD2BAY6FF6FBLRUG3VS2XFPEMZYLOFYBO3ROIVWHMPOVE5O7WZCVBU7Y
```

Full deployment details are stored in [`DEPLOYMENT.md`](DEPLOYMENT.md).

### Real Soroban RPC Integration

The frontend service uses:

- `Contract`
- `TransactionBuilder`
- `simulateTransaction`
- `prepareTransaction`
- `sendTransaction`
- `pollTransaction`
- `nativeToScVal`
- `scValToNative`

Write operations are built, prepared, signed by Freighter, submitted to Testnet, and monitored until completion.

### Matching Frontend and Rust Functions

Client Kudos Registry:

- `initialize`
- `publish_kudos`
- `verify_kudos`
- `get_kudos`
- `get_freelancer_kudos`
- `get_client_kudos`
- `get_freelancer_stats`
- `get_total_kudos`
- `get_badge_contract`
- `get_admin`

Kudos Badge:

- `initialize`
- `record_kudos`
- `get_profile`
- `get_level`
- `get_authorized_caller`
- `get_admin`

The frontend service invokes the exact Rust contract function names.

## Architecture

```text
Freighter Wallet
       |
       | signTransaction
       v
Frontend Soroban Service
       |
       | prepareTransaction
       | sendTransaction
       | pollTransaction
       v
Client Kudos Registry
       |
       | record_kudos
       v
Kudos Badge Contract
       |
       v
Persistent Freelancer Reputation
```

The contracts are deployed separately. The registry uses a Soroban contract client interface to call the badge contract.

## Repository Structure

```text
client_kudos/
├── .github/
│   └── workflows/
│       └── ci.yml
├── contracts/
│   ├── client_kudos/
│   │   ├── Cargo.toml
│   │   └── src/
│   │       ├── lib.rs
│   │       └── test.rs
│   └── kudos_badge/
│       ├── Cargo.toml
│       └── src/
│           ├── lib.rs
│           └── test.rs
├── frontend/
│   ├── src/
│   │   ├── services/
│   │   │   ├── contract.ts
│   │   │   ├── contract.test.ts
│   │   │   └── wallet.ts
│   │   ├── App.tsx
│   │   ├── App.css
│   │   ├── contractConfig.ts
│   │   ├── index.css
│   │   └── vite-env.d.ts
│   ├── package.json
│   ├── package-lock.json
│   └── vitest.config.ts
├── scripts/
│   ├── deploy-and-save.ps1
│   └── verify-level3.ps1
├── BADGE_CONTRACT_ID.txt
├── CONTRACT_ID.txt
├── Cargo.toml
├── Cargo.lock
├── DEPLOYMENT.md
└── README.md
```

## Contract Logic

The Client Kudos Registry stores:

- Kudos ID.
- Client address.
- Freelancer address.
- Rating.
- Project reference.
- Public feedback.
- Creation timestamp.
- Verification status.
- Badge statistics.
- Freelancer aggregate statistics.
- Client and freelancer record indexes.

The contract rejects:

- Ratings outside 1 to 5.
- Self-reviews.
- Empty project references.
- Project references longer than 128 characters.
- Empty feedback.
- Feedback longer than 500 characters.
- Missing kudos records.
- Duplicate verification attempts.
- Invalid badge contract configuration.

## Badge Levels

| Badge | Requirement |
|---|---|
| New | Fewer than 2 kudos |
| Rising | At least 2 kudos |
| Trusted | At least 5 kudos and average rating at least 4.00 |
| Top Rated | At least 10 kudos and average rating at least 4.50 |

The badge contract accepts reputation updates only from the deployed Client Kudos Registry.

## Requirements

- Git
- Node.js 24
- npm
- Rust 1.96
- Stellar CLI 26
- Rust target `wasm32v1-none`
- Freighter configured for Stellar Testnet

## Install Frontend Dependencies

```powershell
Set-Location "C:\Users\trank\client_kudos\frontend"

npm ci
```

## Run Frontend

```powershell
Set-Location "C:\Users\trank\client_kudos\frontend"

npm run dev
```

## Run Smart Contract Tests

```powershell
Set-Location "C:\Users\trank\client_kudos"

cargo test --workspace --locked --no-fail-fast
```

Expected result:

```text
client_kudos: 8 tests passed
kudos_badge: 5 tests passed
total: 13 tests passed
```

## Run Frontend Tests

```powershell
Set-Location "C:\Users\trank\client_kudos\frontend"

npm test
```

Expected result:

```text
Test Files: 1 passed
Tests: 12 passed
```

## Build Contracts

```powershell
Set-Location "C:\Users\trank\client_kudos"

cargo build --workspace --locked --release --target wasm32v1-none
```

Generated artifacts:

```text
target/wasm32v1-none/release/client_kudos.wasm
target/wasm32v1-none/release/kudos_badge.wasm
```

## Build Frontend

```powershell
Set-Location "C:\Users\trank\client_kudos\frontend"

npm run type-check
npm test
npm run build
npm audit
```

## Testnet Deployment

```powershell
Set-Location "C:\Users\trank\client_kudos"

& ".\scripts\deploy-and-save.ps1"
```

The deployment workflow builds, deploys, initializes, verifies, and saves both Testnet Contract IDs.

## Final Level 3 Verification

```powershell
Set-Location "C:\Users\trank\client_kudos"

& ".\scripts\verify-level3.ps1"
```

The verifier checks:

- Repository identity.
- Required project structure.
- Contract IDs.
- Wallet functions.
- Soroban RPC integration.
- Matching frontend and Rust functions.
- Cross-contract communication.
- Contract tests.
- Frontend tests.
- Production builds.
- Dependency audit.
- CI workflow.

## CI/CD

GitHub Actions runs:

- Rust formatting.
- Smart contract tests.
- WASM builds.
- Frontend dependency installation.
- TypeScript type-check.
- Frontend tests.
- Frontend production build.
- npm security audit.
- Contract ID validation.
- Final Level 3 quality gate.

Workflow:

https://github.com/toangnar/client_kudos/actions/workflows/ci.yml

## License

This project is provided for educational and Stellar ecosystem development purposes.