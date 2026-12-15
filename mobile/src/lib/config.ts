/**
 * Build-time config. EXPO_PUBLIC_* values are inlined into the bundle, so
 * nothing secret belongs here. Set them in mobile/.env or in eas.json.
 */
export const API_BASE = (process.env.EXPO_PUBLIC_API_BASE ?? '').replace(/\/$/, '');
export const SOLANA_RPC = process.env.EXPO_PUBLIC_SOLANA_RPC ?? 'https://api.mainnet-beta.solana.com';

/** Circle's USDC mint on Solana mainnet (same constant as lib/chain.ts on the web). */
export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

export const APP_IDENTITY = {
  name: 'YieldID',
  uri: API_BASE || 'https://yieldid.app',
  icon: 'brand/favicon.svg',
} as const;

export const SCHEME = 'yieldid';

export function apiConfigured(): boolean {
  return API_BASE.startsWith('http');
}
