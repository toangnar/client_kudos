# client_kudos

## Project Description

**client_kudos** is a Stellar Testnet dApp for publishing portable client-given freelancer kudos through a Freighter wallet.

Freelancers build their careers on reputation, but most reputation data lives inside private, mutable, platform-locked databases. This Level 1 version of **client_kudos** demonstrates the first on-chain step: a client connects a Freighter wallet, checks their XLM balance, chooses a kudos type, and sends a testnet XLM kudos publishing transaction to a freelancer address.

This project is built for Stellar Level 1 and focuses on the core fundamentals: wallet connection, wallet disconnection, balance display, transaction signing, transaction status, and transaction hash visibility.

## Project Vision

The long-term vision of **client_kudos** is to become a portable, verifiable professional reputation layer for freelancers.

In a future Soroban version, a client will be able to publish a 1-to-5 star rating, project reference, and a 32-byte hash of an off-chain comment. The freelancer can then carry that public reputation across freelance marketplaces, DAOs, grant programs, and other professional platforms.

For Level 1, this project proves the foundation: a user can connect a Stellar wallet, view their XLM balance, and send a real transaction on Stellar Testnet.

## Built With

* Stellar Testnet
* Freighter Wallet
* Stellar SDK
* Freighter API
* React
* TypeScript
* Vite

## Level 1 Requirements Covered

| Requirement                          | Status    |
| ------------------------------------ | --------- |
| Set up Freighter wallet              | Completed |
| Use Stellar Testnet                  | Completed |
| Wallet connect functionality         | Completed |
| Wallet disconnect functionality      | Completed |
| Fetch connected wallet XLM balance   | Completed |
| Display balance clearly in UI        | Completed |
| Send XLM transaction on Testnet      | Completed |
| Show success or failure state        | Completed |
| Show transaction hash / confirmation | Completed |
| Public GitHub repository             | Completed |

## Transaction Proof

* **Network:** Stellar Testnet
* **Transaction Hash:** `5ed928d564ccbe12e1aa31f690457a66cd79a30802ad0bb4a19941125b3062d1`
* **Stellar Expert Link:** https://stellar.expert/explorer/testnet/tx/5ed928d564ccbe12e1aa31f690457a66cd79a30802ad0bb4a19941125b3062d1

## Screenshots

### Wallet Connected + Balance Displayed

![Wallet Balance](./screenshots/wallet-balance.png)

### Successful Testnet Transaction

![Transaction Success](./screenshots/transaction-success.png)

## How to Run Locally

### 1. Clone the repository

```bash
git clone https://github.com/toangnar/client_kudos.git
cd client_kudos
```

### 2. Install dependencies

```bash
npm install
```

### 3. Start the development server

```bash
npm run dev
```

For this project, using a unique local port is recommended:

```bash
npm run dev -- --host 127.0.0.1 --port 5178
```

Then open:

```bash
http://127.0.0.1:5178/
```

## How to Use

1. Install the Freighter wallet extension.
2. Switch Freighter to Stellar Testnet.
3. Fund your Testnet wallet.
4. Open the app locally.
5. Click **Connect Freighter**.
6. Confirm the connection in Freighter.
7. View your connected wallet address and XLM balance.
8. Choose a kudos type such as `DLVR`, `TECH`, or `LONG`.
9. Enter a funded Stellar Testnet freelancer address.
10. Enter the publishing fee in XLM.
11. Click **Publish Client Kudos**.
12. Approve the transaction in Freighter.
13. View the success message, transaction hash, and Stellar Expert link.

## Project Structure

```text
client_kudos
├── screenshots
│   ├── wallet-balance.png
│   └── transaction-success.png
├── src
│   ├── App.css
│   ├── App.tsx
│   └── main.tsx
├── .gitignore
├── README.md
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
└── vite.config.ts
```

## Notes

This is the Level 1 version of **client_kudos**.

The current app does not use a Soroban smart contract yet. The Soroban contract version will be added in a future Level 2 version, where client ratings, project references, comment hashes, and append-only freelancer kudos records can be enforced directly on-chain.
