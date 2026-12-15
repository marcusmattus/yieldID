import { Buffer } from 'buffer';
import bs58 from 'bs58';
import * as Linking from 'expo-linking';
import nacl from 'tweetnacl';
import { APP_IDENTITY, SCHEME } from '../config';
import { secure } from '../storage';
import { WalletCancelled, type WalletLink } from './types';

/**
 * Phantom deeplinks (iOS and Android): https://docs.phantom.com/phantom-deeplinks
 * The app opens Phantom with an encrypted request; Phantom redirects back to
 * yieldid://phantom/<action> with an encrypted reply. The box keypair and the
 * Phantom session stay in the keychain.
 */
const KEY = 'yid.phantom';
const BASE = 'https://phantom.app/ul/v1';
const TIMEOUT_MS = 5 * 60_000;

interface Stored {
  dappSecret: string; // base58 box secret key
  dappPublic: string; // base58 box public key
  phantomPublic?: string;
  session?: string;
  address?: string;
}

async function keys(): Promise<Stored> {
  const s = await secure.getJson<Stored>(KEY);
  if (s?.dappSecret) return s;
  const kp = nacl.box.keyPair();
  const fresh: Stored = { dappSecret: bs58.encode(kp.secretKey), dappPublic: bs58.encode(kp.publicKey) };
  await secure.setJson(KEY, fresh);
  return fresh;
}

function shared(s: Stored): Uint8Array {
  if (!s.phantomPublic) throw new Error('Not connected to Phantom.');
  return nacl.box.before(bs58.decode(s.phantomPublic), bs58.decode(s.dappSecret));
}

function decrypt<T>(data: string, nonce: string, sharedKey: Uint8Array): T {
  const opened = nacl.box.open.after(bs58.decode(data), bs58.decode(nonce), sharedKey);
  if (!opened) throw new Error('Could not decrypt the reply from Phantom.');
  return JSON.parse(Buffer.from(opened).toString('utf8')) as T;
}

function encrypt(payload: object, sharedKey: Uint8Array): { nonce: string; payload: string } {
  const nonce = nacl.randomBytes(24);
  const box = nacl.box.after(Buffer.from(JSON.stringify(payload)), nonce, sharedKey);
  return { nonce: bs58.encode(nonce), payload: bs58.encode(box) };
}

/** Open Phantom and wait for its redirect to yieldid://phantom/<action>. */
function roundTrip(action: string, params: Record<string, string>): Promise<Record<string, string>> {
  const redirect = Linking.createURL(`phantom/${action}`, { scheme: SCHEME });
  const url = `${BASE}/${action}?${new URLSearchParams({ ...params, redirect_link: redirect }).toString()}`;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      sub.remove();
      reject(new WalletCancelled('Phantom did not answer. Try again.'));
    }, TIMEOUT_MS);
    const sub = Linking.addEventListener('url', ({ url: back }) => {
      if (!back.includes(`phantom/${action}`)) return;
      clearTimeout(timer);
      sub.remove();
      const q = Linking.parse(back).queryParams ?? {};
      const flat: Record<string, string> = {};
      for (const [k, v] of Object.entries(q)) if (typeof v === 'string') flat[k] = v;
      if (flat.errorCode) {
        reject(flat.errorCode === '4001' ? new WalletCancelled() : new Error(flat.errorMessage ?? `Phantom error ${flat.errorCode}`));
      } else resolve(flat);
    });
    Linking.openURL(url).catch((e) => {
      clearTimeout(timer);
      sub.remove();
      reject(new Error(`Could not open Phantom (${(e as Error).message}). Is it installed?`));
    });
  });
}

export async function connect(): Promise<WalletLink> {
  const s = await keys();
  const reply = await roundTrip('connect', {
    app_url: APP_IDENTITY.uri,
    dapp_encryption_public_key: s.dappPublic,
    cluster: 'mainnet-beta',
  });
  const next: Stored = { ...s, phantomPublic: reply.phantom_encryption_public_key };
  const data = decrypt<{ public_key: string; session: string }>(reply.data, reply.nonce, shared(next));
  next.session = data.session;
  next.address = data.public_key;
  await secure.setJson(KEY, next);
  return { kind: 'phantom', address: data.public_key, label: 'Phantom' };
}

export async function signMessage(message: Uint8Array): Promise<Uint8Array> {
  const s = await keys();
  if (!s.session) throw new Error('Connect Phantom first.');
  const key = shared(s);
  const { nonce, payload } = encrypt({ message: bs58.encode(message), session: s.session, display: 'utf8' }, key);
  const reply = await roundTrip('signMessage', { dapp_encryption_public_key: s.dappPublic, nonce, payload });
  const data = decrypt<{ signature: string }>(reply.data, reply.nonce, key);
  return bs58.decode(data.signature);
}

export async function connectAndSign(build: (address: string) => Promise<Uint8Array>) {
  const link = await connect();
  const message = await build(link.address);
  const signature = await signMessage(message);
  return { link, message, signature };
}

export async function disconnect(): Promise<void> {
  const s = await secure.getJson<Stored>(KEY);
  await secure.del(KEY);
  if (!s?.session || !s.phantomPublic) return;
  try {
    const { nonce, payload } = encrypt({ session: s.session }, shared(s));
    const redirect = Linking.createURL('phantom/disconnect', { scheme: SCHEME });
    await Linking.openURL(`${BASE}/disconnect?${new URLSearchParams({ dapp_encryption_public_key: s.dappPublic, nonce, payload, redirect_link: redirect })}`);
  } catch {
    // Local keys are already gone; Phantom forgets the session on its side too.
  }
}
