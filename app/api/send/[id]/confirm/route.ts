import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/server/session';
import { mhError, multihopper, readTicket } from '@/lib/server/multihopper';

const sig = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{64,90}$/, 'Not a Solana signature.');
const Body = z.object({
  ticket: z.string(),
  keeperFundingSignature: sig.optional(),
  routeInitSignatures: z.array(sig).max(20).default([]),
  orchestratorInitSignature: sig.optional(),
  sessionInitSignatures: z.array(sig).max(40).optional(),
  dispersionInitSignatures: z.array(sig).max(40).optional(),
});

/** Hand MultiHopper the signatures of the transactions the wallet broadcast. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ ok: false, reason: 'Not signed in.', fix: 'Sign in again.' }, { status: 401 });
  const id = Number((await params).id);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, reason: 'Invalid request.', fix: parsed.error.issues[0]?.message }, { status: 400 });
  const { ticket, ...sigs } = parsed.data;
  if (!Number.isSafeInteger(id) || !readTicket(ticket, id, session.address)) {
    return NextResponse.json({ ok: false, reason: 'Not your transfer.', fix: 'Open it from the wallet that sent it.' }, { status: 403 });
  }
  try {
    const out = await multihopper().confirmBroadcast(id, sigs);
    return NextResponse.json({ ok: true, transfer: out.transfer });
  } catch (e) {
    return mhError(e);
  }
}
