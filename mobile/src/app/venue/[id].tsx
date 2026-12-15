import { runChecks, verdict, type SpendPolicy } from '@shared/policy';
import { fmtBp, fmtPct } from '@shared/rates';
import { SAMPLE_MOVED_TODAY, SAMPLE_SIZE } from '@shared/sample';
import { useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { Button, Card, H2, Notice, P, Row, SampleRegion, Screen } from '@/components/ui';
import { fmtUsd } from '@/lib/format';
import { useBoard } from '@/lib/useBoard';
import { color, space } from '@/lib/theme';

const DAY = 86_400_000;
/** Same starting spend policy as the web app (lib/store.ts). */
const POLICY: SpendPolicy = {
  perTxCap: 50_000,
  dailyCap: 50_000,
  slippageBp: 30,
  allowList: ['venue-b', 'venue-c', 'venue-d'],
  expiresAt: Date.now() + 30 * DAY,
  killSwitch: false,
};

/**
 * A proposed switch with all ten checks, in the same order as the web.
 * Sign stays disabled until every check passes; sample venues have no
 * adapter, so the simulation check fails and says why.
 */
export default function VenueProposal() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const board = useBoard();
  const venue = board.ranked.find((v) => v.id === id);
  if (!venue) return <Notice kind="warning">That venue is not on the ranked board right now.</Notice>;

  const checks = runChecks(board.rule, POLICY, {
    venue,
    size: SAMPLE_SIZE,
    movedToday: SAMPLE_MOVED_TODAY,
    heldSince: board.now - 3 * DAY,
    now: board.now,
    simulatedSlippageBp: null,
    simulationOk: null,
  });
  const v = verdict(checks);

  return (
    <Screen>
      <SampleRegion>
        <H2>
          Move ${fmtUsd(SAMPLE_SIZE)} to {venue.name}
        </H2>
        <P muted>
          {venue.product} on {venue.chain}
        </P>
        <Card style={{ marginTop: space[3] }}>
          <Row label="Gross" value={fmtPct(venue.grossPct)} mono />
          <Row label={`Move cost ${fmtPct(venue.moveCostPct)} × 365 ÷ ${board.rule.horizonDays}`} value={`− ${fmtPct(venue.annualisedMovePct)}`} mono />
          <Row label="Net" value={fmtPct(venue.netPct)} mono />
          <Row label="Edge over your venue" value={fmtBp(venue.edgeBp)} mono />
        </Card>
      </SampleRegion>

      <Card>
        <H2>Ten checks</H2>
        {checks.map((c) => (
          <View key={c.id} style={{ flexDirection: 'row', gap: space[3] }} accessible accessibilityLabel={`${c.name}: ${c.pass ? 'passed' : 'failed'}. ${c.detail}`}>
            <Text style={{ color: c.pass ? color.teal : color.danger, fontWeight: '700', width: 16 }}>{c.pass ? '✓' : '✕'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: color.ink }}>{c.name}</Text>
              <Text style={{ color: color.muted, fontSize: 12 }}>{c.detail}</Text>
              {!c.pass && c.fix ? <Text style={{ color: color.amber, fontSize: 12 }}>{c.fix}</Text> : null}
            </View>
          </View>
        ))}
      </Card>

      {v.failed.length ? (
        <Notice kind="warning">
          {v.failed.length} of {checks.length} checks failed, so signing is off. Fix the items above and the button turns on.
        </Notice>
      ) : null}
      <Button title="Sign in your wallet" disabled={!v.passed} accessibilityHint="Turns on only when all ten checks pass" />
    </Screen>
  );
}
