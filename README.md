# Stellar Milestone Escrow

A testnet-first invoice escrow for independent contractors, built for [Stellar Hacks Full Orbit](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail).

[Live demo](https://stellar-milestone-escrow-kappa.vercel.app/?milestone=1#escrow-lookup) · [Stellar testnet contract](https://stellar.expert/explorer/testnet/contract/CAEOYRHNVFKNDF4SJWUGOBIXGLTFBLRE7L44IHIXKFWMVZCNNL7474KN) · [MIT license](LICENSE)

This clean public-source snapshot contains the deployed Next.js application and Soroban contract from the December 25, 2026 release; no private repository history, account credentials or production customer data are included. Third-party dependencies remain governed by their respective licenses. The original work was developed during Stellar Hacks Full Orbit.

## Goal

A customer funds an agreed milestone; a contractor marks it ready for review; the customer approves payment. The app shows an auditable Stellar receipt at each step. Use synthetic examples only.

**Status:** Soroban contract passes all five isolated Rust host tests and builds to WASM (verified Dec 22, 2026 Pacific). The reference lifecycle is a separate local model. A public Stellar testnet contract and synthetic demo transactions exist; no actual funds or customer data were used. This is unaudited testnet-only software; never use it for real payments.

## Start here

- [Architecture and security specification](docs/spec.md)
- [Hackathon delivery checklist](docs/submission.md)
- [Planned testnet demonstration](docs/testnet-demo.md)
- `src/lifecycle.mjs`: executable reference model for contract state transitions.
- `test/lifecycle.test.mjs`: tests for the reference model.
- `contracts/escrow/`: Rust/Soroban implementation and isolated host tests.
- `Cargo.lock`: resolved Rust dependencies.

With Node.js 22+:

```sh
npm test
```

No dependencies, wallet, or credentials are required for the reference tests.

## Contract development

Install Rust, Stellar CLI 30.0.0 or newer, and the WASM target following [Stellar setup](https://developers.stellar.org/docs/build/smart-contracts/getting-started/setup). The contract pins Soroban SDK 30.0.0; the host tests use a synthetic mintable Stellar Asset Contract, not live XLM. From the repository root:

```sh
rustup target add wasm32v1-none
cargo test --locked --workspace
stellar contract build --locked --package milestone-escrow
```

The contract derives the native XLM asset contract from the network, rejects non-testnet deployment, and allocates monotonic IDs. Amounts are integer stroops (10,000,000 = 1 XLM); deadlines are Unix seconds. Calls: `fund(payer, payee, amount, deadline)`, `get(id)`, `submit(id)`, `release(id)`, `refund_expired(id)`, `cancel_mutual(id)`, `keep_alive(id)`, `token()`. The `get` method is read-only; `keep_alive` explicitly extends storage lifetime for an existing record. Both parties authorize mutual cancellation. A submitted milestone has no unilateral refund or auto-release.

Verified with Rust 1.100.1 and Stellar CLI 30.0.1: five host tests passed; optimized WASM 7,713 bytes, SHA-256 `3e9bb762163c1967d05ed50a47aed3ba9602f6c30a66cb768f7c1c971e62deaa`. The reference model separately passed five JavaScript tests. Host tests use a synthetic Stellar Asset Contract. The live testnet demo independently verified a one-test-XLM fund and release; live refund and mutual cancellation remain unverified.

## Live testnet demo

Contract: [CAEOYRHNVFKNDF4SJWUGOBIXGLTFBLRE7L44IHIXKFWMVZCNNL7474KN](https://stellar.expert/explorer/testnet/contract/CAEOYRHNVFKNDF4SJWUGOBIXGLTFBLRE7L44IHIXKFWMVZCNNL7474KN). [Verified transaction receipts](docs/testnet-receipts.json) document the upload, deployment, and milestone #1 fund, submit and release. One test XLM entered escrow and the balance returned to zero upon release; duplicate release simulation was rejected. No mainnet activity. Live refund and mutual cancellation have not been exercised; those paths passed the synthetic Rust host tests.

```sh
cd app
npm ci
npm test
npm run smoke:testnet # requires internet; testnet can reset or prune receipts
npm run dev
```

The [live Next.js dashboard](https://stellar-milestone-escrow-kappa.vercel.app/) reads real Stellar testnet escrow records and displays verified demo receipts. For mobile, switch Varial to **Stellar Testnet**, open the dashboard, and choose **Connect wallet → WalletConnect**. Choose Varial in WalletConnect picker and approve the session. Mobile connection, Submit Work and release were confirmed on Varial before this framework migration. To sign, use Sign in Varial, followed by Open Varial to approve signature if needed. The QR works from a second screen; Chrome is a fallback. The desktop extension is also supported. For local WalletConnect, copy `app/.env.example` to `app/.env.local` and set `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` to your own public Reown project ID. Allow your local or deployed origin in that project. Read-only demo and desktop wallet flows do not require the public ID. The app requests only `stellar:testnet` and `stellar_signXDR`, verifies the returned signature against the exact prepared transaction and connected public key, and broadcasts only to testnet RPC. No mainnet or private keys. Use Friendbot for free test XLM. Mutual cancellation requires both signatures and is not exposed in the UI. Next.js keeps the wallet and signing UI browser-only, and accepts the legacy Vite public environment variable as a deployment rollback fallback.

Do not deploy or fund using real tokens.

## Judge walkthrough (no wallet needed)

Open the [live sample milestone #1](https://stellar-milestone-escrow-kappa.vercel.app/?milestone=1#escrow-lookup) and see its actual contract state, payment amount, progress steps and verified demo receipts. Use the [confirmed release transaction](https://stellar.expert/explorer/testnet/tx/3f984187b6ad1f5e91d0f2368771208dcd15c13caeeb572c9fc024a45be35bb8) to independently inspect the testnet release. Shared milestone links only read public testnet state; wallet approval is required for writes.

Connected counterparties can save a job title, scope/punch list and completion checklist locally for each wallet and milestone. Notes are browser-local, not on-chain, not shared across devices or roles, and not proof of completion. Use fictional details only.

## Wallet account and dashboards

The Next.js App Router provides /login, /signup, /profile, /contractors, and /customers. Wallet approval establishes the local login; a display name and preferred role are stored in that browser per Testnet public key. This prototype does not have a server-side account database. Contractor and customer pages automatically fetch funded/submitted escrows from the same live contract by the connected address, with pagination for older records; profile preferences never confer transaction authority.

## Development stack

Next.js App Router + React + TypeScript UI; Rust/Soroban contract; Stellar testnet RPC; wallet-based transaction signing (WalletConnect for Varial mobile or Varial desktop extension). The Next.js application is configured for the verified testnet contract. Follow the [official Stellar Scaffold guide](https://developers.stellar.org/docs/tools/stellar-scaffold) and [contract testing documentation](https://developers.stellar.org/docs/build/guides/testing/test-environment). Commit reviewed dependency lockfiles for reproducibility.

## Demo target

Create synthetic milestone → fund with testnet XLM → contractor submits → customer releases → view receipt and balance changes. Demonstrate expiry and unauthorized/duplicate action rejection separately.

Deadline: December 29, 2026 at noon Pacific (20:00 UTC). Review the [official rules](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules) before submission. Public source and testnet evidence are included here; DoraHacks entry submission is a separate step.
