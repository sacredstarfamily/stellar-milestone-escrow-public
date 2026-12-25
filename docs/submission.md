# Full Orbit submission checklist

Official [event](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail) and [rules](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules). Verify deadline and rules again before entry.

Deadline: Dec 29, 2026, noon Pacific.

- [x] Private GitHub repository initialized.
- [x] Define scope and lifecycle reference model.
- [x] Scaffold the Soroban contract and pin its Rust SDK.
- [x] Draft token custody, state transitions, and host authorization/rollback tests.
- [x] Verify host tests (5 passed) and WASM build (7,713 bytes; Stellar CLI 30.0.1, Dec 22 Pacific).
- [x] Ship Next.js/React/TypeScript frontend with locked dependencies, role dashboards, wallet profiles and share links.
- [x] Deploy testnet-only contract with disposable identities using free test tokens.
- [x] Implement wallet signing and real testnet RPC state integration.
- [x] Varial mobile pairing, submit and release confirmed on pre-Next.js version; disposable WalletConnect signing smoke verified.
- [ ] Recheck native wallet signing end to end on exact Next.js release.
- [x] Record successful contract ID and verified demo transaction hashes in `docs/testnet-receipts.json`.
- [ ] Verify live expired refund/mutual cancellation flows.
- [x] Clean install, frontend build, 22 frontend tests, five reference tests, live testnet read and receipt smoke verified; [live demo](https://stellar-milestone-escrow-kappa.vercel.app/?milestone=1#escrow-lookup).
- [x] Document limitations, event-period development, and third-party dependencies in README.
- [x] Reviewed release snapshot for credentials and private data; owner approved separate MIT-licensed public source. No original private history included.
- [ ] Submit on DoraHacks before deadline.

Prioritize working product (30%), innovation (25%), market fit (25%), code quality (20%). Demonstrate an invoice payment trail rather than another generic token transfer screen.
