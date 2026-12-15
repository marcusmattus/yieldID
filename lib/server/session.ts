import 'server-only';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies, headers } from 'next/headers';

export const SESSION_COOKIE = 'yid_session';
export const NONCE_COOKIE = 'yid_nonce';
const SESSION_TTL_SEC = 60 * 60 * 12;
export const NONCE_TTL_SEC = 60 * 10;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) {
    throw new Error('SESSION_SECRET is missing or shorter than 32 characters. Set it in .env.local.');
  }
  return s;
}

function sign(payload: string): string {
  return createHmac('sha256', secret()).update(payload).digest('base64url');
}

export function seal(data: object): string {
  const payload = Buffer.from(JSON.stringify(data)).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function unseal<T>(token: string | undefined): T | null {
  if (!token) return null;
  const [payload, mac] = token.split('.');
  if (!payload || !mac) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString()) as T & { exp?: number };
    if (typeof data.exp === 'number' && Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

export function newNonce(): string {
  return randomBytes(16).toString('hex');
}

export interface Session {
  address: string;
  exp: number;
}

/** Header the mobile app sends so sign-in returns tokens in the body instead of relying on a cookie jar. */
export const MOBILE_CLIENT_HEADER = 'x-yid-client';

export function isMobileClient(h: Headers): boolean {
  return h.get(MOBILE_CLIENT_HEADER) === 'mobile';
}

/** Session from the cookie (web) or from `Authorization: Bearer <token>` (mobile app). Same sealed token either way. */
export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  const fromCookie = unseal<Session>(jar.get(SESSION_COOKIE)?.value);
  if (fromCookie) return fromCookie;
  const auth = (await headers()).get('authorization') ?? '';
  // Agent keys also use Bearer, but they are not sealed with SESSION_SECRET, so unseal rejects them.
  if (!auth.toLowerCase().startsWith('bearer ')) return null;
  const s = unseal<Session>(auth.slice(7).trim());
  return s && typeof s.address === 'string' ? s : null;
}

export function sessionToken(address: string): { token: string; maxAge: number } {
  return { token: seal({ address, exp: Date.now() + SESSION_TTL_SEC * 1000 }), maxAge: SESSION_TTL_SEC };
}
