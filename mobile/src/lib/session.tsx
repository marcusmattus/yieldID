import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { signIn as siwsSignIn } from './siwsClient';
import { secure } from './storage';
import { walletFor, type WalletKind, type WalletLink } from './wallet';

/**
 * Who is using the app. A signed-in wallet has a server session token (kept in
 * the keychain). A watch-only address reads chain data but has no session,
 * so screens that change server state ask the person to connect a wallet.
 */
interface Stored {
  link: WalletLink;
  token: string | null;
  expiresAt: number | null;
}

interface SessionValue {
  ready: boolean;
  link: WalletLink | null;
  token: string | null;
  signedIn: boolean;
  signIn: (kind: Exclude<WalletKind, 'watch'>) => Promise<void>;
  watch: (address: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const KEY = 'yid.session';
const Ctx = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<Stored | null>(null);

  useEffect(() => {
    secure.getJson<Stored>(KEY).then((s) => {
      // An expired token is dropped; the wallet link stays so the person sees their balance and can sign in again.
      if (s && s.expiresAt !== null && Date.now() > s.expiresAt) s = { ...s, token: null, expiresAt: null };
      setState(s);
      setReady(true);
    });
  }, []);

  const save = useCallback(async (s: Stored | null) => {
    setState(s);
    if (s) await secure.setJson(KEY, s);
    else await secure.del(KEY);
  }, []);

  const signIn = useCallback(
    async (kind: Exclude<WalletKind, 'watch'>) => {
      const r = await siwsSignIn(kind);
      await save({ link: r.link, token: r.token, expiresAt: r.expiresAt });
    },
    [save],
  );

  const watch = useCallback(async (address: string) => save({ link: { kind: 'watch', address: address.trim(), label: 'Watch only' }, token: null, expiresAt: null }), [save]);

  const signOut = useCallback(async () => {
    const kind = state?.link.kind;
    await save(null);
    if (kind) await walletFor(kind)?.disconnect();
  }, [save, state?.link.kind]);

  const value = useMemo<SessionValue>(
    () => ({ ready, link: state?.link ?? null, token: state?.token ?? null, signedIn: !!state?.token, signIn, watch, signOut }),
    [ready, state, signIn, watch, signOut],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): SessionValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession outside SessionProvider');
  return v;
}
