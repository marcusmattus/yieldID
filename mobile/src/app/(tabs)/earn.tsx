import { fmtBp, fmtPct } from '@shared/rates';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Badge, Button, Card, H1, H2, P, SampleRegion, Screen } from '@/components/ui';
import { maybeAlert } from '@/lib/alerts';
import { usePrefs } from '@/lib/prefs';
import { useBoard } from '@/lib/useBoard';
import { color, space } from '@/lib/theme';

/** The net-rate board: ranked by what you keep after the move, never by gross. */
export default function Earn() {
  const board = useBoard();
  const { prefs, update } = usePrefs();

  useEffect(() => {
    if (!prefs.rateAlerts) return;
    maybeAlert(board.best, board.status, prefs.lastAlertAt).then((at) => at && update((p) => ({ ...p, lastAlertAt: at })));
  }, [board.best, board.status, prefs.rateAlerts, prefs.lastAlertAt, update]);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <H1>Earn</H1>
        <Badge source={board.status} />
      </View>
      <P muted>
        net = gross − move cost × 365 ÷ {board.rule.horizonDays} days. Sorted by net. A switch is proposed only when the edge clears {board.rule.edgeBp} bp.
      </P>

      <SampleRegion>
        <View style={{ gap: space[2] }}>
          <View style={{ flexDirection: 'row', paddingHorizontal: space[1] }}>
            <Text style={[hd, { flex: 1, width: undefined, textAlign: 'left' }]}>Venue</Text>
            <Text style={hd}>Gross</Text>
            <Text style={hd}>Move/yr</Text>
            <Text style={hd}>Net</Text>
            <Text style={hd}>Edge</Text>
          </View>
          {board.ranked.map((v) => (
            <Pressable
              key={v.id}
              accessibilityRole="button"
              accessibilityLabel={`${v.name}, net ${fmtPct(v.netPct)}, edge ${fmtBp(v.edgeBp)}`}
              onPress={() => !v.isCurrent && router.push({ pathname: '/venue/[id]', params: { id: v.id } })}
              style={({ pressed }) => [
                { flexDirection: 'row', alignItems: 'center', backgroundColor: color.surface, borderRadius: 12, padding: space[3] },
                v.isCurrent && { borderWidth: 1, borderColor: color.teal },
                pressed && { opacity: 0.8 },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ color: color.ink, fontWeight: '600' }}>
                  {v.name}
                  {v.isCurrent ? '  · yours' : ''}
                </Text>
                <Text style={{ color: color.muted, fontSize: 12 }}>
                  {v.product} · {v.chain}
                </Text>
              </View>
              <Text style={cell}>{fmtPct(v.grossPct)}</Text>
              <Text style={cell}>{fmtPct(v.annualisedMovePct)}</Text>
              <Text style={[cell, { color: color.ink, fontWeight: '700' }]}>{fmtPct(v.netPct)}</Text>
              <Text style={[cell, { color: (v.edgeBp ?? 0) >= board.rule.edgeBp ? color.teal : color.muted }]}>{v.isCurrent ? '—' : fmtBp(v.edgeBp)}</Text>
            </Pressable>
          ))}
        </View>
      </SampleRegion>

      {board.notRanked.length ? (
        <Card>
          <H2>Not ranked</H2>
          {board.notRanked.map((n) => (
            <View key={n.venue.id} style={{ gap: 2 }}>
              <Text style={{ color: color.ink }}>{n.venue.name}</Text>
              <P muted style={{ fontSize: 13 }}>
                {n.detail}
              </P>
            </View>
          ))}
        </Card>
      ) : null}

      <Button title="Edit your rule" kind="secondary" onPress={() => router.push('/rules')} />
    </Screen>
  );
}

const hd = { color: color.muted, fontSize: 11, width: 58, textAlign: 'right' as const };
const cell = { color: color.ink2, fontSize: 12, width: 58, textAlign: 'right' as const, fontFamily: 'Menlo' };
