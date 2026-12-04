import type { UsageSummary } from './types';

/** Decimal string → base units, exactly (no floats). Rejects more decimals than the token has. */
export function toRaw(amount: string, decimals: number): string {
  const s = amount.trim();
  if (!/^\d+(\.\d+)?$/.test(s)) throw new Error('Amount must be a positive number like 12.5.');
  const [whole, frac = ''] = s.split('.');
  if (frac.length > decimals) throw new Error(`This token has ${decimals} decimal places.`);
  const raw = BigInt(whole + frac.padEnd(decimals, '0'));
  if (raw <= 0n) throw new Error('Amount must be more than zero.');
  return raw.toString();
}

/** Base units → decimal string, trailing zeros trimmed. */
export function fromRaw(raw: string | bigint, decimals: number): string {
  const v = BigInt(raw);
  const neg = v < 0n;
  const s = (neg ? -v : v).toString().padStart(decimals + 1, '0');
  const whole = s.slice(0, s.length - decimals);
  const frac = decimals ? s.slice(s.length - decimals).replace(/0+$/, '') : '';
  return `${neg ? '-' : ''}${whole}${frac ? `.${frac}` : ''}`;
}

/**
 * The bounty's qualifying-volume rule: collected MultiHopper percentage fees ÷ 0.0025
 * (the builder's 0.25% half of the 0.5% fee). Returned per mint in base units, so
 * the USD value is applied by whoever knows the price. Hops and Multi-Send
 * recipients never multiply it, because it is derived from fees, not transfer counts.
 */
export function qualifyingVolumeRaw(usage: Pick<UsageSummary, 'tokenFeesEarned'>): Array<{ tokenMint: string | null; tokenDecimals: number | null; feesEarnedRaw: string; qualifyingVolumeRaw: string }> {
  return usage.tokenFeesEarned.map((t) => ({
    tokenMint: t.tokenMint,
    tokenDecimals: t.tokenDecimals,
    feesEarnedRaw: t.amountRaw,
    // Assumes tokenFeesEarned is the integrator's 50% share of the 0.5% fee (how the
    // docs describe /usage earnings). Collected fees = earned × 2, and
    // collected ÷ 0.0025 = earned × 800. Cross-check with the MultiHopper dashboard.
    qualifyingVolumeRaw: (BigInt(t.amountRaw) * 800n).toString(),
  }));
}
