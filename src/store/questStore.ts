import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  DARJEELING_LOCATIONS,
  INITIAL_DAILY_CHALLENGES,
  INITIAL_EVENTS,
  SEED_LEADERBOARD,
  SEED_SUSPICIOUS_LOGS,
} from '../data/darjeelingLocations';
import {
  ActiveRiddleState,
  AdventureMode,
  AppView,
  Coordinates,
  DailyChallenge,
  DestinationLocation,
  DifficultyLevel,
  FestivalEvent,
  LanguageCode,
  LeaderboardEntry,
  PassportStamp,
  PlayerProfile,
  SuspiciousSubmissionLog,
  TeamInfo,
  ThemeMode,
} from '../types/quest';
import { calculateLevelFromXp, generatePassportId } from '../utils/questLogic';

export interface TreasureUnlockPayload {
  location: DestinationLocation;
  xpAwarded: number;
  stampCode: string;
  historyExplanation: string;
  method: PassportStamp['method'];
}

interface QuestStoreState {
  theme: ThemeMode;
  activeView: AppView;
  introComplete: boolean;
  soundMuted: boolean;
  authModalOpen: boolean;
  questBotOpen: boolean;
  offlineCluesSaved: boolean;

  player: PlayerProfile | null;
  locations: DestinationLocation[];
  selectedLocationId: string;
  activeRiddle: ActiveRiddleState | null;
  stamps: PassportStamp[];
  dailyChallenges: DailyChallenge[];
  leaderboard: LeaderboardEntry[];
  events: FestivalEvent[];
  suspiciousLogs: SuspiciousSubmissionLog[];
  team: TeamInfo | null;

  playerCoords: Coordinates | null;
  demoGpsOverride: Coordinates | null;
  gpsError: string | null;
  lastTreasureUnlock: TreasureUnlockPayload | null;

  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setActiveView: (view: AppView) => void;
  setIntroComplete: (done: boolean) => void;
  toggleSoundMuted: () => void;
  setAuthModalOpen: (open: boolean) => void;
  setQuestBotOpen: (open: boolean) => void;

  startDemoExplorer: (mode?: AdventureMode, difficulty?: DifficultyLevel, asAdmin?: boolean) => void;
  setAuthenticatedPlayer: (profile: PlayerProfile) => void;
  logoutPlayer: () => void;
  updateAdventureSettings: (mode: AdventureMode, difficulty: DifficultyLevel, language?: LanguageCode) => void;
  updateUsernameAndAvatar: (username: string, avatarUrl?: string) => void;
  createOrJoinTeam: (teamName: string) => void;

  selectLocation: (locationId: string) => void;
  setActiveRiddle: (riddle: ActiveRiddleState) => void;
  revealHint: (hintText: string) => void;

  setPlayerCoords: (coords: Coordinates | null, error?: string | null) => void;
  setDemoGpsOverride: (coords: Coordinates | null) => void;

  unlockCheckpoint: (payload: TreasureUnlockPayload) => void;
  dismissTreasureModal: () => void;
  completeDailyChallenge: (targetType: DailyChallenge['targetType']) => void;
  saveOfflineClues: () => void;

  // Admin actions
  addOrUpdateLocation: (loc: DestinationLocation) => void;
  deleteLocation: (locationId: string) => void;
  toggleEventActive: (eventId: string) => void;
  addFestivalEvent: (event: FestivalEvent) => void;
  resolveSuspiciousLog: (logId: string) => void;
  resetDemoProgress: () => void;
}

const DEFAULT_DEMO_PLAYER: PlayerProfile = {
  uid: 'demo-explorer-2026',
  username: 'Himalayan_Explorer',
  email: 'demo@darjeelingquest.app',
  avatarUrl: '',
  passportId: generatePassportId('demo-explorer-2026'),
  xp: 180,
  level: 2,
  streakDays: 2,
  adventureMode: 'Expedition Challenge',
  difficulty: 'Explorer',
  language: 'en',
  isDemo: true,
  isAdmin: false,
};

function buildDefaultRiddle(loc: DestinationLocation, difficulty: DifficultyLevel, language: LanguageCode): ActiveRiddleState {
  return {
    locationId: loc.id,
    difficulty,
    language,
    prompt: loc.defaultRiddles[difficulty],
    hintsRevealed: [],
    isAiGenerated: false,
    riddleId: `curated-${loc.id}-${difficulty}`,
  };
}

export const useQuestStore = create<QuestStoreState>()(
  persist(
    (set, get) => ({
      theme: 'dark',
      activeView: 'home',
      introComplete: false,
      soundMuted: false,
      authModalOpen: false,
      questBotOpen: false,
      offlineCluesSaved: false,

      player: null,
      locations: DARJEELING_LOCATIONS,
      selectedLocationId: DARJEELING_LOCATIONS[1].id, // Batasia Loop as featured starting mystery
      activeRiddle: buildDefaultRiddle(DARJEELING_LOCATIONS[1], 'Explorer', 'en'),
      stamps: [],
      dailyChallenges: INITIAL_DAILY_CHALLENGES,
      leaderboard: SEED_LEADERBOARD,
      events: INITIAL_EVENTS,
      suspiciousLogs: SEED_SUSPICIOUS_LOGS,
      team: null,

      playerCoords: null,
      demoGpsOverride: null,
      gpsError: null,
      lastTreasureUnlock: null,

      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      setActiveView: (activeView) => set({ activeView }),
      setIntroComplete: (introComplete) => set({ introComplete }),
      toggleSoundMuted: () => set((s) => ({ soundMuted: !s.soundMuted })),
      setAuthModalOpen: (authModalOpen) => set({ authModalOpen }),
      setQuestBotOpen: (questBotOpen) => set({ questBotOpen }),

      startDemoExplorer: (mode = 'Expedition Challenge', difficulty = 'Explorer', asAdmin = false) => {
        const current = get().player;
        const nextPlayer: PlayerProfile = {
          ...(current?.isDemo ? current : DEFAULT_DEMO_PLAYER),
          adventureMode: mode,
          difficulty,
          isDemo: true,
          isAdmin: asAdmin,
        };
        const selected =
          get().locations.find((l) => l.id === get().selectedLocationId) || get().locations[1];
        set({
          player: nextPlayer,
          authModalOpen: false,
          activeRiddle: buildDefaultRiddle(selected, difficulty, nextPlayer.language),
        });
      },

      setAuthenticatedPlayer: (profile) => {
        const selected =
          get().locations.find((l) => l.id === get().selectedLocationId) || get().locations[1];
        set({
          player: profile,
          authModalOpen: false,
          activeRiddle: buildDefaultRiddle(selected, profile.difficulty, profile.language),
        });
      },

      logoutPlayer: () =>
        set({
          player: null,
          activeView: 'home',
          stamps: [],
          team: null,
          demoGpsOverride: null,
        }),

      updateAdventureSettings: (adventureMode, difficulty, language) =>
        set((state) => {
          const nextLang = language ?? state.player?.language ?? 'en';
          const selected =
            state.locations.find((l) => l.id === state.selectedLocationId) || state.locations[0];
          const updatedPlayer = state.player
            ? { ...state.player, adventureMode, difficulty, language: nextLang }
            : { ...DEFAULT_DEMO_PLAYER, adventureMode, difficulty, language: nextLang };
          return {
            player: updatedPlayer,
            activeRiddle: buildDefaultRiddle(selected, difficulty, nextLang),
          };
        }),

      updateUsernameAndAvatar: (username, avatarUrl) =>
        set((state) => {
          if (!state.player) return state;
          const cleanName = username.trim().slice(0, 48) || state.player.username;
          return {
            player: {
              ...state.player,
              username: cleanName,
              avatarUrl: avatarUrl !== undefined ? avatarUrl : state.player.avatarUrl,
            },
          };
        }),

      createOrJoinTeam: (teamName) =>
        set((state) => {
          const clean = teamName.trim().slice(0, 48);
          if (!clean) return state;
          const teamId = `team-${clean.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
          const newTeam: TeamInfo = {
            id: teamId,
            name: clean,
            code: `GHUM-${Math.floor(1000 + Math.random() * 9000)}`,
            members: [state.player?.username || 'Himalayan_Explorer', 'Aarav_Peak', 'Priya_DHR'],
            totalXp: (state.player?.xp || 0) + 420,
          };
          return {
            team: newTeam,
            player: state.player
              ? { ...state.player, adventureMode: 'Team Adventure', teamId, teamName: clean }
              : null,
          };
        }),

      selectLocation: (locationId) =>
        set((state) => {
          const loc = state.locations.find((l) => l.id === locationId);
          if (!loc) return state;
          const diff = state.player?.difficulty || 'Explorer';
          const lang = state.player?.language || 'en';
          return {
            selectedLocationId: locationId,
            activeRiddle: buildDefaultRiddle(loc, diff, lang),
          };
        }),

      setActiveRiddle: (activeRiddle) => set({ activeRiddle }),

      revealHint: (hintText) =>
        set((state) => {
          if (!state.activeRiddle) return state;
          if (state.activeRiddle.hintsRevealed.includes(hintText)) return state;
          return {
            activeRiddle: {
              ...state.activeRiddle,
              hintsRevealed: [...state.activeRiddle.hintsRevealed, hintText],
            },
          };
        }),

      setPlayerCoords: (playerCoords, gpsError = null) => set({ playerCoords, gpsError }),
      setDemoGpsOverride: (demoGpsOverride) => set({ demoGpsOverride }),

      unlockCheckpoint: (payload) =>
        set((state) => {
          const alreadyUnlocked = state.stamps.some((s) => s.locationId === payload.location.id);
          const nextStamps = alreadyUnlocked
            ? state.stamps
            : [
                ...state.stamps,
                {
                  locationId: payload.location.id,
                  locationName: payload.location.name,
                  stampCode: payload.stampCode,
                  unlockedAt: new Date().toISOString(),
                  xpAwarded: payload.xpAwarded,
                  method: payload.method,
                  elevationMeters: payload.location.elevationMeters,
                },
              ];

          const basePlayer = state.player ?? DEFAULT_DEMO_PLAYER;
          const gainedXp = alreadyUnlocked ? 0 : payload.xpAwarded;
          const nextXp = basePlayer.xp + gainedXp;
          const nextLevel = calculateLevelFromXp(nextXp);
          const updatedPlayer: PlayerProfile = {
            ...basePlayer,
            xp: nextXp,
            level: nextLevel,
          };

          const filteredBoard = state.leaderboard.filter((e) => e.uid !== updatedPlayer.uid);
          const nextLeaderboard: LeaderboardEntry[] = [
            ...filteredBoard,
            {
              uid: updatedPlayer.uid,
              username: updatedPlayer.username,
              xp: updatedPlayer.xp,
              level: updatedPlayer.level,
              stampsCount: nextStamps.length,
              mode: updatedPlayer.adventureMode,
              teamName: updatedPlayer.teamName,
              isCurrentUser: true,
            },
          ].sort((a, b) => b.xp - a.xp);

          return {
            stamps: nextStamps,
            player: updatedPlayer,
            leaderboard: nextLeaderboard,
            lastTreasureUnlock: payload,
            team: state.team
              ? { ...state.team, totalXp: state.team.totalXp + gainedXp }
              : state.team,
          };
        }),

      dismissTreasureModal: () => set({ lastTreasureUnlock: null }),

      completeDailyChallenge: (targetType) =>
        set((state) => {
          let bonus = 0;
          const nextChallenges = state.dailyChallenges.map((ch) => {
            if (ch.targetType === targetType && !ch.completed) {
              bonus += ch.xpReward;
              return { ...ch, completed: true };
            }
            return ch;
          });
          if (bonus === 0 || !state.player) {
            return { dailyChallenges: nextChallenges };
          }
          const nextXp = state.player.xp + bonus;
          return {
            dailyChallenges: nextChallenges,
            player: {
              ...state.player,
              xp: nextXp,
              level: calculateLevelFromXp(nextXp),
            },
          };
        }),

      saveOfflineClues: () => set({ offlineCluesSaved: true }),

      addOrUpdateLocation: (loc) =>
        set((state) => {
          const exists = state.locations.some((l) => l.id === loc.id);
          const nextLocations = exists
            ? state.locations.map((l) => (l.id === loc.id ? loc : l))
            : [...state.locations, loc];
          return { locations: nextLocations };
        }),

      deleteLocation: (locationId) =>
        set((state) => ({
          locations: state.locations.filter((l) => l.id !== locationId),
        })),

      toggleEventActive: (eventId) =>
        set((state) => ({
          events: state.events.map((e) =>
            e.id === eventId ? { ...e, active: !e.active } : e
          ),
        })),

      addFestivalEvent: (event) =>
        set((state) => ({
          events: [...state.events, event],
        })),

      resolveSuspiciousLog: (logId) =>
        set((state) => ({
          suspiciousLogs: state.suspiciousLogs.map((log) =>
            log.id === logId ? { ...log, status: 'cleared' } : log
          ),
        })),

      resetDemoProgress: () =>
        set({
          stamps: [],
          dailyChallenges: INITIAL_DAILY_CHALLENGES,
          leaderboard: SEED_LEADERBOARD,
          demoGpsOverride: null,
          lastTreasureUnlock: null,
          player: DEFAULT_DEMO_PLAYER,
        }),
    }),
    {
      name: 'darjeeling-quest-state-v1',
      version: 2,
      migrate: (persistedState: unknown) => {
        if (!persistedState || typeof persistedState !== 'object') return persistedState;
        const state = persistedState as Record<string, unknown>;
        const player = state.player as Record<string, unknown> | null | undefined;
        if (player && typeof player === 'object') {
          if (player.adventureMode === 'Festival Challenge') {
            player.adventureMode = 'Expedition Challenge';
          }
          if (player.email === 'demo@ghumfestival.in') {
            player.email = 'demo@darjeelingquest.app';
          }
        }
        return {
          ...state,
          events: INITIAL_EVENTS,
        };
      },
      partialize: (state) => ({
        theme: state.theme,
        soundMuted: state.soundMuted,
        offlineCluesSaved: state.offlineCluesSaved,
        player: state.player,
        stamps: state.stamps,
        dailyChallenges: state.dailyChallenges,
        team: state.team,
        locations: state.locations,
        events: state.events,
      }),
    }
  )
);
