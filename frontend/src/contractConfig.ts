import { Networks } from "@stellar/stellar-sdk";

export const NETWORK_NAME = "Stellar Testnet";
export const NETWORK_PASSPHRASE = Networks.TESTNET;

export const SOROBAN_RPC_URL =
  "https://soroban-testnet.stellar.org";

export const HORIZON_URL =
  "https://horizon-testnet.stellar.org";

export const DEPLOYED_CLIENT_KUDOS_CONTRACT_ID =
  "CD47FUKEERBR7ONHFRFBQTNLW3UOYCP7BNTBXKMPXV5QBLSITVOQ7XIS";

export const DEPLOYED_KUDOS_BADGE_CONTRACT_ID =
  "CD5QMM4YRYKDCVCGMKZZLJZTEULIZS4ABBSIJLV72U6PBDPHFXPZ5OEG";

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