import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Badge, Card, H2, Notice, P, Row, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { color, space } from '@/lib/theme';

interface CardView {
  id: string;
  label: string;
  last4: string;
  network: string;
  status: string;
  issuer?: string;
  sandbox?: boolean;
}

/** Stablecoin virtual cards. The issuer is a sandbox until a partner is signed (docs/AGENTS.md). */
export default function Cards() {
  const { token, signedIn } = useSession();
  const [cards, setCards] = useState<CardView[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    api<{ cards: CardView[] }>('/api/agent/owner', { token })
      .then((r) => setCards(r.cards))
      .catch((e) => setErr((e as Error).message));
  }, [token]);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        <H2>Spend USDC anywhere cards work</H2>
        <Badge source="sample" />
      </View>
      <P muted>
        Cards draw on USDC in your wallet. Today the issuer is a sandbox: card numbers are not real and nothing can be spent. Apple Pay and Google Pay need an
        issuing partner and the wallet entitlements, which come with this native app.
      </P>
      {!signedIn ? <Notice kind="info">Connect a wallet to see your cards.</Notice> : null}
      {err ? <Notice kind="danger">{err}</Notice> : null}
      {cards?.length === 0 ? <P muted>No cards yet. Issue one from the web app's Cards screen or let an agent with card:manage do it.</P> : null}
      {cards?.map((c) => (
        <Card key={c.id} style={{ backgroundColor: color.sunken }}>
          <Text style={{ color: color.ink, fontWeight: '600' }}>{c.label}</Text>
          <Text style={{ color: color.ink, fontFamily: 'Menlo', fontSize: 18, letterSpacing: 2 }}>•••• {c.last4}</Text>
          <Row label="Network" value={c.network.toUpperCase()} />
          <Row label="Status" value={c.status} />
        </Card>
      ))}
    </Screen>
  );
}
