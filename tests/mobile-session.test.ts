import { generateKeyPairSync, sign } from 'node:crypto';
import { beforeAll, describe, expect, it, vi } from 'vitest';

// next/headers needs a request scope; tests feed it the request under test.
let currentHeaders = new Headers();
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => undefined }),
  headers: async () => currentHeaders,
}));

import { NextRequest } from 'next/server';
import * as nonceRoute from '@/app/api/siws/nonce/route';
import * as verifyRoute from '@/app/api/siws/verify/route';
import { bytesToBase58 } from '@/lib/base58';
import { getSession } from '@/lib/server/session';
import { buildSiwsMessage, SIWS_STATEMENT } from '@/lib/siws';

const HOST = 'yieldid.test';

function keypair() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const raw = Buffer.from(publicKey.export({ format: 'jwk' }).x as string, 'base64url');
  return { address: bytesToBase58(new Uint8Array(raw)), privateKey };
}

function post(path: string, body: unknown, mobile = true) {
  const headers: Record<string, string> = { host: HOST, 'content-type': 'application/json', 'x-forwarded-proto': 'https' };
  if (mobile) headers['x-yid-client'] = 'mobile';
  return new NextRequest(`https://${HOST}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
}

async function signIn(kp: ReturnType<typeof keypair>, mobile = true) {
  const n = await (await nonceRoute.POST(post('/api/siws/nonce', {}, mobile))).json();
  const message = buildSiwsMessage({
    domain: n.domain,
    address: kp.address,
    statement: SIWS_STATEMENT,
    uri: n.uri,
    version: '1',
    chainId: 'mainnet',
    nonce: n.nonce,
    issuedAt: n.issuedAt,
    expirationTime: n.expirationTime,
  });
  const signature = bytesToBase58(new Uint8Array(sign(null, Buffer.from(message), kp.privateKey)));
  return { n, message, signature };
}

describe('mobile sign-in (Bearer session)', () => {
  beforeAll(() => {
    process.env.SESSION_SECRET = 'x'.repeat(40);
  });

  it('returns a nonce token and a session token to the mobile client, and getSession accepts the Bearer', async () => {
    const kp = keypair();
    const { n, message, signature } = await signIn(kp);
    expect(typeof n.nonceToken).toBe('string');
    const res = await verifyRoute.POST(post('/api/siws/verify', { message, signature, address: kp.address, nonceToken: n.nonceToken }));
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(typeof json.token).toBe('string');

    currentHeaders = new Headers({ authorization: `Bearer ${json.token}` });
    expect((await getSession())?.address).toBe(kp.address);
  });

  it('does not hand tokens to the web client', async () => {
    const n = await (await nonceRoute.POST(post('/api/siws/nonce', {}, false))).json();
    expect(n.nonceToken).toBeUndefined();
  });

  it('rejects a nonce token from the body when the request is not from the mobile client', async () => {
    const kp = keypair();
    const { n, message, signature } = await signIn(kp);
    const res = await verifyRoute.POST(post('/api/siws/verify', { message, signature, address: kp.address, nonceToken: n.nonceToken }, false));
    expect(res.status).toBe(400);
  });

  it('rejects a signature from another key', async () => {
    const kp = keypair();
    const { n, message } = await signIn(kp);
    const other = keypair();
    const badSig = bytesToBase58(new Uint8Array(sign(null, Buffer.from(message), other.privateKey)));
    const res = await verifyRoute.POST(post('/api/siws/verify', { message, signature: badSig, address: kp.address, nonceToken: n.nonceToken }));
    expect(res.status).toBe(401);
  });

  it('ignores a Bearer that is not a sealed session (for example an agent key)', async () => {
    currentHeaders = new Headers({ authorization: 'Bearer yid_sk_live_notasession' });
    expect(await getSession()).toBeNull();
  });
});
