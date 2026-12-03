import { AdventureMode, Coordinates, DifficultyLevel } from '../types/quest';

const EARTH_RADIUS_METERS = 6_371_000;

export function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Computes great-circle distance between two lat/lng points in meters.
 */
export function calculateDistanceMeters(a: Coordinates, b: Coordinates): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(EARTH_RADIUS_METERS * c);
}

export function isWithinCheckpointRadius(
  playerCoords: Coordinates,
  targetCoords: Coordinates,
  radiusMeters: number
): { within: boolean; distanceMeters: number } {
  const distanceMeters = calculateDistanceMeters(playerCoords, targetCoords);
  return {
    within: distanceMeters <= radiusMeters,
    distanceMeters,
  };
}

export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(2)} km`;
}

export function calculateLevelFromXp(xp: number): number {
  if (xp <= 0) return 1;
  return Math.floor(Math.sqrt(xp / 100)) + 1;
}

export function xpThresholdForLevel(level: number): number {
  if (level <= 1) return 0;
  return (level - 1) * (level - 1) * 100;
}

export function normalizeDifficulty(difficulty?: string): DifficultyLevel {
  if (difficulty === 'Easy' || difficulty === 'Beginner') return 'Easy';
  if (difficulty === 'Hard' || difficulty === 'Explorer') return 'Hard';
  if (difficulty === 'Extreme' || difficulty === 'Legendary') return 'Extreme';
  return 'Hard';
}

export function getDifficultyMultiplier(difficulty: DifficultyLevel): number {
  const normalized = normalizeDifficulty(difficulty);
  switch (normalized) {
    case 'Easy':
      return 1;
    case 'Hard':
      return 1.5;
    case 'Extreme':
      return 2.25;
  }
}

export function getAdventureModeMultiplier(mode?: AdventureMode): number {
  return mode === 'Expedition Challenge' ? 1.25 : 1;
}

export function computeRewardXp(
  baseXp: number,
  difficulty: DifficultyLevel,
  hintsUsed: number,
  streakDays: number,
  adventureMode?: AdventureMode
): number {
  const multiplier = getDifficultyMultiplier(difficulty);
  const modeMultiplier = getAdventureModeMultiplier(adventureMode);
  const hintPenalty = Math.min(0.45, Math.max(0, hintsUsed) * 0.12);
  const streakBonus = Math.min(0.3, Math.max(0, streakDays - 1) * 0.05);
  const raw = baseXp * multiplier * modeMultiplier * (1 - hintPenalty) * (1 + streakBonus);
  return Math.max(25, Math.round(raw));
}

export function computeCompletionPercent(unlockedCount: number, totalLocations: number): number {
  if (totalLocations <= 0) return 0;
  return Math.min(100, Math.round((unlockedCount / totalLocations) * 100));
}

export function normalizeAnswer(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u09ff\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function scoreAnswerMatch(guess: string, acceptedPhrases: string[]): boolean {
  const cleanGuess = normalizeAnswer(guess);
  if (cleanGuess.length < 3) return false;

  for (const phrase of acceptedPhrases) {
    const cleanPhrase = normalizeAnswer(phrase);
    if (!cleanPhrase) continue;
    if (cleanGuess === cleanPhrase) return true;
    if (cleanGuess.includes(cleanPhrase) || (cleanPhrase.includes(cleanGuess) && cleanGuess.length >= 5)) {
      return true;
    }
  }
  return false;
}

export function generatePassportId(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const code = (hash % 900000) + 100000;
  return `CLD26-${code}`;
}

export function detectSuspiciousJump(
  prevCoords: Coordinates | null,
  nextCoords: Coordinates,
  elapsedSeconds: number
): { suspicious: boolean; speedKmh: number } {
  if (!prevCoords || elapsedSeconds <= 0) {
    return { suspicious: false, speedKmh: 0 };
  }
  const meters = calculateDistanceMeters(prevCoords, nextCoords);
  const km = meters / 1000;
  const hours = elapsedSeconds / 3600;
  const speedKmh = Math.round(km / hours);
  return {
    suspicious: meters > 1500 && speedKmh > 140,
    speedKmh,
  };
}
