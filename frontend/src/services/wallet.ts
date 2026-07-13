import {
  getAddress,
  isConnected,
  requestAccess,
  setAllowed,
  signTransaction,
} from "@stellar/freighter-api";
import { Networks } from "@stellar/stellar-sdk";

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

export async function checkFreighterInstalled(): Promise<boolean> {
  const result = await isConnected();

  if (result.error) {
    return false;
  }

  return result.isConnected;
}

export async function connectWallet(): Promise<string> {
  const installed = await checkFreighterInstalled();

  if (!installed) {
    throw new Error(
      "Freighter was not detected. Install or unlock Freighter and try again.",
    );
  }

  const accessResult = await requestAccess();

  if (!accessResult.error && accessResult.address) {
    return accessResult.address;
  }

  const allowedResult = await setAllowed();

  if (allowedResult.error || !allowedResult.isAllowed) {
    throw new Error(
      allowedResult.error ??
        "Wallet access was rejected in Freighter.",
    );
  }

  const addressResult = await getAddress();

  if (addressResult.error || !addressResult.address) {
    throw new Error(
      addressResult.error ??
        "Freighter did not return a wallet address.",
    );
  }

  return addressResult.address;
}

export async function getConnectedAddress(): Promise<string> {
  const result = await getAddress();

  if (result.error || !result.address) {
    throw new Error(
      result.error ??
        "No connected Freighter wallet address is available.",
    );
  }

  return result.address;
}

export async function signTestnetTransaction(
  transactionXdr: string,
): Promise<string> {
  try {
    const result = await signTransaction(transactionXdr, {
      networkPassphrase: Networks.TESTNET,
    });

    if (result.error) {
      throw new Error(result.error);
    }

    if (!result.signedTxXdr) {
      throw new Error(
        "Freighter did not return a signed transaction XDR.",
      );
    }

    return result.signedTxXdr;
  } catch (error) {
    throw new Error(
      `Freighter signing failed: ${getErrorMessage(error)}`,
    );
  }
}