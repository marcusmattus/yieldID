import {
  MULTIHOPPER_BASE,
  type ConfirmBroadcastRequest,
  type CreateTransferRequest,
  type EstimateRequest,
  type EstimateResponse,
  type MultiHopperCluster,
  type PrepareResponse,
  type Transfer,
  type UsageSummary,
} from './types';

/** Thrown for any non-2xx answer. `code` is MultiHopper's MH_xxx code when it sent one. */
export class MultiHopperError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string | null,
    readonly fix: string,
    readonly retryAfterSec: number | null = null,
  ) {
    super(message);
    this.name = 'MultiHopperError';
  }
}

/** What to tell the person for the codes they can act on. */
const FIXES: Record<string, string> = {
  MH_001: 'The MultiHopper API key is missing or wrong. Set MULTIHOPPER_API_KEY from the developer dashboard of the same cluster.',
  MH_002: 'The MultiHopper API key was revoked. Make a new one in the developer dashboard.',
  MH_003: 'The MultiHopper account is suspended. Contact MultiHopper.',
  MH_004: 'Rate limited by MultiHopper. Wait and try again.',
  MH_010: 'MultiHopper does not route this token on this cluster. Pick SOL or USDC.',
  MH_011: 'The recipient is not a valid Solana wallet.',
  MH_012: 'The amount is below MultiHopper\'s minimum for this route.',
  MH_013: 'Hops must be between 3 and 10.',
  MH_014: 'The arrival window is too short for that many hops. Allow more time or use fewer hops.',
  MH_016: 'The amount does not cover the route fee. Send more.',
  MH_034: 'The quote expired. Start the send again.',
  MH_035: 'This transfer has already finished, expired or been refunded.',
  MH_036: 'The signed transaction was not found on chain yet. Wait a few seconds and confirm again.',
  MH_037: 'The transaction failed on chain. Check your SOL balance for fees and rent, then start again.',
  MH_039: 'Send the keeper funding signature first.',
  MH_040: 'The fee tier moved since the quote. Start the send again for a fresh quote.',
  MH_041: 'Destinations are not bound on chain yet. Broadcast the dispersion transactions, then confirm again.',
  MH_061: 'The integrator rewards wallet is not set in the MultiHopper dashboard.',
  MH_091: 'The integrator rewards wallet needs the rent-exempt minimum in SOL before the first transfer.',
};

export interface MultiHopperClientOptions {
  apiKey: string;
  cluster: MultiHopperCluster;
  /** Injected in tests. */
  fetch?: typeof fetch;
  /** Injected in tests. Must give 8-64 chars of [A-Za-z0-9._-]. */
  idempotencyKey?: () => string;
}

/**
 * Thin client for the MultiHopper REST API. Server-side only: it carries the
 * integrator API key, which is what attributes each transfer (and its 50% fee
 * share) to YieldID. It never signs anything; the user's wallet does.
 */
export class MultiHopperClient {
  readonly base: string;
  private readonly f: typeof fetch;
  private readonly idem: () => string;

  constructor(private readonly opts: MultiHopperClientOptions) {
    if (!opts.apiKey) throw new MultiHopperError('MultiHopper is not configured.', 500, null, 'Set MULTIHOPPER_API_KEY.');
    this.base = MULTIHOPPER_BASE[opts.cluster];
    this.f = opts.fetch ?? fetch;
    this.idem = opts.idempotencyKey ?? (() => crypto.randomUUID());
  }

  private async call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = { 'x-api-key': this.opts.apiKey, accept: 'application/json' };
    if (method === 'POST') {
      headers['content-type'] = 'application/json';
      headers['Idempotency-Key'] = this.idem();
    }
    let res: Response;
    try {
      res = await this.f(`${this.base}${path}`, { method, headers, body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined, cache: 'no-store' });
    } catch (e) {
      throw new MultiHopperError(`Could not reach MultiHopper: ${(e as Error).message}`, 502, null, 'Check the network and try again.');
    }
    const text = await res.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (!res.ok) {
      const err = (json as { error?: { code?: string; message?: string } } | null)?.error;
      const code = err?.code ?? null;
      const retry = Number(res.headers.get('retry-after'));
      throw new MultiHopperError(
        err?.message ?? `MultiHopper answered ${res.status}.`,
        res.status,
        code,
        (code && FIXES[code]) ?? 'Try again. If it keeps failing, note the transfer id and contact MultiHopper support.',
        Number.isFinite(retry) && retry > 0 ? retry : null,
      );
    }
    return json as T;
  }

  estimate(req: EstimateRequest) {
    return this.call<EstimateResponse>('POST', '/transfers/estimate', req);
  }

  createTransfer(req: CreateTransferRequest) {
    if (!!req.recipientWallet === !!req.destinations) {
      throw new MultiHopperError('Give exactly one of recipientWallet or destinations.', 400, null, 'Pick a single recipient or a Multi-Send list.');
    }
    return this.call<Transfer>('POST', '/transfers', req);
  }

  prepare(id: number) {
    return this.call<PrepareResponse>('POST', `/transfers/${encodeURIComponent(String(id))}/prepare`);
  }

  confirmBroadcast(id: number, sigs: ConfirmBroadcastRequest) {
    return this.call<{ transfer: Transfer }>('POST', `/transfers/${encodeURIComponent(String(id))}/confirm-broadcast`, sigs);
  }

  getTransfer(id: number) {
    return this.call<Transfer>('GET', `/transfers/${encodeURIComponent(String(id))}`);
  }

  getByExternalId(externalId: string) {
    return this.call<Transfer>('GET', `/transfers/by-external/${encodeURIComponent(externalId)}`);
  }

  usage(from?: Date, to?: Date) {
    const q = new URLSearchParams();
    if (from) q.set('fromDate', from.toISOString());
    if (to) q.set('toDate', to.toISOString());
    const s = q.toString();
    return this.call<UsageSummary>('GET', `/usage${s ? `?${s}` : ''}`);
  }
}
