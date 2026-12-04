/**
 * MultiHopper REST API v1 shapes, from dev-docs.multihopper.com and the
 * published OpenAPI spec. Only the fields YieldID reads are typed; the rest
 * pass through untouched.
 */

export type MultiHopperCluster = 'devnet' | 'mainnet';

export const MULTIHOPPER_BASE: Record<MultiHopperCluster, string> = {
  devnet: 'https://devnet.multihopper.com/api/v1',
  mainnet: 'https://multihopper.com/api/v1',
};

/** Native SOL as MultiHopper names it. */
export const SOL_MINT = 'So11111111111111111111111111111111111111112';

export type TransferStatus = 'quote' | 'awaiting_signature' | 'processing' | 'active' | 'completed' | 'failed' | 'expired' | 'refunded';
export type TransferPhase = 'quoted' | 'deploying' | 'executing' | 'settled' | 'failed' | 'recoverable' | 'rescued' | 'reclaimed' | 'expired';

export interface EstimateRequest {
  tokenMint: string;
  amountRaw: string;
  tokenDecimals?: number;
  hops?: number;
  destinationCount?: number;
  arrivalSeconds?: number;
  tokenPriceUsd?: number;
}

export interface EstimateResponse {
  tier: string;
  percentFeeBps: number;
  percentFeeRaw: string;
  flatFeeLamportsPerHop: number;
  totalFlatFeeLamports: number;
  integratorPercentShare?: string;
  hopAmountRaw: string;
  usdEquivalent?: number;
  isTestMode: boolean;
  tokens?: { amountRaw: string; feeRaw: string; netDeliveredRaw: string; decimals: number };
  sol?: { requiredSolUpFrontLamports: number; refundableLamports: number; netCostLamports: number; minTransferAmountLamports?: number };
  [k: string]: unknown;
}

export interface Destination {
  wallet: string;
  amountRaw: string;
}

export interface CreateTransferRequest {
  tokenMint: string;
  amountRaw: string;
  amountTokens: string;
  sourceOwner: string;
  recipientWallet?: string;
  destinations?: Destination[];
  tokenDecimals?: number;
  tokenSymbol?: string;
  hops?: number;
  arrivalSeconds?: number;
  externalId?: string;
  tokenPriceUsd?: number;
}

export interface Transfer {
  id: number;
  externalId: string | null;
  supportBundleId?: string;
  tokenMint: string;
  amountRaw: string;
  amountTokens?: string;
  sourceOwner?: string;
  recipientWallet: string | null;
  destinationCount?: number;
  recipientReceivesRaw?: string;
  hops?: number;
  percentFeeBps?: number;
  percentFeeRaw?: string;
  status: TransferStatus;
  phase?: TransferPhase;
  isTest?: boolean;
  expiresAt?: string;
  progress?: { hopsCompleted: number; hopsTotal: number };
  lastError?: { code: string; message: string; at: string } | null;
  [k: string]: unknown;
}

export interface PreparedTxs {
  /** Partially signed by MultiHopper's ephemeral signers; the wallet adds its own. */
  routeInitTxs: Array<{ base64: string }>;
  orchestratorInitTx: string | null;
  sessionInitTxs: string[];
  keeperFundingTx: string | null;
  dispersionInitTxs: string[];
  recentBlockhash: string;
  lastValidBlockHeight: number;
  resume?: { nothingToDo?: boolean; keeperAlreadyFunded?: boolean; routeAlreadyDeployed?: boolean; [k: string]: unknown };
}

export interface PrepareResponse {
  transfer: Transfer;
  preparedTxs: PreparedTxs;
}

export interface ConfirmBroadcastRequest {
  keeperFundingSignature?: string;
  routeInitSignatures: string[];
  orchestratorInitSignature?: string;
  sessionInitSignatures?: string[];
  dispersionInitSignatures?: string[];
}

export interface UsageSummary {
  totalTransfers: number;
  completedTransfers: number;
  failedTransfers: number;
  totalVolumeRaw: string;
  totalFlatFeeEarned: number;
  totalPayouts: number;
  tokenFeesEarned: Array<{ tokenMint: string | null; tokenDecimals: number | null; amountRaw: string }>;
  isTestMode: boolean;
  [k: string]: unknown;
}
