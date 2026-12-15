import { DEFAULT_RULE, type Rule } from '@shared/policy';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { prefs } from './storage';

/** Settings kept on the device: the routing rule (same shape as the web app's), app lock and alerts. */
export interface Prefs {
  rule: Rule;
  biometricLock: boolean;
  rateAlerts: boolean;
  lastAlertAt: number;
}

const DEFAULTS: Prefs = { rule: DEFAULT_RULE, biometricLock: false, rateAlerts: false, lastAlertAt: 0 };
const KEY = 'yid.prefs';

const Ctx = createContext<{ prefs: Prefs; update: (f: (p: Prefs) => Prefs) => void; loaded: boolean } | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Prefs>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    prefs.getJson<Prefs>(KEY, DEFAULTS).then((p) => {
      setState({ ...p, rule: { ...DEFAULT_RULE, ...p.rule } });
      setLoaded(true);
    });
  }, []);
  const update = useCallback((f: (p: Prefs) => Prefs) => {
    setState((prev) => {
      const next = f(prev);
      prefs.setJson(KEY, next);
      return next;
    });
  }, []);
  const value = useMemo(() => ({ prefs: state, update, loaded }), [state, update, loaded]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePrefs() {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePrefs outside PrefsProvider');
  return v;
}
