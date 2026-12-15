import { useCallback, useEffect, useState } from 'react';
import { readBalances, type Balances } from './rpc';

export type BalanceState = { kind: 'loading' } | { kind: 'error'; reason: string } | ({ kind: 'ready' } & Balances);

export function useBalances(owner: string | null, pollMs = 0) {
  const [state, setState] = useState<BalanceState>({ kind: 'loading' });
  const refresh = useCallback(async () => {
    if (!owner) return;
    try {
      setState({ kind: 'ready', ...(await readBalances(owner)) });
    } catch (e) {
      setState({ kind: 'error', reason: (e as Error).message.slice(0, 160) });
    }
  }, [owner]);
  useEffect(() => {
    refresh();
    if (!pollMs) return;
    const t = setInterval(refresh, pollMs);
    return () => clearInterval(t);
  }, [refresh, pollMs]);
  return { state, refresh };
}
