import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { Mark } from '@/components/Mark';
import { Button, Card, H1, Notice, P, Screen } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { apiConfigured } from '@/lib/config';
import { useSession } from '@/lib/session';
import { color, space } from '@/lib/theme';
import { mwaAvailable, WalletCancelled, type WalletKind } from '@/lib/wallet';

export default function Welcome() {
  const { signIn } = useSession();
  const [busy, setBusy] = useState<WalletKind | null>(null);
  const [error, setError] = useState<{ reason: string; fix?: string } | null>(null);

  const go = async (kind: Exclude<WalletKind, 'watch'>) => {
    setBusy(kind);
    setError(null);
    try {
      await signIn(kind);
      router.replace('/(tabs)');
    } catch (e) {
      if (e instanceof WalletCancelled) setError({ reason: e.message });
      else if (e instanceof ApiError) setError({ reason: e.message, fix: e.fix });
      else setError({ reason: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen>
      <View style={{ alignItems: 'flex-start', gap: space[4], marginTop: space[8] }}>
        <Mark size={56} />
        <H1>Your stablecoins, earning more. Net of every fee.</H1>
        <P>
          YieldID ranks stablecoin venues by what you actually keep after the cost of moving, and you sign every switch yourself. Your keys never
          leave your wallet.
        </P>
      </View>

      <Card>
        {mwaAvailable ? (
          <Button title="Connect a Solana wallet" busy={busy === 'mwa'} disabled={!!busy} onPress={() => go('mwa')} accessibilityHint="Opens your wallet app, for example Phantom, Solflare or Seed Vault" />
        ) : null}
        <Button
          title="Connect Phantom"
          kind={mwaAvailable ? 'secondary' : 'primary'}
          busy={busy === 'phantom'}
          disabled={!!busy}
          onPress={() => go('phantom')}
        />
        <Button title="Just look: watch an address" kind="secondary" disabled={!!busy} onPress={() => router.push('/watch')} />
        <P muted style={{ fontSize: 12 }}>
          Signing in asks your wallet to sign a short message. It is a public-key read: not a transaction, and it grants no allowance on any token.
        </P>
      </Card>

      {!apiConfigured() ? (
        <Notice kind="warning">This build has no server address, so wallet sign-in is off. Watch-only works. Set EXPO_PUBLIC_API_BASE and rebuild.</Notice>
      ) : null}
      {error ? (
        <Notice kind="danger">
          {error.reason}
          {error.fix ? `\n${error.fix}` : ''}
        </Notice>
      ) : null}

      <Text style={{ color: color.muted, fontSize: 13 }}>
        No wallet yet?{' '}
        <Text accessibilityRole="link" style={{ color: color.ember }} onPress={() => Linking.openURL('https://phantom.com/download')}>
          Get Phantom
        </Text>
      </Text>
    </Screen>
  );
}
