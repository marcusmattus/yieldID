import '../polyfills';
import * as LocalAuthentication from 'expo-local-authentication';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Mark } from '@/components/Mark';
import { Button, H2, P } from '@/components/ui';
import { PrefsProvider, usePrefs } from '@/lib/prefs';
import { SessionProvider, useSession } from '@/lib/session';
import { color, space } from '@/lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <PrefsProvider>
        <SessionProvider>
          <StatusBar style="light" />
          <Gate />
        </SessionProvider>
      </PrefsProvider>
    </SafeAreaProvider>
  );
}

const LOCK_AFTER_MS = 60_000;

/** Waits for stored state, then applies the optional Face ID / fingerprint lock. */
function Gate() {
  const { ready } = useSession();
  const { prefs, loaded } = usePrefs();
  const [locked, setLocked] = useState(true);
  const backgroundedAt = useRef<number | null>(null);

  useEffect(() => {
    if (ready && loaded) {
      SplashScreen.hideAsync().catch(() => {});
      if (!prefs.biometricLock) setLocked(false);
    }
  }, [ready, loaded, prefs.biometricLock]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background') backgroundedAt.current = Date.now();
      if (st === 'active' && prefs.biometricLock && backgroundedAt.current && Date.now() - backgroundedAt.current > LOCK_AFTER_MS) setLocked(true);
    });
    return () => sub.remove();
  }, [prefs.biometricLock]);

  if (!ready || !loaded) return <View style={{ flex: 1, backgroundColor: color.bg }} />;
  if (prefs.biometricLock && locked) return <LockScreen onUnlock={() => setLocked(false)} />;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: color.bg },
        headerTintColor: color.ink,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: color.bg },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="welcome" options={{ headerShown: false }} />
      <Stack.Screen name="watch" options={{ title: 'Watch an address', presentation: 'modal' }} />
      <Stack.Screen name="venue/[id]" options={{ title: 'Proposal' }} />
      <Stack.Screen name="yid" options={{ title: 'YieldID' }} />
      <Stack.Screen name="agents" options={{ title: 'Agent keys' }} />
      <Stack.Screen name="cards" options={{ title: 'Cards' }} />
      <Stack.Screen name="rules" options={{ title: 'Your rule' }} />
      <Stack.Screen name="security" options={{ title: 'Security' }} />
      <Stack.Screen name="phantom/[action]" options={{ headerShown: false, animation: 'none' }} />
    </Stack>
  );
}

function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const unlock = async () => {
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock YieldID' });
    if (r.success) onUnlock();
    else setError('Not unlocked. Try again.');
  };
  useEffect(() => {
    unlock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: color.bg, alignItems: 'center', justifyContent: 'center', padding: space[6], gap: space[4] }}>
      <Mark size={64} />
      <H2>YieldID is locked</H2>
      {error ? <P muted>{error}</P> : null}
      <View style={{ alignSelf: 'stretch' }}>
        <Button title="Unlock" onPress={unlock} />
      </View>
    </View>
  );
}
