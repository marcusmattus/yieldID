import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Check `x-multihopper-signature`: hex HMAC-SHA256 of the raw body with the
 * endpoint secret. Always pass the raw body, never re-serialised JSON.
 */
export function verifyWebhook(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature || !secret) return false;
  const expected = Buffer.from(createHmac('sha256', secret).update(rawBody).digest('hex'));
  const given = Buffer.from(signature.trim().toLowerCase());
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export const WEBHOOK_EVENTS = [
  'transfer.quote_created',
  'transfer.deposit_confirmed',
  'transfer.processing',
  'transfer.phase_changed',
  'transfer.hop_complete',
  'transfer.completed',
  'transfer.failed',
  'transfer.expired',
  'transfer.refunded',
  'transfer.recoverable',
  'transfer.rescued',
  'transfer.rent_reclaimed',
  'payout.completed',
] as const;
