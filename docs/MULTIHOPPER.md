# MultiHopper routed sends

YieldID sends SOL and USDC through [MultiHopper](https://dev-docs.multihopper.com/) multi-hop routing from `/send`. A recipient can be a Solana address or a YieldID handle, which is resolved and signature-checked through DNS before anything is quoted. Multi-Send pays up to 20 recipients in one route (payroll, creator payouts, agent-to-agent settlement).

YieldID never holds funds and never signs. The person's own wallet signs every transaction MultiHopper prepares.

## Flow

1. **Quote**: `POST /api/send/estimate` → MultiHopper `POST /transfers/estimate`. Shows the 0.5% fee, what arrives, the per-hop SOL charge and the SOL needed up front.
2. **Create and prepare**: `POST /api/send` → `POST /transfers` (with `sourceOwner` forced to the signed-in wallet and a `yid-…` `externalId`), then `POST /transfers/:id/prepare`. Returns the transactions and a sealed send ticket that binds the transfer to that wallet.
3. **Sign and broadcast** in MultiHopper's order with Privy's `useSignAndSendTransaction`: keeper funding first, confirmed on its own (`POST /api/send/:id/confirm`), then route init, orchestrator, hop sessions and, for Multi-Send, dispersion. The second confirm deploys the route.
4. **Track**: the page polls `GET /api/send/:id` until `completed`. If a blockhash expires mid-signing, **Resume** calls `POST /api/send/:id/prepare`; steps already on chain are skipped.
5. **Webhooks** (optional): `POST /api/multihopper/webhook` checks `x-multihopper-signature` (HMAC-SHA256 hex) against `MULTIHOPPER_WEBHOOK_SECRET`.

Every `/api/send/*` route requires the SIWS session. The ticket stops one wallet from preparing, confirming or reading another wallet's transfer through YieldID.

## Revenue share and bounty volume

Transfers are attributed to YieldID by the integrator API key; MultiHopper pays 50% of the 0.5% fee to the registered rewards wallet on chain. `GET /api/send/usage` returns MultiHopper's `/usage` summary plus the Build & Route bounty's qualifying volume per mint: collected fees ÷ 0.0025. It assumes `/usage`'s `tokenFeesEarned` is the integrator's half; cross-check with the MultiHopper dashboard before quoting a figure.

## Go live

1. Complete MultiHopper production onboarding and get an `mh_live_` key from multihopper.com/developer/dashboard.
2. Set the integrator rewards wallet and fund it with the rent-exempt minimum (otherwise prepare fails with `MH_091`).
3. Set `MULTIHOPPER_API_KEY`, `NEXT_PUBLIC_MULTIHOPPER_CLUSTER=mainnet`, and optionally `MULTIHOPPER_WEBHOOK_SECRET` in the deploy.
4. Confirm with MultiHopper that the USDC mint is routable on mainnet (`/estimate` answers `MH_010` if not).

Devnet keys only work against devnet; keys never cross clusters.

## Files

- `lib/multihopper/client.ts`: REST client (estimate, create, prepare, confirm-broadcast, get, by-external, usage), idempotency keys, MH error codes mapped to fixes.
- `lib/multihopper/amounts.ts`: exact decimal ↔ base-unit conversion and the qualifying-volume rule.
- `lib/multihopper/webhook.ts`: signature check.
- `lib/server/multihopper.ts`: config and send tickets.
- `app/api/send/*`, `app/api/multihopper/webhook`: routes.
- `app/(app)/send/SendView.tsx`: the page.
- `tests/multihopper.test.ts`.
