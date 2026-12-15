import * as LocalAuthentication from 'expo-local-authentication';
import { useEffect, useState } from 'react';
import { Switch, View } from 'react-native';
import { Card, H2, Notice, P, Screen } from '@/components/ui';
import { enableAlerts } from '@/lib/alerts';
import { usePrefs } from '@/lib/prefs';
import { color } from '@/lib/theme';

export default function Security() {
  const { prefs, update } = usePrefs();
  const [bioAvailable, setBioAvailable] = useState<boolean | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([LocalAuthentication.hasHardwareAsync(), LocalAuthentication.isEnrolledAsync()]).then(([h, e]) => setBioAvailable(h && e));
  }, []);

  const setLock = async (on: boolean) => {
    if (on) {
      const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Turn on app lock' });
      if (!r.success) return setNote('App lock not turned on.');
    }
    update((p) => ({ ...p, biometricLock: on }));
  };

  const setAlerts = async (on: boolean) => {
    if (on && !(await enableAlerts())) return setNote('Notifications are off for YieldID in Settings.');
    update((p) => ({ ...p, rateAlerts: on }));
  };

  return (
    <Screen>
      <Card>
        <Toggle title="App lock" body="Ask for Face ID, Touch ID or your fingerprint when YieldID opens after a minute away." value={prefs.biometricLock} onChange={setLock} disabled={!bioAvailable} />
        {bioAvailable === false ? <P muted style={{ fontSize: 12 }}>No biometrics are set up on this phone.</P> : null}
      </Card>
      <Card>
        <Toggle
          title="Rate alerts"
          body="A notification when a venue beats yours by your rule's edge, net of move cost. At most once a day, and only from live reads: sample data never alerts."
          value={prefs.rateAlerts}
          onChange={setAlerts}
        />
      </Card>
      {note ? <Notice kind="warning">{note}</Notice> : null}
      <Card>
        <H2>What this app can and cannot do</H2>
        <P>It never sees your private key. Every signature happens in your wallet app.</P>
        <P>Sign-in is a message signature, not a transaction. It grants no allowance or delegate on any token.</P>
        <P>The session token sits in the phone's keychain and expires after 12 hours.</P>
      </Card>
    </Screen>
  );
}

function Toggle({ title, body, value, onChange, disabled }: { title: string; body: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <H2>{title}</H2>
        <P muted style={{ fontSize: 13 }}>
          {body}
        </P>
      </View>
      <Switch value={value} onValueChange={onChange} disabled={disabled} accessibilityLabel={title} trackColor={{ true: color.ember }} />
    </View>
  );
}
