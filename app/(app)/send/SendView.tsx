'use client';

import { useSignAndSendTransaction, useWallets } from '@privy-io/react-auth/solana';
import { useEffect, useRef, useState } from 'react';
import { Disclaimer, PageHead } from '@/components/ui';
import { bytesToBase58, shortAddress } from '@/lib/base58';
import { USDC_DECIMALS, USDC_MINT, USDC_MINT_DEVNET } from '@/lib/chain';
import { fromRaw, toRaw } from '@/lib/multihopper/amounts';
import { SOL_MINT, type EstimateResponse, type PreparedTxs, type Transfer } from '@/lib/multihopper/types';

const CLUSTER = process.env.NEXT_PUBLIC_MULTIHOPPER_CLUSTER === 'mainnet' ? 'mainnet' : 'devnet';
const CHAIN = CLUSTER === 'mainnet' ? 'solana:mainnet' : 'solana:devnet';
const TOKENS = {
  USDC: { mint: CLUSTER === 'mainnet' ? USDC_MINT : USDC_MINT_DEVNET, decimals: USDC_DECIMALS },
  SOL: { mint: SOL_MINT, decimals: 9 },
} as const;
type Sym = keyof typeof TOKENS;
type Err = { reason: string; fix?: string } | null;
type Step = { label: string; state: 'todo' | 'signing' | 'done' | 'failed'; sig?: string };

const SOL_ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const sol = (lamports: number) => (lamports / 1e9).toLocaleString('en-GB', { maximumFractionDigits: 6 });

async function post<T>(url: string, body: unknown): Promise<T & { ok: boolean; reason?: string; fix?: string }> {
  return fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());
}

/** A recipient as typed: a Solana address, or a YieldID handle we resolve and verify through DNS. */
async function resolveRecipient(input: string): Promise<{ address: string; via: string | null }> {
  const v = input.trim();
  if (SOL_ADDR.test(v)) return { address: v, via: null };
  const handle = v.split('@')[0].toLowerCase();
  const r = await fetch(`/api/yid/resolve?handle=${encodeURIComponent(handle)}`).then((x) => x.json());
  if (r.status !== 'verified') throw new Error(r.status === 'not_found' || r.status === 'no_yid_record' ? `No YieldID called ${handle}.` : `The YieldID ${handle} did not verify (${r.status}).`);
  return { address: r.addresses.sol as string, via: handle };
}

export function SendView({ address }: { address: string }) {
  const { wallets } = useWallets();
  const { signAndSendTransaction } = useSignAndSendTransaction();
  const wallet = wallets.find((w) => w.address === address) ?? null;

  const [sym, setSym] = useState<Sym>('USDC');
  const [mode, setMode] = useState<'single' | 'multi'>('single');
  const [to, setTo] = useState('');
  const [list, setList] = useState('');
  const [amount, setAmount] = useState('');
  const [hops, setHops] = useState(5);
  const [est, setEst] = useState<{ e: EstimateResponse; resolved: Array<{ address: string; via: string | null; amount: string }> } | null>(null);
  const [err, setErr] = useState<Err>(null);
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState<Step[]>([]);
  const [transfer, setTransfer] = useState<Transfer | null>(null);
  const ticket = useRef<string | null>(null);
  const token = TOKENS[sym];

  // Anything the person edits invalidates the quote.
  useEffect(() => setEst(null), [sym, mode, to, list, amount, hops]);

  // Poll status once the route is deployed.
  useEffect(() => {
    if (!transfer || !ticket.current || ['completed', 'failed', 'expired', 'refunded', 'quote', 'awaiting_signature'].includes(transfer.status)) return;
    const t = setTimeout(async () => {
      const r = await fetch(`/api/send/${transfer.id}?ticket=${encodeURIComponent(ticket.current!)}`).then((x) => x.json()).catch(() => null);
      if (r?.ok) setTransfer(r.transfer);
    }, 5000);
    return () => clearTimeout(t);
  }, [transfer]);

  async function recipients() {
    if (mode === 'single') {
      const r = await resolveRecipient(to);
      return [{ ...r, amount: amount.trim() }];
    }
    const rows = list.split('\n').map((l) => l.trim()).filter(Boolean);
    if (rows.length < 1 || rows.length > 20) throw new Error('Multi-Send takes 1 to 20 lines.');
    return Promise.all(
      rows.map(async (row) => {
        const [who, amt] = row.split(/[,\s]+/);
        if (!who || !amt) throw new Error(`Line "${row}" needs a recipient and an amount.`);
        return { ...(await resolveRecipient(who)), amount: amt };
      }),
    );
  }

  function total(rs: Array<{ amount: string }>) {
    if (mode === 'single') return amount.trim();
    const sum = rs.reduce((s, r) => s + BigInt(toRaw(r.amount, token.decimals)), 0n);
    return fromRaw(sum, token.decimals);
  }

  async function estimate() {
    setErr(null);
    setBusy(true);
    try {
      const resolved = await recipients();
      if (resolved.some((r) => r.address === address)) throw new Error('One of the recipients is your own wallet.');
      const r = await post<{ estimate: EstimateResponse }>('/api/send/estimate', { tokenMint: token.mint, tokenDecimals: token.decimals, amount: total(resolved), hops, destinationCount: resolved.length });
      if (!r.ok) return setErr({ reason: r.reason!, fix: r.fix });
      setEst({ e: r.estimate, resolved });
    } catch (e) {
      setErr({ reason: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function signOne(base64: string, label: string, i: number): Promise<string> {
    setSteps((s) => s.map((x, j) => (j === i ? { ...x, state: 'signing' } : x)));
    try {
      const { signature } = await signAndSendTransaction({ transaction: b64(base64), wallet: wallet!, chain: CHAIN, options: { uiOptions: { description: label } } });
      const sig = bytesToBase58(signature);
      setSteps((s) => s.map((x, j) => (j === i ? { ...x, state: 'done', sig } : x)));
      return sig;
    } catch (e) {
      setSteps((s) => s.map((x, j) => (j === i ? { ...x, state: 'failed' } : x)));
      throw e;
    }
  }

  /** Broadcast in MultiHopper's order: keeper funding (confirmed alone), then route, orchestrator, sessions, dispersion. */
  async function run(id: number, p: PreparedTxs) {
    const plan: Array<{ label: string; tx: string; kind: 'keeper' | 'route' | 'orch' | 'session' | 'disp' }> = [];
    if (p.keeperFundingTx) plan.push({ label: 'Fund the route keeper', tx: p.keeperFundingTx, kind: 'keeper' });
    p.routeInitTxs.forEach((t, i) => plan.push({ label: `Create route ${i + 1}/${p.routeInitTxs.length}`, tx: t.base64, kind: 'route' }));
    if (p.orchestratorInitTx) plan.push({ label: 'Start the orchestrator', tx: p.orchestratorInitTx, kind: 'orch' });
    p.sessionInitTxs.forEach((t, i) => plan.push({ label: `Open hop session ${i + 1}/${p.sessionInitTxs.length}`, tx: t, kind: 'session' }));
    p.dispersionInitTxs.forEach((t, i) => plan.push({ label: `Bind recipients ${i + 1}/${p.dispersionInitTxs.length}`, tx: t, kind: 'disp' }));
    setSteps(plan.map((x) => ({ label: x.label, state: 'todo' })));

    const sigs = { routeInitSignatures: [] as string[], sessionInitSignatures: [] as string[], dispersionInitSignatures: [] as string[], orchestratorInitSignature: undefined as string | undefined };
    for (let i = 0; i < plan.length; i++) {
      const sig = await signOne(plan[i].tx, plan[i].label, i);
      const k = plan[i].kind;
      if (k === 'keeper') {
        const c = await post<{ transfer: Transfer }>(`/api/send/${id}/confirm`, { ticket: ticket.current, keeperFundingSignature: sig, routeInitSignatures: [] });
        if (!c.ok) throw Object.assign(new Error(c.reason), { fix: c.fix });
      } else if (k === 'route') sigs.routeInitSignatures.push(sig);
      else if (k === 'orch') sigs.orchestratorInitSignature = sig;
      else if (k === 'session') sigs.sessionInitSignatures.push(sig);
      else sigs.dispersionInitSignatures.push(sig);
    }
    const c = await post<{ transfer: Transfer }>(`/api/send/${id}/confirm`, { ticket: ticket.current, ...sigs });
    if (!c.ok) throw Object.assign(new Error(c.reason), { fix: c.fix });
    setTransfer(c.transfer);
  }

  async function send() {
    if (!est || !wallet) return;
    setErr(null);
    setBusy(true);
    try {
      const single = est.resolved.length === 1 && mode === 'single';
      const r = await post<{ transfer: Transfer; preparedTxs: PreparedTxs; ticket: string }>('/api/send', {
        tokenMint: token.mint,
        tokenDecimals: token.decimals,
        tokenSymbol: sym,
        amount: total(est.resolved),
        hops,
        ...(single ? { recipientWallet: est.resolved[0].address } : { destinations: est.resolved.map((d) => ({ wallet: d.address, amount: d.amount })) }),
      });
      if (!r.ok) return setErr({ reason: r.reason!, fix: r.fix });
      ticket.current = r.ticket;
      setTransfer(r.transfer);
      await run(r.transfer.id, r.preparedTxs);
    } catch (e) {
      setErr({ reason: `Stopped: ${(e as Error).message}`, fix: (e as { fix?: string }).fix ?? 'Use Resume to get fresh transactions; steps already on chain are skipped.' });
    } finally {
      setBusy(false);
    }
  }

  async function resume() {
    if (!transfer || !ticket.current) return;
    setErr(null);
    setBusy(true);
    try {
      const r = await post<{ transfer: Transfer; preparedTxs: PreparedTxs }>(`/api/send/${transfer.id}/prepare`, { ticket: ticket.current });
      if (!r.ok) return setErr({ reason: r.reason!, fix: r.fix });
      if (r.preparedTxs.resume?.nothingToDo) return setTransfer(r.transfer);
      await run(transfer.id, r.preparedTxs);
    } catch (e) {
      setErr({ reason: `Stopped: ${(e as Error).message}`, fix: (e as { fix?: string }).fix });
    } finally {
      setBusy(false);
    }
  }

  const e = est?.e;
  const feeRaw = e?.tokens?.feeRaw ?? e?.percentFeeRaw;
  const netRaw = e?.tokens?.netDeliveredRaw ?? e?.hopAmountRaw;

  return (
    <>
      <PageHead
        eyebrow={`YieldID · Send · MultiHopper ${CLUSTER}`}
        title="Routed send"
        lede="Send SOL or USDC to a wallet or a YieldID through MultiHopper's multi-hop routing. Your wallet signs every transaction; YieldID never holds the funds."
      />
      {CLUSTER === 'devnet' && <p className="yf-fine"><span className="yf-badge yf-badge--sample">Devnet</span> Test network: no real money moves. Set NEXT_PUBLIC_MULTIHOPPER_CLUSTER=mainnet to go live.</p>}
      {err && <p className="yf-error-text" role="alert">{err.reason} {err.fix ?? ''}</p>}

      <div className="yf-split">
        <section className="yf-card yf-stack" aria-labelledby="send-h">
          <h2 id="send-h" className="yf-h2">What to send</h2>
          <div className="yf-row" role="tablist" aria-label="Recipients">
            <button type="button" role="tab" aria-selected={mode === 'single'} className={`yf-btn ${mode === 'single' ? 'yf-btn--primary' : 'yf-btn--secondary'}`} onClick={() => setMode('single')}>One recipient</button>
            <button type="button" role="tab" aria-selected={mode === 'multi'} className={`yf-btn ${mode === 'multi' ? 'yf-btn--primary' : 'yf-btn--secondary'}`} onClick={() => setMode('multi')}>Multi-Send (up to 20)</button>
          </div>
          <div className="yf-fields">
            <div className="yf-field">
              <label htmlFor="s-token">Token</label>
              <div className="yf-inputwrap">
                <select id="s-token" className="yf-select" value={sym} onChange={(ev) => setSym(ev.target.value as Sym)}>
                  <option value="USDC">USDC</option>
                  <option value="SOL">SOL</option>
                </select>
              </div>
            </div>
            {mode === 'single' ? (
              <>
                <div className="yf-field">
                  <label htmlFor="s-to">To (Solana address or YieldID)</label>
                  <div className="yf-inputwrap"><input id="s-to" className="yf-input" placeholder="alice or 9xQe…" value={to} onChange={(ev) => setTo(ev.target.value)} autoComplete="off" /></div>
                </div>
                <div className="yf-field">
                  <label htmlFor="s-amt">Amount</label>
                  <div className="yf-inputwrap">
                    <input id="s-amt" className="yf-input" inputMode="decimal" value={amount} onChange={(ev) => setAmount(ev.target.value)} />
                    <span className="yf-inputwrap__unit">{sym}</span>
                  </div>
                </div>
              </>
            ) : (
              <div className="yf-field">
                <label htmlFor="s-list">One per line: recipient, amount</label>
                <textarea id="s-list" className="yf-input" rows={6} placeholder={'alice, 25\n9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin, 10'} value={list} onChange={(ev) => setList(ev.target.value)} />
              </div>
            )}
            <div className="yf-field">
              <label htmlFor="s-hops">Hops ({hops})</label>
              <input id="s-hops" type="range" min={3} max={10} value={hops} onChange={(ev) => setHops(Number(ev.target.value))} />
            </div>
          </div>
          <div className="yf-row">
            <button type="button" className="yf-btn yf-btn--secondary" disabled={busy} onClick={estimate}>Get quote</button>
            <button type="button" className="yf-btn yf-btn--primary" disabled={busy || !est || !wallet} onClick={send}>Sign and send</button>
          </div>
          {!wallet && <p className="yf-fine">Reconnect {shortAddress(address)} in your browser wallet to sign.</p>}
        </section>

        <aside className="yf-stack-6">
          <section className="yf-card yf-stack" aria-labelledby="q-h">
            <h2 id="q-h" className="yf-h2">Quote</h2>
            {!e ? (
              <p className="yf-fine">Get a quote to see the fee, what arrives, and the SOL your wallet needs up front.</p>
            ) : (
              <dl className="yf-kv">
                {est!.resolved.map((r) => (
                  <div key={r.address}><dt>{r.via ? `${r.via} (verified YieldID)` : 'Recipient'}</dt><dd className="yf-mono">{shortAddress(r.address)} · {r.amount} {sym}</dd></div>
                ))}
                <div><dt>Route fee ({(e.percentFeeBps / 100).toFixed(2)}%)</dt><dd>{feeRaw ? fromRaw(feeRaw, token.decimals) : '?'} {sym}</dd></div>
                <div><dt>Arrives</dt><dd>{netRaw ? fromRaw(netRaw, token.decimals) : '?'} {sym}</dd></div>
                <div><dt>Hop charge</dt><dd>{sol(e.totalFlatFeeLamports)} SOL</dd></div>
                {e.sol && <div><dt>SOL needed up front</dt><dd>{sol(e.sol.requiredSolUpFrontLamports)} SOL ({sol(e.sol.refundableLamports)} refunded)</dd></div>}
              </dl>
            )}
          </section>

          {steps.length > 0 && (
            <section className="yf-card yf-stack" aria-labelledby="p-h" aria-live="polite">
              <h2 id="p-h" className="yf-h2">Progress</h2>
              <ol className="yf-rows">
                {steps.map((s) => (
                  <li key={s.label}>
                    <span className={`yf-badge ${s.state === 'done' ? 'yf-badge--success' : s.state === 'failed' ? 'yf-badge--warning' : ''}`}>{s.state === 'signing' ? 'sign in wallet' : s.state}</span> {s.label}
                  </li>
                ))}
              </ol>
              {transfer && (
                <p className="yf-fine">
                  Transfer #{transfer.id} · {transfer.status}
                  {transfer.progress ? ` · hop ${transfer.progress.hopsCompleted}/${transfer.progress.hopsTotal}` : ''}
                  {transfer.lastError ? ` · ${transfer.lastError.message}` : ''}
                </p>
              )}
              {err && transfer && <button type="button" className="yf-btn yf-btn--secondary" disabled={busy} onClick={resume}>Resume</button>}
            </section>
          )}
        </aside>
      </div>
      <Disclaimer>
        Routing through hops does not erase public-chain history or guarantee anonymity. MultiHopper screens wallets for compliance and charges 0.5% plus a per-hop SOL charge; half the 0.5% goes to YieldID as the integrator. You sign every transaction yourself.
      </Disclaimer>
    </>
  );
}
