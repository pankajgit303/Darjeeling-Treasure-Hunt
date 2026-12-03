export type AdventureMode = 'Solo Adventure' | 'Team Adventure' | 'Expedition Challenge';
export type DifficultyLevel = 'Easy' | 'Hard' | 'Extreme';
export type LanguageCode = 'en' | 'bn' | 'hi' | 'ne';
export type ThemeMode = 'dark' | 'light';
export type AppView = 'home' | 'dashboard' | 'quest' | 'passport' | 'leaderboard' | 'admin';

export type LogicCategory = 'Puzzle' | 'Brain Teaser' | 'Logical Reasoning';

export interface LogicChallenge {
  id: string;
  title: string;
  category: LogicCategory;
  prompt: string;
  inputType: 'choice' | 'text';
  choices?: string[];
  correctAnswer: string;
  acceptedAliases?: string[];
  hint: string;
  explanation: string;
  xpReward: number;
}

export interface Coordinates {
  lat: number;
  lng: number;
  accuracyMeters?: number;
}

export interface LiveWeatherConditions {
  latitude: number;
  longitude: number;
  temperatureC: number;
  apparentTempC: number;
  humidityPct: number;
  cloudCoverPct: number;
  windKmh: number;
  visibilityKm: number;
  weatherCode: number;
  conditionLabel: string;
  sunriseLocal: string;
  sunsetLocal: string;
  fetchedAt: string;
  source: 'open-meteo';
}

export interface DestinationLocation {
  id: string;
  order: number;
  name: string;
  subtitle: string;
  coords: Coordinates;
  elevationMeters: number;
  checkpointRadiusMeters: number;
  difficulty: DifficultyLevel;
  baseXp: number;
  imageUrl?: string;
  artworkVariant: 'station' | 'batasia' | 'monastery' | 'tiger_hill' | 'chowrasta' | 'tea_estate' | 'museum' | 'pagoda' | 'rock_garden';
  historySummary: string;
  culturalHighlight: string;
  defaultRiddles: Record<DifficultyLevel, string>;
  defaultHints: string[];
  stampCode: string;
  qrSecretToken: string;
}

export interface ActiveRiddleState {
  locationId: string;
  difficulty: DifficultyLevel;
  language: LanguageCode;
  prompt: string;
  hintsRevealed: string[];
  isAiGenerated: boolean;
  riddleId: string;
}

export interface PassportStamp {
  locationId: string;
  locationName: string;
  stampCode: string;
  unlockedAt: string;
  xpAwarded: number;
  method: 'riddle+gps' | 'scanner+gps' | 'qr';
  elevationMeters: number;
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  requiredStamps: number;
  xpBonus: number;
  iconKey: 'train' | 'compass' | 'mountain' | 'tea' | 'camera' | 'crown';
}

export interface DailyChallenge {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  targetType: 'riddle' | 'scanner' | 'distance' | 'questbot';
  completed: boolean;
}

export interface RewardItem {
  id: string;
  title: string;
  tier: 'Bronze' | 'Silver' | 'Gold' | 'Grand Expedition';
  requiredStamps: number;
  description: string;
}

export interface FestivalEvent {
  id: string;
  title: string;
  venue: string;
  timeWindow: string;
  active: boolean;
  bonusXp: number;
}

export interface LeaderboardEntry {
  uid: string;
  username: string;
  avatarUrl?: string;
  xp: number;
  level: number;
  stampsCount: number;
  mode: AdventureMode;
  teamName?: string;
  isCurrentUser?: boolean;
}

export interface TeamInfo {
  id: string;
  name: string;
  code: string;
  leaderUid?: string;
  members: string[];
  memberUids?: string[];
  totalXp: number;
}

export interface SuspiciousSubmissionLog {
  id: string;
  username: string;
  locationName: string;
  reason: string;
  speedKmh: number;
  timestamp: string;
  status: 'flagged' | 'cleared';
}

export interface PlayerProfile {
  uid: string;
  username: string;
  email: string;
  avatarUrl: string;
  passportId: string;
  xp: number;
  level: number;
  streakDays: number;
  adventureMode: AdventureMode;
  difficulty: DifficultyLevel;
  language: LanguageCode;
  emailVerified?: boolean;
  isAdmin: boolean;
  isGuest?: boolean;
  welcomeBonusClaimed?: boolean;
  teamId?: string;
  teamName?: string;
}
