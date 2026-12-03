import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  DARJEELING_LOCATIONS,
  INITIAL_DAILY_CHALLENGES,
  INITIAL_EVENTS,
} from '../data/darjeelingLocations';
import {
  deleteLocationFromFirestore,
  syncEventToFirestore,
  syncLocationToFirestore,
  syncStampAndLeaderboardToFirestore,
  syncTeamToFirestore,
  syncUserProfileToFirestore,
} from '../lib/firebase';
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
  LiveWeatherConditions,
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
  solvedRiddleIds: string[];
  stamps: PassportStamp[];
  dailyChallenges: DailyChallenge[];
  leaderboard: LeaderboardEntry[];
  events: FestivalEvent[];
  suspiciousLogs: SuspiciousSubmissionLog[];
  team: TeamInfo | null;
  liveConditions: LiveWeatherConditions | null;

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
  setLiveConditions: (conditions: LiveWeatherConditions | null) => void;
  hydrateWorldData: () => Promise<void>;
  refreshSuspiciousLogs: () => Promise<void>;

  startDemoExplorer: (mode?: AdventureMode, difficulty?: DifficultyLevel, asAdmin?: boolean) => void;
  setAuthenticatedPlayer: (profile: PlayerProfile) => void;
  setStamps: (stamps: PassportStamp[]) => void;
  setLeaderboard: (leaderboard: LeaderboardEntry[]) => void;
  setSuspiciousLogs: (logs: SuspiciousSubmissionLog[]) => void;
  setTeam: (team: TeamInfo | null) => void;
  logoutPlayer: () => void;
  updateAdventureSettings: (mode: AdventureMode, difficulty: DifficultyLevel, language?: LanguageCode) => void;
  updateUsernameAndAvatar: (username: string, avatarUrl?: string) => void;
  createTeam: (teamName: string) => Promise<{ ok: boolean; error?: string }>;
  joinTeam: (inviteCode: string) => Promise<{ ok: boolean; error?: string }>;

  selectLocation: (locationId: string) => void;
  setActiveRiddle: (riddle: ActiveRiddleState) => void;
  markRiddleSolved: (locationId: string) => void;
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
  resetLocationsToDefaults: () => void;
  toggleEventActive: (eventId: string) => void;
  addFestivalEvent: (event: FestivalEvent) => void;
  deleteFestivalEvent: (eventId: string) => void;
  resolveSuspiciousLog: (logId: string) => void;
  resetDemoProgress: () => void;
}

const DEFAULT_GUEST_PLAYER: PlayerProfile = {
  uid: 'guest-explorer-2026',
  username: 'Guest_Explorer',
  email: 'guest@darjeelingquest.app',
  avatarUrl: '',
  passportId: generatePassportId('guest-explorer-2026'),
  xp: 0,
  level: 1,
  streakDays: 1,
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

function postLeaderboardEntry(entry: LeaderboardEntry) {
  void fetch('/api/leaderboard', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(entry),
  }).catch(() => {});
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
      selectedLocationId: DARJEELING_LOCATIONS[1].id,
      activeRiddle: buildDefaultRiddle(DARJEELING_LOCATIONS[1], 'Explorer', 'en'),
      solvedRiddleIds: [],
      stamps: [],
      dailyChallenges: INITIAL_DAILY_CHALLENGES,
      leaderboard: [],
      events: INITIAL_EVENTS,
      suspiciousLogs: [],
      team: null,
      liveConditions: null,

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
      setLiveConditions: (liveConditions) => set({ liveConditions }),

      hydrateWorldData: async () => {
        const results = await Promise.allSettled([
          fetch('/api/locations').then((r) => (r.ok ? r.json() : null)),
          fetch('/api/events').then((r) => (r.ok ? r.json() : null)),
          fetch('/api/leaderboard').then((r) => (r.ok ? r.json() : null)),
          fetch('/api/submissions/flagged').then((r) => (r.ok ? r.json() : null)),
          fetch('/api/darjeeling/conditions').then((r) => (r.ok ? r.json() : null)),
        ]);

        const patch: Partial<QuestStoreState> = {};

        const locRes = results[0].status === 'fulfilled' ? (results[0].value as { locations?: DestinationLocation[] } | null) : null;
        if (locRes?.locations && locRes.locations.length > 0) {
          patch.locations = locRes.locations;
          const currentSelected = get().selectedLocationId;
          if (!locRes.locations.some((l) => l.id === currentSelected)) {
            patch.selectedLocationId = locRes.locations[0].id;
            const diff = get().player?.difficulty || 'Explorer';
            const lang = get().player?.language || 'en';
            patch.activeRiddle = buildDefaultRiddle(locRes.locations[0], diff, lang);
          }
        }

        const evtRes = results[1].status === 'fulfilled' ? (results[1].value as { events?: FestivalEvent[] } | null) : null;
        if (evtRes?.events) {
          patch.events = evtRes.events;
        }

        const lbRes = results[2].status === 'fulfilled' ? (results[2].value as { leaderboard?: LeaderboardEntry[] } | null) : null;
        if (lbRes?.leaderboard) {
          const currentUid = get().player?.uid;
          patch.leaderboard = lbRes.leaderboard.map((row) => ({
            ...row,
            isCurrentUser: Boolean(currentUid && row.uid === currentUid),
          }));
        }

        const logRes = results[3].status === 'fulfilled' ? (results[3].value as { logs?: SuspiciousSubmissionLog[] } | null) : null;
        if (logRes?.logs) {
          patch.suspiciousLogs = logRes.logs;
        }

        const condRes = results[4].status === 'fulfilled' ? (results[4].value as LiveWeatherConditions | null) : null;
        if (condRes && typeof condRes.temperatureC === 'number') {
          patch.liveConditions = condRes;
        }

        if (Object.keys(patch).length > 0) {
          set(patch);
        }
      },

      refreshSuspiciousLogs: async () => {
        try {
          const res = await fetch('/api/submissions/flagged');
          if (!res.ok) return;
          const data = (await res.json()) as { logs?: SuspiciousSubmissionLog[] };
          if (data.logs) set({ suspiciousLogs: data.logs });
        } catch {
          // Keep current state when offline
        }
      },

      startDemoExplorer: (mode = 'Expedition Challenge', difficulty = 'Explorer', asAdmin = false) => {
        const current = get().player;
        const nextPlayer: PlayerProfile = {
          ...(current?.isDemo ? current : DEFAULT_GUEST_PLAYER),
          adventureMode: mode,
          difficulty,
          isDemo: true,
          isAdmin: asAdmin,
        };
        const selected =
          get().locations.find((l) => l.id === get().selectedLocationId) || get().locations[1] || get().locations[0];
        set({
          player: nextPlayer,
          authModalOpen: false,
          activeRiddle: selected ? buildDefaultRiddle(selected, difficulty, nextPlayer.language) : null,
        });
      },

      setAuthenticatedPlayer: (profile) => {
        const selected =
          get().locations.find((l) => l.id === get().selectedLocationId) || get().locations[1] || get().locations[0];
        set({
          player: profile,
          authModalOpen: false,
          activeRiddle: selected ? buildDefaultRiddle(selected, profile.difficulty, profile.language) : null,
        });
      },

      setStamps: (stamps) => set({ stamps }),
      setLeaderboard: (leaderboard) => set({ leaderboard }),
      setSuspiciousLogs: (suspiciousLogs) => set({ suspiciousLogs }),
      setTeam: (team) => set({ team }),

      logoutPlayer: () =>
        set({
          player: null,
          activeView: 'home',
          stamps: [],
          solvedRiddleIds: [],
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
            : { ...DEFAULT_GUEST_PLAYER, adventureMode, difficulty, language: nextLang };
          return {
            player: updatedPlayer,
            activeRiddle: selected ? buildDefaultRiddle(selected, difficulty, nextLang) : null,
          };
        }),

      updateUsernameAndAvatar: (username, avatarUrl) => {
        const state = get();
        if (!state.player) return;
        const cleanName = username.trim().slice(0, 48) || state.player.username;
        const updatedPlayer: PlayerProfile = {
          ...state.player,
          username: cleanName,
          avatarUrl: avatarUrl !== undefined ? avatarUrl : state.player.avatarUrl,
        };

        const updatedLeaderboard = state.leaderboard.map((entry) =>
          entry.uid === updatedPlayer.uid ? { ...entry, username: cleanName } : entry
        );

        set({ player: updatedPlayer, leaderboard: updatedLeaderboard });

        if (!updatedPlayer.isDemo) {
          void syncUserProfileToFirestore(updatedPlayer).catch(() => {});
          if (state.stamps.length > 0 || updatedPlayer.xp > 0) {
            void syncStampAndLeaderboardToFirestore(updatedPlayer, null, state.stamps.length).catch(() => {});
          }
        }
        if (state.stamps.length > 0 || updatedPlayer.xp > 0) {
          postLeaderboardEntry({
            uid: updatedPlayer.uid,
            username: updatedPlayer.username,
            xp: updatedPlayer.xp,
            level: updatedPlayer.level,
            stampsCount: state.stamps.length,
            mode: updatedPlayer.adventureMode,
            teamName: updatedPlayer.teamName,
          });
        }
      },

      createTeam: async (teamName) => {
        const clean = teamName.trim().slice(0, 48);
        if (!clean) return { ok: false, error: 'Please enter a squad name.' };
        const state = get();
        const username = state.player?.username || 'Guest_Explorer';
        const xp = state.player?.xp || 0;

        try {
          const res = await fetch('/api/teams/create', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: clean, username, xp }),
          });
          const data = (await res.json()) as { team?: TeamInfo; error?: string };
          if (!res.ok || !data.team) {
            return { ok: false, error: data.error || 'Could not create squad.' };
          }
          const createdTeam = data.team;
          const nextPlayer = state.player
            ? {
                ...state.player,
                adventureMode: 'Team Adventure' as AdventureMode,
                teamId: createdTeam.id,
                teamName: createdTeam.name,
              }
            : null;
          set({ team: createdTeam, player: nextPlayer });
          if (nextPlayer && !nextPlayer.isDemo) {
            void syncTeamToFirestore(createdTeam).catch(() => {});
            void syncUserProfileToFirestore(nextPlayer).catch(() => {});
          }
          return { ok: true };
        } catch {
          return { ok: false, error: 'Unable to reach squad server.' };
        }
      },

      joinTeam: async (inviteCode) => {
        const clean = inviteCode.trim().slice(0, 48);
        if (!clean) return { ok: false, error: 'Enter an invite code (e.g. DARJ-1234).' };
        const state = get();
        const username = state.player?.username || 'Guest_Explorer';
        const xp = state.player?.xp || 0;

        try {
          const res = await fetch('/api/teams/join', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: clean, username, xp }),
          });
          const data = (await res.json()) as { team?: TeamInfo; error?: string };
          if (!res.ok || !data.team) {
            return { ok: false, error: data.error || 'Squad invite code not found.' };
          }
          const joinedTeam = data.team;
          const nextPlayer = state.player
            ? {
                ...state.player,
                adventureMode: 'Team Adventure' as AdventureMode,
                teamId: joinedTeam.id,
                teamName: joinedTeam.name,
              }
            : null;
          set({ team: joinedTeam, player: nextPlayer });
          if (nextPlayer && !nextPlayer.isDemo) {
            void syncUserProfileToFirestore(nextPlayer).catch(() => {});
          }
          return { ok: true };
        } catch {
          return { ok: false, error: 'Unable to reach squad server.' };
        }
      },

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

      markRiddleSolved: (locationId) =>
        set((state) => ({
          solvedRiddleIds: state.solvedRiddleIds.includes(locationId)
            ? state.solvedRiddleIds
            : [...state.solvedRiddleIds, locationId],
        })),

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

      unlockCheckpoint: (payload) => {
        const state = get();
        const alreadyUnlocked = state.stamps.some((s) => s.locationId === payload.location.id);
        const newStamp: PassportStamp | null = alreadyUnlocked
          ? null
          : {
              locationId: payload.location.id,
              locationName: payload.location.name,
              stampCode: payload.stampCode,
              unlockedAt: new Date().toISOString(),
              xpAwarded: payload.xpAwarded,
              method: payload.method,
              elevationMeters: payload.location.elevationMeters,
            };

        const nextStamps = newStamp ? [...state.stamps, newStamp] : state.stamps;
        const basePlayer = state.player ?? DEFAULT_GUEST_PLAYER;
        const gainedXp = alreadyUnlocked ? 0 : payload.xpAwarded;
        const nextXp = basePlayer.xp + gainedXp;
        const nextLevel = calculateLevelFromXp(nextXp);
        const updatedPlayer: PlayerProfile = {
          ...basePlayer,
          xp: nextXp,
          level: nextLevel,
        };

        const lbEntry: LeaderboardEntry = {
          uid: updatedPlayer.uid,
          username: updatedPlayer.username,
          xp: updatedPlayer.xp,
          level: updatedPlayer.level,
          stampsCount: nextStamps.length,
          mode: updatedPlayer.adventureMode,
          teamName: updatedPlayer.teamName,
          isCurrentUser: true,
        };

        const filteredBoard = state.leaderboard.filter((e) => e.uid !== updatedPlayer.uid);
        const nextLeaderboard: LeaderboardEntry[] = [...filteredBoard, lbEntry].sort(
          (a, b) => b.xp - a.xp
        );

        set({
          stamps: nextStamps,
          player: updatedPlayer,
          leaderboard: nextLeaderboard,
          lastTreasureUnlock: payload,
          team: state.team
            ? { ...state.team, totalXp: state.team.totalXp + gainedXp }
            : state.team,
        });

        if (newStamp) {
          postLeaderboardEntry({ ...lbEntry, isCurrentUser: undefined });
          if (!updatedPlayer.isDemo) {
            void syncStampAndLeaderboardToFirestore(updatedPlayer, newStamp, nextStamps.length).catch(() => {});
            void syncUserProfileToFirestore(updatedPlayer).catch(() => {});
          }
        }
      },

      dismissTreasureModal: () => set({ lastTreasureUnlock: null }),

      completeDailyChallenge: (targetType) => {
        const state = get();
        let bonus = 0;
        const nextChallenges = state.dailyChallenges.map((ch) => {
          if (ch.targetType === targetType && !ch.completed) {
            bonus += ch.xpReward;
            return { ...ch, completed: true };
          }
          return ch;
        });
        if (bonus === 0 || !state.player) {
          set({ dailyChallenges: nextChallenges });
          return;
        }
        const nextXp = state.player.xp + bonus;
        const updatedPlayer: PlayerProfile = {
          ...state.player,
          xp: nextXp,
          level: calculateLevelFromXp(nextXp),
        };
        set({
          dailyChallenges: nextChallenges,
          player: updatedPlayer,
        });

        if (state.stamps.length > 0 || updatedPlayer.xp > 0) {
          postLeaderboardEntry({
            uid: updatedPlayer.uid,
            username: updatedPlayer.username,
            xp: updatedPlayer.xp,
            level: updatedPlayer.level,
            stampsCount: state.stamps.length,
            mode: updatedPlayer.adventureMode,
            teamName: updatedPlayer.teamName,
          });
          if (!updatedPlayer.isDemo) {
            void syncUserProfileToFirestore(updatedPlayer).catch(() => {});
            void syncStampAndLeaderboardToFirestore(updatedPlayer, null, state.stamps.length).catch(() => {});
          }
        }
      },

      saveOfflineClues: () => set({ offlineCluesSaved: true }),

      addOrUpdateLocation: (loc) => {
        set((state) => {
          const exists = state.locations.some((l) => l.id === loc.id);
          const nextLocations = exists
            ? state.locations.map((l) => (l.id === loc.id ? loc : l))
            : [...state.locations, loc];
          return { locations: nextLocations };
        });

        void fetch('/api/locations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(loc),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data: { locations?: DestinationLocation[] } | null) => {
            if (data?.locations) set({ locations: data.locations });
          })
          .catch(() => {});
        void syncLocationToFirestore(loc).catch(() => {});
      },

      deleteLocation: (locationId) => {
        set((state) => ({
          locations: state.locations.filter((l) => l.id !== locationId),
        }));
        void fetch(`/api/locations/${encodeURIComponent(locationId)}`, {
          method: 'DELETE',
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data: { locations?: DestinationLocation[] } | null) => {
            if (data?.locations) set({ locations: data.locations });
          })
          .catch(() => {});
        void deleteLocationFromFirestore(locationId).catch(() => {});
      },

      resetLocationsToDefaults: () => {
        set({ locations: DARJEELING_LOCATIONS });
        void fetch('/api/locations/reset', {
          method: 'POST',
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data: { locations?: DestinationLocation[] } | null) => {
            if (data?.locations) set({ locations: data.locations });
          })
          .catch(() => {});
      },

      toggleEventActive: (eventId) => {
        let updatedEvent: FestivalEvent | undefined;
        set((state) => ({
          events: state.events.map((e) => {
            if (e.id === eventId) {
              updatedEvent = { ...e, active: !e.active };
              return updatedEvent;
            }
            return e;
          }),
        }));
        void fetch(`/api/events/${encodeURIComponent(eventId)}/toggle`, {
          method: 'PATCH',
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data: { events?: FestivalEvent[] } | null) => {
            if (data?.events) set({ events: data.events });
          })
          .catch(() => {});
        if (updatedEvent) {
          void syncEventToFirestore(updatedEvent).catch(() => {});
        }
      },

      addFestivalEvent: (event) => {
        set((state) => ({
          events: [...state.events, event],
        }));
        void fetch('/api/events', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(event),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data: { events?: FestivalEvent[] } | null) => {
            if (data?.events) set({ events: data.events });
          })
          .catch(() => {});
        void syncEventToFirestore(event).catch(() => {});
      },

      deleteFestivalEvent: (eventId) => {
        set((state) => ({
          events: state.events.filter((e) => e.id !== eventId),
        }));
        void fetch(`/api/events/${encodeURIComponent(eventId)}`, {
          method: 'DELETE',
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data: { events?: FestivalEvent[] } | null) => {
            if (data?.events) set({ events: data.events });
          })
          .catch(() => {});
      },

      resolveSuspiciousLog: (logId) => {
        set((state) => ({
          suspiciousLogs: state.suspiciousLogs.map((log) =>
            log.id === logId ? { ...log, status: 'cleared' } : log
          ),
        }));
        void fetch(`/api/submissions/${encodeURIComponent(logId)}/resolve`, {
          method: 'PATCH',
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data: { logs?: SuspiciousSubmissionLog[] } | null) => {
            if (data?.logs) set({ suspiciousLogs: data.logs });
          })
          .catch(() => {});
      },

      resetDemoProgress: () =>
        set({
          stamps: [],
          solvedRiddleIds: [],
          dailyChallenges: INITIAL_DAILY_CHALLENGES,
          demoGpsOverride: null,
          lastTreasureUnlock: null,
          team: null,
          player: DEFAULT_GUEST_PLAYER,
        }),
    }),
    {
      name: 'darjeeling-quest-state-v1',
      version: 3,
      migrate: (persistedState: unknown, version: number) => {
        if (!persistedState || typeof persistedState !== 'object') return persistedState;
        const state = persistedState as Record<string, unknown>;
        const player = state.player as Record<string, unknown> | null | undefined;
        if (player && typeof player === 'object') {
          if (player.adventureMode === 'Festival Challenge') {
            player.adventureMode = 'Expedition Challenge';
          }
          if (player.email === 'demo@ghumfestival.in' || player.email === 'demo@darjeelingquest.app') {
            player.email = 'guest@darjeelingquest.app';
          }
          if (version < 3 && player.uid === 'demo-explorer-2026' && Array.isArray(state.stamps) && state.stamps.length === 0) {
            player.uid = 'guest-explorer-2026';
            player.username = 'Guest_Explorer';
            player.xp = 0;
            player.level = 1;
            player.streakDays = 1;
          }
        }
        return {
          ...state,
          leaderboard: [],
          suspiciousLogs: [],
        };
      },
      partialize: (state) => ({
        theme: state.theme,
        soundMuted: state.soundMuted,
        offlineCluesSaved: state.offlineCluesSaved,
        player: state.player,
        stamps: state.stamps,
        solvedRiddleIds: state.solvedRiddleIds,
        dailyChallenges: state.dailyChallenges,
        team: state.team,
        locations: state.locations,
        events: state.events,
      }),
    }
  )
);
