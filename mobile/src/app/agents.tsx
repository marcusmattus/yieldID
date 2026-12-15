import { useCallback, useEffect, useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import { Button, Card, H2, Notice, P, Row, Screen } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/session';
import { color, space } from '@/lib/theme';

interface KeyView {
  id: string;
  label: string;
  scopes: string[];
  perTxCapUsdc: number;
  dailyCapUsdc: number;
  expiresAt: string;
  revoked: boolean;
  lastUsedAt: string | null;
}

/**
 * The agent keys you made on the web, with the kill switch in your pocket.
 * One tap pauses every key; revoking one is permanent.
 */
export default function Agents() {
  const { token, signedIn } = useSession();
  const [keys, setKeys] = useState<KeyView[] | null>(null);
  const [kill, setKill] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const r = await api<{ keys: KeyView[]; killSwitch: boolean }>('/api/agent/keys', { token });
      setKeys(r.keys);
      setKill(r.killSwitch);
      setErr(null);
    } catch (e) {
      setErr(e instanceof ApiError ? `${e.message} ${e.fix ?? ''}` : (e as Error).message);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  if (!signedIn) return <Notice kind="info">Connect a wallet to see and control your agent keys.</Notice>;

  const toggleKill = async (on: boolean) => {
    setKill(on);
    try {
      await api('/api/agent/kill', { method: 'POST', body: { on }, token });
    } catch (e) {
      setKill(!on);
      setErr((e as Error).message);
    }
  };

  const revoke = (k: KeyView) =>
    Alert.alert(`Revoke ${k.label}?`, 'The agent using it stops working at once. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Revoke',
        style: 'destructive',
        onPress: async () => {
          try {
            await api(`/api/agent/keys?id=${encodeURIComponent(k.id)}`, { method: 'DELETE', token });
            load();
          } catch (e) {
            setErr((e as Error).message);
          }
        },
      },
    ]);

  const live = keys?.filter((k) => !k.revoked) ?? [];
  return (
    <Screen>
      <Card style={kill ? { borderColor: color.danger } : undefined}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <H2>Kill switch</H2>
            <P muted style={{ fontSize: 13 }}>{kill ? 'Every agent key is paused.' : 'Pause every agent key at once.'}</P>
          </View>
          <Switch value={kill} onValueChange={toggleKill} accessibilityLabel="Kill switch for all agent keys" trackColor={{ true: color.danger }} />
        </View>
      </Card>
      {err ? <Notice kind="danger">{err}</Notice> : null}
      <H2>Keys</H2>
      {keys && live.length === 0 ? <P muted>No live keys. Create one on the web app's Agents screen; the secret is shown once there.</P> : null}
      {live.map((k) => (
        <Card key={k.id}>
          <Text style={{ color: color.ink, fontWeight: '600' }}>{k.label}</Text>
          <P muted style={{ fontSize: 12 }}>{k.scopes.join(' · ')}</P>
          <Row label="Per payment" value={`$${k.perTxCapUsdc}`} mono />
          <Row label="Per day" value={`$${k.dailyCapUsdc}`} mono />
          <Row label="Expires" value={new Date(k.expiresAt).toLocaleDateString('en-GB')} />
          <View style={{ marginTop: space[1] }}>
            <Button title="Revoke" kind="danger" onPress={() => revoke(k)} />
          </View>
        </Card>
      ))}
    </Screen>
  );
}
