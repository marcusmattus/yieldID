import { NextResponse, type NextRequest } from 'next/server';
import { verifyWebhook, WEBHOOK_EVENTS } from '@/lib/multihopper/webhook';

/**
 * MultiHopper webhook receiver. Register this URL with POST /webhooks and put
 * the endpoint secret in MULTIHOPPER_WEBHOOK_SECRET. It verifies the signature
 * and logs the event; the send page polls status itself, so nothing depends on
 * delivery. Wire a store here to keep a transfer history server-side.
 */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const secret = process.env.MULTIHOPPER_WEBHOOK_SECRET ?? '';
  if (!verifyWebhook(raw, req.headers.get('x-multihopper-signature'), secret)) {
    return NextResponse.json({ ok: false, reason: 'Bad signature.' }, { status: 401 });
  }
  let event: { event?: string; type?: string; data?: { id?: number; status?: string } } = {};
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false, reason: 'Body is not JSON.' }, { status: 400 });
  }
  const name = event.event ?? event.type ?? 'unknown';
  const known = (WEBHOOK_EVENTS as readonly string[]).includes(name);
  console.info('[multihopper]', name, known ? '' : '(unrecognised)', event.data?.id ?? '', event.data?.status ?? '');
  return NextResponse.json({ ok: true });
}
