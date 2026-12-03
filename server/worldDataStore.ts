import fs from 'fs';
import path from 'path';
import {
  DARJEELING_LOCATIONS,
  INITIAL_EVENTS,
  LEGACY_DEFAULT_COORDS_BY_ID,
} from '../src/data/darjeelingLocations.js';
import {
  DestinationLocation,
  FestivalEvent,
  LeaderboardEntry,
  SuspiciousSubmissionLog,
  TeamInfo,
} from '../src/types/quest.js';
import { normalizeDifficulty } from '../src/utils/questLogic.js';
import { SERVER_LOCATION_ANSWERS, ServerLocationAnswer } from './riddleAnswers.js';

export interface DarjeelingConditions {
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

export interface PersistedWorldState {
  locations: DestinationLocation[];
  events: FestivalEvent[];
  leaderboard: LeaderboardEntry[];
  teams: TeamInfo[];
  submissions: SuspiciousSubmissionLog[];
  claimedCheckpoints: Record<string, string[]>;
}

const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const DATA_DIR = IS_SERVERLESS
  ? path.join('/tmp', '.data')
  : path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'world-state.json');

export function describeWmoWeatherCode(code: number): string {
  if (code === 0) return 'Clear Himalayan Sky';
  if (code === 1 || code === 2) return 'Partly Cloudy Ridge';
  if (code === 3) return 'Overcast Mountain Mist';
  if (code === 45 || code === 48) return 'Dense Valley Fog';
  if (code >= 51 && code <= 57) return 'Light Mountain Drizzle';
  if (code >= 61 && code <= 67) return 'Hill Rain';
  if (code >= 71 && code <= 77) return 'High-Altitude Snow';
  if (code >= 80 && code <= 82) return 'Passing Rain Showers';
  if (code >= 95) return 'Mountain Thunderstorm';
  return 'Crisp Mountain Air';
}

export function buildServerLocationTarget(loc: DestinationLocation): ServerLocationAnswer {
  const curated = SERVER_LOCATION_ANSWERS[loc.id];
  const clampedRadius = Math.min(100, Math.max(20, Number(loc.checkpointRadiusMeters) || 100));
  if (curated) {
    return {
      ...curated,
      canonicalName: loc.name,
      coords: loc.coords,
      checkpointRadiusMeters: clampedRadius,
      baseXp: loc.baseXp,
      stampCode: loc.stampCode,
      qrSecretToken: loc.qrSecretToken,
      verifiedFacts: loc.historySummary || curated.verifiedFacts,
    };
  }

  const normalized = loc.name.toLowerCase().trim();
  const shortAlias = normalized.replace(/\b(darjeeling|temple|park|garden|hill|station)\b/g, '').trim();
  const aliases = Array.from(
    new Set(
      [normalized, shortAlias, loc.id.replace(/-/g, ' ')].filter((s) => s.length >= 3)
    )
  );

  return {
    id: loc.id,
    canonicalName: loc.name,
    acceptedAliases: aliases.length > 0 ? aliases : [normalized],
    coords: loc.coords,
    checkpointRadiusMeters: clampedRadius,
    baseXp: loc.baseXp || 200,
    stampCode: loc.stampCode || `CLD-${loc.id.toUpperCase().slice(0, 8)}`,
    qrSecretToken: loc.qrSecretToken || `CLD26-${loc.id.toUpperCase().slice(0, 10)}`,
    verifiedFacts: loc.historySummary || `${loc.name} (${loc.elevationMeters} m) — ${loc.subtitle}.`,
  };
}

export function createInitialWorldState(): PersistedWorldState {
  return {
    locations: [...DARJEELING_LOCATIONS],
    events: [...INITIAL_EVENTS],
    leaderboard: [],
    teams: [],
    submissions: [],
    claimedCheckpoints: {},
  };
}

function normalizePersistedLocation(loc: DestinationLocation): DestinationLocation {
  const fallback = DARJEELING_LOCATIONS.find((d) => d.id === loc.id);
  const legacyCoords = LEGACY_DEFAULT_COORDS_BY_ID[loc.id];
  const rawRiddles = loc.defaultRiddles as unknown as Record<string, string> | undefined;
  const isLegacyCoords =
    Boolean(fallback && legacyCoords) &&
    (!loc.coords ||
      (Math.abs(Number(loc.coords.lat) - legacyCoords!.lat) < 0.0002 &&
        Math.abs(Number(loc.coords.lng) - legacyCoords!.lng) < 0.0002));
  const hasLegacyToken = Boolean(fallback && loc.qrSecretToken?.startsWith('DQ26-'));

  return {
    ...loc,
    coords: isLegacyCoords && fallback ? fallback.coords : loc.coords,
    stampCode: hasLegacyToken && fallback ? fallback.stampCode : loc.stampCode,
    qrSecretToken: hasLegacyToken && fallback ? fallback.qrSecretToken : loc.qrSecretToken,
    defaultHints:
      hasLegacyToken && fallback ? fallback.defaultHints : loc.defaultHints,
    difficulty: normalizeDifficulty(loc.difficulty),
    checkpointRadiusMeters: fallback
      ? 100
      : Math.min(100, Math.max(20, Number(loc.checkpointRadiusMeters) || 100)),
    defaultRiddles: {
      Easy: rawRiddles?.Easy || rawRiddles?.Beginner || fallback?.defaultRiddles.Easy || '',
      Hard: rawRiddles?.Hard || rawRiddles?.Explorer || fallback?.defaultRiddles.Hard || '',
      Extreme: rawRiddles?.Extreme || rawRiddles?.Legendary || fallback?.defaultRiddles.Extreme || '',
    },
  };
}

export class WorldDataStore {
  private state: PersistedWorldState;
  private filePath: string;
  private persistEnabled: boolean;
  private rapidAttempts = new Map<string, number[]>();

  constructor(filePath = DATA_FILE, persistEnabled = true) {
    this.filePath = filePath;
    this.persistEnabled = persistEnabled;
    const { state, needsSave } = this.load();
    this.state = state;
    if (needsSave) {
      this.save();
    }
  }

  private load(): { state: PersistedWorldState; needsSave: boolean } {
    if (!this.persistEnabled) {
      return { state: createInitialWorldState(), needsSave: false };
    }
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<PersistedWorldState>;
        const defaultIds = new Set(DARJEELING_LOCATIONS.map((d) => d.id));
        let locations: DestinationLocation[] = [...DARJEELING_LOCATIONS];
        let needsSave = false;

        if (Array.isArray(parsed.locations) && parsed.locations.length > 0) {
          const allOldDefaults =
            parsed.locations.length <= 9 &&
            parsed.locations.every((l) => defaultIds.has(l.id));
          if (!allOldDefaults) {
            locations = parsed.locations.map(normalizePersistedLocation);
            needsSave = JSON.stringify(locations) !== JSON.stringify(parsed.locations);
          } else {
            needsSave = true;
          }
        }

        return {
          state: {
            locations,
            events:
              Array.isArray(parsed.events) && parsed.events.length > 0
                ? parsed.events
                : [...INITIAL_EVENTS],
            leaderboard: Array.isArray(parsed.leaderboard) ? parsed.leaderboard : [],
            teams: Array.isArray(parsed.teams) ? parsed.teams : [],
            submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
            claimedCheckpoints:
              parsed.claimedCheckpoints && typeof parsed.claimedCheckpoints === 'object'
                ? parsed.claimedCheckpoints
                : {},
          },
          needsSave,
        };
      }
    } catch {
      // Fall back cleanly if file is unreadable or corrupt
    }
    return { state: createInitialWorldState(), needsSave: false };
  }

  private save(): void {
    if (!this.persistEnabled) return;
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(this.state, null, 2), 'utf-8');
    } catch {
      // Non-fatal disk write guard
    }
  }

  getLocations(): DestinationLocation[] {
    return this.state.locations;
  }

  getLocationTarget(locationId: string): ServerLocationAnswer | undefined {
    const found = this.state.locations.find((l) => l.id === locationId);
    if (found) return buildServerLocationTarget(found);
    return SERVER_LOCATION_ANSWERS[locationId];
  }

  upsertLocation(loc: DestinationLocation): DestinationLocation[] {
    const normalized = normalizePersistedLocation(loc);
    const idx = this.state.locations.findIndex((l) => l.id === normalized.id);
    if (idx >= 0) {
      this.state.locations[idx] = normalized;
    } else {
      this.state.locations.push(normalized);
    }
    this.save();
    return this.state.locations;
  }

  deleteLocation(locationId: string): DestinationLocation[] {
    this.state.locations = this.state.locations.filter((l) => l.id !== locationId);
    this.save();
    return this.state.locations;
  }

  resetLocationsToDefaults(): DestinationLocation[] {
    this.state.locations = [...DARJEELING_LOCATIONS];
    this.save();
    return this.state.locations;
  }

  clearCustomLocations(): DestinationLocation[] {
    const defaultIds = new Set(DARJEELING_LOCATIONS.map((d) => d.id));
    const retained = this.state.locations.filter((l) => defaultIds.has(l.id));
    this.state.locations = retained.length > 0 ? retained : [...DARJEELING_LOCATIONS];
    this.save();
    return this.state.locations;
  }

  replaceLocations(locs: DestinationLocation[]): DestinationLocation[] {
    if (Array.isArray(locs) && locs.length > 0) {
      this.state.locations = locs.map(normalizePersistedLocation).sort((a, b) => a.order - b.order);
      this.save();
    }
    return this.state.locations;
  }

  getEvents(): FestivalEvent[] {
    return this.state.events;
  }

  addEvent(event: FestivalEvent): FestivalEvent[] {
    this.state.events.push(event);
    this.save();
    return this.state.events;
  }

  toggleEvent(eventId: string): FestivalEvent[] {
    this.state.events = this.state.events.map((e) =>
      e.id === eventId ? { ...e, active: !e.active } : e
    );
    this.save();
    return this.state.events;
  }

  deleteEvent(eventId: string): FestivalEvent[] {
    this.state.events = this.state.events.filter((e) => e.id !== eventId);
    this.save();
    return this.state.events;
  }

  getLeaderboard(): LeaderboardEntry[] {
    return [...this.state.leaderboard].sort(
      (a, b) => b.xp - a.xp || b.stampsCount - a.stampsCount
    );
  }

  upsertLeaderboardEntry(entry: LeaderboardEntry): LeaderboardEntry[] {
    const idx = this.state.leaderboard.findIndex((e) => e.uid === entry.uid);
    if (idx >= 0) {
      const prev = this.state.leaderboard[idx];
      this.state.leaderboard[idx] = {
        ...prev,
        ...entry,
        avatarUrl: entry.avatarUrl !== undefined ? entry.avatarUrl : prev.avatarUrl,
        xp: Math.max(prev.xp, entry.xp),
        level: Math.max(prev.level, entry.level),
        stampsCount: Math.max(prev.stampsCount, entry.stampsCount),
      };
    } else {
      this.state.leaderboard.push(entry);
    }
    this.save();
    return this.getLeaderboard();
  }

  hasClaimedCheckpoint(actorKey: string, locationId: string): boolean {
    if (!actorKey || !locationId) return false;
    const claimed = this.state.claimedCheckpoints?.[actorKey];
    return Array.isArray(claimed) && claimed.includes(locationId);
  }

  markClaimedCheckpoint(actorKey: string, locationId: string): void {
    if (!actorKey || !locationId) return;
    if (!this.state.claimedCheckpoints) {
      this.state.claimedCheckpoints = {};
    }
    const existing = this.state.claimedCheckpoints[actorKey] || [];
    if (!existing.includes(locationId)) {
      this.state.claimedCheckpoints[actorKey] = [...existing, locationId];
      this.save();
    }
  }

  createTeam(name: string, creatorUsername: string, creatorXp = 0): TeamInfo {
    const cleanName = name.trim().slice(0, 48);
    const id = `team-${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || Date.now()}`;
    const existing = this.state.teams.find((t) => t.id === id);
    if (existing) {
      if (!existing.members.includes(creatorUsername)) {
        existing.members.push(creatorUsername);
        existing.totalXp += Math.max(0, creatorXp);
        this.save();
      }
      return existing;
    }

    const codeSuffix = String(Math.floor(1000 + Math.random() * 9000));
    const created: TeamInfo = {
      id,
      name: cleanName,
      code: `CLD-${codeSuffix}`,
      members: [creatorUsername],
      totalXp: Math.max(0, creatorXp),
    };
    this.state.teams.push(created);
    this.save();
    return created;
  }

  joinTeamByCode(code: string, memberUsername: string, memberXp = 0): TeamInfo | null {
    const normalized = code.trim().toUpperCase();
    const team = this.state.teams.find(
      (t) => t.code.toUpperCase() === normalized || t.name.toLowerCase() === code.trim().toLowerCase()
    );
    if (!team) return null;
    if (!team.members.includes(memberUsername)) {
      team.members.push(memberUsername);
      team.totalXp += Math.max(0, memberXp);
      this.save();
    }
    return team;
  }

  addTeamXp(teamId: string, gainedXp: number): TeamInfo | null {
    if (!teamId || gainedXp <= 0) return null;
    const team = this.state.teams.find((t) => t.id === teamId);
    if (!team) return null;
    team.totalXp += gainedXp;
    this.save();
    return team;
  }

  recordRapidAttemptAndCheckBurst(actorKey: string, nowMs = Date.now()): boolean {
    const windowMs = 12_000;
    const recent = (this.rapidAttempts.get(actorKey) || []).filter((t) => nowMs - t < windowMs);
    recent.push(nowMs);
    this.rapidAttempts.set(actorKey, recent);
    return recent.length >= 6;
  }

  recordSubmissionLog(log: Omit<SuspiciousSubmissionLog, 'id' | 'timestamp'>): SuspiciousSubmissionLog {
    const entry: SuspiciousSubmissionLog = {
      ...log,
      id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
    };
    this.state.submissions.unshift(entry);
    this.state.submissions = this.state.submissions.slice(0, 100);
    this.save();
    return entry;
  }

  getSubmissions(): SuspiciousSubmissionLog[] {
    return this.state.submissions;
  }

  resolveSubmissionLog(logId: string): SuspiciousSubmissionLog[] {
    this.state.submissions = this.state.submissions.map((item) =>
      item.id === logId ? { ...item, status: 'cleared' } : item
    );
    this.save();
    return this.state.submissions;
  }

  resetAllUsers(): {
    clearedLeaderboard: number;
    clearedTeams: number;
    clearedSubmissions: number;
    clearedClaimedAccounts: number;
  } {
    const summary = {
      clearedLeaderboard: this.state.leaderboard.length,
      clearedTeams: this.state.teams.length,
      clearedSubmissions: this.state.submissions.length,
      clearedClaimedAccounts: Object.keys(this.state.claimedCheckpoints || {}).length,
    };
    this.state.leaderboard = [];
    this.state.teams = [];
    this.state.submissions = [];
    this.state.claimedCheckpoints = {};
    this.rapidAttempts.clear();
    this.save();
    return summary;
  }
}

export const worldStore = new WorldDataStore();
