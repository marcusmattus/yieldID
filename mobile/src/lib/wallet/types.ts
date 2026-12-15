export type WalletKind = 'mwa' | 'phantom' | 'watch';

export interface WalletLink {
  kind: WalletKind;
  /** base58 Solana address */
  address: string;
  /** Shown in the UI, e.g. "Phantom" or the wallet's own label from MWA. */
  label: string;
}

/** Thrown when the person cancels in their wallet; the UI shows it quietly. */
export class WalletCancelled extends Error {
  constructor(message = 'Cancelled in the wallet.') {
    super(message);
  }
}
