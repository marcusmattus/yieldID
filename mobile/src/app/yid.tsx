import { validateHandle } from '@shared/yid';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { Badge, Button, Card, H2, Mono, Notice, P, Row, Screen } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { shortAddress } from '@/lib/format';
import { color, radius, space } from '@/lib/theme';

interface Resolved {
  status: 'verified' | 'bad_signature' | 'not_found' | 'no_yid_record' | 'invalid_handle' | 'dns_error' | 'not_configured';
  name?: string;
  detail?: string;
  addresses?: { sol: string; evm: string | null; hl: string | null; alt: Array<{ address: string; proven: boolean }> };
}

/**
 * Look up any YieldID. The server reads the DNS TXT record and checks the
 * Solana signature on it; anyone can repeat that check without YieldID.
 * Making or editing your own record is on the web app for now (it needs a DNS edit).
 */
export default function YidLookup() {
  const [handle, setHandle] = useState('');
  const [res, setRes] = useState<Resolved | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const look = async () => {
    const h = handle.trim().toLowerCase();
    const bad = validateHandle(h);
    if (bad) return setErr(bad);
    setBusy(true);
    setErr(null);
    try {
      setRes(await api<Resolved>(`/api/yid/resolve?handle=${encodeURIComponent(h)}`));
    } catch (e) {
      setErr(e instanceof ApiError ? `${e.message}${e.fix ? ` ${e.fix}` : ''}` : (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <P>A YieldID is a readable name for your wallets, published in DNS and signed by your Solana key. Send to a name instead of a 44-character address.</P>
      <View style={{ flexDirection: 'row', gap: space[2] }}>
        <TextInput
          value={handle}
          onChangeText={setHandle}
          placeholder="handle, e.g. marcus"
          placeholderTextColor={color.muted}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="YieldID handle"
          onSubmitEditing={look}
          style={{ flex: 1, color: color.ink, borderWidth: 1, borderColor: color.borderStrong, borderRadius: radius.md, padding: space[3] }}
        />
      </View>
      <Button title="Check" busy={busy} onPress={look} />
      {err ? <Notice kind="danger">{err}</Notice> : null}

      {res ? (
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <H2>{res.name ?? handle}</H2>
            {res.status === 'verified' ? <Badge source="live" /> : null}
          </View>
          {res.status === 'verified' && res.addresses ? (
            <>
              <P style={{ color: color.teal }}>Signature verified against the Solana key in the record.</P>
              <Row label="Solana" value={<Mono selectable>{shortAddress(res.addresses.sol)}</Mono>} />
              {res.addresses.evm ? <Row label="EVM (not signed)" value={<Mono selectable>{shortAddress(res.addresses.evm)}</Mono>} /> : null}
              {res.addresses.hl ? <Row label="Hyperliquid" value={<Mono selectable>{shortAddress(res.addresses.hl)}</Mono>} /> : null}
              {res.addresses.alt.map((a) => (
                <Row key={a.address} label={a.proven ? 'Linked wallet (proven)' : 'Linked wallet (proof failed)'} value={<Mono selectable>{shortAddress(a.address)}</Mono>} />
              ))}
            </>
          ) : res.status === 'bad_signature' ? (
            <Notice kind="danger">A record exists but its signature does not match. Do not send to it.</Notice>
          ) : res.status === 'not_found' || res.status === 'no_yid_record' ? (
            <P>No YieldID with that name. It is free to claim on the web app.</P>
          ) : (
            <Notice kind="warning">{res.detail ?? res.status}</Notice>
          )}
        </Card>
      ) : null}
    </Screen>
  );
}
