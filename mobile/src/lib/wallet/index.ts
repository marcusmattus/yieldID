import { Platform } from 'react-native';
import * as mwa from './mwa';
import * as phantom from './phantom';
import type { WalletKind } from './types';

export * from './types';

/** Mobile Wallet Adapter is an Android protocol; iOS uses Phantom deeplinks. */
export const mwaAvailable = Platform.OS === 'android';

export function walletFor(kind: WalletKind) {
  if (kind === 'mwa') return mwa;
  if (kind === 'phantom') return phantom;
  return null;
}
