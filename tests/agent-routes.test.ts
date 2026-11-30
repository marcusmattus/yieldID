import { beforeEach, describe, expect, it, vi } from 'vitest';

// The routes read the owner from the session cookie; tests set it directly.
let sessionAddress: string | null = null;
vi.mock('@/lib/server/session', () => ({
  getSession: async () => (sessionAddress ? { address: sessionAddress, exp: Date.now() + 60_000 } : null),
}));

import { MemoryStore, setStore } from '@/lib/agent/store';
import { setIssuer } from '@/lib/card';
import { SandboxIssuer } from '@/lib/card/sandbox';
import * as keysRoute from '@/app/api/agent/keys/route';
import * as killRoute from '@/app/api/agent/kill/route';
import * as meRoute from '@/app/api/agent/me/route';
import * as proposalsRoute from '@/app/api/agent/pot/proposals/route';
import * as cardsRoute from '@/app/api/agent/cards/route';
import * as cardRoute from '@/app/api/agent/cards/[id]/route';
import * as provisionRoute from '@/app/api/agent/cards/[id]/provision/route';
import * as authorizeRoute from '@/app/api/agent/x402/authorize/route';
import * as ratesRoute from '@/app/api/x402/rates/route';
import * as mcpRoute from '@/app/api/mcp/route';
import { NextRequest } from 'next/server';
import { USDC_MINT } from '@/lib/chain';

const OWNER = '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin';
const BASE = 'http://yieldid.test';

function req(path: string, init: { method?: string; key?: string; body?: unknown; headers?: Record<string, string> } = {}) {
  const headers: Record<string, string> = { ...(init.headers ?? {}) };
  if (init.key) headers.authorization = `Bearer ${init.key}`;
  if (init.body !== undefined) headers['content-type'] = 'application/json';
  return new NextRequest(`${BASE}${path}`, { method: init.method ?? 'GET', headers, body: init.body === undefined ? undefined : JSON.stringify(init.body) });
}
const params = (id: string) => ({ params: Promise.resolve({ id }) });

async function newKey(scopes: string[], caps = { perTxCapUsdc: 1, dailyCapUsdc: 2 }) {
  sessionAddress = OWNER;
  const res = await keysRoute.POST(req('/api/agent/keys', { method: 'POST', body: { label: 'test', scopes, expiresInDays: 7, ...caps } }));
  const json = await res.json();
  expect(json.ok).toBe(true);
  sessionAddress = null; // agents call without a session
  return json.secret as string;
}

beforeEach(() => {
  setStore(new MemoryStore());
  setIssuer(new SandboxIssuer());
  sessionAddress = null;
  for (const k of ['X402_FACILITATOR_URL', 'X402_PAY_TO', 'X402_FEE_PAYER', 'X402_NETWORK']) delete process.env[k];
});

describe('owner-only key management', () => {
  it('refuses key creation without a signed-in owner', async () => {
    const res = await keysRoute.POST(req('/api/agent/keys', { method: 'POST', body: { label: 'x', scopes: ['pot:read'] } }));
    expect(res.status).toBe(401);
  });

  it('shows the secret once and never lists it or its hash', async () => {
    const secret = await newKey(['pot:read']);
    sessionAddress = OWNER;
    const list = await (await keysRoute.GET()).json();
    const text = JSON.stringify(list);
    expect(text).not.toContain(secret.split('_').pop());
    expect(text).not.toContain('secretHash');
    expect(list.keys).toHaveLength(1);
  });

  it('an API key cannot create more keys', async () => {
    const secret = await newKey(['pot:read', 'pot:propose', 'x402:pay', 'card:read', 'card:manage']);
    const res = await keysRoute.POST(req('/api/agent/keys', { method: 'POST', key: secret, body: { label: 'escalate', scopes: ['x402:pay'] } }));
    expect(res.status).toBe(401);
  });

  it('revoked keys stop working on the next call', async () => {
    const secret = await newKey(['pot:read']);
    expect((await meRoute.GET(req('/api/agent/me', { key: secret }))).status).toBe(200);
    sessionAddress = OWNER;
    const id = secret.split('_')[2];
    expect((await keysRoute.DELETE(req(`/api/agent/keys?id=${id}`, { method: 'DELETE' }))).status).toBe(200);
    expect((await meRoute.GET(req('/api/agent/me', { key: secret }))).status).toBe(401);
  });

  it('the kill switch pauses every key until the owner releases it', async () => {
    const secret = await newKey(['pot:read']);
    sessionAddress = OWNER;
    await killRoute.POST(req('/api/agent/kill', { method: 'POST', body: { on: true } }));
    expect((await meRoute.GET(req('/api/agent/me', { key: secret }))).status).toBe(403);
    await killRoute.POST(req('/api/agent/kill', { method: 'POST', body: { on: false } }));
    expect((await meRoute.GET(req('/api/agent/me', { key: secret }))).status).toBe(200);
  });
});

describe('scope boundaries', () => {
  it('a read-only key cannot propose, issue cards or pay', async () => {
    const secret = await newKey(['pot:read', 'card:read']);
    const propose = await proposalsRoute.POST(req('/api/agent/pot/proposals', { method: 'POST', key: secret, body: { kind: 'deposit', venueId: 'venue-b', amountUsdc: 1 } }));
    expect(propose.status).toBe(403);
    expect((await propose.json()).fix).toMatch(/pot:propose/);
    const issue = await cardsRoute.POST(req('/api/agent/cards', { method: 'POST', key: secret, body: { spendLimitUsdc: 10 } }));
    expect(issue.status).toBe(403);
    const pay = await authorizeRoute.POST(req('/api/agent/x402/authorize', { method: 'POST', key: secret, body: { amountMicro: '1', payTo: 'x', resource: 'r', network: 'solana', asset: USDC_MINT } }));
    expect(pay.status).toBe(403);
  });

  it('an x402 payment over the key cap is refused with the failed check', async () => {
    const secret = await newKey(['x402:pay']);
    const res = await authorizeRoute.POST(req('/api/agent/x402/authorize', { method: 'POST', key: secret, body: { amountMicro: '1500000', payTo: 'x', resource: 'r', network: 'solana', asset: USDC_MINT } }));
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.checks.find((c: { id: string }) => c.id === 'per_tx').pass).toBe(false);
  });

  it('refuses x402 authorisation for a non-USDC asset', async () => {
    const secret = await newKey(['x402:pay']);
    const res = await authorizeRoute.POST(req('/api/agent/x402/authorize', { method: 'POST', key: secret, body: { amountMicro: '10', payTo: 'x', resource: 'r', network: 'solana', asset: 'So11111111111111111111111111111111111111112' } }));
    expect((await res.json()).ok).toBe(false);
  });
});

describe('cards', () => {
  it('an agent can freeze but not close a card, and cannot add it to a phone wallet', async () => {
    const secret = await newKey(['card:read', 'card:manage']);
    const card = (await (await cardsRoute.POST(req('/api/agent/cards', { method: 'POST', key: secret, body: { label: 'Agent', spendLimitUsdc: 20 } }))).json()).card;
    expect(card.sandbox).toBe(true);

    const freeze = await cardRoute.PATCH(req(`/api/agent/cards/${card.id}`, { method: 'PATCH', key: secret, body: { status: 'frozen' } }), params(card.id));
    expect((await freeze.json()).card.status).toBe('frozen');

    const close = await cardRoute.PATCH(req(`/api/agent/cards/${card.id}`, { method: 'PATCH', key: secret, body: { status: 'closed' } }), params(card.id));
    expect(close.status).toBe(400);

    const provision = await provisionRoute.POST(req(`/api/agent/cards/${card.id}/provision`, { method: 'POST', key: secret, body: { wallet: 'apple_pay' } }), params(card.id));
    expect(provision.status).toBe(403);
  });

  it('the owner can provision to Apple Pay from their own session', async () => {
    sessionAddress = OWNER;
    const card = (await (await cardsRoute.POST(req('/api/agent/cards', { method: 'POST', body: { spendLimitUsdc: 20 } }))).json()).card;
    const res = await provisionRoute.POST(req(`/api/agent/cards/${card.id}/provision`, { method: 'POST', body: { wallet: 'apple_pay', certificates: ['Y2VydA=='], nonce: 'bm9uY2U=', nonceSignature: 'c2ln' } }), params(card.id));
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, wallet: 'apple_pay', sandbox: true });
  });

  it('one owner cannot touch another owner\'s card', async () => {
    sessionAddress = OWNER;
    const card = (await (await cardsRoute.POST(req('/api/agent/cards', { method: 'POST', body: { spendLimitUsdc: 20 } }))).json()).card;
    sessionAddress = 'So11111111111111111111111111111111111111112';
    const res = await cardRoute.PATCH(req(`/api/agent/cards/${card.id}`, { method: 'PATCH', body: { status: 'frozen' } }), params(card.id));
    expect(res.status).toBe(400);
    expect((await res.json()).reason).toMatch(/not found/);
  });
});

describe('x402 paywall route', () => {
  it('answers 503 with a fix when not configured', async () => {
    const res = await ratesRoute.GET(new Request(`${BASE}/api/x402/rates`));
    expect(res.status).toBe(503);
    expect((await res.json()).fix).toMatch(/X402_PAY_TO/);
  });

  it('answers 402 with Solana USDC requirements when configured and unpaid', async () => {
    process.env.X402_FACILITATOR_URL = 'https://facilitator.test';
    process.env.X402_PAY_TO = OWNER;
    process.env.X402_FEE_PAYER = '2wKupLR9q6wXYppw8Gr2NvWxKBUqm4PPJKkQfoxHDBg4';
    process.env.X402_NETWORK = 'solana';
    const res = await ratesRoute.GET(new Request(`${BASE}/api/x402/rates`));
    expect(res.status).toBe(402);
    const body = await res.json();
    expect(body.accepts[0]).toMatchObject({ scheme: 'exact', network: 'solana', payTo: OWNER, asset: USDC_MINT, maxAmountRequired: '10000' });
  });
});

describe('remote MCP endpoint', () => {
  const rpc = (key: string | undefined, method: string, id = 1) =>
    new Request(`${BASE}/api/mcp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(key ? { authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify({ jsonrpc: '2.0', id, method, params: method === 'initialize' ? { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } : {} }),
    });

  it('refuses a request without a valid key', async () => {
    expect((await mcpRoute.POST(rpc(undefined, 'initialize'))).status).toBe(401);
  });

  it('initialises with a valid key and does not offer x402_fetch remotely', async () => {
    const secret = await newKey(['pot:read']);
    const init = await mcpRoute.POST(rpc(secret, 'initialize'));
    expect(init.status).toBe(200);
    expect((await init.json()).result.serverInfo.name).toBe('yieldid');
    const list = await mcpRoute.POST(rpc(secret, 'tools/list', 2));
    const names = (await list.json()).result.tools.map((t: { name: string }) => t.name);
    expect(names).toContain('pot_status');
    expect(names).not.toContain('x402_fetch');
  });
});
