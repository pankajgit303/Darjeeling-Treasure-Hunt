import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  DARJEELING_LOCATIONS,
  INITIAL_DAILY_CHALLENGES,
  INITIAL_EVENTS,
} from '../data/darjeelingLocations';
import {
  clearCustomLocationsInFirestore,
  deleteEventFromFirestore,
  deleteLocationFromFirestore,
  resetLocationsInFirestore,
  syncEventToFirestore,
  syncLocationToFirestore,
  syncStampAndLeaderboardToFirestore,
  syncTeamToFirestore,
  syncUserProfileToFirestore,
  updateFirebaseDisplayName,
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
import { calculateLevelFromXp } from '../utils/questLogic';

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
  postAuthView: AppView | null;
  introComplete: boolean;
  authReady: boolean;
  authFlowInProgress: boolean;
  soundMuted: boolean;
  authModalOpen: boolean;
  questBotOpen: boolean;
  offlineCluesSaved: boolean;

  player: PlayerProfile | null;
  preferredDifficulty: DifficultyLevel;
  preferredLanguage: LanguageCode;
  locations: DestinationLocation[];
  locationsLiveSynced: boolean;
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
  gpsError: string | null;
  lastTreasureUnlock: TreasureUnlockPayload | null;

  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setActiveView: (view: AppView) => void;
  setPostAuthView: (view: AppView | null) => void;
  setIntroComplete: (done: boolean) => void;
  setAuthReady: (ready: boolean) => void;
  setAuthFlowInProgress: (inProgress: boolean) => void;
  toggleSoundMuted: () => void;
  setAuthModalOpen: (open: boolean) => void;
  setQuestBotOpen: (open: boolean) => void;
  setLiveConditions: (conditions: LiveWeatherConditions | null) => void;
  hydrateWorldData: () => Promise<void>;
  refreshSuspiciousLogs: () => Promise<void>;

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

  unlockCheckpoint: (payload: TreasureUnlockPayload) => void;
  dismissTreasureModal: () => void;
  completeDailyChallenge: (targetType: DailyChallenge['targetType']) => void;
  saveOfflineClues: () => void;

  // Admin & live sync actions
  setLocationsFromLiveSync: (locations: DestinationLocation[]) => void;
  addOrUpdateLocation: (loc: DestinationLocation) => void;
  deleteLocation: (locationId: string) => void;
  clearCustomLocations: () => void;
  resetLocationsToDefaults: () => void;
  toggleEventActive: (eventId: string) => void;
  addFestivalEvent: (event: FestivalEvent) => void;
  deleteFestivalEvent: (eventId: string) => void;
  resolveSuspiciousLog: (logId: string) => void;
}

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
      postAuthView: null,
      introComplete: false,
      authReady: false,
      authFlowInProgress: false,
      soundMuted: false,
      authModalOpen: false,
      questBotOpen: false,
      offlineCluesSaved: false,

      player: null,
      preferredDifficulty: 'Explorer',
      preferredLanguage: 'en',
      locations: DARJEELING_LOCATIONS,
      locationsLiveSynced: false,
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
      gpsError: null,
      lastTreasureUnlock: null,

      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      setActiveView: (activeView) => set({ activeView }),
      setPostAuthView: (postAuthView) => set({ postAuthView }),
      setIntroComplete: (introComplete) => set({ introComplete }),
      setAuthReady: (authReady) => set({ authReady }),
      setAuthFlowInProgress: (authFlowInProgress) => set({ authFlowInProgress }),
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
        if (locRes?.locations && locRes.locations.length > 0 && !get().locationsLiveSynced) {
          patch.locations = locRes.locations;
          const currentSelected = get().selectedLocationId;
          if (!locRes.locations.some((l) => l.id === currentSelected)) {
            patch.selectedLocationId = locRes.locations[0].id;
            const diff = get().player?.difficulty || get().preferredDifficulty;
            const lang = get().player?.language || get().preferredLanguage;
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

      setAuthenticatedPlayer: (profile) => {
        const selected =
          get().locations.find((l) => l.id === get().selectedLocationId) || get().locations[1] || get().locations[0];
        set({
          player: profile,
          preferredDifficulty: profile.difficulty,
          preferredLanguage: profile.language,
          authModalOpen: false,
          activeRiddle: selected ? buildDefaultRiddle(selected, profile.difficulty, profile.language) : null,
        });
      },

      setStamps: (stamps) => set({ stamps }),
      setLeaderboard: (leaderboard) => set({ leaderboard }),
      setSuspiciousLogs: (suspiciousLogs) => set({ suspiciousLogs }),
      setTeam: (team) => set({ team }),

      logoutPlayer: () =>
        set((state) => ({
          player: null,
          activeView:
            state.activeView === 'dashboard' ||
            state.activeView === 'quest' ||
            state.activeView === 'passport' ||
            state.activeView === 'admin'
              ? 'home'
              : state.activeView,
          postAuthView: null,
          stamps: [],
          solvedRiddleIds: [],
          dailyChallenges: INITIAL_DAILY_CHALLENGES,
          lastTreasureUnlock: null,
          team: null,
        })),

      updateAdventureSettings: (adventureMode, difficulty, language) => {
        const state = get();
        const nextLang = language ?? state.player?.language ?? state.preferredLanguage ?? 'en';
        const selected =
          state.locations.find((l) => l.id === state.selectedLocationId) || state.locations[0];
        const updatedPlayer = state.player
          ? { ...state.player, adventureMode, difficulty, language: nextLang }
          : null;
        set({
          player: updatedPlayer,
          preferredDifficulty: difficulty,
          preferredLanguage: nextLang,
          activeRiddle: selected ? buildDefaultRiddle(selected, difficulty, nextLang) : null,
        });
        if (updatedPlayer) {
          void syncUserProfileToFirestore(updatedPlayer).catch(() => {});
        }
      },

      updateUsernameAndAvatar: (username, avatarUrl) => {
        const state = get();
        if (!state.player) {
          set({ authModalOpen: true });
          return;
        }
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

        void updateFirebaseDisplayName(cleanName);
        void syncUserProfileToFirestore(updatedPlayer).catch(() => {});
        if (state.stamps.length > 0 || updatedPlayer.xp > 0) {
          void syncStampAndLeaderboardToFirestore(updatedPlayer, null, state.stamps.length).catch(() => {});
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
        if (!state.player) {
          set({ authModalOpen: true });
          return { ok: false, error: 'Please sign in with Email or Google first.' };
        }
        const username = state.player.username;
        const xp = state.player.xp || 0;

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
          const nextPlayer: PlayerProfile = {
            ...state.player,
            adventureMode: 'Team Adventure',
            teamId: createdTeam.id,
            teamName: createdTeam.name,
          };
          set({ team: createdTeam, player: nextPlayer });
          void syncTeamToFirestore(createdTeam).catch(() => {});
          void syncUserProfileToFirestore(nextPlayer).catch(() => {});
          return { ok: true };
        } catch {
          return { ok: false, error: 'Unable to reach squad server.' };
        }
      },

      joinTeam: async (inviteCode) => {
        const clean = inviteCode.trim().slice(0, 48);
        if (!clean) return { ok: false, error: 'Enter an invite code (e.g. DARJ-1234).' };
        const state = get();
        if (!state.player) {
          set({ authModalOpen: true });
          return { ok: false, error: 'Please sign in with Email or Google first.' };
        }
        const username = state.player.username;
        const xp = state.player.xp || 0;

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
          const nextPlayer: PlayerProfile = {
            ...state.player,
            adventureMode: 'Team Adventure',
            teamId: joinedTeam.id,
            teamName: joinedTeam.name,
          };
          set({ team: joinedTeam, player: nextPlayer });
          void syncUserProfileToFirestore(nextPlayer).catch(() => {});
          return { ok: true };
        } catch {
          return { ok: false, error: 'Unable to reach squad server.' };
        }
      },

      selectLocation: (locationId) =>
        set((state) => {
          const loc = state.locations.find((l) => l.id === locationId);
          if (!loc) return state;
          const diff = state.player?.difficulty || state.preferredDifficulty || 'Explorer';
          const lang = state.player?.language || state.preferredLanguage || 'en';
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

      unlockCheckpoint: (payload) => {
        const state = get();
        if (!state.player) {
          set({ authModalOpen: true });
          return;
        }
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
        const gainedXp = alreadyUnlocked ? 0 : payload.xpAwarded;
        const nextXp = state.player.xp + gainedXp;
        const nextLevel = calculateLevelFromXp(nextXp);
        const updatedPlayer: PlayerProfile = {
          ...state.player,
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
          void syncStampAndLeaderboardToFirestore(updatedPlayer, newStamp, nextStamps.length).catch(() => {});
          void syncUserProfileToFirestore(updatedPlayer).catch(() => {});
        }
      },

      dismissTreasureModal: () => set({ lastTreasureUnlock: null }),

      completeDailyChallenge: (targetType) => {
        const state = get();
        if (!state.player) return;
        let bonus = 0;
        const nextChallenges = state.dailyChallenges.map((ch) => {
          if (ch.targetType === targetType && !ch.completed) {
            bonus += ch.xpReward;
            return { ...ch, completed: true };
          }
          return ch;
        });
        if (bonus === 0) {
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
          void syncUserProfileToFirestore(updatedPlayer).catch(() => {});
          void syncStampAndLeaderboardToFirestore(updatedPlayer, null, state.stamps.length).catch(() => {});
        }
      },

      saveOfflineClues: () => set({ offlineCluesSaved: true }),

      setLocationsFromLiveSync: (liveLocations) => {
        if (!Array.isArray(liveLocations) || liveLocations.length === 0) return;
        const sorted = [...liveLocations].sort((a, b) => a.order - b.order);
        set((state) => {
          const nextSelectedId = sorted.some((l) => l.id === state.selectedLocationId)
            ? state.selectedLocationId
            : sorted[0].id;
          const selectedLoc = sorted.find((l) => l.id === nextSelectedId) || sorted[0];
          const diff = state.player?.difficulty || state.preferredDifficulty || 'Explorer';
          const lang = state.player?.language || state.preferredLanguage || 'en';
          const shouldRebuildRiddle =
            !state.activeRiddle ||
            state.activeRiddle.locationId !== nextSelectedId ||
            !state.activeRiddle.isAiGenerated;
          return {
            locations: sorted,
            locationsLiveSynced: true,
            selectedLocationId: nextSelectedId,
            activeRiddle: shouldRebuildRiddle
              ? buildDefaultRiddle(selectedLoc, diff, lang)
              : state.activeRiddle,
          };
        });
      },

      addOrUpdateLocation: (loc) => {
        let nextLocations: DestinationLocation[] = [];
        set((state) => {
          const exists = state.locations.some((l) => l.id === loc.id);
          nextLocations = exists
            ? state.locations.map((l) => (l.id === loc.id ? loc : l))
            : [...state.locations, loc];
          nextLocations = [...nextLocations].sort((a, b) => a.order - b.order);
          const diff = state.player?.difficulty || state.preferredDifficulty || 'Explorer';
          const lang = state.player?.language || state.preferredLanguage || 'en';
          const shouldRefreshRiddle =
            state.selectedLocationId === loc.id &&
            (!state.activeRiddle || !state.activeRiddle.isAiGenerated);
          return {
            locations: nextLocations,
            activeRiddle: shouldRefreshRiddle
              ? buildDefaultRiddle(loc, diff, lang)
              : state.activeRiddle,
          };
        });

        void fetch('/api/locations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(loc),
        }).catch(() => {});
        void syncLocationToFirestore(loc, nextLocations).catch(() => {});
      },

      deleteLocation: (locationId) => {
        let remainingLocations: DestinationLocation[] = [];
        set((state) => {
          remainingLocations = state.locations.filter((l) => l.id !== locationId);
          const nextSelectedId = remainingLocations.some((l) => l.id === state.selectedLocationId)
            ? state.selectedLocationId
            : remainingLocations[0]?.id || '';
          const nextLoc = remainingLocations.find((l) => l.id === nextSelectedId);
          const diff = state.player?.difficulty || state.preferredDifficulty || 'Explorer';
          const lang = state.player?.language || state.preferredLanguage || 'en';
          return {
            locations: remainingLocations,
            selectedLocationId: nextSelectedId,
            activeRiddle:
              state.selectedLocationId === locationId && nextLoc
                ? buildDefaultRiddle(nextLoc, diff, lang)
                : state.activeRiddle,
          };
        });
        void fetch(`/api/locations/${encodeURIComponent(locationId)}`, {
          method: 'DELETE',
        }).catch(() => {});
        void deleteLocationFromFirestore(locationId, remainingLocations).catch(() => {});
      },

      clearCustomLocations: () => {
        const defaultIds = new Set(DARJEELING_LOCATIONS.map((d) => d.id));
        set((state) => {
          const retained = state.locations.filter((l) => defaultIds.has(l.id));
          const nextLocations = retained.length > 0 ? retained : [...DARJEELING_LOCATIONS];
          const nextSelectedId = nextLocations.some((l) => l.id === state.selectedLocationId)
            ? state.selectedLocationId
            : nextLocations[0].id;
          const nextLoc = nextLocations.find((l) => l.id === nextSelectedId) || nextLocations[0];
          const diff = state.player?.difficulty || state.preferredDifficulty || 'Explorer';
          const lang = state.player?.language || state.preferredLanguage || 'en';
          const selectionChanged = nextSelectedId !== state.selectedLocationId;
          return {
            locations: nextLocations,
            selectedLocationId: nextSelectedId,
            activeRiddle: selectionChanged
              ? buildDefaultRiddle(nextLoc, diff, lang)
              : state.activeRiddle,
          };
        });
        void fetch('/api/locations/clear-custom', {
          method: 'POST',
        }).catch(() => {});
        void clearCustomLocationsInFirestore(DARJEELING_LOCATIONS).catch(() => {});
      },

      resetLocationsToDefaults: () => {
        set((state) => {
          const nextLocations = [...DARJEELING_LOCATIONS];
          const nextSelectedId = nextLocations.some((l) => l.id === state.selectedLocationId)
            ? state.selectedLocationId
            : nextLocations[0].id;
          const nextLoc = nextLocations.find((l) => l.id === nextSelectedId) || nextLocations[0];
          const diff = state.player?.difficulty || state.preferredDifficulty || 'Explorer';
          const lang = state.player?.language || state.preferredLanguage || 'en';
          return {
            locations: nextLocations,
            selectedLocationId: nextSelectedId,
            activeRiddle:
              !state.activeRiddle ||
              state.activeRiddle.locationId !== nextSelectedId ||
              !state.activeRiddle.isAiGenerated
                ? buildDefaultRiddle(nextLoc, diff, lang)
                : state.activeRiddle,
          };
        });
        void fetch('/api/locations/reset', {
          method: 'POST',
        }).catch(() => {});
        void resetLocationsInFirestore(DARJEELING_LOCATIONS).catch(() => {});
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
        void deleteEventFromFirestore(eventId).catch(() => {});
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
    }),
    {
      name: 'darjeeling-quest-state-v1',
      version: 4,
      migrate: (persistedState: unknown) => {
        if (!persistedState || typeof persistedState !== 'object') return persistedState;
        const state = persistedState as Record<string, unknown>;
        const player = state.player as Record<string, unknown> | null | undefined;
        const isLegacyGuest =
          Boolean(player) &&
          (player?.isDemo === true ||
            player?.uid === 'guest-explorer-2026' ||
            player?.uid === 'demo-explorer-2026' ||
            player?.email === 'guest@darjeelingquest.app' ||
            player?.email === 'demo@darjeelingquest.app' ||
            player?.email === 'demo@ghumfestival.in');

        if (isLegacyGuest) {
          return {
            ...state,
            player: null,
            stamps: [],
            solvedRiddleIds: [],
            dailyChallenges: INITIAL_DAILY_CHALLENGES,
            team: null,
            leaderboard: [],
            suspiciousLogs: [],
          };
        }

        if (player && typeof player === 'object') {
          if (player.adventureMode === 'Festival Challenge') {
            player.adventureMode = 'Expedition Challenge';
          }
          delete player.isDemo;
        }

        const rawStamps = Array.isArray(state.stamps)
          ? (state.stamps as Array<Record<string, unknown>>).filter((s) => s.method !== 'demo')
          : [];

        return {
          ...state,
          stamps: rawStamps,
          leaderboard: [],
          suspiciousLogs: [],
        };
      },
      partialize: (state) => ({
        theme: state.theme,
        soundMuted: state.soundMuted,
        offlineCluesSaved: state.offlineCluesSaved,
        preferredDifficulty: state.preferredDifficulty,
        preferredLanguage: state.preferredLanguage,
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
