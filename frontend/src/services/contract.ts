import {
  BASE_FEE,
  Contract,
  TransactionBuilder,
  nativeToScVal,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import {
  Api,
  Server,
} from "@stellar/stellar-sdk/rpc";
import {
  CLIENT_KUDOS_CONTRACT_ID,
  KUDOS_BADGE_CONTRACT_ID,
  NETWORK_PASSPHRASE,
  SOROBAN_RPC_URL,
  isValidContractId,
} from "../contractConfig";
import { signTestnetTransaction } from "./wallet";

export type ContractTransactionResult = {
  hash: string;
  result: unknown;
};

export type PublishKudosInput = {
  sourceAddress: string;
  freelancerAddress: string;
  rating: number;
  projectReference: string;
  feedback: string;
};

const rpcServer = new Server(SOROBAN_RPC_URL);

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

function requireContractId(
  contractId: string,
  contractName: string,
): void {
  if (!isValidContractId(contractId)) {
    throw new Error(
      `${contractName} is not deployed or configured yet.`,
    );
  }
}

async function buildInvocationTransaction(
  sourceAddress: string,
  contractId: string,
  functionName: string,
  args: xdr.ScVal[],
) {
  const sourceAccount = await rpcServer.getAccount(sourceAddress);
  const contract = new Contract(contractId);

  return new TransactionBuilder(sourceAccount, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      contract.call(
        functionName,
        ...args,
      ),
    )
    .setTimeout(60)
    .build();
}

async function invokeRead(
  sourceAddress: string,
  contractId: string,
  functionName: string,
  args: xdr.ScVal[] = [],
): Promise<unknown> {
  const transaction = await buildInvocationTransaction(
    sourceAddress,
    contractId,
    functionName,
    args,
  );

  const simulation =
    await rpcServer.simulateTransaction(transaction);

  if (Api.isSimulationError(simulation)) {
    throw new Error(
      `Contract simulation failed: ${simulation.error}`,
    );
  }

  if (!simulation.result) {
    return null;
  }

  return scValToNative(simulation.result.retval);
}

async function invokeWrite(
  sourceAddress: string,
  contractId: string,
  functionName: string,
  args: xdr.ScVal[] = [],
): Promise<ContractTransactionResult> {
  const transaction = await buildInvocationTransaction(
    sourceAddress,
    contractId,
    functionName,
    args,
  );

  const preparedTransaction =
    await rpcServer.prepareTransaction(transaction);

  const signedTransactionXdr =
    await signTestnetTransaction(
      preparedTransaction
        .toEnvelope()
        .toXDR("base64"),
    );

  const signedTransaction =
    TransactionBuilder.fromXDR(
      signedTransactionXdr,
      NETWORK_PASSPHRASE,
    );

  const submittedTransaction =
    await rpcServer.sendTransaction(signedTransaction);

  if (
    submittedTransaction.status !== "PENDING" &&
    submittedTransaction.status !== "DUPLICATE"
  ) {
    throw new Error(
      `RPC rejected the transaction with status ${submittedTransaction.status}.`,
    );
  }

  const finalStatus =
    await rpcServer.pollTransaction(
      submittedTransaction.hash,
      {
        attempts: 30,
        sleepStrategy: () => 1_000,
      },
    );

  if (
    finalStatus.status !==
    Api.GetTransactionStatus.SUCCESS
  ) {
    throw new Error(
      `Contract transaction ended with status ${finalStatus.status}.`,
    );
  }

  return {
    hash: submittedTransaction.hash,
    result: finalStatus.returnValue
      ? scValToNative(finalStatus.returnValue)
      : null,
  };
}

export async function checkRpcHealth(): Promise<boolean> {
  try {
    const response = await rpcServer.getHealth();
    return response.status === "healthy";
  } catch {
    return false;
  }
}

export async function publishKudos(
  input: PublishKudosInput,
): Promise<ContractTransactionResult> {
  requireContractId(
    CLIENT_KUDOS_CONTRACT_ID,
    "Client Kudos contract",
  );

  if (!input.sourceAddress.startsWith("G")) {
    throw new Error("The client wallet address is invalid.");
  }

  if (!input.freelancerAddress.startsWith("G")) {
    throw new Error("The freelancer address is invalid.");
  }

  if (
    !Number.isInteger(input.rating) ||
    input.rating < 1 ||
    input.rating > 5
  ) {
    throw new Error("Rating must be between 1 and 5.");
  }

  if (!input.projectReference.trim()) {
    throw new Error("Project reference is required.");
  }

  if (!input.feedback.trim()) {
    throw new Error("Feedback is required.");
  }

  return invokeWrite(
    input.sourceAddress,
    CLIENT_KUDOS_CONTRACT_ID,
    "publish_kudos",
    [
      nativeToScVal(input.sourceAddress, {
        type: "address",
      }),
      nativeToScVal(input.freelancerAddress, {
        type: "address",
      }),
      nativeToScVal(input.rating, {
        type: "u32",
      }),
      nativeToScVal(input.projectReference.trim(), {
        type: "string",
      }),
      nativeToScVal(input.feedback.trim(), {
        type: "string",
      }),
    ],
  );
}

export async function verifyKudos(
  sourceAddress: string,
  kudosId: bigint,
): Promise<ContractTransactionResult> {
  requireContractId(
    CLIENT_KUDOS_CONTRACT_ID,
    "Client Kudos contract",
  );

  return invokeWrite(
    sourceAddress,
    CLIENT_KUDOS_CONTRACT_ID,
    "verify_kudos",
    [
      nativeToScVal(kudosId, {
        type: "u64",
      }),
    ],
  );
}

export async function getKudos(
  sourceAddress: string,
  kudosId: bigint,
): Promise<unknown> {
  requireContractId(
    CLIENT_KUDOS_CONTRACT_ID,
    "Client Kudos contract",
  );

  return invokeRead(
    sourceAddress,
    CLIENT_KUDOS_CONTRACT_ID,
    "get_kudos",
    [
      nativeToScVal(kudosId, {
        type: "u64",
      }),
    ],
  );
}

export async function getFreelancerKudos(
  sourceAddress: string,
  freelancerAddress: string,
): Promise<unknown> {
  requireContractId(
    CLIENT_KUDOS_CONTRACT_ID,
    "Client Kudos contract",
  );

  return invokeRead(
    sourceAddress,
    CLIENT_KUDOS_CONTRACT_ID,
    "get_freelancer_kudos",
    [
      nativeToScVal(freelancerAddress, {
        type: "address",
      }),
    ],
  );
}

export async function getClientKudos(
  sourceAddress: string,
  clientAddress: string,
): Promise<unknown> {
  requireContractId(
    CLIENT_KUDOS_CONTRACT_ID,
    "Client Kudos contract",
  );

  return invokeRead(
    sourceAddress,
    CLIENT_KUDOS_CONTRACT_ID,
    "get_client_kudos",
    [
      nativeToScVal(clientAddress, {
        type: "address",
      }),
    ],
  );
}

export async function getFreelancerStats(
  sourceAddress: string,
  freelancerAddress: string,
): Promise<unknown> {
  requireContractId(
    CLIENT_KUDOS_CONTRACT_ID,
    "Client Kudos contract",
  );

  return invokeRead(
    sourceAddress,
    CLIENT_KUDOS_CONTRACT_ID,
    "get_freelancer_stats",
    [
      nativeToScVal(freelancerAddress, {
        type: "address",
      }),
    ],
  );
}

export async function getTotalKudos(
  sourceAddress: string,
): Promise<unknown> {
  requireContractId(
    CLIENT_KUDOS_CONTRACT_ID,
    "Client Kudos contract",
  );

  return invokeRead(
    sourceAddress,
    CLIENT_KUDOS_CONTRACT_ID,
    "get_total_kudos",
  );
}

export async function getBadgeProfile(
  sourceAddress: string,
  freelancerAddress: string,
): Promise<unknown> {
  requireContractId(
    KUDOS_BADGE_CONTRACT_ID,
    "Kudos Badge contract",
  );

  return invokeRead(
    sourceAddress,
    KUDOS_BADGE_CONTRACT_ID,
    "get_profile",
    [
      nativeToScVal(freelancerAddress, {
        type: "address",
      }),
    ],
  );
}

export async function getBadgeLevel(
  sourceAddress: string,
  freelancerAddress: string,
): Promise<unknown> {
  requireContractId(
    KUDOS_BADGE_CONTRACT_ID,
    "Kudos Badge contract",
  );

  return invokeRead(
    sourceAddress,
    KUDOS_BADGE_CONTRACT_ID,
    "get_level",
    [
      nativeToScVal(freelancerAddress, {
        type: "address",
      }),
    ],
  );
}

export function describeContractError(error: unknown): string {
  const message = getErrorMessage(error);

  if (message.includes("Error(Contract, #4)")) {
    return "Rating must be between 1 and 5.";
  }

  if (message.includes("Error(Contract, #5)")) {
    return "The client and freelancer must be different accounts.";
  }

  if (message.includes("Error(Contract, #6)")) {
    return "Project reference is required.";
  }

  if (message.includes("Error(Contract, #8)")) {
    return "Feedback is required.";
  }

  if (message.includes("Error(Contract, #11)")) {
    return "The requested kudos record was not found.";
  }

  if (message.includes("Error(Contract, #12)")) {
    return "This kudos record has already been verified.";
  }

  return message;
}