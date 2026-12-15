import { SOLANA_RPC, USDC_MINT } from './config';

/**
 * Minimal Solana JSON-RPC over fetch. The phone reads the wallet's own
 * balances and history straight from chain; nothing is custodied by YieldID.
 */
let id = 0;
async function call<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(SOLANA_RPC, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }),
  });
  if (!res.ok) throw new Error(`RPC ${method} answered HTTP ${res.status}`);
  const json = (await res.json()) as { result?: T; error?: { message: string } };
  if (json.error) throw new Error(`RPC ${method}: ${json.error.message}`);
  return json.result as T;
}

export interface Balances {
  usdc: number;
  sol: number;
  at: number;
}

export async function readBalances(owner: string): Promise<Balances> {
  const [lamports, tokens] = await Promise.all([
    call<{ value: number }>('getBalance', [owner, { commitment: 'confirmed' }]),
    call<{ value: Array<{ account: { data: { parsed: { info: { tokenAmount: { uiAmountString: string } } } } } }> }>(
      'getTokenAccountsByOwner',
      [owner, { mint: USDC_MINT }, { encoding: 'jsonParsed', commitment: 'confirmed' }],
    ),
  ]);
  let usdc = 0;
  for (const acc of tokens.value) usdc += Number(acc.account.data.parsed.info.tokenAmount.uiAmountString);
  return { usdc, sol: lamports.value / 1e9, at: Date.now() };
}

export interface SignatureInfo {
  signature: string;
  slot: number;
  blockTime: number | null;
  err: unknown;
  memo: string | null;
}

export function readActivity(owner: string, limit = 25): Promise<SignatureInfo[]> {
  return call<SignatureInfo[]>('getSignaturesForAddress', [owner, { limit, commitment: 'confirmed' }]);
}

export function explorerTx(sig: string): string {
  return `https://solscan.io/tx/${sig}`;
}

export function explorerAccount(addr: string): string {
  return `https://solscan.io/account/${addr}`;
}
