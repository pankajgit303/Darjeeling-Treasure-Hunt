import { getLocalizedHint } from '../i18n/locationTranslations';
import { DestinationLocation, LanguageCode } from '../types/quest';

export const CLUE_COST_CREDITS = 10;
export const CLUE_NUMBERS = [1, 2, 3] as const;
export type ClueNumber = (typeof CLUE_NUMBERS)[number];

export function sanitizeLocationDocSegment(locationId: string): string {
  const safe = String(locationId || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return safe || 'checkpoint';
}

export function buildClueDocId(locationId: string, clueNumber: ClueNumber): string {
  return `${sanitizeLocationDocSegment(locationId)}_clue_${clueNumber}`;
}

export function isClueUnlocked(
  unlockedClues: Record<string, number[]>,
  locationId: string,
  clueNumber: ClueNumber
): boolean {
  const list = unlockedClues[locationId];
  return Array.isArray(list) && list.includes(clueNumber);
}

export type CluePurchaseValidation =
  | {
      ok: true;
      nextXp: number;
      nextUnlockedForLocation: ClueNumber[];
    }
  | {
      ok: false;
      code: 'INVALID_CLUE' | 'ALREADY_UNLOCKED' | 'INSUFFICIENT_CREDITS';
      error: string;
    };

export function validateCluePurchase(params: {
  currentXp: number;
  unlockedClues: Record<string, number[]>;
  locationId: string;
  clueNumber: number;
  costCredits?: number;
}): CluePurchaseValidation {
  const cost = params.costCredits ?? CLUE_COST_CREDITS;
  if (params.clueNumber !== 1 && params.clueNumber !== 2 && params.clueNumber !== 3) {
    return {
      ok: false,
      code: 'INVALID_CLUE',
      error: 'Invalid clue number.',
    };
  }
  const clueNum = params.clueNumber as ClueNumber;

  const existing = Array.isArray(params.unlockedClues[params.locationId])
    ? (params.unlockedClues[params.locationId].filter(
        (n): n is ClueNumber => n === 1 || n === 2 || n === 3
      ) as ClueNumber[])
    : [];

  if (existing.includes(clueNum)) {
    return {
      ok: false,
      code: 'ALREADY_UNLOCKED',
      error: `Clue ${clueNum} is already unlocked for this mystery.`,
    };
  }

  const safeXp = Math.max(0, Math.round(Number(params.currentXp) || 0));
  if (safeXp < cost) {
    return {
      ok: false,
      code: 'INSUFFICIENT_CREDITS',
      error: `Insufficient credits. Clue ${clueNum} costs ${cost} Credits (you have ${safeXp} Credits).`,
    };
  }

  const nextUnlockedForLocation = Array.from(new Set([...existing, clueNum])).sort(
    (a, b) => a - b
  ) as ClueNumber[];

  return {
    ok: true,
    nextXp: safeXp - cost,
    nextUnlockedForLocation,
  };
}

export function getClueText(
  location: DestinationLocation,
  clueNumber: ClueNumber,
  language: LanguageCode = 'en'
): string {
  const index = clueNumber - 1;
  if (language !== 'en') {
    return getLocalizedHint(location, index, language);
  }
  const fromHints = Array.isArray(location.defaultHints) ? location.defaultHints[index] : undefined;
  if (typeof fromHints === 'string' && fromHints.trim().length > 0) {
    return fromHints.trim();
  }
  if (clueNumber === 1 && location.defaultRiddles?.Easy) return location.defaultRiddles.Easy;
  if (clueNumber === 2 && location.defaultRiddles?.Hard) return location.defaultRiddles.Hard;
  if (clueNumber === 3 && location.defaultRiddles?.Extreme) return location.defaultRiddles.Extreme;
  return `Look closely at this ${location.elevationMeters}m Darjeeling landmark clue.`;
}
