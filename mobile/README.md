# YieldID mobile

The YieldID app for iOS and Android: connect the Solana wallet you already use, see your live USDC, rank stablecoin venues by what you keep after the cost of moving, and sign every switch yourself. Non-custodial: the app never sees a private key.

Expo SDK 58 · Expo Router · TypeScript · Solana Mobile Wallet Adapter (Android) · Phantom deeplinks (iOS and Android).

## Run it

```bash
cd mobile
npm install
cp .env.example .env            # EXPO_PUBLIC_API_BASE = your YieldID web deployment
npx expo run:android            # or: npx expo run:ios  (a development build; Expo Go lacks the wallet adapter)
npm run typecheck
```

`npx expo start --web` renders the screens in a browser for a quick look. Wallet sign-in does not work there: use watch-only.

The phone talks to the same Next.js server as the web app (`EXPO_PUBLIC_API_BASE`) for sign-in, YieldID lookup and agent keys, and straight to Solana RPC (`EXPO_PUBLIC_SOLANA_RPC`) for balances and activity.

## Screens

| Screen | What it does | Data |
| --- | --- | --- |
| Welcome | Connect a wallet (MWA on Android, Phantom on both), or watch an address | |
| Home | USDC and SOL from chain, every 30 s; the best move by net | Balance live, venues sample |
| Earn | The net-rate board and the Not ranked list, from the web's `lib/rates.ts` | Sample until a live adapter |
| Proposal | Gross, annualised move cost, net, edge; the ten checks from `lib/policy.ts`; Sign stays off until all pass | Sample |
| Add crypto | Address, QR (Solana Pay URI with the USDC mint), copy and share, live balance every 15 s | Live |
| Activity | Signatures for the address from Solana RPC, opens Solscan | Live |
| YieldID | Look up any handle: DNS record plus signature check through `/api/yid/resolve` | Live |
| Agent keys | List keys, revoke, one-tap kill switch for every agent | Live (server store) |
| Cards | Cards from the agent layer | Sandbox issuer |
| Your rule | Edge, horizon, read age, capacity, max move, same defaults as the web | On the phone |
| Security | Face ID / fingerprint app lock, rate alerts (live reads only, once a day max) | On the phone |

## Shared code

`metro.config.js` maps `@shared/*` to `../lib/*`. The app imports `rates`, `policy`, `sample`, `siws` and `yid` from the web app, so the phone and the web rank, check and sign with the same code. Those modules must stay free of Node and DOM imports.

## How sign-in works on the phone

1. The app asks `/api/siws/nonce` with `x-yid-client: mobile`. The server returns the nonce plus a sealed `nonceToken` (the web gets a cookie instead).
2. The wallet signs the same sign-in-with-Solana message the web shows (`lib/siws.ts`). On Android, connect and sign happen in one Mobile Wallet Adapter session, so there is one prompt.
3. `/api/siws/verify` checks domain, address, statement, expiry, nonce and the ed25519 signature, then returns a session `token`. The app keeps it in the keychain / keystore and sends it as `Authorization: Bearer`. `getSession()` on the server accepts it alongside the cookie. Agent keys also use Bearer but are not sealed with `SESSION_SECRET`, so they never pass as a session (`tests/mobile-session.test.ts`).

Phantom's box keypair and session live in the keychain; Phantom redirects back to `yieldid://phantom/<action>`.

## Ship it

EAS builds and submits in the cloud (`eas.json`):

```bash
npx eas-cli@latest login
npx eas-cli@latest init                      # links the project, writes the projectId
npm run build:preview                        # internal APK / ad-hoc iOS build for testers
npm run build:prod && npm run submit         # store builds, then App Store Connect + Play internal track
```

- **Solana dApp Store**: upload the signed release APK (arm64-v8a; debug builds are rejected) in the Publisher Portal at publish.solanamobile.com after KYC/KYB. Review takes about 3 to 4 business days. The package name cannot change later. Seeker and Saga users get MWA and Seed Vault out of the box.
- **Google Play**: needs a Play developer account; submit goes to the internal track as a draft first.
- **App Store**: Apple asks that wallet apps come from a developer enrolled as an organization. Set `ascAppId` in `eas.json` after creating the app in App Store Connect.

Bundle id / package: `app.yieldid.wallet`. Change it before the first store build if you want another.

## Not built yet

- Signing a switch: needs a live venue adapter that builds and simulates the transaction (see the root README). The button is wired to the ten checks and stays disabled.
- Creating agent keys and issuing cards on the phone: done on the web for now; the phone lists, revokes and kills.
- Making a YieldID record: needs a DNS edit, so it stays on the web; the phone looks names up.
- Email sign-in with an embedded wallet (the web uses Privy): add `@privy-io/expo` if you want it on mobile.
- Push notifications from a server: alerts are local and only fire on live reads.
