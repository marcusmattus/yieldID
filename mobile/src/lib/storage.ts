import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// The keychain exists only on iOS and Android. The web preview (expo start --web) falls back to AsyncStorage.
const web = Platform.OS === 'web';

/** Secrets (session token, wallet session keys) go to the keychain / keystore. */
export const secure = {
  get: (k: string) => (web ? AsyncStorage.getItem(k) : SecureStore.getItemAsync(k)),
  set: (k: string, v: string) =>
    web ? AsyncStorage.setItem(k, v) : SecureStore.setItemAsync(k, v, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }),
  del: (k: string) => (web ? AsyncStorage.removeItem(k) : SecureStore.deleteItemAsync(k)),
  async getJson<T>(k: string): Promise<T | null> {
    const v = await secure.get(k);
    if (!v) return null;
    try {
      return JSON.parse(v) as T;
    } catch {
      return null;
    }
  },
  setJson: (k: string, v: unknown) => secure.set(k, JSON.stringify(v)),
};

/** Preferences that are not secret (rule, alerts, lock toggle). */
export const prefs = {
  async getJson<T>(k: string, fallback: T): Promise<T> {
    const v = await AsyncStorage.getItem(k);
    if (!v) return fallback;
    try {
      return { ...fallback, ...(JSON.parse(v) as T) };
    } catch {
      return fallback;
    }
  },
  setJson: (k: string, v: unknown) => AsyncStorage.setItem(k, JSON.stringify(v)),
};
