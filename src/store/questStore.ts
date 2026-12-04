import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  DARJEELING_LOCATIONS,
  INITIAL_DAILY_CHALLENGES,
  INITIAL_EVENTS,
  LEGACY_DEFAULT_COORDS_BY_ID,
} from '../data/darjeelingLocations';
import {
  auth,
  awardDailyBonusInFirestore,
  awardMysteryCreditsInFirestore,
  claimWelcomeCreditsInFirestore,
  clearCustomLocationsInFirestore,
  createTeamInFirestore,
  deleteEventFromFirestore,
  deleteLocationFromFirestore,
  fetchTeamFromFirestore,
  formatFirebaseAuthError,
  joinTeamInFirestore,
  leaveTeamInFirestore,
  purchaseClueWithCreditsInFirestore,
  redeemPartnerRewardInFirestore,
  resetLocationsInFirestore,
  syncEventToFirestore,
  syncLocationToFirestore,
  syncStampAndLeaderboardToFirestore,
  syncTeamMemberXpInFirestore,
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
import { getLocalizedRiddle } from '../i18n/locationTranslations';
import { normalizeLanguage } from '../i18n/translations';
import { ClueNumber, validateCluePurchase } from '../utils/clueCredits';
import { isValidVerificationMethodForMysteryCredits } from '../utils/creditSystem';
import { calculateLevelFromXp, generatePassportId, normalizeDifficulty } from '../utils/questLogic';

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
  settingsModalOpen: boolean;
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
  solvedLogicIds: string[];
  unlockedClues: Record<string, number[]>;
  verifiedPhotos: Record<string, string>;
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
  welcomePopupDismissed: boolean;

  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setActiveView: (view: AppView) => void;
  setPostAuthView: (view: AppView | null) => void;
  setIntroComplete: (done: boolean) => void;
  setAuthReady: (ready: boolean) => void;
  setAuthFlowInProgress: (inProgress: boolean) => void;
  toggleSoundMuted: () => void;
  setAuthModalOpen: (open: boolean) => void;
  setSettingsModalOpen: (open: boolean) => void;
  setQuestBotOpen: (open: boolean) => void;
  setLiveConditions: (conditions: LiveWeatherConditions | null) => void;
  hydrateWorldData: () => Promise<void>;
  refreshLiveConditions: (coords?: Coordinates | null, fresh?: boolean) => Promise<void>;
  refreshSuspiciousLogs: () => Promise<void>;

  setAuthenticatedPlayer: (profile: PlayerProfile) => void;
  dismissWelcomePopup: () => void;
  claimWelcomeCredits: () => Promise<{ ok: boolean; alreadyClaimed?: boolean; error?: string }>;
  resetLocalUserState: () => void;
  startGuestSession: (options?: {
    username?: string;
    adventureMode?: AdventureMode;
    difficulty?: DifficultyLevel;
  }) => PlayerProfile;
  setStamps: (stamps: PassportStamp[]) => void;
  setUnlockedClues: (unlockedClues: Record<string, number[]>) => void;
  restoreAndMergeUserProgress: (
    uid: string,
    remote: {
      stamps: PassportStamp[];
      unlockedClues: Record<string, number[]>;
      completedDailyIds: string[];
    }
  ) => void;
  saveVerifiedPhoto: (locationId: string, dataUrl: string) => void;
  purchaseClueWithCredits: (
    locationId: string,
    clueNumber: ClueNumber
  ) => Promise<{ ok: boolean; error?: string }>;
  redeemPartnerReward: (reward: {
    id: string;
    title: string;
    cost: number;
  }) => Promise<{ ok: boolean; error?: string }>;
  setLeaderboard: (leaderboard: LeaderboardEntry[]) => void;
  setSuspiciousLogs: (logs: SuspiciousSubmissionLog[]) => void;
  setTeam: (team: TeamInfo | null) => void;
  logoutPlayer: () => void;
  updateAdventureSettings: (mode: AdventureMode, difficulty: DifficultyLevel, language?: LanguageCode) => void;
  updateUsernameAndAvatar: (username: string, avatarUrl?: string) => void;
  createTeam: (teamName: string) => Promise<{ ok: boolean; error?: string }>;
  joinTeam: (inviteCode: string) => Promise<{ ok: boolean; error?: string }>;
  leaveTeam: () => Promise<void>;
  refreshTeam: () => Promise<void>;

  selectLocation: (locationId: string) => void;
  setActiveRiddle: (riddle: ActiveRiddleState) => void;
  markRiddleSolved: (locationId: string) => void;
  revealHint: (hintText: string) => void;

  setPlayerCoords: (coords: Coordinates | null, error?: string | null) => void;

  unlockCheckpoint: (payload: TreasureUnlockPayload) => void;
  completeLogicChallenge: (challengeId: string, xpReward: number) => boolean;
  dismissTreasureModal: () => void;
  completeDailyChallenge: (targetType: DailyChallenge['targetType']) => void;
  setCompletedDailyChallengeIds: (completedIds: string[]) => void;
  saveOfflineClues: () => void;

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

function buildDefaultRiddle(
  loc: DestinationLocation,
  difficulty: DifficultyLevel,
  language: LanguageCode
): ActiveRiddleState {
  const safeDiff = normalizeDifficulty(difficulty);
  return {
    locationId: loc.id,
    difficulty: safeDiff,
    language,
    prompt: getLocalizedRiddle(loc, safeDiff, language),
    hintsRevealed: [],
    isAiGenerated: false,
    riddleId: `curated-${loc.id}-${safeDiff}-${language}`,
  };
}

function normalizeLocationsList(locs: DestinationLocation[]): DestinationLocation[] {
  const defaultMap = new Map(DARJEELING_LOCATIONS.map((d) => [d.id, d]));
  return locs.map((loc) => {
    const def = defaultMap.get(loc.id);
    const legacyCoords = LEGACY_DEFAULT_COORDS_BY_ID[loc.id];
    const rawRiddles = loc.defaultRiddles as unknown as Record<string, string> | undefined;
    const normalizedDiff = normalizeDifficulty(loc.difficulty);
    const isLegacyCoords =
      Boolean(def && legacyCoords) &&
      (!loc.coords ||
        (Math.abs(Number(loc.coords.lat) - legacyCoords!.lat) < 0.0002 &&
          Math.abs(Number(loc.coords.lng) - legacyCoords!.lng) < 0.0002));
    const hasLegacyToken = Boolean(def && loc.qrSecretToken?.startsWith('DQ26-'));

    return {
      ...loc,
      coords: isLegacyCoords && def ? def.coords : loc.coords,
      stampCode: hasLegacyToken && def ? def.stampCode : loc.stampCode,
      qrSecretToken: hasLegacyToken && def ? def.qrSecretToken : loc.qrSecretToken,
      defaultHints: hasLegacyToken && def ? def.defaultHints : loc.defaultHints,
      difficulty: normalizedDiff,
      checkpointRadiusMeters: def
        ? 100
        : Math.min(100, Math.max(20, Number(loc.checkpointRadiusMeters) || 100)),
      defaultRiddles: {
        Easy: rawRiddles?.Easy || rawRiddles?.Beginner || def?.defaultRiddles.Easy || '',
        Hard: rawRiddles?.Hard || rawRiddles?.Explorer || def?.defaultRiddles.Hard || '',
        Extreme: rawRiddles?.Extreme || rawRiddles?.Legendary || def?.defaultRiddles.Extreme || '',
      },
    };
  });
}

let pendingCreditSyncCount = 0;

interface LocalUserProgressSnapshot {
  stamps: PassportStamp[];
  solvedRiddleIds: string[];
  solvedLogicIds: string[];
  unlockedClues: Record<string, number[]>;
  verifiedPhotos: Record<string, string>;
  xp: number;
  level: number;
}

const USER_PROGRESS_BACKUP_PREFIX = 'dq_user_progress_v1_';

function saveUserProgressBackup(uid: string, snapshot: LocalUserProgressSnapshot): void {
  if (typeof window === 'undefined' || !uid) return;
  const key = `${USER_PROGRESS_BACKUP_PREFIX}${uid}`;
  try {
    window.localStorage.setItem(key, JSON.stringify(snapshot));
  } catch {
    try {
      // If verifiedPhotos exceeds localStorage quota, still persist stamps, credits & badges
      window.localStorage.setItem(key, JSON.stringify({ ...snapshot, verifiedPhotos: {} }));
    } catch {
      // ignore storage restrictions
    }
  }
}

function loadUserProgressBackup(uid: string): LocalUserProgressSnapshot | null {
  if (typeof window === 'undefined' || !uid) return null;
  try {
    const raw = window.localStorage.getItem(`${USER_PROGRESS_BACKUP_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalUserProgressSnapshot>;
    return {
      stamps: Array.isArray(parsed.stamps) ? parsed.stamps : [],
      solvedRiddleIds: Array.isArray(parsed.solvedRiddleIds) ? parsed.solvedRiddleIds : [],
      solvedLogicIds: Array.isArray(parsed.solvedLogicIds) ? parsed.solvedLogicIds : [],
      unlockedClues: parsed.unlockedClues && typeof parsed.unlockedClues === 'object' ? parsed.unlockedClues : {},
      verifiedPhotos: parsed.verifiedPhotos && typeof parsed.verifiedPhotos === 'object' ? parsed.verifiedPhotos : {},
      xp: typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) ? Math.max(0, Math.round(parsed.xp)) : 0,
      level: typeof parsed.level === 'number' && Number.isFinite(parsed.level) ? Math.max(1, Math.round(parsed.level)) : 1,
    };
  } catch {
    return null;
  }
}

function persistCurrentUserBackup(state: QuestStoreState): void {
  if (!state.player || state.player.isGuest) return;
  saveUserProgressBackup(state.player.uid, {
    stamps: state.stamps,
    solvedRiddleIds: state.solvedRiddleIds,
    solvedLogicIds: state.solvedLogicIds,
    unlockedClues: state.unlockedClues,
    verifiedPhotos: state.verifiedPhotos,
    xp: state.player.xp,
    level: state.player.level,
  });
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
      introComplete: true,
      authReady: false,
      authFlowInProgress: false,
      soundMuted: false,
      authModalOpen: false,
      settingsModalOpen: false,
      questBotOpen: false,
      offlineCluesSaved: false,

      player: null,
      preferredDifficulty: 'Hard',
      preferredLanguage: 'en',
      locations: DARJEELING_LOCATIONS,
      locationsLiveSynced: false,
      selectedLocationId: DARJEELING_LOCATIONS[0].id,
      activeRiddle: buildDefaultRiddle(DARJEELING_LOCATIONS[0], 'Hard', 'en'),
      solvedRiddleIds: [],
      solvedLogicIds: [],
      unlockedClues: {},
      verifiedPhotos: {},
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
      welcomePopupDismissed: false,

      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      setActiveView: (activeView) => set({ activeView }),
      setPostAuthView: (postAuthView) => set({ postAuthView }),
      setIntroComplete: (introComplete) => set({ introComplete }),
      setAuthReady: (authReady) => set({ authReady }),
      setAuthFlowInProgress: (authFlowInProgress) => set({ authFlowInProgress }),
      toggleSoundMuted: () => set((s) => ({ soundMuted: !s.soundMuted })),
      setAuthModalOpen: (authModalOpen) => set({ authModalOpen }),
      setSettingsModalOpen: (settingsModalOpen) => set({ settingsModalOpen }),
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

        const locRes =
          results[0].status === 'fulfilled'
            ? (results[0].value as { locations?: DestinationLocation[] } | null)
            : null;
        if (locRes?.locations && locRes.locations.length > 0 && !get().locationsLiveSynced) {
          const normalized = normalizeLocationsList(locRes.locations);
          patch.locations = normalized;
          const currentSelected = get().selectedLocationId;
          if (!normalized.some((l) => l.id === currentSelected)) {
            patch.selectedLocationId = normalized[0].id;
            const diff = normalizeDifficulty(get().player?.difficulty || get().preferredDifficulty);
            const lang = get().player?.language || get().preferredLanguage;
            patch.activeRiddle = buildDefaultRiddle(normalized[0], diff, lang);
          }
        }

        const evtRes =
          results[1].status === 'fulfilled'
            ? (results[1].value as { events?: FestivalEvent[] } | null)
            : null;
        if (evtRes?.events) {
          patch.events = evtRes.events;
        }

        const lbRes =
          results[2].status === 'fulfilled'
            ? (results[2].value as { leaderboard?: LeaderboardEntry[] } | null)
            : null;
        if (lbRes?.leaderboard) {
          const currentUid = get().player?.uid;
          patch.leaderboard = lbRes.leaderboard.map((row) => ({
            ...row,
            isCurrentUser: Boolean(currentUid && row.uid === currentUid),
          }));
        }

        const logRes =
          results[3].status === 'fulfilled'
            ? (results[3].value as { logs?: SuspiciousSubmissionLog[] } | null)
            : null;
        if (logRes?.logs) {
          patch.suspiciousLogs = logRes.logs;
        }

        const condRes =
          results[4].status === 'fulfilled' ? (results[4].value as LiveWeatherConditions | null) : null;
        if (condRes && typeof condRes.temperatureC === 'number') {
          patch.liveConditions = condRes;
        }

        if (Object.keys(patch).length > 0) {
          set(patch);
        }
      },

      refreshLiveConditions: async (coords, fresh = false) => {
        try {
          const state = get();
          const selectedLoc = state.locations.find((l) => l.id === state.selectedLocationId);
          const target = coords || state.playerCoords || selectedLoc?.coords;
          const params = new URLSearchParams();
          if (target) {
            params.set('lat', String(target.lat));
            params.set('lng', String(target.lng));
          }
          if (fresh) {
            params.set('fresh', '1');
          }
          const qs = params.toString();
          const res = await fetch(`/api/darjeeling/conditions${qs ? `?${qs}` : ''}`);
          if (!res.ok) return;
          const condRes = (await res.json()) as LiveWeatherConditions | null;
          if (condRes && typeof condRes.temperatureC === 'number') {
            set({ liveConditions: condRes });
          }
        } catch {
          // Keep last valid liveConditions when offline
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
        const state = get();
        const normalizedProfile: PlayerProfile = {
          ...profile,
          difficulty: normalizeDifficulty(profile.difficulty),
        };
        const isDifferentUser = Boolean(state.player && state.player.uid !== normalizedProfile.uid);
        const selected =
          state.locations.find((l) => l.id === state.selectedLocationId) || state.locations[0];
        set({
          player: normalizedProfile,
          preferredDifficulty: normalizedProfile.difficulty,
          preferredLanguage: normalizedProfile.language,
          authModalOpen: false,
          ...(isDifferentUser || (!normalizedProfile.isGuest && normalizedProfile.welcomeBonusClaimed === false)
            ? { welcomePopupDismissed: false }
            : {}),
          leaderboard: state.leaderboard.map((row) => ({
            ...row,
            isCurrentUser: row.uid === normalizedProfile.uid,
          })),
          ...(isDifferentUser
            ? {
                stamps: [],
                solvedRiddleIds: [],
                solvedLogicIds: [],
                unlockedClues: {},
      verifiedPhotos: {},
                dailyChallenges: INITIAL_DAILY_CHALLENGES,
                team: null,
                lastTreasureUnlock: null,
              }
            : {}),
          activeRiddle: selected
            ? buildDefaultRiddle(selected, normalizedProfile.difficulty, normalizedProfile.language)
            : null,
        });
      },

      dismissWelcomePopup: () => set({ welcomePopupDismissed: true }),

      claimWelcomeCredits: async () => {
        const state = get();
        if (!state.player || state.player.isGuest || !auth.currentUser) {
          return {
            ok: false,
            error: 'Please sign in with Email or Google to claim your 50 welcome credits.',
          };
        }
        if (state.player.welcomeBonusClaimed === true) {
          return { ok: false, alreadyClaimed: true, error: 'Welcome bonus already claimed.' };
        }

        try {
          const txRes = await claimWelcomeCreditsInFirestore(state.player);
          let syncedEntry: LeaderboardEntry | null = null;
          let syncedPlayer: PlayerProfile | null = null;
          let syncedStampsCount = 0;

          set((latest) => {
            if (!latest.player || latest.player.uid !== state.player?.uid) {
              return {};
            }
            const updatedPlayer: PlayerProfile = {
              ...latest.player,
              xp: txRes.newXp,
              level: txRes.newLevel,
              welcomeBonusClaimed: true,
            };
            syncedPlayer = updatedPlayer;
            syncedStampsCount = latest.stamps.length;

            if (updatedPlayer.xp > 0 || latest.stamps.length > 0) {
              const lbEntry: LeaderboardEntry = {
                uid: updatedPlayer.uid,
                username: updatedPlayer.username,
                avatarUrl: updatedPlayer.avatarUrl,
                xp: updatedPlayer.xp,
                level: updatedPlayer.level,
                stampsCount: latest.stamps.length,
                mode: updatedPlayer.adventureMode,
                teamName: updatedPlayer.teamName,
                isCurrentUser: true,
              };
              syncedEntry = lbEntry;
              const nextBoard = [
                ...latest.leaderboard.filter((e) => e.uid !== updatedPlayer.uid),
                lbEntry,
              ].sort((a, b) => b.xp - a.xp);
              return {
                player: updatedPlayer,
                leaderboard: nextBoard,
                welcomePopupDismissed: true,
              };
            }

            return {
              player: updatedPlayer,
              welcomePopupDismissed: true,
            };
          });

          if (syncedEntry) {
            postLeaderboardEntry({ ...(syncedEntry as LeaderboardEntry), isCurrentUser: undefined });
          }
          if (syncedPlayer) {
            void syncStampAndLeaderboardToFirestore(
              syncedPlayer,
              null,
              syncedStampsCount
            ).catch(() => {});
          }

          if (txRes.alreadyClaimed) {
            return { ok: false, alreadyClaimed: true, error: 'Welcome bonus already claimed.' };
          }
          return { ok: true };
        } catch (err) {
          return { ok: false, error: formatFirebaseAuthError(err) };
        }
      },

      resetLocalUserState: () =>
        set({
          player: null,
          activeView: 'home',
          postAuthView: null,
          stamps: [],
          solvedRiddleIds: [],
          solvedLogicIds: [],
          unlockedClues: {},
      verifiedPhotos: {},
          dailyChallenges: INITIAL_DAILY_CHALLENGES,
          lastTreasureUnlock: null,
          team: null,
          leaderboard: [],
          suspiciousLogs: [],
          welcomePopupDismissed: false,
        }),

      startGuestSession: (options) => {
        const state = get();
        const guestUid =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? `guest-${crypto.randomUUID().slice(0, 12)}`
            : `guest-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        const cleanName = (options?.username || '').trim().slice(0, 48) || 'Guest Explorer';
        const safeMode: AdventureMode = options?.adventureMode || 'Expedition Challenge';
        const safeDiff: DifficultyLevel = normalizeDifficulty(
          options?.difficulty || state.preferredDifficulty || 'Hard'
        );
        const safeLang: LanguageCode = state.preferredLanguage || 'en';
        const guestProfile: PlayerProfile = {
          uid: guestUid,
          username: cleanName,
          email: '',
          avatarUrl: '',
          passportId: generatePassportId(guestUid),
          xp: 0,
          level: 1,
          streakDays: 1,
          adventureMode: safeMode,
          difficulty: safeDiff,
          language: safeLang,
          emailVerified: false,
          isAdmin: false,
          isGuest: true,
        };
        get().setAuthenticatedPlayer(guestProfile);
        return guestProfile;
      },

      setStamps: (stamps) => set({ stamps }),
      setUnlockedClues: (unlockedClues) => set({ unlockedClues }),
      restoreAndMergeUserProgress: (uid, remote) => {
        const state = get();
        const backup = loadUserProgressBackup(uid);
        const remoteByLoc = new Map(remote.stamps.map((s) => [s.locationId, s]));
        const mergedMap = new Map<string, PassportStamp>();
        for (const s of remote.stamps) {
          mergedMap.set(s.locationId, s);
        }
        const missingInRemote: PassportStamp[] = [];
        for (const s of backup?.stamps || []) {
          if (!remoteByLoc.has(s.locationId)) {
            mergedMap.set(s.locationId, s);
            missingInRemote.push(s);
          }
        }
        const mergedStamps = Array.from(mergedMap.values());

        const mergedSolvedRiddles = Array.from(
          new Set([
            ...state.solvedRiddleIds,
            ...(backup?.solvedRiddleIds || []),
            ...mergedStamps.map((s) => s.locationId),
          ])
        );
        const mergedSolvedLogic = Array.from(
          new Set([...state.solvedLogicIds, ...(backup?.solvedLogicIds || [])])
        );

        const mergedClues: Record<string, number[]> = { ...(backup?.unlockedClues || {}) };
        for (const [locId, nums] of Object.entries(remote.unlockedClues || {})) {
          mergedClues[locId] = Array.from(new Set([...(mergedClues[locId] || []), ...nums])).sort(
            (a, b) => a - b
          );
        }

        const mergedPhotos: Record<string, string> = {
          ...(backup?.verifiedPhotos || {}),
          ...state.verifiedPhotos,
        };

        const currentPlayer = state.player;
        const stampXpFloor = mergedStamps.reduce((sum, s) => sum + (Number(s.xpAwarded) || 0), 0);
        const bestXp = Math.max(currentPlayer?.xp ?? 0, backup?.xp ?? 0, stampXpFloor);
        const nextPlayer =
          currentPlayer && currentPlayer.uid === uid
            ? {
                ...currentPlayer,
                xp: bestXp,
                level: calculateLevelFromXp(bestXp),
              }
            : currentPlayer;

        const nextChallenges = state.dailyChallenges.map((ch) => ({
          ...ch,
          completed: remote.completedDailyIds.includes(ch.id) || ch.completed,
        }));

        set({
          stamps: mergedStamps,
          solvedRiddleIds: mergedSolvedRiddles,
          solvedLogicIds: mergedSolvedLogic,
          unlockedClues: mergedClues,
          verifiedPhotos: mergedPhotos,
          dailyChallenges: nextChallenges,
          player: nextPlayer,
        });

        saveUserProgressBackup(uid, {
          stamps: mergedStamps,
          solvedRiddleIds: mergedSolvedRiddles,
          solvedLogicIds: mergedSolvedLogic,
          unlockedClues: mergedClues,
          verifiedPhotos: mergedPhotos,
          xp: nextPlayer?.xp ?? bestXp,
          level: nextPlayer?.level ?? calculateLevelFromXp(bestXp),
        });

        // Backfill any locally unlocked stamps that hadn't reached Firestore yet
        if (nextPlayer && !nextPlayer.isGuest && auth.currentUser && missingInRemote.length > 0) {
          for (const stamp of missingInRemote) {
            void awardMysteryCreditsInFirestore({ profile: nextPlayer, stamp }).catch(() => {});
          }
        }
      },
      saveVerifiedPhoto: (locationId, dataUrl) => {
        set((state) => ({
          verifiedPhotos: {
            ...state.verifiedPhotos,
            [locationId]: dataUrl,
          },
        }));
        persistCurrentUserBackup(get());
      },
      purchaseClueWithCredits: async (locationId, clueNumber) => {
        const state = get();
        if (!state.player) {
          set({ authModalOpen: true });
          return { ok: false, error: 'Please sign in first to unlock clues.' };
        }

        const validation = validateCluePurchase({
          currentXp: state.player.xp,
          unlockedClues: state.unlockedClues,
          locationId,
          clueNumber,
        });
        if (!validation.ok) {
          return { ok: false, error: validation.error };
        }

        const existingForLoc = Array.isArray(state.unlockedClues[locationId])
          ? state.unlockedClues[locationId]
          : [];
        const nextForLoc = Array.from(new Set([...existingForLoc, clueNumber])).sort((a, b) => a - b);

        if (!state.player.isGuest && auth.currentUser) {
          try {
            const txResult = await purchaseClueWithCreditsInFirestore({
              profile: state.player,
              locationId,
              clueNumber,
            });
            set((latest) => {
              const latestLoc = Array.isArray(latest.unlockedClues[locationId])
                ? latest.unlockedClues[locationId]
                : [];
              const mergedLoc = Array.from(new Set([...latestLoc, clueNumber])).sort((a, b) => a - b);
              return {
                player: latest.player
                  ? { ...latest.player, xp: txResult.newXp, level: txResult.newLevel }
                  : latest.player,
                unlockedClues: {
                  ...latest.unlockedClues,
                  [locationId]: mergedLoc,
                },
              };
            });
            if (txResult.alreadyUnlocked) {
              return { ok: false, error: `Clue ${clueNumber} is already unlocked for this mystery.` };
            }
            return { ok: true };
          } catch (err) {
            return { ok: false, error: formatFirebaseAuthError(err) };
          }
        }

        const nextLevel = calculateLevelFromXp(validation.nextXp);
        set((latest) => ({
          player: latest.player
            ? { ...latest.player, xp: validation.nextXp, level: nextLevel }
            : latest.player,
          unlockedClues: {
            ...latest.unlockedClues,
            [locationId]: nextForLoc,
          },
        }));
        return { ok: true };
      },
      redeemPartnerReward: async (reward) => {
        const state = get();
        if (!state.player) {
          set({ authModalOpen: true });
          return { ok: false, error: 'Please sign in first to redeem credits.' };
        }
        const safeCost = Math.max(1, Math.round(reward.cost));
        if (state.player.xp < safeCost) {
          return {
            ok: false,
            error: `Need ${safeCost - state.player.xp} more Credits to redeem this reward.`,
          };
        }

        if (!state.player.isGuest && auth.currentUser) {
          try {
            const res = await redeemPartnerRewardInFirestore({
              rewardId: reward.id,
              rewardTitle: reward.title,
              cost: safeCost,
            });
            const latest = get();
            if (latest.player && latest.player.uid === state.player.uid) {
              const updatedPlayer: PlayerProfile = {
                ...latest.player,
                xp: res.newXp,
                level: res.newLevel,
              };
              const lbEntry: LeaderboardEntry = {
                uid: updatedPlayer.uid,
                username: updatedPlayer.username,
                avatarUrl: updatedPlayer.avatarUrl,
                xp: updatedPlayer.xp,
                level: updatedPlayer.level,
                stampsCount: latest.stamps.length,
                mode: updatedPlayer.adventureMode,
                teamName: updatedPlayer.teamName,
                isCurrentUser: true,
              };
              const nextBoard = [
                ...latest.leaderboard.filter((e) => e.uid !== updatedPlayer.uid),
                lbEntry,
              ].sort((a, b) => b.xp - a.xp);
              set({ player: updatedPlayer, leaderboard: nextBoard });
              persistCurrentUserBackup(get());
              postLeaderboardEntry({ ...lbEntry, isCurrentUser: undefined });
              void syncStampAndLeaderboardToFirestore(updatedPlayer, null, latest.stamps.length).catch(() => {});
            }
            return { ok: true };
          } catch (err) {
            return {
              ok: false,
              error: formatFirebaseAuthError(err) || 'Could not redeem credits right now.',
            };
          }
        }

        const nextXp = Math.max(0, state.player.xp - safeCost);
        const nextLevel = calculateLevelFromXp(nextXp);
        const updatedPlayer: PlayerProfile = {
          ...state.player,
          xp: nextXp,
          level: nextLevel,
        };
        set({ player: updatedPlayer });
        persistCurrentUserBackup(get());
        return { ok: true };
      },
      setLeaderboard: (leaderboard) => set({ leaderboard }),
      setSuspiciousLogs: (suspiciousLogs) => set({ suspiciousLogs }),
      setTeam: (team) => set({ team }),

      logoutPlayer: () => {
        persistCurrentUserBackup(get());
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
          solvedLogicIds: [],
          unlockedClues: {},
          verifiedPhotos: {},
          dailyChallenges: INITIAL_DAILY_CHALLENGES,
          lastTreasureUnlock: null,
          team: null,
          leaderboard: state.leaderboard.map((row) => ({ ...row, isCurrentUser: false })),
        }));
      },

      updateAdventureSettings: (adventureMode, difficulty, language) => {
        const state = get();
        const safeDiff = normalizeDifficulty(difficulty);
        const nextLang = language ?? state.player?.language ?? state.preferredLanguage ?? 'en';
        const selected =
          state.locations.find((l) => l.id === state.selectedLocationId) || state.locations[0];
        const updatedPlayer = state.player
          ? { ...state.player, adventureMode, difficulty: safeDiff, language: nextLang }
          : null;
        set({
          player: updatedPlayer,
          preferredDifficulty: safeDiff,
          preferredLanguage: nextLang,
          activeRiddle: selected ? buildDefaultRiddle(selected, safeDiff, nextLang) : null,
        });
        if (updatedPlayer) {
          void syncUserProfileToFirestore(updatedPlayer, { preferIncomingSettings: true }).catch(() => {});
        }
      },

      updateUsernameAndAvatar: (username, avatarUrl) => {
        const state = get();
        if (!state.player) {
          set({ authModalOpen: true });
          return;
        }
        const cleanName = username.trim().slice(0, 48) || state.player.username;
        const nextAvatar = avatarUrl !== undefined ? avatarUrl : state.player.avatarUrl;
        const updatedPlayer: PlayerProfile = {
          ...state.player,
          username: cleanName,
          avatarUrl: nextAvatar,
        };

        const updatedLeaderboard = state.leaderboard.map((entry) =>
          entry.uid === updatedPlayer.uid
            ? { ...entry, username: cleanName, avatarUrl: nextAvatar }
            : entry
        );

        set({ player: updatedPlayer, leaderboard: updatedLeaderboard });

        if (!updatedPlayer.isGuest) {
          void updateFirebaseDisplayName(cleanName);
          void syncUserProfileToFirestore(updatedPlayer, {
            preferIncomingSettings: true,
            overwriteIdentity: true,
          }).catch(() => {});
          void syncStampAndLeaderboardToFirestore(updatedPlayer, null, state.stamps.length).catch(() => {});
        }
        postLeaderboardEntry({
          uid: updatedPlayer.uid,
          username: updatedPlayer.username,
          avatarUrl: updatedPlayer.avatarUrl,
          xp: updatedPlayer.xp,
          level: updatedPlayer.level,
          stampsCount: state.stamps.length,
          mode: updatedPlayer.adventureMode,
          teamName: updatedPlayer.teamName,
        });
      },

      createTeam: async (teamName) => {
        const clean = teamName.trim().slice(0, 48);
        if (clean.length < 2) {
          return { ok: false, error: 'Enter a squad name (at least 2 characters).' };
        }
        const state = get();
        if (!state.player) {
          set({ authModalOpen: true });
          return { ok: false, error: 'Please sign in with Email or Google first.' };
        }
        const username = state.player.username;
        const xp = state.player.xp || 0;

        let createdTeam: TeamInfo | null = null;
        let firestoreErrMsg: string | null = null;

        if (auth.currentUser && !state.player.isGuest) {
          try {
            createdTeam = await createTeamInFirestore({ name: clean, username, xp });
          } catch (err) {
            firestoreErrMsg = formatFirebaseAuthError(err);
          }
        }

        if (!createdTeam) {
          try {
            const res = await fetch('/api/teams/create', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name: clean, username, xp }),
            });
            const data = (await res.json()) as { team?: TeamInfo; error?: string };
            if (res.ok && data.team) {
              createdTeam = {
                ...data.team,
                leaderUid: state.player.uid,
                memberUids: [state.player.uid],
              };
              if (auth.currentUser && !state.player.isGuest) {
                void syncTeamToFirestore(createdTeam).catch(() => {});
              }
            } else if (!firestoreErrMsg) {
              firestoreErrMsg = data.error || 'Could not create squad.';
            }
          } catch {
            if (!firestoreErrMsg) {
              firestoreErrMsg = 'Unable to reach squad server.';
            }
          }
        }

        if (!createdTeam) {
          return { ok: false, error: firestoreErrMsg || 'Could not create squad.' };
        }

        const nextPlayer: PlayerProfile = {
          ...state.player,
          adventureMode: 'Team Adventure',
          teamId: createdTeam.id,
          teamName: createdTeam.name,
        };
        set({ team: createdTeam, player: nextPlayer });
        void syncUserProfileToFirestore(nextPlayer, { preferIncomingSettings: true }).catch(() => {});
        return { ok: true };
      },

      joinTeam: async (inviteCode) => {
        const clean = inviteCode.trim().slice(0, 48);
        if (!clean) return { ok: false, error: 'Enter an invite code (e.g. CLD-1234).' };
        const state = get();
        if (!state.player) {
          set({ authModalOpen: true });
          return { ok: false, error: 'Please sign in with Email or Google first.' };
        }
        const username = state.player.username;
        const xp = state.player.xp || 0;

        let joinedTeam: TeamInfo | null = null;
        let errMsg: string | null = null;

        if (auth.currentUser && !state.player.isGuest) {
          try {
            joinedTeam = await joinTeamInFirestore({ codeOrName: clean, username, xp });
          } catch (err) {
            errMsg = formatFirebaseAuthError(err);
          }
        }

        if (!joinedTeam) {
          try {
            const res = await fetch('/api/teams/join', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ code: clean, username, xp }),
            });
            const data = (await res.json()) as { team?: TeamInfo; error?: string };
            if (res.ok && data.team) {
              joinedTeam = data.team;
            } else if (!errMsg) {
              errMsg = data.error || 'No squad found matching that invite code.';
            }
          } catch {
            if (!errMsg) {
              errMsg = 'Unable to reach squad server.';
            }
          }
        }

        if (!joinedTeam) {
          return { ok: false, error: errMsg || 'Squad invite code not found.' };
        }

        const nextPlayer: PlayerProfile = {
          ...state.player,
          adventureMode: 'Team Adventure',
          teamId: joinedTeam.id,
          teamName: joinedTeam.name,
        };
        set({ team: joinedTeam, player: nextPlayer });
        void syncUserProfileToFirestore(nextPlayer, { preferIncomingSettings: true }).catch(() => {});
        return { ok: true };
      },

      leaveTeam: async () => {
        const state = get();
        const currentTeam = state.team;
        const currentPlayer = state.player;
        if (!currentPlayer) return;
        const nextPlayer: PlayerProfile = {
          ...currentPlayer,
          adventureMode: 'Solo Adventure',
          teamId: undefined,
          teamName: undefined,
        };
        set({ team: null, player: nextPlayer });
        if (currentTeam && auth.currentUser && !currentPlayer.isGuest) {
          await leaveTeamInFirestore({
            teamId: currentTeam.id,
            username: currentPlayer.username,
            xp: currentPlayer.xp || 0,
          }).catch(() => {});
        }
      },

      refreshTeam: async () => {
        const state = get();
        const teamId = state.team?.id || state.player?.teamId;
        if (!teamId || !auth.currentUser || state.player?.isGuest) return;
        const fresh = await fetchTeamFromFirestore(teamId);
        if (fresh) {
          set({ team: fresh });
        }
      },

      selectLocation: (locationId) =>
        set((state) => {
          const loc = state.locations.find((l) => l.id === locationId);
          if (!loc) return state;
          const diff = normalizeDifficulty(state.player?.difficulty || state.preferredDifficulty || 'Hard');
          const lang = state.player?.language || state.preferredLanguage || 'en';
          return {
            selectedLocationId: locationId,
            activeRiddle: buildDefaultRiddle(loc, diff, lang),
          };
        }),

      setActiveRiddle: (activeRiddle) => set({ activeRiddle }),

      markRiddleSolved: (locationId) => {
        set((state) => ({
          solvedRiddleIds: state.solvedRiddleIds.includes(locationId)
            ? state.solvedRiddleIds
            : [...state.solvedRiddleIds, locationId],
        }));
        persistCurrentUserBackup(get());
      },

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
        if (!isValidVerificationMethodForMysteryCredits(payload.method)) {
          return;
        }
        const safeXpAwarded = Math.round(Number(payload.xpAwarded) || 0);
        if (safeXpAwarded <= 0) {
          return;
        }
        const alreadyUnlocked = state.stamps.some((s) => s.locationId === payload.location.id);
        if (alreadyUnlocked) {
          return;
        }
        const newStamp: PassportStamp = {
          locationId: payload.location.id,
          locationName: payload.location.name,
          stampCode: payload.stampCode,
          unlockedAt: new Date().toISOString(),
          xpAwarded: safeXpAwarded,
          method: payload.method,
          elevationMeters: payload.location.elevationMeters,
        };

        const nextStamps = [...state.stamps, newStamp];
        const gainedXp = safeXpAwarded;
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
          avatarUrl: updatedPlayer.avatarUrl,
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
          lastTreasureUnlock: { ...payload, xpAwarded: safeXpAwarded },
          team: state.team
            ? { ...state.team, totalXp: state.team.totalXp + gainedXp }
            : state.team,
        });
        persistCurrentUserBackup(get());

        if (!updatedPlayer.isGuest && auth.currentUser) {
          pendingCreditSyncCount += 1;
          void awardMysteryCreditsInFirestore({ profile: updatedPlayer, stamp: newStamp })
            .then((txRes) => {
              if (!txRes.alreadyAwarded && gainedXp > 0 && get().team?.id) {
                void syncTeamMemberXpInFirestore({
                  teamId: get().team!.id,
                  deltaXp: gainedXp,
                }).catch(() => {});
              }
              const shouldReconcileBalance = txRes.alreadyAwarded || pendingCreditSyncCount <= 1;
              if (shouldReconcileBalance) {
                const latest = get();
                if (latest.player && latest.player.uid === updatedPlayer.uid) {
                  const reconciledPlayer: PlayerProfile = {
                    ...latest.player,
                    xp: txRes.newXp,
                    level: txRes.newLevel,
                  };
                  const reconciledLbEntry: LeaderboardEntry = {
                    uid: reconciledPlayer.uid,
                    username: reconciledPlayer.username,
                    avatarUrl: reconciledPlayer.avatarUrl,
                    xp: reconciledPlayer.xp,
                    level: reconciledPlayer.level,
                    stampsCount: latest.stamps.length,
                    mode: reconciledPlayer.adventureMode,
                    teamName: reconciledPlayer.teamName,
                    isCurrentUser: true,
                  };
                  const reconciledBoard = [
                    ...latest.leaderboard.filter((e) => e.uid !== reconciledPlayer.uid),
                    reconciledLbEntry,
                  ].sort((a, b) => b.xp - a.xp);
                  set({
                    player: reconciledPlayer,
                    leaderboard: reconciledBoard,
                  });
                  postLeaderboardEntry({ ...reconciledLbEntry, isCurrentUser: undefined });
                  void syncStampAndLeaderboardToFirestore(
                    reconciledPlayer,
                    null,
                    latest.stamps.length
                  ).catch(() => {});
                }
              }
            })
            .catch(() => {})
            .finally(() => {
              pendingCreditSyncCount = Math.max(0, pendingCreditSyncCount - 1);
            });
        } else {
          postLeaderboardEntry({ ...lbEntry, isCurrentUser: undefined });
        }
      },

      completeLogicChallenge: (challengeId, xpReward) => {
        const state = get();
        if (state.solvedLogicIds.includes(challengeId)) {
          return false;
        }
        const nextSolved = [...state.solvedLogicIds, challengeId];
        if (!state.player) {
          set({ solvedLogicIds: nextSolved });
          return true;
        }
        const safeBonus = Math.max(0, Math.round(xpReward));
        const nextXp = state.player.xp + safeBonus;
        const updatedPlayer: PlayerProfile = {
          ...state.player,
          xp: nextXp,
          level: calculateLevelFromXp(nextXp),
        };
        const lbEntry: LeaderboardEntry = {
          uid: updatedPlayer.uid,
          username: updatedPlayer.username,
          avatarUrl: updatedPlayer.avatarUrl,
          xp: updatedPlayer.xp,
          level: updatedPlayer.level,
          stampsCount: state.stamps.length,
          mode: updatedPlayer.adventureMode,
          teamName: updatedPlayer.teamName,
          isCurrentUser: true,
        };
        const filteredBoard = state.leaderboard.filter((e) => e.uid !== updatedPlayer.uid);
        const nextLeaderboard = [...filteredBoard, lbEntry].sort((a, b) => b.xp - a.xp);

        set({
          solvedLogicIds: nextSolved,
          player: updatedPlayer,
          leaderboard: nextLeaderboard,
        });
        persistCurrentUserBackup(get());

        postLeaderboardEntry({ ...lbEntry, isCurrentUser: undefined });
        return true;
      },

      dismissTreasureModal: () => set({ lastTreasureUnlock: null }),

      completeDailyChallenge: (targetType) => {
        // Solving/answering a mystery never grants credits
        if (targetType === 'riddle') return;

        const state = get();
        if (!state.player) return;
        let bonus = 0;
        let matchedChallengeId: 'daily-scanner' | 'daily-questbot' | null = null;
        const nextChallenges = state.dailyChallenges.map((ch) => {
          if (
            ch.targetType === targetType &&
            !ch.completed &&
            (ch.id === 'daily-scanner' || ch.id === 'daily-questbot')
          ) {
            bonus += ch.xpReward;
            matchedChallengeId = ch.id;
            return { ...ch, completed: true };
          }
          return ch;
        });
        if (bonus === 0 || !matchedChallengeId) {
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
          team: state.team
            ? { ...state.team, totalXp: state.team.totalXp + bonus }
            : state.team,
        });

        if (!updatedPlayer.isGuest && auth.currentUser) {
          const challengeId = matchedChallengeId;
          const amount: 40 | 100 = challengeId === 'daily-scanner' ? 100 : 40;
          pendingCreditSyncCount += 1;
          void awardDailyBonusInFirestore({
            profile: updatedPlayer,
            challengeId,
            amount,
          })
            .then((txRes) => {
              if (!txRes.alreadyAwarded && get().team?.id) {
                void syncTeamMemberXpInFirestore({
                  teamId: get().team!.id,
                  deltaXp: amount,
                }).catch(() => {});
              }
              if (txRes.alreadyAwarded || pendingCreditSyncCount <= 1) {
                const latest = get();
                if (latest.player && latest.player.uid === updatedPlayer.uid) {
                  const reconciledPlayer: PlayerProfile = {
                    ...latest.player,
                    xp: txRes.newXp,
                    level: txRes.newLevel,
                  };
                  set({ player: reconciledPlayer });
                  if (latest.stamps.length > 0 || reconciledPlayer.xp > 0) {
                    const lbEntry: LeaderboardEntry = {
                      uid: reconciledPlayer.uid,
                      username: reconciledPlayer.username,
                      avatarUrl: reconciledPlayer.avatarUrl,
                      xp: reconciledPlayer.xp,
                      level: reconciledPlayer.level,
                      stampsCount: latest.stamps.length,
                      mode: reconciledPlayer.adventureMode,
                      teamName: reconciledPlayer.teamName,
                    };
                    postLeaderboardEntry(lbEntry);
                    void syncStampAndLeaderboardToFirestore(
                      reconciledPlayer,
                      null,
                      latest.stamps.length
                    ).catch(() => {});
                  }
                }
              }
            })
            .catch(() => {})
            .finally(() => {
              pendingCreditSyncCount = Math.max(0, pendingCreditSyncCount - 1);
            });
        } else if (state.stamps.length > 0 || updatedPlayer.xp > 0) {
          postLeaderboardEntry({
            uid: updatedPlayer.uid,
            username: updatedPlayer.username,
            avatarUrl: updatedPlayer.avatarUrl,
            xp: updatedPlayer.xp,
            level: updatedPlayer.level,
            stampsCount: state.stamps.length,
            mode: updatedPlayer.adventureMode,
            teamName: updatedPlayer.teamName,
          });
        }
      },

      setCompletedDailyChallengeIds: (completedIds) =>
        set((state) => {
          const completedSet = new Set(completedIds);
          return {
            dailyChallenges: INITIAL_DAILY_CHALLENGES.map((ch) => ({
              ...ch,
              completed:
                completedSet.has(ch.id) ||
                Boolean(state.dailyChallenges.find((existing) => existing.id === ch.id && existing.completed)),
            })),
          };
        }),

      saveOfflineClues: () => set({ offlineCluesSaved: true }),

      setLocationsFromLiveSync: (liveLocations) => {
        if (!Array.isArray(liveLocations) || liveLocations.length === 0) return;
        const sorted = normalizeLocationsList([...liveLocations]).sort((a, b) => a.order - b.order);
        set((state) => {
          const nextSelectedId = sorted.some((l) => l.id === state.selectedLocationId)
            ? state.selectedLocationId
            : sorted[0].id;
          const selectedLoc = sorted.find((l) => l.id === nextSelectedId) || sorted[0];
          const diff = normalizeDifficulty(state.player?.difficulty || state.preferredDifficulty || 'Hard');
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
          const diff = normalizeDifficulty(state.player?.difficulty || state.preferredDifficulty || 'Hard');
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
          const diff = normalizeDifficulty(state.player?.difficulty || state.preferredDifficulty || 'Hard');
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
          const diff = normalizeDifficulty(state.player?.difficulty || state.preferredDifficulty || 'Hard');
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
          const diff = normalizeDifficulty(state.player?.difficulty || state.preferredDifficulty || 'Hard');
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
      version: 8,
      migrate: (persistedState: unknown, version: number) => {
        if (version < 8 && typeof window !== 'undefined') {
          try {
            window.localStorage.setItem('dq_force_reset_signout_v8', '1');
          } catch {
            // Ignore restricted storage errors
          }
        }
        if (!persistedState || typeof persistedState !== 'object') return persistedState;
        const state = persistedState as Record<string, unknown>;
        const player = state.player as Record<string, unknown> | null | undefined;
        const rawLocations = Array.isArray(state.locations)
          ? (state.locations as DestinationLocation[])
          : [];
        const normalizedExisting = normalizeLocationsList(rawLocations);
        const existingIds = new Set(normalizedExisting.map((l) => l.id));
        const missingDefaults = DARJEELING_LOCATIONS.filter((d) => !existingIds.has(d.id));
        const upgradedLocations = [...normalizedExisting, ...missingDefaults].sort(
          (a, b) => a.order - b.order
        );
        const persistedDiff = normalizeDifficulty(String(state.preferredDifficulty || 'Hard'));
        const persistedLang: LanguageCode = normalizeLanguage(
          player && typeof player === 'object' && typeof player.language === 'string'
            ? player.language
            : typeof state.preferredLanguage === 'string'
              ? state.preferredLanguage
              : 'en'
        );
        const firstLoc = upgradedLocations[0] || DARJEELING_LOCATIONS[0];

        if (version < 8) {
          return {
            ...state,
            player: null,
            preferredDifficulty: persistedDiff,
            preferredLanguage: persistedLang,
            locations: upgradedLocations,
            activeRiddle: firstLoc ? buildDefaultRiddle(firstLoc, persistedDiff, persistedLang) : null,
            stamps: [],
            solvedRiddleIds: [],
            solvedLogicIds: [],
            unlockedClues: {},
      verifiedPhotos: {},
            dailyChallenges: INITIAL_DAILY_CHALLENGES,
            team: null,
            leaderboard: [],
            suspiciousLogs: [],
            lastTreasureUnlock: null,
          };
        }

        return {
          ...state,
          preferredDifficulty: persistedDiff,
          preferredLanguage: persistedLang,
          locations: upgradedLocations,
          activeRiddle: firstLoc ? buildDefaultRiddle(firstLoc, persistedDiff, persistedLang) : null,
          stamps: Array.isArray(state.stamps) ? state.stamps : [],
          solvedLogicIds: Array.isArray(state.solvedLogicIds) ? state.solvedLogicIds : [],
          unlockedClues:
            state.unlockedClues && typeof state.unlockedClues === 'object'
              ? (state.unlockedClues as Record<string, number[]>)
              : {},
          dailyChallenges: Array.isArray(state.dailyChallenges)
            ? (state.dailyChallenges as DailyChallenge[])
            : INITIAL_DAILY_CHALLENGES,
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
        solvedLogicIds: state.solvedLogicIds,
        unlockedClues: state.unlockedClues,
        verifiedPhotos: state.verifiedPhotos,
        dailyChallenges: state.dailyChallenges,
        team: state.team,
        locations: state.locations,
        events: state.events,
      }),
      onRehydrateStorage: () => (rehydrated) => {
        if (!rehydrated) return;
        const lang = normalizeLanguage(rehydrated.player?.language || rehydrated.preferredLanguage);
        const diff = normalizeDifficulty(
          rehydrated.player?.difficulty || rehydrated.preferredDifficulty || 'Hard'
        );
        const loc =
          rehydrated.locations.find((l) => l.id === rehydrated.selectedLocationId) ||
          rehydrated.locations[0];
        if (loc && rehydrated.activeRiddle?.language !== lang) {
          rehydrated.setActiveRiddle(buildDefaultRiddle(loc, diff, lang));
        }
      },
    }
  )
);
