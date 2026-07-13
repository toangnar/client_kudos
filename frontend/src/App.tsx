import { useMemo, useState } from "react";
import * as StellarSdk from "@stellar/stellar-sdk";
import {
  getAddress,
  isConnected,
  requestAccess,
  setAllowed,
  signTransaction,
} from "@stellar/freighter-api";

type TxStatus = "idle" | "pending" | "success" | "failed";

type FreighterConnectionResponse =
  | boolean
  | {
      isConnected?: boolean;
      error?: string;
    };

type FreighterAddressResponse =
  | string
  | {
      address?: string;
      error?: string;
    };

type FreighterSignResponse =
  | string
  | {
      signedTxXdr?: string;
      signerAddress?: string;
      error?: string;
    };

type KudosPackage = {
  code: string;
  name: string;
  rating: number;
  projectType: string;
  publishingFee: number;
  commentHash: string;
  description: string;
};

const HORIZON_URL = "https://horizon-testnet.stellar.org";
const EXPLORER_TX_URL = "https://stellar.expert/explorer/testnet/tx/";

const server = new StellarSdk.Horizon.Server(HORIZON_URL);

const kudosPackages: KudosPackage[] = [
  {
    code: "DLVR",
    name: "5-star Delivery Kudos",
    rating: 5,
    projectType: "Website delivery",
    publishingFee: 1,
    commentHash: "0x7b5c...delivery",
    description:
      "A public kudos record for freelancers who delivered a project on time, met the client brief, and earned a strong client rating.",
  },
  {
    code: "TECH",
    name: "Technical Excellence Kudos",
    rating: 5,
    projectType: "Engineering work",
    publishingFee: 1.5,
    commentHash: "0x92fa...technical",
    description:
      "A kudos record for high-quality technical work, clean implementation, and strong engineering communication.",
  },
  {
    code: "LONG",
    name: "Long-term Collaboration Kudos",
    rating: 4,
    projectType: "Retainer project",
    publishingFee: 2,
    commentHash: "0x4dc1...collab",
    description:
      "A reputation record for freelancers who built trust through consistent long-term collaboration with a client.",
  },
];

function shortAddress(address: string) {
  if (!address) return "";
  return `${address.slice(0, 6)}...${address.slice(-6)}`;
}

function readConnectionStatus(result: FreighterConnectionResponse) {
  if (typeof result === "boolean") return result;
  return Boolean(result.isConnected);
}

function readAddress(result: FreighterAddressResponse) {
  if (typeof result === "string") return result;
  return result.address ?? "";
}

function readSignedXdr(result: FreighterSignResponse) {
  if (typeof result === "string") return result;
  return result.signedTxXdr ?? "";
}

function App() {
  const [publicKey, setPublicKey] = useState("");
  const [balance, setBalance] = useState("0.00");
  const [selectedKudos, setSelectedKudos] = useState(kudosPackages[0].code);
  const [freelancerAddress, setFreelancerAddress] = useState("");
  const [amount, setAmount] = useState(kudosPackages[0].publishingFee.toString());
  const [memo, setMemo] = useState("client_kudos");
  const [txStatus, setTxStatus] = useState<TxStatus>("idle");
  const [txHash, setTxHash] = useState("");
  const [message, setMessage] = useState(
    "Connect your Freighter wallet to publish client kudos on Stellar Testnet."
  );
  const [activity, setActivity] = useState<string[]>([
    "client_kudos loaded on Stellar Testnet.",
  ]);

  const activeKudos = useMemo(() => {
    return (
      kudosPackages.find((kudos) => kudos.code === selectedKudos) ??
      kudosPackages[0]
    );
  }, [selectedKudos]);

  const txLink = txHash ? `${EXPLORER_TX_URL}${txHash}` : "";

  function addActivity(item: string) {
    setActivity((current) => [item, ...current].slice(0, 7));
  }

  function selectKudos(kudos: KudosPackage) {
    setSelectedKudos(kudos.code);
    setAmount(kudos.publishingFee.toString());
    setMemo(`kudos_${kudos.code}`.slice(0, 28));
    addActivity(`Selected kudos package: ${kudos.code}.`);
  }

  async function getWalletAddressWithFallback() {
    console.log("Connect button clicked.");

    try {
      const requestResult = (await requestAccess()) as FreighterAddressResponse;
      const requestedAddress = readAddress(requestResult);

      if (requestedAddress) {
        console.log("Address from requestAccess:", requestedAddress);
        return requestedAddress;
      }
    } catch (error) {
      console.warn("requestAccess failed, trying setAllowed + getAddress.", error);
    }

    await setAllowed();

    const addressResult = (await getAddress()) as FreighterAddressResponse;
    const walletAddress = readAddress(addressResult);

    if (walletAddress) {
      console.log("Address from getAddress:", walletAddress);
      return walletAddress;
    }

    return "";
  }

  async function connectWallet() {
    try {
      setTxHash("");
      setTxStatus("idle");
      setMessage("Opening Freighter connection request...");
      addActivity("Connect button clicked. Waiting for Freighter.");

      try {
        const connectedResult = (await isConnected()) as FreighterConnectionResponse;
        const hasFreighter = readConnectionStatus(connectedResult);

        if (!hasFreighter) {
          addActivity("Freighter extension may not be detected yet.");
        }
      } catch {
        addActivity("Freighter connection check skipped.");
      }

      const walletAddress = await getWalletAddressWithFallback();

      if (!walletAddress) {
        setTxStatus("failed");
        setMessage(
          "Could not read wallet address. Unlock Freighter, switch to Testnet, then click Connect again."
        );
        addActivity("Wallet connection failed: address unavailable.");
        return;
      }

      setPublicKey(walletAddress);
      setMessage("Wallet connected successfully.");
      addActivity(`Connected client wallet ${shortAddress(walletAddress)}.`);
      await fetchBalance(walletAddress);
    } catch (error) {
      console.error("Wallet connection failed:", error);
      setTxStatus("failed");
      setMessage(
        "Wallet connection failed or was rejected. Unlock Freighter, allow this local app, switch to Testnet, then try again."
      );
      addActivity("Wallet connection failed or was rejected.");
    }
  }

  function disconnectWallet() {
    setPublicKey("");
    setBalance("0.00");
    setTxStatus("idle");
    setTxHash("");
    setMessage("Wallet disconnected from the app UI.");
    addActivity("Wallet disconnected from the app UI.");
  }

  async function fetchBalance(address = publicKey) {
    try {
      if (!address) {
        setMessage("Connect wallet first before refreshing balance.");
        return;
      }

      const account = await server.loadAccount(address);
      const nativeBalance = account.balances.find(
        (item) => item.asset_type === "native"
      );

      const readableBalance = nativeBalance
        ? Number(nativeBalance.balance).toFixed(2)
        : "0.00";

      setBalance(readableBalance);
      setMessage("Balance refreshed from Stellar Testnet.");
      addActivity(`Balance refreshed: ${readableBalance} XLM.`);
    } catch (error) {
      console.error(error);
      setTxStatus("failed");
      setMessage(
        "Could not fetch balance. Make sure your Freighter account is funded on Stellar Testnet."
      );
      addActivity("Balance fetch failed.");
    }
  }

  async function publishKudos() {
    try {
      setTxHash("");
      setTxStatus("pending");
      setMessage("Preparing client kudos transaction...");

      if (!publicKey) {
        setTxStatus("failed");
        setMessage("Please connect your Freighter wallet first.");
        addActivity("Kudos publishing failed: wallet not connected.");
        return;
      }

      if (!freelancerAddress || !freelancerAddress.startsWith("G")) {
        setTxStatus("failed");
        setMessage(
          "Please enter a valid Stellar Testnet freelancer address starting with G."
        );
        addActivity("Kudos publishing failed: invalid freelancer address.");
        return;
      }

      const numericAmount = Number(amount);

      if (!numericAmount || numericAmount <= 0) {
        setTxStatus("failed");
        setMessage("Please enter a valid XLM amount greater than 0.");
        addActivity("Kudos publishing failed: invalid amount.");
        return;
      }

      if (numericAmount > Number(balance)) {
        setTxStatus("failed");
        setMessage("Insufficient XLM balance for this kudos publishing fee.");
        addActivity("Kudos publishing failed: insufficient balance.");
        return;
      }

      setMessage("Loading client account from Stellar Testnet...");
      const sourceAccount = await server.loadAccount(publicKey);

      const safeMemo = memo.trim()
        ? memo.trim().replace(/\s+/g, "_").slice(0, 28)
        : "client_kudos";

      const transaction = new StellarSdk.TransactionBuilder(sourceAccount, {
        fee: StellarSdk.BASE_FEE,
        networkPassphrase: StellarSdk.Networks.TESTNET,
      })
        .addOperation(
          StellarSdk.Operation.payment({
            destination: freelancerAddress,
            asset: StellarSdk.Asset.native(),
            amount: numericAmount.toString(),
          })
        )
        .addMemo(StellarSdk.Memo.text(safeMemo))
        .setTimeout(180)
        .build();

      setMessage("Please approve the kudos transaction in Freighter...");

      const signedResult = (await signTransaction(transaction.toXDR(), {
        networkPassphrase: StellarSdk.Networks.TESTNET,
      })) as FreighterSignResponse;

      const signedXdr = readSignedXdr(signedResult);

      if (!signedXdr) {
        setTxStatus("failed");
        setMessage("Freighter did not return a signed transaction.");
        addActivity("Kudos publishing failed: missing signed transaction XDR.");
        return;
      }

      const signedTransaction = StellarSdk.TransactionBuilder.fromXDR(
        signedXdr,
        StellarSdk.Networks.TESTNET
      );

      setMessage("Submitting client kudos to Stellar Testnet...");
      addActivity("Client kudos transaction signed by Freighter.");

      const submittedTx = await server.submitTransaction(signedTransaction);

      setTxHash(submittedTx.hash);
      setTxStatus("success");
      setMessage(
        "Client kudos published successfully. Transaction hash is visible below."
      );
      addActivity(
        `Success: ${numericAmount} XLM sent for ${activeKudos.code} kudos.`
      );

      await fetchBalance(publicKey);
    } catch (error) {
      console.error(error);
      setTxStatus("failed");
      setMessage(
        "Transaction failed or was rejected. Check Freighter Testnet mode, balance, freelancer address, and amount."
      );
      addActivity("Client kudos publishing failed or was rejected.");
    }
  }

  return (
    <main className="app">
      <nav className="topbar">
        <div>
          <p className="eyebrow">Stellar Level 1 dApp</p>
          <h1>client_kudos</h1>
        </div>

        <div className="wallet-actions">
          {publicKey ? (
            <>
              <button className="ghost-button" onClick={() => fetchBalance()}>
                Refresh Balance
              </button>
              <button className="danger-button" onClick={disconnectWallet}>
                Disconnect
              </button>
            </>
          ) : (
            <button className="primary-button" onClick={connectWallet}>
              Connect Freighter
            </button>
          )}
        </div>
      </nav>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Portable freelance reputation on Stellar</p>
          <h2>Publish client kudos with a signed testnet payment.</h2>
          <p>
            This Level 1 version proves the core Stellar flow: Freighter wallet
            connection, XLM balance display, payment signing, transaction status,
            and a verifiable Stellar Expert transaction link.
          </p>
        </div>

        <div className="hero-card">
          <span>Network</span>
          <strong>Stellar Testnet</strong>
          <small>Public reputation record demo</small>
        </div>
      </section>

      <section className="stats-grid">
        <div className="stat-card">
          <span>Selected Kudos</span>
          <strong>{activeKudos.code}</strong>
        </div>
        <div className="stat-card">
          <span>Rating</span>
          <strong>{activeKudos.rating}/5 stars</strong>
        </div>
        <div className="stat-card">
          <span>Project Type</span>
          <strong>{activeKudos.projectType}</strong>
        </div>
        <div className="stat-card">
          <span>Publishing Fee</span>
          <strong>{activeKudos.publishingFee} XLM</strong>
        </div>
      </section>

      <section className="grid">
        <div className="panel wallet-panel">
          <div className="panel-header">
            <p className="eyebrow">Client Wallet</p>
            <h3>Connected Account</h3>
          </div>

          {publicKey ? (
            <>
              <div className="address-box">{publicKey}</div>
              <div className="metric-row">
                <div>
                  <span>XLM Balance</span>
                  <strong>{balance}</strong>
                </div>
                <div>
                  <span>Status</span>
                  <strong>Connected</strong>
                </div>
              </div>
            </>
          ) : (
            <div className="empty-state">
              Connect Freighter to show your client wallet address and XLM balance.
            </div>
          )}
        </div>

        <div className="panel kudos-panel">
          <div className="panel-header">
            <p className="eyebrow">Kudos Registry</p>
            <h3>Choose Kudos Type</h3>
          </div>

          <div className="kudos-list">
            {kudosPackages.map((kudos) => (
              <button
                key={kudos.code}
                className={
                  kudos.code === selectedKudos
                    ? "kudos-button active"
                    : "kudos-button"
                }
                onClick={() => selectKudos(kudos)}
              >
                <strong>
                  {kudos.code} · {kudos.name}
                </strong>
                <span>
                  {kudos.rating}/5 stars · {kudos.projectType}
                </span>
                <small>
                  Hash: {kudos.commentHash} · fee {kudos.publishingFee} XLM
                </small>
              </button>
            ))}
          </div>

          <div className="kudos-detail">
            <span>{activeKudos.description}</span>
          </div>
        </div>

        <div className="panel payment-panel">
          <div className="panel-header">
            <p className="eyebrow">Kudos Publishing</p>
            <h3>Send Testnet XLM</h3>
          </div>

          <label>
            Freelancer Address
            <input
              value={freelancerAddress}
              onChange={(event) => setFreelancerAddress(event.target.value)}
              placeholder="Paste funded Testnet freelancer G... address"
            />
          </label>

          <label>
            Publishing Fee in XLM
            <input
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="1"
              type="number"
              min="0"
              step="0.1"
            />
          </label>

          <label>
            Memo
            <input
              value={memo}
              onChange={(event) => setMemo(event.target.value)}
              maxLength={28}
              placeholder="client_kudos"
            />
          </label>

          <button
            className="primary-button full-width"
            onClick={publishKudos}
            disabled={txStatus === "pending"}
          >
            {txStatus === "pending" ? "Publishing..." : "Publish Client Kudos"}
          </button>

          <p className="hint">
            The freelancer account must already exist and be funded on Stellar Testnet.
          </p>
        </div>

        <div className="panel status-panel">
          <div className="panel-header">
            <p className="eyebrow">Transaction Monitor</p>
            <h3>Status</h3>
          </div>

          <div className={`status-card ${txStatus}`}>
            <span>{txStatus.toUpperCase()}</span>
            <p>{message}</p>
          </div>

          {txHash && (
            <div className="tx-box">
              <span>Transaction Hash</span>
              <code>{txHash}</code>
              <a href={txLink} target="_blank" rel="noreferrer">
                View on Stellar Expert
              </a>
            </div>
          )}

          <div className="activity-feed">
            <h4>Kudos Activity Feed</h4>
            {activity.map((item, index) => (
              <p key={`${item}-${index}`}>{item}</p>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

export default App;