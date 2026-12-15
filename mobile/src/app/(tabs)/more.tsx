import { router } from 'expo-router';
import { Alert } from 'react-native';
import { Card, H1, Mono, P, Row, Screen, Button } from '@/components/ui';
import { useSession } from '@/lib/session';
import Constants from 'expo-constants';

export default function More() {
  const { link, signedIn, signOut } = useSession();
  const confirmSignOut = () =>
    Alert.alert('Disconnect?', 'This forgets the wallet and the session on this phone. Your funds stay in your wallet.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Disconnect', style: 'destructive', onPress: () => signOut().then(() => router.replace('/welcome')) },
    ]);

  return (
    <Screen>
      <H1>More</H1>
      <Card>
        <P muted>{link?.label}</P>
        <Mono selectable>{link?.address}</Mono>
        <P muted style={{ fontSize: 12 }}>{signedIn ? 'Signed in with a wallet signature.' : 'Watch only. Connect a wallet to sign in.'}</P>
      </Card>
      <Card>
        <Row label="YieldID: name your wallets" onPress={() => router.push('/yid')} />
        <Row label="Your rule" onPress={() => router.push('/rules')} />
        <Row label="Agent keys and kill switch" onPress={() => router.push('/agents')} />
        <Row label="Stablecoin cards" onPress={() => router.push('/cards')} />
        <Row label="Security and alerts" onPress={() => router.push('/security')} />
      </Card>
      {!signedIn ? <Button title="Connect a wallet" onPress={() => signOut().then(() => router.replace('/welcome'))} /> : null}
      <Button title="Disconnect" kind="danger" onPress={confirmSignOut} />
      <P muted style={{ fontSize: 12, textAlign: 'center' }}>
        YieldID {Constants.expoConfig?.version}. Non-custodial: YieldID never holds your keys or funds. Nothing here is financial, tax or legal advice.
      </P>
    </Screen>
  );
}
