# Client Kudos

[![Client Kudos CI](https://github.com/toangnar/client_kudos/actions/workflows/ci.yml/badge.svg)](https://github.com/toangnar/client_kudos/actions/workflows/ci.yml)

Client Kudos is a cross-contract freelancer reputation application built on Stellar Testnet.

Clients publish permanent work references for freelancers. Every successful kudos transaction stores a record in the main registry and updates a separate reputation badge contract through a real Soroban cross-contract call.

## Core User Flow

1. The client connects a Freighter wallet on Stellar Testnet.
2. The client enters the freelancer address, rating, project reference, and feedback.
3. The frontend builds and prepares a Soroban transaction.
4. Freighter signs the transaction with the connected wallet.
5. The Client Kudos Registry stores the record.
6. The registry calls the Kudos Badge contract.
7. The badge contract updates the freelancer reputation profile.
8. The frontend displays the transaction result and contract data.

## Level 3 Requirements

### 1. Real Wallet Integration

The frontend uses `@stellar/freighter-api` with:

- `requestAccess`
- `setAllowed`
- `getAddress`
- `signTransaction`

The connected wallet signs the prepared Soroban transaction before submission.

### 2. Soroban Project Structure

The repository contains:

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

### 3. Advanced Smart Contracts

The contracts include:

- Custom contract structs and enums.
- Persistent storage.
- Instance storage.
- Authorization checks.
- Validation rules.
- Contract events.
- Multiple meaningful functions.
- Cross-contract communication.
- Unit tests for successful and rejected operations.

### 4. Testnet Deployment

Both contracts are deployed and initialized on Stellar Testnet.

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

Detailed deployment information is available in [`DEPLOYMENT.md`](DEPLOYMENT.md).

### 5. Real Soroban RPC Integration

The frontend contract service uses:

- `Contract`
- `TransactionBuilder`
- `simulateTransaction`
- `prepareTransaction`
- `sendTransaction`
- `pollTransaction`
- `nativeToScVal`
- `scValToNative`

Write operations are prepared, signed by Freighter, submitted to Testnet, and polled until completion.

### 6. Matching Frontend and Contract Functions

The frontend invokes real contract function names that match the Rust contracts.

Client Kudos Registry functions:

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

Kudos Badge functions:

- `initialize`
- `record_kudos`
- `get_profile`
- `get_level`
- `get_authorized_caller`
- `get_admin`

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
       | record_kudos cross-contract call
       v
Kudos Badge Contract
       |
       v
Persistent Reputation Profile
```

The contracts are deployed separately. The main contract communicates with the badge contract using a Soroban contract client interface.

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

## Main Contract Logic

The Client Kudos Registry stores:

- Kudos ID.
- Client address.
- Freelancer address.
- Rating.
- Project reference.
- Public feedback.
- Creation timestamp.
- Verification status.
- Badge statistics returned by the badge contract.
- Client and freelancer record indexes.
- Freelancer aggregate statistics.

The contract rejects:

- Ratings outside 1 to 5.
- Self-reviews.
- Empty project references.
- Project references longer than 128 characters.
- Empty feedback.
- Feedback longer than 500 characters.
- Missing records.
- Duplicate verification.

## Reputation Badge Logic

Badge levels are calculated from total kudos and average rating.

| Badge | Requirement |
|---|---|
| New | Fewer than 2 kudos |
| Rising | At least 2 kudos |
| Trusted | At least 5 kudos and average rating at least 4.00 |
| Top Rated | At least 10 kudos and average rating at least 4.50 |

The badge contract only accepts updates from the deployed Client Kudos Registry.

## Local Requirements

- Git
- Node.js 24
- npm
- Rust 1.96
- Stellar CLI 26
- Rust target `wasm32v1-none`
- Freighter wallet configured for Testnet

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

Current contract test coverage:

```text
client_kudos: 8 tests
kudos_badge: 5 tests
total: 13 tests
```

## Run Frontend Tests

```powershell
Set-Location "C:\Users\trank\client_kudos\frontend"

npm test
```

Current frontend test coverage:

```text
Test files: 1 passed
Tests: 12 passed
```

## Build Contracts

```powershell
Set-Location "C:\Users\trank\client_kudos"

cargo build --workspace --locked --release --target wasm32v1-none
```

Generated WASM files:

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

## Repeatable Testnet Deployment

```powershell
Set-Location "C:\Users\trank\client_kudos"

& ".\scripts\deploy-and-save.ps1"
```

The deployment script:

1. Checks Testnet health.
2. Loads or creates the deployment identity.
3. Funds the Testnet identity.
4. Builds both contracts.
5. Deploys both WASM files.
6. Initializes the cross-contract relationship.
7. Verifies both configurations.
8. Saves both Contract IDs.
9. Updates the frontend contract configuration.
10. Runs frontend verification.

## Level 3 Verification

```powershell
Set-Location "C:\Users\trank\client_kudos"

& ".\scripts\verify-level3.ps1"
```

The verifier checks:

- Repository identity and commit ownership.
- Required Soroban structure.
- Both deployed Contract IDs.
- Wallet signing functions.
- Soroban RPC functions.
- Frontend and Rust function matching.
- Cross-contract communication.
- Contract tests and WASM builds.
- Frontend type-check, tests, build, and audit.
- GitHub Actions workflow.

## CI/CD

GitHub Actions runs:

- Rust formatting check.
- Smart contract tests.
- WASM builds.
- Frontend dependency installation.
- TypeScript type-check.
- Frontend tests.
- Production build.
- Dependency security audit.
- Contract ID validation.
- Final quality gate.

Workflow:

https://github.com/toangnar/client_kudos/actions/workflows/ci.yml

## License

This repository is provided for educational and Stellar ecosystem development purposes.