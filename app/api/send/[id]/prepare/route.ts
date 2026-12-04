import { NextResponse, type NextRequest } from 'next/server';
import { getSession } from '@/lib/server/session';
import { mhError, multihopper, readTicket } from '@/lib/server/multihopper';

/**
 * Fresh transactions for a transfer whose blockhash expired mid-signing.
 * MultiHopper's resume block skips steps already on chain.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ ok: false, reason: 'Not signed in.', fix: 'Sign in again.' }, { status: 401 });
  const id = Number((await params).id);
  const body = (await req.json().catch(() => ({}))) as { ticket?: string };
  if (!Number.isSafeInteger(id) || !readTicket(body.ticket, id, session.address)) {
    return NextResponse.json({ ok: false, reason: 'Not your transfer.', fix: 'Open it from the wallet that sent it.' }, { status: 403 });
  }
  try {
    const prepared = await multihopper().prepare(id);
    return NextResponse.json({ ok: true, transfer: prepared.transfer, preparedTxs: prepared.preparedTxs });
  } catch (e) {
    return mhError(e);
  }
}
