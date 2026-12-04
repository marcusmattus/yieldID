import 'server-only';
import { NextResponse } from 'next/server';
import { MultiHopperClient, MultiHopperError } from '@/lib/multihopper/client';
import type { MultiHopperCluster } from '@/lib/multihopper/types';
import { seal, unseal } from './session';

export function multihopperCluster(): MultiHopperCluster {
  return process.env.NEXT_PUBLIC_MULTIHOPPER_CLUSTER === 'mainnet' ? 'mainnet' : 'devnet';
}

export function multihopper(): MultiHopperClient {
  return new MultiHopperClient({ apiKey: process.env.MULTIHOPPER_API_KEY ?? '', cluster: multihopperCluster() });
}

/**
 * A send ticket ties a MultiHopper transfer id to the wallet that created it, so
 * one signed-in wallet cannot prepare, confirm or read another's transfer through us.
 */
interface Ticket {
  t: number;
  owner: string;
  exp: number;
}
const TICKET_TTL_MS = 1000 * 60 * 60 * 24 * 31;

export function sendTicket(transferId: number, owner: string): string {
  return seal({ t: transferId, owner, exp: Date.now() + TICKET_TTL_MS } satisfies Ticket);
}

export function readTicket(token: string | null | undefined, transferId: number, owner: string): boolean {
  const t = unseal<Ticket>(token ?? undefined);
  return !!t && t.t === transferId && t.owner === owner;
}

export function mhError(e: unknown) {
  if (e instanceof MultiHopperError) {
    return NextResponse.json({ ok: false, code: e.code, reason: e.message, fix: e.fix }, { status: e.status >= 400 && e.status < 600 ? e.status : 502 });
  }
  return NextResponse.json({ ok: false, reason: (e as Error).message ?? 'Unexpected error.', fix: 'Try again.' }, { status: 500 });
}
