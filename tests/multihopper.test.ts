import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { fromRaw, qualifyingVolumeRaw, toRaw } from '../lib/multihopper/amounts';
import { MultiHopperClient, MultiHopperError } from '../lib/multihopper/client';
import { verifyWebhook } from '../lib/multihopper/webhook';

type Call = { url: string; init: RequestInit };

function fakeFetch(responses: Array<{ status: number; body: unknown; headers?: Record<string, string> }>) {
  const calls: Call[] = [];
  const f = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const r = responses.shift()!;
    return new Response(JSON.stringify(r.body), { status: r.status, headers: r.headers });
  }) as unknown as typeof fetch;
  return { f, calls };
}

const client = (f: typeof fetch) => new MultiHopperClient({ apiKey: 'mh_test_abc', cluster: 'devnet', fetch: f, idempotencyKey: () => 'idem-12345678' });

describe('MultiHopperClient', () => {
  it('sends the key and an idempotency key on POST, to the devnet base', async () => {
    const { f, calls } = fakeFetch([{ status: 200, body: { percentFeeBps: 50 } }]);
    await client(f).estimate({ tokenMint: 'So11111111111111111111111111111111111111112', amountRaw: '1000000000', hops: 5 });
    expect(calls[0].url).toBe('https://devnet.multihopper.com/api/v1/transfers/estimate');
    const h = calls[0].init.headers as Record<string, string>;
    expect(h['x-api-key']).toBe('mh_test_abc');
    expect(h['Idempotency-Key']).toBe('idem-12345678');
    expect(JSON.parse(calls[0].init.body as string).hops).toBe(5);
  });

  it('uses the mainnet base and no idempotency key on GET', async () => {
    const { f, calls } = fakeFetch([{ status: 200, body: { id: 7, status: 'processing' } }]);
    const c = new MultiHopperClient({ apiKey: 'mh_live_x', cluster: 'mainnet', fetch: f });
    const t = await c.getTransfer(7);
    expect(t.status).toBe('processing');
    expect(calls[0].url).toBe('https://multihopper.com/api/v1/transfers/7');
    expect((calls[0].init.headers as Record<string, string>)['Idempotency-Key']).toBeUndefined();
  });

  it('maps MH error codes to a fix the person can act on', async () => {
    const { f } = fakeFetch([{ status: 409, body: { error: { code: 'MH_040', message: 'tier shifted' } } }]);
    const err = await client(f).prepare(42).catch((e) => e);
    expect(err).toBeInstanceOf(MultiHopperError);
    expect(err.code).toBe('MH_040');
    expect(err.status).toBe(409);
    expect(err.fix).toMatch(/fresh quote/);
  });

  it('reads Retry-After on rate limits', async () => {
    const { f } = fakeFetch([{ status: 429, body: { error: { code: 'MH_004', message: 'slow down' } }, headers: { 'retry-after': '12' } }]);
    const err = await client(f).usage().catch((e) => e);
    expect(err.retryAfterSec).toBe(12);
  });

  it('refuses a transfer with both or neither recipient forms', () => {
    const { f } = fakeFetch([]);
    const base = { tokenMint: 'm', amountRaw: '1', amountTokens: '1', sourceOwner: 's' };
    expect(() => client(f).createTransfer(base)).toThrow(MultiHopperError);
    expect(() => client(f).createTransfer({ ...base, recipientWallet: 'r', destinations: [{ wallet: 'r', amountRaw: '1' }] })).toThrow(MultiHopperError);
  });

  it('refuses to start without an API key', () => {
    expect(() => new MultiHopperClient({ apiKey: '', cluster: 'devnet' })).toThrow(/not configured/);
  });
});

describe('amounts', () => {
  it('converts decimals exactly, without floats', () => {
    expect(toRaw('1', 6)).toBe('1000000');
    expect(toRaw('0.1', 9)).toBe('100000000');
    expect(toRaw('123456789.123456', 6)).toBe('123456789123456');
    expect(fromRaw('100000000', 9)).toBe('0.1');
    expect(fromRaw('1500000', 6)).toBe('1.5');
    expect(fromRaw('0', 6)).toBe('0');
  });
  it('rejects bad amounts', () => {
    expect(() => toRaw('1.0000001', 6)).toThrow(/decimal/);
    expect(() => toRaw('-1', 6)).toThrow();
    expect(() => toRaw('0', 6)).toThrow(/more than zero/);
    expect(() => toRaw('1e3', 6)).toThrow();
  });
  it('derives qualifying volume as collected fees ÷ 0.0025', () => {
    // 2.5 USDC earned (the 0.25% half) = 5 USDC collected = 2,000 USDC qualifying volume.
    const q = qualifyingVolumeRaw({ tokenFeesEarned: [{ tokenMint: 'usdc', tokenDecimals: 6, amountRaw: '2500000' }] });
    expect(q[0].qualifyingVolumeRaw).toBe('2000000000');
  });
});

describe('verifyWebhook', () => {
  const secret = 'whsec_test';
  const body = '{"event":"transfer.completed","data":{"id":1}}';
  const sig = createHmac('sha256', secret).update(body).digest('hex');
  it('accepts the right signature and rejects tampering', () => {
    expect(verifyWebhook(body, sig, secret)).toBe(true);
    expect(verifyWebhook(body.replace('1', '2'), sig, secret)).toBe(false);
    expect(verifyWebhook(body, null, secret)).toBe(false);
    expect(verifyWebhook(body, sig, '')).toBe(false);
  });
});
