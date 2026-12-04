import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { toRaw } from '@/lib/multihopper/amounts';
import { getSession } from '@/lib/server/session';
import { mhError, multihopper } from '@/lib/server/multihopper';

const Body = z.object({
  tokenMint: z.string().min(32).max(44),
  tokenDecimals: z.number().int().min(0).max(18),
  amount: z.string().max(40),
  hops: z.number().int().min(3).max(10).optional(),
  destinationCount: z.number().int().min(1).max(20).optional(),
});

/** Fee and SOL quote for a routed send. Dry run: nothing is created. */
export async function POST(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ ok: false, reason: 'Not signed in.', fix: 'Sign in again.' }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, reason: 'Invalid request.', fix: parsed.error.issues[0]?.message }, { status: 400 });
  const b = parsed.data;
  let amountRaw: string;
  try {
    amountRaw = toRaw(b.amount, b.tokenDecimals);
  } catch (e) {
    return NextResponse.json({ ok: false, reason: (e as Error).message, fix: 'Fix the amount.' }, { status: 400 });
  }
  try {
    const estimate = await multihopper().estimate({ tokenMint: b.tokenMint, amountRaw, tokenDecimals: b.tokenDecimals, hops: b.hops, destinationCount: b.destinationCount });
    return NextResponse.json({ ok: true, amountRaw, estimate });
  } catch (e) {
    return mhError(e);
  }
}
