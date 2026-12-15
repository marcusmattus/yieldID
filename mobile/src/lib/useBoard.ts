import { rankVenues, type DataSource } from '@shared/rates';
import { sampleVenues, SAMPLE_CURRENT_ID } from '@shared/sample';
import { useEffect, useMemo, useState } from 'react';
import { usePrefs } from './prefs';

/**
 * The same board the web computes (lib/useBoard.ts), from the same ranking
 * code. Venue reads are the web app's illustrative sample set until a live
 * adapter exists; every screen shows the SAMPLE badge while that is true.
 */
export function useBoard() {
  const { rule } = usePrefs().prefs;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(t);
  }, []);

  const venues = useMemo(
    () =>
      sampleVenues(now).filter(
        (v) => v.id === SAMPLE_CURRENT_ID || (rule.chains.includes(v.chain) && rule.sleeves.includes(v.sleeve) && rule.assets.includes(v.asset)),
      ),
    [now, rule.chains, rule.sleeves, rule.assets],
  );

  const result = useMemo(
    () =>
      rankVenues({
        venues,
        currentId: SAMPLE_CURRENT_ID,
        horizonDays: rule.horizonDays,
        maxReadAgeSec: rule.maxReadAgeSec,
        minCapacity: rule.minCapacity,
        includeUnverified: rule.includeUnverified,
        now,
      }),
    [venues, rule, now],
  );

  const sources = new Set<DataSource>(venues.map((v) => v.source));
  const status: DataSource = sources.has('sample') ? 'sample' : sources.has('unverified') ? 'unverified' : 'live';
  const best = result.ranked.find((v) => !v.isCurrent && v.edgeBp !== null && v.edgeBp >= rule.edgeBp) ?? null;
  return { ...result, now, rule, status, best, venues };
}
