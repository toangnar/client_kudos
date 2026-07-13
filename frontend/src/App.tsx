import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import "./App.css";
import heroImage from "./assets/hero.png";
import {
  CLIENT_KUDOS_CONTRACT_ID,
  CONTRACTS_CONFIGURED,
  CONTRACT_EXPLORER_URL,
  HORIZON_URL,
  KUDOS_BADGE_CONTRACT_ID,
  NETWORK_NAME,
  TRANSACTION_EXPLORER_URL,
} from "./contractConfig";
import {
  checkRpcHealth,
  describeContractError,
  getBadgeProfile,
  getFreelancerStats,
  getTotalKudos,
  publishKudos,
} from "./services/contract";
import {
  connectWallet,
  getConnectedAddress,
} from "./services/wallet";

type TransactionState =
  | "idle"
  | "pending"
  | "success"
  | "failed";

type ActivityStatus =
  | "pending"
  | "success"
  | "failed";

type ActivityItem = {
  id: string;
  title: string;
  detail: string;
  time: string;
  status: ActivityStatus;
  hash?: string;
};

type FreelancerStatsView = {
  totalKudos: number;
  averageRating: string;
  verifiedKudos: number;
};

type BadgeProfileView = {
  level: string;
  totalKudos: number;
  averageRating: string;
};

type HorizonBalance = {
  asset_type?: string;
  balance?: string;
};

type HorizonAccountResponse = {
  balances?: HorizonBalance[];
};

function shortenAddress(
  value: string,
  startLength = 7,
  endLength = 5,
): string {
  if (!value) {
    return "Not connected";
  }

  if (value.length <= startLength + endLength + 3) {
    return value;
  }

  return `${value.slice(0, startLength)}...${value.slice(-endLength)}`;
}

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function toNumber(
  value: unknown,
  fallback = 0,
): number {
  if (typeof value === "number") {
    return Number.isFinite(value)
      ? value
      : fallback;
  }

  if (typeof value === "bigint") {
    return Number(value);
  }

  if (
    typeof value === "string" &&
    value.trim() !== ""
  ) {
    const parsed = Number(value);
    return Number.isFinite(parsed)
      ? parsed
      : fallback;
  }

  return fallback;
}

function toReadableText(
  value: unknown,
  fallback: string,
): string {
  if (
    typeof value === "string" &&
    value.trim() !== ""
  ) {
    return value;
  }

  if (
    typeof value === "number" ||
    typeof value === "bigint"
  ) {
    return String(value);
  }

  if (isRecord(value)) {
    const entries = Object.keys(value);

    if (entries.length === 1) {
      return entries[0];
    }
  }

  return fallback;
}

function parseFreelancerStats(
  value: unknown,
): FreelancerStatsView {
  if (!isRecord(value)) {
    return {
      totalKudos: 0,
      averageRating: "0.00",
      verifiedKudos: 0,
    };
  }

  const averageRatingX100 = toNumber(
    value.average_rating_x100,
  );

  return {
    totalKudos: toNumber(value.total_kudos),
    averageRating: (
      averageRatingX100 / 100
    ).toFixed(2),
    verifiedKudos: toNumber(
      value.verified_kudos,
    ),
  };
}

function parseBadgeProfile(
  value: unknown,
): BadgeProfileView {
  if (!isRecord(value)) {
    return {
      level: "New",
      totalKudos: 0,
      averageRating: "0.00",
    };
  }

  const averageRatingX100 = toNumber(
    value.average_rating_x100,
  );

  return {
    level: toReadableText(
      value.level,
      "New",
    ),
    totalKudos: toNumber(value.total_kudos),
    averageRating: (
      averageRatingX100 / 100
    ).toFixed(2),
  };
}

function createActivityId(): string {
  return `${Date.now()}-${Math.random()
    .toString(16)
    .slice(2)}`;
}

function getCurrentTime(): string {
  return new Intl.DateTimeFormat("en", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

async function fetchXlmBalance(
  address: string,
): Promise<string> {
  const response = await fetch(
    `${HORIZON_URL}/accounts/${address}`,
  );

  if (!response.ok) {
    throw new Error(
      "Unable to load the wallet balance from Horizon.",
    );
  }

  const account =
    (await response.json()) as HorizonAccountResponse;

  const nativeBalance = account.balances?.find(
    (balance) =>
      balance.asset_type === "native",
  );

  if (!nativeBalance?.balance) {
    return "0.00";
  }

  return Number(
    nativeBalance.balance,
  ).toFixed(2);
}

export default function App() {
  const [walletAddress, setWalletAddress] =
    useState("");

  const [walletBalance, setWalletBalance] =
    useState("0.00");

  const [walletBusy, setWalletBusy] =
    useState(false);

  const [rpcHealthy, setRpcHealthy] =
    useState<boolean | null>(null);

  const [totalKudos, setTotalKudos] =
    useState(0);

  const [freelancerAddress, setFreelancerAddress] =
    useState("");

  const [rating, setRating] =
    useState(5);

  const [projectReference, setProjectReference] =
    useState("");

  const [feedback, setFeedback] =
    useState("");

  const [lookupAddress, setLookupAddress] =
    useState("");

  const [freelancerStats, setFreelancerStats] =
    useState<FreelancerStatsView | null>(null);

  const [badgeProfile, setBadgeProfile] =
    useState<BadgeProfileView | null>(null);

  const [lookupBusy, setLookupBusy] =
    useState(false);

  const [transactionState, setTransactionState] =
    useState<TransactionState>("idle");

  const [transactionHash, setTransactionHash] =
    useState("");

  const [transactionMessage, setTransactionMessage] =
    useState(
      "Connect Freighter and publish a kudos record to begin.",
    );

  const [errorMessage, setErrorMessage] =
    useState("");

  const [activities, setActivities] =
    useState<ActivityItem[]>([]);

  const walletLabel = useMemo(
    () => shortenAddress(walletAddress),
    [walletAddress],
  );

  const refreshBalance = useCallback(
    async (address: string) => {
      try {
        const balance =
          await fetchXlmBalance(address);

        setWalletBalance(balance);
      } catch {
        setWalletBalance("Unavailable");
      }
    },
    [],
  );

  const refreshTotalKudos = useCallback(
    async (address: string) => {
      if (!CONTRACTS_CONFIGURED) {
        setTotalKudos(0);
        return;
      }

      try {
        const total =
          await getTotalKudos(address);

        setTotalKudos(toNumber(total));
      } catch {
        setTotalKudos(0);
      }
    },
    [],
  );

  const refreshRuntime = useCallback(
    async () => {
      const healthy =
        await checkRpcHealth();

      setRpcHealthy(healthy);
    },
    [],
  );

  useEffect(() => {
    void refreshRuntime();

    void getConnectedAddress()
      .then((address) => {
        setWalletAddress(address);
        setLookupAddress(address);

        void refreshBalance(address);
        void refreshTotalKudos(address);
      })
      .catch(() => {
        // A disconnected wallet is a normal initial state.
      });
  }, [
    refreshBalance,
    refreshRuntime,
    refreshTotalKudos,
  ]);

  function addActivity(
    item: Omit<ActivityItem, "id" | "time">,
  ): void {
    setActivities((current) => [
      {
        ...item,
        id: createActivityId(),
        time: getCurrentTime(),
      },
      ...current,
    ].slice(0, 6));
  }

  async function handleConnectWallet(): Promise<void> {
    setWalletBusy(true);
    setErrorMessage("");

    try {
      const address = await connectWallet();

      setWalletAddress(address);
      setLookupAddress(address);

      await Promise.all([
        refreshBalance(address),
        refreshTotalKudos(address),
        refreshRuntime(),
      ]);

      addActivity({
        title: "Wallet connected",
        detail: shortenAddress(address),
        status: "success",
      });
    } catch (error) {
      const message =
        describeContractError(error);

      setErrorMessage(message);

      addActivity({
        title: "Wallet connection failed",
        detail: message,
        status: "failed",
      });
    } finally {
      setWalletBusy(false);
    }
  }

  function handleDisconnectWallet(): void {
    setWalletAddress("");
    setWalletBalance("0.00");
    setFreelancerStats(null);
    setBadgeProfile(null);
    setTransactionState("idle");
    setTransactionHash("");
    setTransactionMessage(
      "Connect Freighter and publish a kudos record to begin.",
    );
    setErrorMessage("");

    addActivity({
      title: "Wallet disconnected",
      detail: "Local session cleared.",
      status: "success",
    });
  }

  async function handlePublishKudos(
    event: React.FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();

    if (!walletAddress) {
      setErrorMessage(
        "Connect Freighter before publishing kudos.",
      );
      return;
    }

    if (!CONTRACTS_CONFIGURED) {
      setErrorMessage(
        "The Testnet contract IDs have not been configured yet.",
      );
      return;
    }

    setTransactionState("pending");
    setTransactionHash("");
    setTransactionMessage(
      "Preparing the Soroban transaction and waiting for Freighter approval.",
    );
    setErrorMessage("");

    addActivity({
      title: "Publishing kudos",
      detail: `Rating ${rating}/5 for ${shortenAddress(
        freelancerAddress,
      )}`,
      status: "pending",
    });

    try {
      const result = await publishKudos({
        sourceAddress: walletAddress,
        freelancerAddress:
          freelancerAddress.trim(),
        rating,
        projectReference:
          projectReference.trim(),
        feedback: feedback.trim(),
      });

      setTransactionState("success");
      setTransactionHash(result.hash);
      setTransactionMessage(
        "Kudos was stored on Stellar Testnet and the reputation badge was updated.",
      );

      addActivity({
        title: "Kudos published",
        detail: `${projectReference.trim()} · ${rating}/5`,
        status: "success",
        hash: result.hash,
      });

      setProjectReference("");
      setFeedback("");

      await Promise.all([
        refreshBalance(walletAddress),
        refreshTotalKudos(walletAddress),
      ]);
    } catch (error) {
      const message =
        describeContractError(error);

      setTransactionState("failed");
      setTransactionMessage(
        "The contract transaction was not completed.",
      );
      setErrorMessage(message);

      addActivity({
        title: "Kudos transaction failed",
        detail: message,
        status: "failed",
      });
    }
  }

  async function handleLookup(): Promise<void> {
    if (!walletAddress) {
      setErrorMessage(
        "Connect Freighter before reading contract data.",
      );
      return;
    }

    const address =
      lookupAddress.trim() ||
      freelancerAddress.trim();

    if (!address.startsWith("G")) {
      setErrorMessage(
        "Enter a valid Stellar public address beginning with G.",
      );
      return;
    }

    if (!CONTRACTS_CONFIGURED) {
      setErrorMessage(
        "The Testnet contract IDs have not been configured yet.",
      );
      return;
    }

    setLookupBusy(true);
    setErrorMessage("");

    try {
      const [
        rawStats,
        rawBadgeProfile,
      ] = await Promise.all([
        getFreelancerStats(
          walletAddress,
          address,
        ),
        getBadgeProfile(
          walletAddress,
          address,
        ),
      ]);

      setFreelancerStats(
        parseFreelancerStats(rawStats),
      );

      setBadgeProfile(
        parseBadgeProfile(rawBadgeProfile),
      );

      addActivity({
        title: "Reputation loaded",
        detail: shortenAddress(address),
        status: "success",
      });
    } catch (error) {
      const message =
        describeContractError(error);

      setErrorMessage(message);

      addActivity({
        title: "Reputation lookup failed",
        detail: message,
        status: "failed",
      });
    } finally {
      setLookupBusy(false);
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top">
          <span className="brand-mark">
            CK
          </span>

          <span>
            <strong>Client Kudos</strong>
            <small>Stellar reputation protocol</small>
          </span>
        </a>

        <nav className="topbar-nav">
          <a href="#publish">
            Publish
          </a>

          <a href="#reputation">
            Reputation
          </a>

          <a href="#runtime">
            Runtime
          </a>
        </nav>

        <div className="wallet-actions">
          {walletAddress ? (
            <>
              <div className="wallet-pill">
                <span className="status-dot online" />

                <span>
                  <strong>{walletLabel}</strong>
                  <small>
                    {walletBalance} XLM
                  </small>
                </span>
              </div>

              <button
                className="button button-ghost"
                type="button"
                onClick={handleDisconnectWallet}
              >
                Disconnect
              </button>
            </>
          ) : (
            <button
              className="button button-primary"
              type="button"
              disabled={walletBusy}
              onClick={() => {
                void handleConnectWallet();
              }}
            >
              {walletBusy
                ? "Connecting..."
                : "Connect Freighter"}
            </button>
          )}
        </div>
      </header>

      <main id="top">
        <section className="hero-section">
          <div className="hero-copy">
            <span className="eyebrow">
              Built on Stellar Testnet
            </span>

            <h1>
              Portable work reputation,
              <span> proven on-chain.</span>
            </h1>

            <p>
              Clients publish verifiable kudos for
              freelancers. Every record updates an
              independent reputation badge through a
              real Soroban cross-contract call.
            </p>

            <div className="hero-actions">
              <a
                className="button button-primary button-large"
                href="#publish"
              >
                Publish kudos
              </a>

              <a
                className="button button-secondary button-large"
                href="#reputation"
              >
                Check reputation
              </a>
            </div>

            <div className="hero-proof">
              <span>
                <strong>2</strong>
                Soroban contracts
              </span>

              <span>
                <strong>13</strong>
                contract tests
              </span>

              <span>
                <strong>Live</strong>
                wallet signing
              </span>
            </div>
          </div>

          <div className="hero-visual">
            <img
              src={heroImage}
              alt="Client Kudos reputation dashboard"
            />

            <div className="floating-card floating-rating">
              <small>Average rating</small>
              <strong>
                4.9
                <span>/5</span>
              </strong>
              <div className="stars">
                ★★★★★
              </div>
            </div>

            <div className="floating-card floating-badge">
              <span className="badge-icon">
                ✦
              </span>

              <span>
                <small>Reputation badge</small>
                <strong>Top Rated</strong>
              </span>
            </div>
          </div>
        </section>

        <section className="metrics-grid">
          <article className="metric-card">
            <span className="metric-icon">
              ✦
            </span>

            <div>
              <small>Total kudos</small>
              <strong>{totalKudos}</strong>
              <p>Stored by the registry contract</p>
            </div>
          </article>

          <article className="metric-card">
            <span className="metric-icon">
              ◎
            </span>

            <div>
              <small>Network</small>
              <strong>{NETWORK_NAME}</strong>
              <p>Fast and low-cost settlement</p>
            </div>
          </article>

          <article className="metric-card">
            <span className="metric-icon">
              ⇄
            </span>

            <div>
              <small>Architecture</small>
              <strong>Cross-contract</strong>
              <p>Registry calls reputation badge</p>
            </div>
          </article>

          <article className="metric-card">
            <span
              className={`metric-icon ${
                rpcHealthy
                  ? "metric-success"
                  : ""
              }`}
            >
              ●
            </span>

            <div>
              <small>Soroban RPC</small>
              <strong>
                {rpcHealthy === null
                  ? "Checking"
                  : rpcHealthy
                    ? "Healthy"
                    : "Unavailable"}
              </strong>
              <p>Runtime connection status</p>
            </div>
          </article>
        </section>

        {errorMessage && (
          <section
            className="alert alert-error"
            role="alert"
          >
            <span>!</span>

            <div>
              <strong>Action required</strong>
              <p>{errorMessage}</p>
            </div>

            <button
              type="button"
              aria-label="Dismiss error"
              onClick={() => {
                setErrorMessage("");
              }}
            >
              ×
            </button>
          </section>
        )}

        <section
          id="publish"
          className="workspace-grid"
        >
          <article className="panel publish-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">
                  Contract action
                </span>

                <h2>Publish client kudos</h2>

                <p>
                  Submit a permanent work reference and
                  update the freelancer badge in one
                  transaction.
                </p>
              </div>

              <span className="step-chip">
                Write
              </span>
            </div>

            <form
              className="kudos-form"
              onSubmit={(event) => {
                void handlePublishKudos(event);
              }}
            >
              <label>
                Freelancer wallet
                <input
                  type="text"
                  value={freelancerAddress}
                  onChange={(event) => {
                    setFreelancerAddress(
                      event.target.value,
                    );
                  }}
                  placeholder="G..."
                  autoComplete="off"
                  required
                />
              </label>

              <div className="form-row">
                <label>
                  Rating
                  <select
                    value={rating}
                    onChange={(event) => {
                      setRating(
                        Number(event.target.value),
                      );
                    }}
                  >
                    <option value={5}>
                      5 — Excellent
                    </option>
                    <option value={4}>
                      4 — Very good
                    </option>
                    <option value={3}>
                      3 — Good
                    </option>
                    <option value={2}>
                      2 — Fair
                    </option>
                    <option value={1}>
                      1 — Needs improvement
                    </option>
                  </select>
                </label>

                <label>
                  Project reference
                  <input
                    type="text"
                    value={projectReference}
                    onChange={(event) => {
                      setProjectReference(
                        event.target.value,
                      );
                    }}
                    placeholder="stellar-dashboard-v1"
                    maxLength={128}
                    required
                  />
                </label>
              </div>

              <label>
                Public feedback
                <textarea
                  value={feedback}
                  onChange={(event) => {
                    setFeedback(
                      event.target.value,
                    );
                  }}
                  placeholder="Describe the quality of delivery, collaboration, and outcome."
                  maxLength={500}
                  rows={5}
                  required
                />

                <span className="field-counter">
                  {feedback.length}/500
                </span>
              </label>

              <div className="form-note">
                <span>i</span>

                <p>
                  Freighter will ask you to approve a
                  Soroban transaction on Stellar
                  Testnet.
                </p>
              </div>

              <button
                className="button button-primary button-full"
                type="submit"
                disabled={
                  transactionState === "pending" ||
                  !walletAddress ||
                  !CONTRACTS_CONFIGURED
                }
              >
                {transactionState === "pending"
                  ? "Waiting for transaction..."
                  : !walletAddress
                    ? "Connect wallet to continue"
                    : !CONTRACTS_CONFIGURED
                      ? "Awaiting Testnet deployment"
                      : "Publish kudos on Stellar"}
              </button>
            </form>
          </article>

          <aside className="side-stack">
            <article
              className={`panel transaction-panel transaction-${transactionState}`}
            >
              <div className="panel-heading compact">
                <div>
                  <span className="eyebrow">
                    Transaction monitor
                  </span>

                  <h2>
                    {transactionState === "idle" &&
                      "Ready"}

                    {transactionState === "pending" &&
                      "Processing"}

                    {transactionState === "success" &&
                      "Confirmed"}

                    {transactionState === "failed" &&
                      "Failed"}
                  </h2>
                </div>

                <span className="transaction-symbol">
                  {transactionState === "idle" && "○"}
                  {transactionState === "pending" && "↻"}
                  {transactionState === "success" && "✓"}
                  {transactionState === "failed" && "!"}
                </span>
              </div>

              <p>{transactionMessage}</p>

              <div className="transaction-progress">
                <span
                  className={
                    transactionState !== "idle"
                      ? "complete"
                      : ""
                  }
                />

                <span
                  className={
                    transactionState === "success"
                      ? "complete"
                      : ""
                  }
                />

                <span
                  className={
                    transactionState === "success"
                      ? "complete"
                      : ""
                  }
                />
              </div>

              {transactionHash && (
                <div className="transaction-hash">
                  <small>Transaction hash</small>

                  <code>
                    {shortenAddress(
                      transactionHash,
                      12,
                      10,
                    )}
                  </code>

                  <a
                    href={`${TRANSACTION_EXPLORER_URL}${transactionHash}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View on Stellar Expert ↗
                  </a>
                </div>
              )}
            </article>

            <article
              id="runtime"
              className="panel runtime-panel"
            >
              <div className="panel-heading compact">
                <div>
                  <span className="eyebrow">
                    Contract runtime
                  </span>

                  <h2>Testnet deployment</h2>
                </div>

                <span
                  className={`runtime-status ${
                    CONTRACTS_CONFIGURED
                      ? "online"
                      : "waiting"
                  }`}
                >
                  {CONTRACTS_CONFIGURED
                    ? "Configured"
                    : "Pending"}
                </span>
              </div>

              <div className="contract-list">
                <div className="contract-item">
                  <span>01</span>

                  <div>
                    <strong>
                      Client Kudos Registry
                    </strong>

                    <code>
                      {CLIENT_KUDOS_CONTRACT_ID
                        ? shortenAddress(
                            CLIENT_KUDOS_CONTRACT_ID,
                            10,
                            8,
                          )
                        : "Not deployed"}
                    </code>
                  </div>

                  {CLIENT_KUDOS_CONTRACT_ID && (
                    <a
                      href={`${CONTRACT_EXPLORER_URL}${CLIENT_KUDOS_CONTRACT_ID}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      ↗
                    </a>
                  )}
                </div>

                <div className="contract-item">
                  <span>02</span>

                  <div>
                    <strong>
                      Kudos Badge
                    </strong>

                    <code>
                      {KUDOS_BADGE_CONTRACT_ID
                        ? shortenAddress(
                            KUDOS_BADGE_CONTRACT_ID,
                            10,
                            8,
                          )
                        : "Not deployed"}
                    </code>
                  </div>

                  {KUDOS_BADGE_CONTRACT_ID && (
                    <a
                      href={`${CONTRACT_EXPLORER_URL}${KUDOS_BADGE_CONTRACT_ID}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      ↗
                    </a>
                  )}
                </div>
              </div>
            </article>
          </aside>
        </section>

        <section
          id="reputation"
          className="reputation-grid"
        >
          <article className="panel lookup-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">
                  Contract read
                </span>

                <h2>Freelancer reputation</h2>

                <p>
                  Read registry statistics and badge
                  data directly from both contracts.
                </p>
              </div>

              <span className="step-chip">
                Read
              </span>
            </div>

            <div className="lookup-control">
              <input
                type="text"
                value={lookupAddress}
                onChange={(event) => {
                  setLookupAddress(
                    event.target.value,
                  );
                }}
                placeholder="Enter freelancer G address"
              />

              <button
                className="button button-secondary"
                type="button"
                disabled={
                  lookupBusy ||
                  !walletAddress ||
                  !CONTRACTS_CONFIGURED
                }
                onClick={() => {
                  void handleLookup();
                }}
              >
                {lookupBusy
                  ? "Loading..."
                  : "Load profile"}
              </button>
            </div>

            <div className="profile-results">
              <div className="profile-card">
                <small>Badge level</small>

                <strong>
                  {badgeProfile?.level ?? "—"}
                </strong>

                <p>
                  Updated by the Kudos Badge contract
                </p>
              </div>

              <div className="profile-card">
                <small>Total kudos</small>

                <strong>
                  {freelancerStats?.totalKudos ??
                    badgeProfile?.totalKudos ??
                    "—"}
                </strong>

                <p>Published client references</p>
              </div>

              <div className="profile-card">
                <small>Average rating</small>

                <strong>
                  {freelancerStats?.averageRating ??
                    badgeProfile?.averageRating ??
                    "—"}
                </strong>

                <p>Calculated from contract storage</p>
              </div>

              <div className="profile-card">
                <small>Verified records</small>

                <strong>
                  {freelancerStats?.verifiedKudos ??
                    "—"}
                </strong>

                <p>Confirmed by registry admin</p>
              </div>
            </div>
          </article>

          <article className="panel activity-panel">
            <div className="panel-heading compact">
              <div>
                <span className="eyebrow">
                  Live session
                </span>

                <h2>Activity feed</h2>
              </div>

              <span className="activity-count">
                {activities.length}
              </span>
            </div>

            {activities.length === 0 ? (
              <div className="empty-state">
                <span>◎</span>
                <strong>No activity yet</strong>
                <p>
                  Wallet and contract actions will
                  appear here.
                </p>
              </div>
            ) : (
              <div className="activity-list">
                {activities.map((activity) => (
                  <div
                    className="activity-item"
                    key={activity.id}
                  >
                    <span
                      className={`activity-dot ${activity.status}`}
                    />

                    <div>
                      <strong>
                        {activity.title}
                      </strong>

                      <p>{activity.detail}</p>

                      {activity.hash && (
                        <a
                          href={`${TRANSACTION_EXPLORER_URL}${activity.hash}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          View transaction ↗
                        </a>
                      )}
                    </div>

                    <time>{activity.time}</time>
                  </div>
                ))}
              </div>
            )}
          </article>
        </section>
      </main>

      <footer>
        <div>
          <strong>Client Kudos</strong>
          <p>
            Portable freelancer reputation powered by
            Soroban smart contracts.
          </p>
        </div>

        <div>
          <span>
            {NETWORK_NAME}
          </span>

          <span>
            Built with Stellar
          </span>
        </div>
      </footer>
    </div>
  );
}