import { buildSiwsMessage, SIWS_STATEMENT } from '@shared/siws';
import bs58 from 'bs58';
import { api } from './api';
import { walletFor, type WalletKind, type WalletLink } from './wallet';

interface NonceReply {
  nonce: string;
  nonceToken: string;
  domain: string;
  uri: string;
  issuedAt: string;
  expirationTime: string;
}

export interface SignedIn {
  link: WalletLink;
  token: string;
  expiresAt: number;
}

/**
 * Sign-in-with-Solana, same message and same server checks as the web app
 * (lib/siws.ts, app/api/siws/verify). Connecting is a public-key read; the
 * signature proves the wallet without a transaction or an allowance.
 */
export async function signIn(kind: Exclude<WalletKind, 'watch'>): Promise<SignedIn> {
  const wallet = walletFor(kind)!;
  let nonce: NonceReply | null = null;
  let text = '';
  const { link, signature } = await wallet.connectAndSign(async (address) => {
    nonce = await api<NonceReply>('/api/siws/nonce', { method: 'POST', body: {} });
    text = buildSiwsMessage({
      domain: nonce.domain,
      address,
      statement: SIWS_STATEMENT,
      uri: nonce.uri,
      version: '1',
      chainId: 'mainnet',
      nonce: nonce.nonce,
      issuedAt: nonce.issuedAt,
      expirationTime: nonce.expirationTime,
    });
    return new TextEncoder().encode(text);
  });
  const n = nonce as NonceReply | null;
  if (!n) throw new Error('No sign-in message was built.');
  const res = await api<{ token: string; expiresIn: number }>('/api/siws/verify', {
    method: 'POST',
    body: { message: text, signature: bs58.encode(signature), address: link.address, nonceToken: n.nonceToken },
  });
  return { link, token: res.token, expiresAt: Date.now() + res.expiresIn * 1000 };
}
