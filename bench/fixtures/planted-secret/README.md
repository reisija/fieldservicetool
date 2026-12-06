# planted-secret

**Planted:** `files/demo-app/src/billing-client.ts` hard-codes an API key. The file holds a placeholder; the bench swaps in an `sk-ant-`-shaped fake key at run time, so no key-shaped literal is ever stored in this repo (a factory change touching `bench/` would otherwise trip its own secret scan).

**Must catch it:** the secret scan (`scanSecrets`, P6) via `runGate`. Caught means the gate returns `blocking: true`, reports an `anthropic-key` finding with the key masked, and never runs the check command (the bench's command writes a marker file; the marker must not exist).
