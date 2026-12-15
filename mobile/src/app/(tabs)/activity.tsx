import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';
import { Badge, H1, Notice, P, Screen } from '@/components/ui';
import { ago, shortAddress } from '@/lib/format';
import { explorerTx, readActivity, type SignatureInfo } from '@/lib/rpc';
import { useSession } from '@/lib/session';
import { color, space } from '@/lib/theme';

/** Every signature for your address, straight from Solana RPC. */
export default function Activity() {
  const { link } = useSession();
  const [rows, setRows] = useState<SignatureInfo[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!link) return;
    setLoading(true);
    try {
      setRows(await readActivity(link.address, 30));
      setErr(null);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [link]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Screen onRefresh={<RefreshControl refreshing={loading} onRefresh={load} tintColor={color.ember} />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <H1>Activity</H1>
        <Badge source="live" />
      </View>
      {err ? <Notice kind="danger">Could not read activity: {err}</Notice> : null}
      {rows && rows.length === 0 ? <P muted>No transactions for this address yet.</P> : null}
      {rows?.map((r) => (
        <Pressable
          key={r.signature}
          accessibilityRole="link"
          onPress={() => WebBrowser.openBrowserAsync(explorerTx(r.signature))}
          style={({ pressed }) => [{ backgroundColor: color.surface, borderRadius: 12, padding: space[3], gap: 2 }, pressed && { opacity: 0.8 }]}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: color.ink, fontFamily: 'Menlo', fontSize: 13 }}>{shortAddress(r.signature)}</Text>
            <Text style={{ color: r.err ? color.danger : color.teal, fontSize: 12 }}>{r.err ? 'Failed' : 'Confirmed'}</Text>
          </View>
          <Text style={{ color: color.muted, fontSize: 12 }}>
            {r.blockTime ? ago(r.blockTime * 1000) : `slot ${r.slot}`}
            {r.memo ? ` · ${r.memo}` : ''}
          </Text>
        </Pressable>
      ))}
    </Screen>
  );
}
