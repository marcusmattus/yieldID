import Link from 'next/link';
import type { Metadata } from 'next';
import { Brand } from '@/components/ui';

export const metadata: Metadata = {
  title: 'YieldID · Solana Incubator Cohort 6',
  description:
    'Why YieldID: stablecoin yield ranked net of the cost of moving, non-custodial, on Solana. What is live today and what we will build with Solana Labs.',
};

/**
 * Pitch page for the Solana Incubator Cohort 6 application.
 *
 * Every claim here must match the README's "What is live and what is sample"
 * table. If a feature changes status, change it in both places.
 */

const LIVE: [string, string][] = [
  ['Wallet connect', 'Phantom, Solflare, Backpack, a Ledger through Phantom, or email through Privy.'],
  ['Sign-In-With-Solana', 'Single-use nonce; the server checks domain, address, statement, expiry and the ed25519 signature.'],
  ['YieldID records', 'One name for many wallets, signed by the Solana key, published in DNS and checkable by anyone.'],
  ['Multi-wallet proofs', 'Each extra Solana wallet signs its own link message before it is listed.'],
  ['Balances and history', 'Live USDC and SOL balances and a transaction tracker with CSV export, read from Solana RPC.'],
  ['Funding paths', 'Exchange withdrawal, Circle CCTP from Base or Ethereum, and card or bank through Privy.'],
  ['Policy engine', 'Ten checks, same order every time, every result shown. Signing stays disabled until all ten pass.'],
];

const NEXT: [string, string][] = [
  ['Venue adapters', 'Live, verified rate and capacity reads for Solana lending and yield venues. The board uses labelled sample rates today.'],
  ['Simulation', 'Build and simulate each move so slippage and simulation checks run on real numbers.'],
  ['On-chain policy', 'A spend-policy program (PDA) that enforces per-transaction and daily caps, allow-list, expiry and a kill switch in the program, not the app.'],
  ['Chat bots', 'Telegram, Discord and Slack: read-only /board and /why posts that link back to sign.'],
];

const ASKS = [
  'Introductions to the teams behind the top Solana lending and yield venues, so our adapters read accurate rates and capacity.',
  'An engineering and security review of the spend-policy program before it goes on mainnet.',
  'Wallet partnerships (Phantom, Backpack, Solflare, Solana Mobile) to put a net-yield view where users already sign.',
  'Fundraising support for a pre-seed round.',
  'Guidance on running non-custodial routing safely, and on the regulatory line for stablecoin products.',
];

export default function IncubatorPitch() {
  return (
    <div className="yf-landbg">
      <div className="yf-land">
        <header className="yf-land__nav">
          <Link href="/" aria-label="YieldID home" style={{ textDecoration: 'none' }}><Brand /></Link>
          <nav aria-label="Sections">
            <a href="#problem">Problem</a>
            <a href="#live">What is live</a>
            <a href="#solana">Why Solana</a>
            <a href="#plan">The 3 months</a>
          </nav>
          <Link href="/connect" className="yf-pillbtn yf-pillbtn--dark">Try the app</Link>
        </header>

        <section className="yf-hero" aria-labelledby="hero-h" style={{ gridTemplateColumns: 'minmax(0, 1fr)' }}>
          <div>
            <p className="yf-sec-title">For the Solana Incubator, Cohort 6</p>
            <h1 id="hero-h" style={{ marginTop: 16 }}>Stablecoin yield, ranked by what you <em>keep.</em></h1>
            <p className="lede" style={{ maxWidth: '52ch' }}>
              YieldID gives a holder one verifiable name for all their wallets, ranks stablecoin venues by net yield after the cost of moving, and proposes a switch only when it pays. Every move passes the user&apos;s own spend policy and is signed by the user. We never hold funds.
            </p>
            <div className="yf-row" style={{ gap: 12 }}>
              <Link href="/connect" className="yf-pillbtn yf-pillbtn--ember">Try the app</Link>
              <a href="https://github.com/marcusmattus/yieldID" className="yf-pillbtn yf-pillbtn--ghost">Read the code</a>
            </div>
          </div>
        </section>

        <section id="problem" className="yf-band" aria-labelledby="problem-h">
          <div>
            <h2 id="problem-h">The highest rate is often the worst move</h2>
            <p className="yf-lede">
              Holders chase the top APY, but fees, slippage and bridge costs are paid up front and can erase the gain. Checking every venue across several wallets by hand is slow and error-prone, and the vaults that automate it ask you to give up your keys.
            </p>
          </div>
          <p className="yf-formula">net = gross − (moveCost × 365 ÷ horizonDays)</p>
          <div className="yf-sample-region">
            <div className="yf-status"><span className="yf-badge yf-badge--sample"><span className="yf-badge__dot" aria-hidden="true" />Illustrative sample data</span><span>30-day horizon, round figures.</span></div>
            <div className="yf-compare">
              <div>
                <p className="yf-sec-title">Venue A · higher gross</p>
                <dl className="yf-math" style={{ marginTop: 12 }}>
                  <div><dt>Gross</dt><dd>9.00%</dd></div>
                  <div><dt>Move 0.30% × 365 ÷ 30</dt><dd>3.65%</dd></div>
                  <div><dt>Net</dt><dd>5.35%</dd></div>
                  <div><dt>Rank</dt><dd>2nd</dd></div>
                </dl>
              </div>
              <div>
                <p className="yf-sec-title">Venue B · lower gross</p>
                <dl className="yf-math" style={{ marginTop: 12 }}>
                  <div><dt>Gross</dt><dd>7.00%</dd></div>
                  <div><dt>Move 0.05% × 365 ÷ 30</dt><dd>0.61%</dd></div>
                  <div><dt>Net</dt><dd>6.39%</dd></div>
                  <div><dt>Rank</dt><dd>1st</dd></div>
                </dl>
              </div>
            </div>
          </div>
        </section>

        <section id="live" className="yf-band" aria-labelledby="live-h">
          <h2 id="live-h">What is live, and what we build next</h2>
          <div className="yf-grid-2">
            <article className="yf-card">
              <div className="yf-status"><span className="yf-badge yf-badge--live"><span className="yf-badge__dot" aria-hidden="true" />Live in the app</span></div>
              <dl style={{ margin: '16px 0 0', display: 'grid', gap: 12 }}>
                {LIVE.map(([t, d]) => (
                  <div key={t}><dt><b>{t}</b></dt><dd className="yf-secondary" style={{ margin: '2px 0 0' }}>{d}</dd></div>
                ))}
              </dl>
            </article>
            <article className="yf-card">
              <div className="yf-status"><span className="yf-badge yf-badge--unverified"><span className="yf-badge__dot" aria-hidden="true" />Not built yet</span></div>
              <dl style={{ margin: '16px 0 0', display: 'grid', gap: 12 }}>
                {NEXT.map(([t, d]) => (
                  <div key={t}><dt><b>{t}</b></dt><dd className="yf-secondary" style={{ margin: '2px 0 0' }}>{d}</dd></div>
                ))}
              </dl>
            </article>
          </div>
        </section>

        <section id="solana" className="yf-band" aria-labelledby="solana-h">
          <h2 id="solana-h">Why Solana</h2>
          <div className="yf-stepcards">
            <article className="yf-stepcard"><b>01</b><h3>Identity</h3><p>Sign-in, the YieldID record and every linked wallet are proven with Solana ed25519 signatures.</p></article>
            <article className="yf-stepcard"><b>02</b><h3>Native USDC</h3><p>Funds arrive as USDC on Solana from exchanges, CCTP or a card on-ramp, and settle there.</p></article>
            <article className="yf-stepcard"><b>03</b><h3>Cheap, fast moves</h3><p>Low fees shrink the move cost, so more switches clear the user&apos;s edge rule and pay.</p></article>
            <article className="yf-stepcard"><b>04</b><h3>Policy on-chain</h3><p>Next: a policy program so limits and the kill switch hold even if our app is wrong.</p></article>
          </div>
        </section>

        <section id="plan" className="yf-band" aria-labelledby="plan-h">
          <h2 id="plan-h">What we would build in New York</h2>
          <div className="yf-stepcards">
            <article className="yf-stepcard"><b>Month 1</b><h3>Live venues</h3><p>Verified adapters for the main Solana stablecoin venues; the board switches from sample to live.</p></article>
            <article className="yf-stepcard"><b>Month 2</b><h3>Sign real moves</h3><p>Transaction building and simulation; all ten checks run on real numbers; first signed switches.</p></article>
            <article className="yf-stepcard"><b>Month 3</b><h3>Policy program</h3><p>Spend-policy program reviewed and deployed, chat bots live, and a wallet partner pilot for Demo Day.</p></article>
          </div>
          <div className="yf-card">
            <p className="yf-sec-title">Where Solana Labs would help most</p>
            <ol style={{ margin: '12px 0 0', paddingLeft: 20, display: 'grid', gap: 8 }}>
              {ASKS.map((a) => <li key={a}>{a}</li>)}
            </ol>
          </div>
        </section>

        <section className="yf-band yf-band--dark" aria-labelledby="cta-h" style={{ alignItems: 'flex-start' }}>
          <h2 id="cta-h">See it working</h2>
          <p className="yf-lede" style={{ margin: 0 }}>Connect a wallet, sign in, make a YieldID and see stables ranked net. Sample rates are always labelled.</p>
          <Link href="/connect" className="yf-pillbtn yf-pillbtn--ember">Try the app</Link>
        </section>

        <p className="yf-disclaimer">
          Yield is not fixed and can fall to zero. Venues, bridges and stable issuers can fail, pause withdrawals or freeze assets. YieldID shows rates it has read and builds transactions for you to sign; it does not hold funds or sign for you. Nothing here is financial, tax or legal advice.
        </p>
      </div>
    </div>
  );
}
