import { NextResponse, type NextRequest } from 'next/server';
import { getSession } from '@/lib/server/session';
import { mhError, multihopper, readTicket } from '@/lib/server/multihopper';

/** Status of one of your routed sends. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ ok: false, reason: 'Not signed in.', fix: 'Sign in again.' }, { status: 401 });
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || !readTicket(req.nextUrl.searchParams.get('ticket'), id, session.address)) {
    return NextResponse.json({ ok: false, reason: 'Not your transfer.', fix: 'Open it from the wallet that sent it.' }, { status: 403 });
  }
  try {
    return NextResponse.json({ ok: true, transfer: await multihopper().getTransfer(id) });
  } catch (e) {
    return mhError(e);
  }
}
