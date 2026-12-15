import { API_BASE, apiConfigured } from './config';

/** The server's error shape (lib/agent/http.ts): a reason and a fix. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fix?: string,
  ) {
    super(message);
  }
}

/**
 * Calls the YieldID web app's API. `x-yid-client: mobile` makes sign-in
 * return tokens in the body; the session token goes in Authorization.
 */
export async function api<T>(path: string, init: { method?: string; body?: unknown; token?: string | null } = {}): Promise<T> {
  if (!apiConfigured()) throw new ApiError(0, 'The app has no server address.', 'Set EXPO_PUBLIC_API_BASE to your YieldID deployment and rebuild.');
  const headers: Record<string, string> = { 'x-yid-client': 'mobile', accept: 'application/json' };
  if (init.body !== undefined) headers['content-type'] = 'application/json';
  if (init.token) headers.authorization = `Bearer ${init.token}`;
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: init.method ?? 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      credentials: 'omit',
    });
  } catch (e) {
    throw new ApiError(0, `Could not reach ${API_BASE}.`, 'Check your connection and try again.');
  }
  const json = (await res.json().catch(() => ({}))) as T & { ok?: boolean; reason?: string; fix?: string; error?: { reason?: string; fix?: string } };
  if (!res.ok || json.ok === false) {
    const reason = json.reason ?? json.error?.reason ?? `Request failed (HTTP ${res.status}).`;
    throw new ApiError(res.status, reason, json.fix ?? json.error?.fix);
  }
  return json;
}
