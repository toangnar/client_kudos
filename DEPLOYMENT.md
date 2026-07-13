# Client Kudos Testnet Deployment

## Network

- Network: Stellar Testnet
- Deployment identity: `client-kudos-deployer`
- Deployment admin: `GD2BAY6FF6FBLRUG3VS2XFPEMZYLOFYBO3ROIVWHMPOVE5O7WZCVBU7Y`

## Deployed Contracts

### Client Kudos Registry

- Contract ID: `CD47FUKEERBR7ONHFRFBQTNLW3UOYCP7BNTBXKMPXV5QBLSITVOQ7XIS`
- Explorer: https://stellar.expert/explorer/testnet/contract/CD47FUKEERBR7ONHFRFBQTNLW3UOYCP7BNTBXKMPXV5QBLSITVOQ7XIS

### Kudos Badge

- Contract ID: `CD5QMM4YRYKDCVCGMKZZLJZTEULIZS4ABBSIJLV72U6PBDPHFXPZ5OEG`
- Explorer: https://stellar.expert/explorer/testnet/contract/CD5QMM4YRYKDCVCGMKZZLJZTEULIZS4ABBSIJLV72U6PBDPHFXPZ5OEG

## Initialization

The Kudos Badge contract is configured to accept cross-contract updates from:

`CD47FUKEERBR7ONHFRFBQTNLW3UOYCP7BNTBXKMPXV5QBLSITVOQ7XIS`

The Client Kudos Registry is configured to use:

`CD5QMM4YRYKDCVCGMKZZLJZTEULIZS4ABBSIJLV72U6PBDPHFXPZ5OEG`

## Deployment Workflow

1. Build both Soroban contracts.
2. Deploy the Client Kudos Registry.
3. Deploy the Kudos Badge contract.
4. Initialize the badge contract with the registry as its authorized caller.
5. Initialize the registry with the badge contract address.
6. Verify both contract configurations.
7. Update the frontend contract runtime configuration.

Generated on 2026-07-13 21:03:49.