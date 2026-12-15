import { transact } from '@solana-mobile/mobile-wallet-adapter-protocol';
import { Buffer } from 'buffer';
import bs58 from 'bs58';
import { APP_IDENTITY } from '../config';
import { secure } from '../storage';
import { WalletCancelled, type WalletLink } from './types';

/**
 * Solana Mobile Wallet Adapter (Android). Works with any MWA wallet on the
 * phone: Phantom, Solflare, Backpack, Seed Vault on Saga and Seeker.
 * Sign-in connects and signs in one wallet session, so the person sees one prompt.
 */
const AUTH_KEY = 'yid.mwa.auth';
const CHAIN = 'solana:mainnet';

interface StoredAuth {
  authToken: string;
  addressB64: string;
  label: string;
}

function toBase58(b64: string): string {
  return bs58.encode(Buffer.from(b64, 'base64'));
}

function cancelled(e: unknown): boolean {
  const m = String((e as Error)?.message ?? e).toLowerCase();
  return m.includes('declined') || m.includes('cancel') || m.includes('not_signed') || m.includes('authorization request failed');
}

/** Connect, then sign the message built from the connected address, in one wallet session. */
export async function connectAndSign(build: (address: string) => Promise<Uint8Array>): Promise<{ link: WalletLink; message: Uint8Array; signature: Uint8Array }> {
  try {
    return await transact(async (wallet) => {
      const auth = await wallet.authorize({ identity: APP_IDENTITY, chain: CHAIN });
      const account = auth.accounts[0];
      const addressB64 = account.address as string;
      const address = toBase58(addressB64);
      const label = ('label' in account && account.label) || 'Solana wallet';
      await secure.setJson(AUTH_KEY, { authToken: auth.auth_token, addressB64, label } satisfies StoredAuth);

      const message = await build(address);
      const { signed_payloads } = await wallet.signMessages({
        addresses: [addressB64],
        payloads: [Buffer.from(message).toString('base64')],
      });
      // Wallets return the signed payload; the ed25519 signature is its last 64 bytes.
      const signed = Buffer.from(signed_payloads[0], 'base64');
      const signature = new Uint8Array(signed.subarray(signed.length - 64));
      return { link: { kind: 'mwa' as const, address, label }, message, signature };
    });
  } catch (e) {
    if (cancelled(e)) throw new WalletCancelled();
    throw e;
  }
}

/** Sign one more message later (e.g. linking a wallet) with the stored authorization. */
export async function signMessage(message: Uint8Array): Promise<Uint8Array> {
  const stored = await secure.getJson<StoredAuth>(AUTH_KEY);
  try {
    return await transact(async (wallet) => {
      const auth = await wallet.authorize({ identity: APP_IDENTITY, chain: CHAIN, auth_token: stored?.authToken });
      const addressB64 = (auth.accounts[0].address as string) ?? stored?.addressB64;
      await secure.setJson(AUTH_KEY, { authToken: auth.auth_token, addressB64, label: stored?.label ?? 'Solana wallet' });
      const { signed_payloads } = await wallet.signMessages({ addresses: [addressB64], payloads: [Buffer.from(message).toString('base64')] });
      const signed = Buffer.from(signed_payloads[0], 'base64');
      return new Uint8Array(signed.subarray(signed.length - 64));
    });
  } catch (e) {
    if (cancelled(e)) throw new WalletCancelled();
    throw e;
  }
}

export async function disconnect(): Promise<void> {
  const stored = await secure.getJson<StoredAuth>(AUTH_KEY);
  await secure.del(AUTH_KEY);
  if (!stored) return;
  try {
    await transact((wallet) => wallet.deauthorize({ auth_token: stored.authToken }));
  } catch {
    // The wallet may be gone; the local authorization is already forgotten.
  }
}
