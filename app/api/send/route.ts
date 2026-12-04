import { randomBytes } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { toRaw } from '@/lib/multihopper/amounts';
import { getSession } from '@/lib/server/session';
import { mhError, multihopper, sendTicket } from '@/lib/server/multihopper';

const wallet = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/, 'Not a Solana address.');

const Body = z
  .object({
    tokenMint: wallet,
    tokenDecimals: z.number().int().min(0).max(18),
    tokenSymbol: z.string().max(12).optional(),
    amount: z.string().max(40),
    recipientWallet: wallet.optional(),
    /** Multi-Send: up to 20 recipients with their own amounts, which must add up to `amount`. */
    destinations: z.array(z.object({ wallet, amount: z.string().max(40) })).min(1).max(20).optional(),
    hops: z.number().int().min(3).max(10).optional(),
    arrivalSeconds: z.number().int().min(60).max(2_592_000).optional(),
  })
  .refine((b) => !!b.recipientWallet !== !!b.destinations, 'Give one recipient or a Multi-Send list, not both.');

/**
 * Create a MultiHopper transfer from the signed-in wallet and return the
 * transactions it must sign. The source wallet is always the session's: the
 * browser cannot route someone else's funds.
 */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ ok: false, reason: 'Not signed in.', fix: 'Sign in again.' }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, reason: 'Invalid request.', fix: parsed.error.issues[0]?.message }, { status: 400 });
  const b = parsed.data;

  let amountRaw: string;
  let destinations: Array<{ wallet: string; amountRaw: string }> | undefined;
  try {
    amountRaw = toRaw(b.amount, b.tokenDecimals);
    if (b.destinations) {
      destinations = b.destinations.map((d) => ({ wallet: d.wallet, amountRaw: toRaw(d.amount, b.tokenDecimals) }));
      const sum = destinations.reduce((s, d) => s + BigInt(d.amountRaw), 0n);
      if (sum !== BigInt(amountRaw)) throw new Error('The Multi-Send amounts must add up to the total.');
    }
  } catch (e) {
    return NextResponse.json({ ok: false, reason: (e as Error).message, fix: 'Fix the amounts.' }, { status: 400 });
  }
  if (b.recipientWallet === session.address) {
    return NextResponse.json({ ok: false, reason: 'That is your own wallet.', fix: 'Pick a different recipient.' }, { status: 400 });
  }

  try {
    const mh = multihopper();
    const transfer = await mh.createTransfer({
      tokenMint: b.tokenMint,
      tokenDecimals: b.tokenDecimals,
      tokenSymbol: b.tokenSymbol,
      amountRaw,
      amountTokens: b.amount,
      sourceOwner: session.address,
      recipientWallet: b.recipientWallet,
      destinations,
      hops: b.hops,
      arrivalSeconds: b.arrivalSeconds,
      externalId: `yid-${Date.now().toString(36)}-${randomBytes(6).toString('hex')}`,
    });
    const prepared = await mh.prepare(transfer.id);
    return NextResponse.json({ ok: true, transfer: prepared.transfer ?? transfer, preparedTxs: prepared.preparedTxs, ticket: sendTicket(transfer.id, session.address) });
  } catch (e) {
    return mhError(e);
  }
}
