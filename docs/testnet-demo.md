# Testnet demonstration runbook

Only after local contract tests and WASM build pass, use an isolated Stellar CLI profile and freshly generated, disposable testnet identities. No mainnet keys, real XLM, existing wallets, or actual customer information. Testnet code and transactions are public and reset periodically.

Follow [Stellar's official testnet deployment guide](https://developers.stellar.org/docs/build/smart-contracts/getting-started/deploy-to-testnet). Confirm the native SAC exists for the current testnet using the CLI; if necessary, deploy the built-in native asset contract using the official asset-contract instructions. Do not issue a new token.

The testnet contract was deployed using the Stellar JavaScript SDK after the CLI encountered a connection error. The confirmed evidence is in `testnet-receipts.json`. The following CLI commands are an alternative reproducible demo for a new isolated identity and deployment; they are not the recorded execution route:

```sh
cargo test --locked --workspace
stellar contract build --locked --package milestone-escrow
stellar keys generate escrow-demo-customer --network testnet --fund
stellar keys generate escrow-demo-contractor --network testnet --fund
stellar contract id asset --asset native --network testnet
stellar contract deploy \
  --wasm target/wasm32v1-none/release/milestone_escrow.wasm \
  --source-account escrow-demo-customer --network testnet --alias milestone-escrow-demo
```

Use the new contract ID or alias in the subsequent calls. Set the deadline to a future Unix timestamp and use exactly 1 XLM in stroops for the first demo:

```sh
PAYER=$(stellar keys address escrow-demo-customer)
PAYEE=$(stellar keys address escrow-demo-contractor)
DEADLINE=$(($(date +%s) + 3600))
stellar contract invoke --id milestone-escrow-demo --source-account escrow-demo-customer --network testnet -- \
  fund --payer "$PAYER" --payee "$PAYEE" --amount 10000000 --deadline "$DEADLINE"
```

Capture the returned ID (first funding in a new contract returns `1`). Substitute the actual ID in each call:

```sh
ID=1
stellar contract invoke --id milestone-escrow-demo --source-account escrow-demo-contractor --network testnet -- submit --id "$ID"
stellar contract invoke --id milestone-escrow-demo --source-account escrow-demo-customer --network testnet -- release --id "$ID"
stellar contract invoke --id milestone-escrow-demo --source-account escrow-demo-customer --network testnet --send=no -- get --id "$ID"
```

- Verify every transaction result and record its hash plus contract ID; link to a testnet explorer in the submission.
- Verify balances before and after with the native asset contract, allowing for testnet transaction fees on account balances.
- Repeat with a separate short deadline; refund only the unsubmitted expired milestone. Verify a contractor cannot release, a customer cannot submit, and replay cannot transfer additional funds. Prefer simulation for expected failures.
- The recorded demo confirms funding, submission and release; live refund and mutual cancellation remain unverified.
- If a persistent record is archived, restore it with the [CLI's documented storage restore workflow](https://developers.stellar.org/docs/tools/cli/cookbook/restore-contract-storage). Never treat missing data as authority to refund. The explicit `keep_alive` call extends the lifetime of an existing record and instance.
