# Client Kudos

[![Client Kudos CI](https://github.com/toangnar/client_kudos/actions/workflows/ci.yml/badge.svg)](https://github.com/toangnar/client_kudos/actions/workflows/ci.yml)

Client Kudos is a cross-contract freelancer reputation application built with Soroban smart contracts on Stellar Testnet.

Clients publish permanent work references for freelancers. The main registry stores each kudos record and automatically updates a separate badge contract through a real Soroban cross-contract call.

## User Flow

1. Connect Freighter on Stellar Testnet.
2. Enter the freelancer wallet address.
3. Select a rating from 1 to 5.
4. Enter a project reference and public feedback.
5. Approve the prepared Soroban transaction in Freighter.
6. Store the kudos record in the Client Kudos Registry.
7. Update the freelancer reputation in the Kudos Badge contract.
8. Display transaction status and contract data in the frontend.

## Level 3 Features

- Two Soroban smart contracts.
- Real cross-contract communication.
- Persistent contract storage.
- Custom structs, enums, errors, and validation.
- Contract authorization.
- Contract events.
- Freighter wallet connection.
- Real Freighter transaction signing.
- Soroban RPC transaction preparation and submission.
- Responsive frontend dashboard.
- Loading, success, failure, and empty states.
- Contract and frontend tests.
- GitHub Actions CI/CD.
- Repeatable Testnet deployment workflow.
- More than 10 meaningful Git commits.

## Architecture

Freighter Wallet

→ Frontend Soroban Service

→ Client Kudos Registry

→ Cross-contract call to Kudos Badge

→ Persistent freelancer reputation profile

The Client Kudos Registry stores work references and freelancer statistics.

The Kudos Badge contract calculates and stores the freelancer reputation level.

## Deployed Contracts

### Client Kudos Registry

Contract ID:

`CD47FUKEERBR7ONHFRFBQTNLW3UOYCP7BNTBXKMPXV5QBLSITVOQ7XIS`

Explorer:

https://stellar.expert/explorer/testnet/contract/CD47FUKEERBR7ONHFRFBQTNLW3UOYCP7BNTBXKMPXV5QBLSITVOQ7XIS

### Kudos Badge

Contract ID:

`CD5QMM4YRYKDCVCGMKZZLJZTEULIZS4ABBSIJLV72U6PBDPHFXPZ5OEG`

Explorer:

https://stellar.expert/explorer/testnet/contract/CD5QMM4YRYKDCVCGMKZZLJZTEULIZS4ABBSIJLV72U6PBDPHFXPZ5OEG

### Network

- Network: Stellar Testnet
- Deployment admin: `GD2BAY6FF6FBLRUG3VS2XFPEMZYLOFYBO3ROIVWHMPOVE5O7WZCVBU7Y`

Additional deployment information is available in `DEPLOYMENT.md`.

## Client Kudos Registry Functions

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

## Kudos Badge Functions

- `initialize`
- `record_kudos`
- `get_profile`
- `get_level`
- `get_authorized_caller`
- `get_admin`

## Cross-Contract Communication

When `publish_kudos` succeeds, the Client Kudos Registry:

1. Requires authorization from the client wallet.
2. Validates the freelancer, rating, project reference, and feedback.
3. Calls `record_kudos` on the Kudos Badge contract.
4. Stores the kudos record.
5. Updates freelancer statistics.
6. Emits a `KudosPublished` event.

The badge contract only accepts reputation updates from the deployed Client Kudos Registry.

## Contract Validation

The contracts reject:

- Ratings outside 1 to 5.
- A client reviewing their own wallet.
- Empty project references.
- Project references longer than 128 characters.
- Empty feedback.
- Feedback longer than 500 characters.
- Missing kudos records.
- Duplicate verification attempts.
- Unauthorized updates.
- Contract reinitialization.

## Badge Levels

| Badge | Requirement |
|---|---|
| New | Fewer than 2 kudos |
| Rising | At least 2 kudos |
| Trusted | At least 5 kudos and an average rating of 4.00 |
| Top Rated | At least 10 kudos and an average rating of 4.50 |

## Wallet Integration

The frontend uses `@stellar/freighter-api`.

The wallet service includes:

- `requestAccess`
- `setAllowed`
- `getAddress`
- `signTransaction`

Freighter signs the prepared Testnet transaction before submission.

## Soroban RPC Integration

The frontend service uses:

- `Contract`
- `TransactionBuilder`
- `prepareTransaction`
- `sendTransaction`
- `nativeToScVal`
- `scValToNative`

The service polls the submitted transaction until it reaches a final result.

Frontend method names match the Rust contract functions.

## Repository Structure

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

## Requirements

- Git
- Node.js 24
- npm
- Rust 1.96
- Stellar CLI 26
- Rust target `wasm32v1-none`
- Freighter configured for Stellar Testnet

## Install Frontend Dependencies

From `frontend`:

    npm ci

## Start Frontend

From `frontend`:

    npm run dev

## Run Contract Tests

From the repository root:

    cargo test --workspace --locked --no-fail-fast

Current test result:

- Client Kudos: 8 tests
- Kudos Badge: 5 tests
- Total: 13 tests

## Run Frontend Tests

From `frontend`:

    npm test

Current test result:

- Test files: 1 passed
- Tests: 12 passed

## Build Contracts

From the repository root:

    cargo build --workspace --locked --release --target wasm32v1-none

## Build Frontend

From `frontend`:

    npm run type-check
    npm test
    npm run build
    npm audit

## Testnet Deployment

From the repository root:

    .\scripts\deploy-and-save.ps1

The deployment workflow builds, deploys, initializes, verifies, and saves both Testnet Contract IDs.

## Level 3 Verification

From the repository root:

    .\scripts\verify-level3.ps1

The verifier checks:

- Repository ownership.
- Required project structure.
- Deployed Contract IDs.
- Freighter wallet integration.
- Soroban RPC integration.
- Cross-contract communication.
- Contract tests and WASM builds.
- Frontend tests and production build.
- Dependency security audit.
- GitHub Actions workflow.

## CI/CD

GitHub Actions runs:

- Rust formatting checks.
- Smart contract tests.
- Contract WASM builds.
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