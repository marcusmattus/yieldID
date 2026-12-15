import { fmtBp, fmtPct } from '@shared/rates';
import { router } from 'expo-router';
import { RefreshControl, Text, View } from 'react-native';
import { Mark } from '@/components/Mark';
import { Badge, Button, Card, H2, Mono, Notice, P, Row, SampleRegion, Screen } from '@/components/ui';
import { ago, fmtUsd, shortAddress } from '@/lib/format';
import { useBalances } from '@/lib/useBalances';
import { useBoard } from '@/lib/useBoard';
import { useSession } from '@/lib/session';
import { color, space } from '@/lib/theme';

export default function Home() {
  const { link, signedIn } = useSession();
  const { state, refresh } = useBalances(link?.address ?? null, 30_000);
  const board = useBoard();
  const current = board.ranked.find((v) => v.isCurrent) ?? null;

  return (
    <Screen onRefresh={<RefreshControl refreshing={false} onRefresh={refresh} tintColor={color.ember} />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
        <Mark size={32} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: color.ink, fontWeight: '600' }}>{link?.label}</Text>
          <Mono style={{ color: color.muted }}>{link ? shortAddress(link.address) : ''}</Mono>
        </View>
        <Badge source="live" />
      </View>

      <Card>
        <P muted>USDC in your wallet</P>
        {state.kind === 'ready' ? (
          <>
            <Text style={{ color: color.ink, fontSize: 40, fontWeight: '700', letterSpacing: -1 }} accessibilityLabel={`${fmtUsd(state.usdc)} USDC`}>
              ${fmtUsd(state.usdc)}
            </Text>
            <P muted style={{ fontSize: 12 }}>
              {state.sol.toFixed(4)} SOL for fees · read from Solana {ago(state.at)}
            </P>
          </>
        ) : state.kind === 'error' ? (
          <Notice kind="danger">Could not read the balance: {state.reason}</Notice>
        ) : (
          <P muted>Reading from Solana…</P>
        )}
        <View style={{ flexDirection: 'row', gap: space[2] }}>
          <View style={{ flex: 1 }}>
            <Button title="Add crypto" onPress={() => router.push('/(tabs)/add')} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="See the board" kind="secondary" onPress={() => router.push('/(tabs)/earn')} />
          </View>
        </View>
      </Card>

      {!signedIn ? (
        <Notice kind="info">Watching only. Connect a wallet from More to sign in, create agent keys and sign moves.</Notice>
      ) : null}

      <H2>Best move right now</H2>
      <SampleRegion>
        {board.best ? (
          <Card style={{ backgroundColor: 'transparent', borderWidth: 0, padding: 0 }}>
            <Row label={`${board.best.name} · ${board.best.product}`} value={fmtPct(board.best.netPct)} mono />
            <Row label="Edge over your venue, net of move cost" value={fmtBp(board.best.edgeBp)} mono />
            {current ? <Row label={`Now: ${current.name}`} value={fmtPct(current.netPct)} mono /> : null}
            <Button title="Review the proposal" kind="secondary" onPress={() => router.push({ pathname: '/venue/[id]', params: { id: board.best!.id } })} />
          </Card>
        ) : (
          <P>Nothing beats your current venue by your rule's {board.rule.edgeBp} bp edge. Staying put is the right call.</P>
        )}
      </SampleRegion>
    </Screen>
  );
}
