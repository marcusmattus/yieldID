import { NextResponse } from 'next/server';
import { qualifyingVolumeRaw } from '@/lib/multihopper/amounts';
import { getSession } from '@/lib/server/session';
import { mhError, multihopper, multihopperCluster } from '@/lib/server/multihopper';

/** YieldID's MultiHopper integrator usage and the bounty's qualifying-volume figure. */
export async function GET() {
  if (!(await getSession())) return NextResponse.json({ ok: false, reason: 'Not signed in.', fix: 'Sign in again.' }, { status: 401 });
  try {
    const usage = await multihopper().usage();
    return NextResponse.json({ ok: true, cluster: multihopperCluster(), usage, qualifying: qualifyingVolumeRaw(usage) });
  } catch (e) {
    return mhError(e);
  }
}
