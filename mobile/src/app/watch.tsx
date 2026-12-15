import { router } from 'expo-router';
import { useState } from 'react';
import { TextInput } from 'react-native';
import { Button, Notice, P, Screen } from '@/components/ui';
import { looksLikeSolanaAddress } from '@/lib/format';
import { readBalances } from '@/lib/rpc';
import { useSession } from '@/lib/session';
import { color, radius, space } from '@/lib/theme';

/** Watch-only: read any Solana address's balance and history without connecting a wallet. */
export default function Watch() {
  const { watch } = useSession();
  const [addr, setAddr] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const save = async () => {
    const a = addr.trim();
    if (!looksLikeSolanaAddress(a)) return setErr('That is not a Solana address. It should be 32 to 44 base58 characters.');
    setBusy(true);
    setErr(null);
    try {
      await readBalances(a); // the RPC is the real check
      await watch(a);
      router.dismissAll();
      router.replace('/(tabs)');
    } catch (e) {
      setErr(`The Solana RPC rejected that address: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <P>Paste a Solana address to see its USDC, the net-rate board and its activity. Nothing is signed, and you can connect a wallet later.</P>
      <TextInput
        value={addr}
        onChangeText={setAddr}
        placeholder="Solana address"
        placeholderTextColor={color.muted}
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel="Solana address"
        style={{ color: color.ink, borderWidth: 1, borderColor: color.borderStrong, borderRadius: radius.md, padding: space[3], fontFamily: 'Menlo', fontSize: 13 }}
      />
      {err ? <Notice kind="danger">{err}</Notice> : null}
      <Button title="Watch this address" busy={busy} onPress={save} />
    </Screen>
  );
}
