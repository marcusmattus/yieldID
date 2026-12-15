import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Share, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Badge, Button, Card, H1, H2, Mono, Notice, P, Row, Screen } from '@/components/ui';
import { USDC_MINT } from '@/lib/config';
import { ago, fmtUsd } from '@/lib/format';
import { explorerAccount } from '@/lib/rpc';
import { useBalances } from '@/lib/useBalances';
import { useSession } from '@/lib/session';
import { color, space } from '@/lib/theme';

/** Receive USDC on Solana: address, QR, the exact network and mint, and a live balance that rechecks every 15 s. */
export default function AddCrypto() {
  const { link } = useSession();
  const address = link?.address ?? '';
  const { state } = useBalances(address || null, 15_000);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await Clipboard.setStringAsync(address);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Screen>
      <H1>Add crypto</H1>
      <Notice kind="warning">Send only USDC on the Solana network to this address. USDC on another network sent here can be lost.</Notice>

      <Card style={{ alignItems: 'center' }}>
        <View style={{ backgroundColor: '#fff', padding: space[3], borderRadius: 12 }}>
          {address ? <QRCode value={`solana:${address}?spl-token=${USDC_MINT}`} size={200} /> : null}
        </View>
        <Mono selectable style={{ textAlign: 'center' }}>
          {address}
        </Mono>
        <View style={{ flexDirection: 'row', gap: space[2], alignSelf: 'stretch' }}>
          <View style={{ flex: 1 }}>
            <Button title={copied ? 'Copied' : 'Copy address'} onPress={copy} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="Share" kind="secondary" onPress={() => Share.share({ message: address })} />
          </View>
        </View>
      </Card>

      <Card>
        <Row label="Network" value="Solana" />
        <Row label="Token" value="USDC (Circle)" />
        <Row label="Mint" value={`${USDC_MINT.slice(0, 6)}…${USDC_MINT.slice(-4)}`} mono />
        <Row
          label="Balance"
          value={
            state.kind === 'ready' ? (
              <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'center' }}>
                <Mono>${fmtUsd(state.usdc)}</Mono>
                <Badge source="live" />
              </View>
            ) : (
              '…'
            )
          }
        />
        {state.kind === 'ready' ? <P muted style={{ fontSize: 12 }}>Checked {ago(state.at)}. Rechecks every 15 s.</P> : null}
        <Button title="Open in Solscan" kind="secondary" onPress={() => WebBrowser.openBrowserAsync(explorerAccount(address))} />
      </Card>

      <H2>Three ways in</H2>
      <Card>
        <P>
          <P style={{ color: color.ink, fontWeight: '600' }}>From an exchange. </P>
          Withdraw USDC and pick Solana as the network. Paste the address above.
        </P>
        <P>
          <P style={{ color: color.ink, fontWeight: '600' }}>From another chain. </P>
          Bridge USDC with Circle's CCTP, which burns and mints native USDC, to this address.
        </P>
        <P>
          <P style={{ color: color.ink, fontWeight: '600' }}>With a card or bank. </P>
          Buy USDC on Solana inside your wallet app (Phantom and Solflare both offer it) and it lands here.
        </P>
      </Card>
    </Screen>
  );
}
