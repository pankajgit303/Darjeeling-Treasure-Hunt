import { ClueNumber, buildClueDocId, sanitizeLocationDocSegment } from './clueCredits';

export const WELCOME_CREDITS = 50;
export const MAX_CHECKPOINT_RADIUS_METERS = 100;

export type CreditTransactionType =
  | 'welcome_bonus'
  | 'mystery_reward'
  | 'clue_purchase'
  | 'daily_bonus';

export type MysteryVerificationMethod = 'qr' | 'scanner+gps';

export interface CreditTransactionRecord {
  id: string;
  uid: string;
  type: CreditTransactionType;
  amount: number;
  balanceAfter: number;
  locationId?: string;
  method?: MysteryVerificationMethod;
  clueNumber?: ClueNumber;
  dailyId?: string;
  dateKey?: string;
  reason: string;
}

export function buildWelcomeTxId(): string {
  return 'welcome_bonus';
}

export function buildMysteryRewardTxId(locationId: string): string {
  const safeLoc = sanitizeLocationDocSegment(locationId).slice(0, 110);
  return `mystery_${safeLoc}`;
}

export function buildCluePurchaseTxId(locationId: string, clueNumber: ClueNumber): string {
  const clueDocId = buildClueDocId(locationId, clueNumber).slice(0, 115);
  return `clue_${clueDocId}`;
}

export function buildDailyBonusTxId(dateKey: string, challengeId: string): string {
  const safeChallenge = String(challengeId || 'daily')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 80);
  return `daily_${dateKey}_${safeChallenge}`.slice(0, 128);
}

export function getIstDateKey(now: Date = new Date()): string {
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istDate = new Date(now.getTime() + istOffsetMs);
  const year = istDate.getUTCFullYear();
  const month = String(istDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(istDate.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidVerificationMethodForMysteryCredits(
  method: string
): method is MysteryVerificationMethod {
  return method === 'qr' || method === 'scanner+gps';
}

export function evaluateWelcomeCreditsForProfile(params: {
  userExists: boolean;
  welcomeTxExists: boolean;
  welcomeBonusClaimedField?: boolean;
}): { grantWelcomeCredits: boolean; initialXp: number; welcomeBonusClaimed: boolean } {
  if (!params.userExists) {
    const alreadyHadTx = Boolean(params.welcomeTxExists);
    return {
      grantWelcomeCredits: false,
      initialXp: 0,
      welcomeBonusClaimed: alreadyHadTx,
    };
  }

  const stillClaimable =
    params.welcomeBonusClaimedField === false && !params.welcomeTxExists;

  return {
    grantWelcomeCredits: false,
    initialXp: 0,
    welcomeBonusClaimed: !stillClaimable,
  };
}

export function evaluateWelcomeBonusClaimEligibility(params: {
  isSignedIn: boolean;
  isGuest: boolean;
  userExists: boolean;
  welcomeTxExists: boolean;
  welcomeBonusClaimedField?: boolean;
}): { eligible: boolean; awardCredits: number; reason?: string } {
  if (!params.isSignedIn || params.isGuest) {
    return {
      eligible: false,
      awardCredits: 0,
      reason: 'Sign in with Email or Google to claim your 50 welcome credits.',
    };
  }

  if (!params.userExists || params.welcomeTxExists || params.welcomeBonusClaimedField !== false) {
    return {
      eligible: false,
      awardCredits: 0,
      reason: 'Welcome credits can only be claimed once after first-time sign-up.',
    };
  }

  return {
    eligible: true,
    awardCredits: WELCOME_CREDITS,
  };
}

export type MysteryEligibilityResult =
  | { eligible: true }
  | {
      eligible: false;
      code:
        | 'INVALID_METHOD'
        | 'NOT_VERIFIED'
        | 'OUTSIDE_GEOFENCE'
        | 'DUPLICATE_REWARD';
      reason: string;
    };

export function evaluateMysteryCreditEligibility(params: {
  locationId: string;
  method: string;
  unlockedLocationIds: readonly string[];
  distanceMeters: number | null;
  maxRadiusMeters?: number;
  verified: boolean;
}): MysteryEligibilityResult {
  if (!isValidVerificationMethodForMysteryCredits(params.method)) {
    return {
      eligible: false,
      code: 'INVALID_METHOD',
      reason:
        'Mystery credits require physical arrival and QR or photo/file verification.',
    };
  }

  if (!params.verified) {
    return {
      eligible: false,
      code: 'NOT_VERIFIED',
      reason: 'Verification did not succeed for this mystery checkpoint.',
    };
  }

  const effectiveRadius = Math.min(
    MAX_CHECKPOINT_RADIUS_METERS,
    Math.max(20, Number(params.maxRadiusMeters) || MAX_CHECKPOINT_RADIUS_METERS)
  );
  if (
    params.distanceMeters === null ||
    !Number.isFinite(params.distanceMeters) ||
    params.distanceMeters > effectiveRadius
  ) {
    return {
      eligible: false,
      code: 'OUTSIDE_GEOFENCE',
      reason: `You must be within ${effectiveRadius}m of the destination to earn mystery credits.`,
    };
  }

  if (params.unlockedLocationIds.includes(params.locationId)) {
    return {
      eligible: false,
      code: 'DUPLICATE_REWARD',
      reason: 'Credits have already been awarded for this mystery.',
    };
  }

  return { eligible: true };
}
