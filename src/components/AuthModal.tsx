import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  KeyRound,
  Mail,
  Upload,
  User,
  X,
} from 'lucide-react';
import { useTranslation } from '../i18n/useTranslation';
import {
  buildProfileFromFirebaseUser,
  fetchTeamFromFirestore,
  fetchTodayDailyChallengesFromFirestore,
  fetchUnlockedCluesFromFirestore,
  fetchUserProgressFromFirestore,
  formatFirebaseAuthError,
  registerWithEmailCredentials,
  resolveAdminStatus,
  seedDefaultLocationsIfEmptyInFirestore,
  sendPasswordReset,
  signInWithEmailCredentials,
  signInWithGooglePopup,
  signOutFirebase,
  syncUserProfileToFirestore,
  uploadPlayerAvatar,
  warmUpGooglePopupResolver,
} from '../lib/firebase';
import { useQuestStore } from '../store/questStore';
import { AdventureMode, DifficultyLevel } from '../types/quest';

export const AuthModal: React.FC = () => {
  const {
    authModalOpen,
    setAuthModalOpen,
    setAuthFlowInProgress,
    setAuthenticatedPlayer,
    startGuestSession,
    setStamps,
    setUnlockedClues,
    setCompletedDailyChallengeIds,
    locations,
    preferredLanguage,
    setActiveView,
    postAuthView,
    setPostAuthView,
  } = useQuestStore();
  const { t, tDiff, tMode } = useTranslation();

  const [mode, setMode] = useState<AdventureMode>('Expedition Challenge');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Hard');
  const [authTab, setAuthTab] = useState<'signin' | 'register' | 'reset'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (authModalOpen) {
      warmUpGooglePopupResolver();
    }
  }, [authModalOpen]);

  if (!authModalOpen) return null;

  const isTransientOfflineSyncError = (err: unknown): boolean => {
    const raw = (err instanceof Error ? err.message : String(err)).toLowerCase();
    return (
      raw.includes('the client is offline') ||
      raw.includes('unavailable') ||
      raw.includes('deadline-exceeded') ||
      raw.includes('failed to get document from server')
    );
  };

  const completeSignInSession = async (user: Awaited<ReturnType<typeof signInWithGooglePopup>>) => {
    const isAdmin = await resolveAdminStatus(user);
    let profile = {
      ...buildProfileFromFirebaseUser(user, mode, difficulty),
      language: preferredLanguage || 'en',
      isAdmin,
    };
    if (avatarFile && authTab === 'register') {
      try {
        const uploadedUrl = await uploadPlayerAvatar(user.uid, avatarFile);
        profile = { ...profile, avatarUrl: uploadedUrl };
      } catch {
        // Proceed even if storage avatar upload fails
      }
    }

    let hydrated = profile;
    try {
      hydrated = await syncUserProfileToFirestore(profile, {
        preferIncomingSettings: postAuthView !== 'admin',
        overwriteIdentity: authTab === 'register',
      });
    } catch (syncErr) {
      if (isTransientOfflineSyncError(syncErr)) {
        console.warn('Firestore profile sync deferred while offline:', syncErr);
      } else {
        throw syncErr;
      }
    }

    setAuthenticatedPlayer(hydrated);
    if (hydrated.isAdmin) {
      void seedDefaultLocationsIfEmptyInFirestore(locations).catch(() => {});
    }
    try {
      const [savedStamps, unlockedClues, completedDailyIds, fetchedTeam] = await Promise.all([
        fetchUserProgressFromFirestore(user.uid, locations),
        fetchUnlockedCluesFromFirestore(user.uid).catch(() => ({})),
        fetchTodayDailyChallengesFromFirestore(user.uid).catch(() => []),
        hydrated.teamId ? fetchTeamFromFirestore(hydrated.teamId).catch(() => null) : Promise.resolve(null),
      ]);
      setStamps(savedStamps);
      setUnlockedClues(unlockedClues);
      setCompletedDailyChallengeIds(completedDailyIds);
      if (fetchedTeam) {
        useQuestStore.getState().setTeam(fetchedTeam);
      }
    } catch {
      // Keep hydrated stamps on transient network error
    }

    const shouldGoHomeForWelcome =
      postAuthView !== 'admin' &&
      !hydrated.isAdmin &&
      (authTab === 'register' || hydrated.welcomeBonusClaimed === false);
    const targetView = shouldGoHomeForWelcome
      ? 'home'
      : postAuthView || (hydrated.isAdmin ? 'admin' : 'dashboard');
    setPostAuthView(null);
    setActiveView(targetView);
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    setNotice(null);
    setAuthFlowInProgress(true);
    try {
      const user = await signInWithGooglePopup();
      await completeSignInSession(user);
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setAuthFlowInProgress(false);
      setLoading(false);
    }
  };

  const handleGuestLogin = async () => {
    setError(null);
    setNotice(null);
    void signOutFirebase().catch(() => {});
    startGuestSession({
      username: username.trim() || undefined,
      adventureMode: mode,
      difficulty,
    });
    const targetView = postAuthView && postAuthView !== 'admin' ? postAuthView : 'quest';
    setPostAuthView(null);
    setActiveView(targetView);
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Please enter your email address.');
      return;
    }

    if (authTab === 'reset') {
      setLoading(true);
      try {
        await sendPasswordReset(cleanEmail);
        setNotice(`Password reset link sent to ${cleanEmail}. Check your inbox and spam folder.`);
      } catch (err) {
        setError(formatFirebaseAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!password || password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (authTab === 'register' && username.trim().length < 2) {
      setError('Please enter an explorer name (at least 2 characters).');
      return;
    }

    setLoading(true);
    setAuthFlowInProgress(true);
    try {
      const user =
        authTab === 'register'
          ? await registerWithEmailCredentials(
              cleanEmail,
              password,
              username.trim() || cleanEmail.split('@')[0]
            )
          : await signInWithEmailCredentials(cleanEmail, password);

      await completeSignInSession(user);
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setAuthFlowInProgress(false);
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-heading"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#F5F1E8] dark:bg-[#0B1416] border border-[#102E2A]/20 dark:border-white/15 p-4 sm:p-6 shadow-2xl max-h-[92dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 pb-3.5 sm:pb-4 border-b border-[#102E2A]/15 dark:border-white/10">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <Compass className="w-5 h-5 text-[#FFB800] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <h2 id="auth-modal-heading" className="text-base sm:text-lg font-bold">
                {postAuthView === 'admin' ? t('auth.adminTitle') : t('auth.title')}
              </h2>
              <p className="text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65">
                {postAuthView === 'admin' ? t('auth.adminSubtitle') : t('auth.subtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPostAuthView(null);
              setAuthModalOpen(false);
            }}
            aria-label={t('common.close')}
            className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Adventure Mode & Difficulty Selector (explorer sign-in only) */}
        {postAuthView !== 'admin' && (
          <div className="mt-4 space-y-3">
            <div>
              <p className="text-xs font-semibold text-[#102E2A] dark:text-[#FFB800] mb-1.5">
                {t('auth.chooseMode')}
              </p>
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                {(['Solo Adventure', 'Team Adventure', 'Expedition Challenge'] as AdventureMode[]).map(
                  (item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setMode(item)}
                      className={`px-1.5 sm:px-2.5 py-2 rounded-lg text-[11px] sm:text-xs font-medium border transition-colors text-center leading-tight ${
                        mode === item
                          ? 'bg-[#102E2A] text-[#F5F1E8] border-[#FFB800] dark:bg-[#FFB800] dark:text-[#030712]'
                          : 'border-[#102E2A]/20 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5'
                      }`}
                    >
                      {tMode(item)}
                    </button>
                  )
                )}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#102E2A] dark:text-[#FFB800] mb-1.5">
                {t('auth.difficultyMult')}
              </p>
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                {(
                  [
                    { id: 'Easy', mult: '1.0x' },
                    { id: 'Hard', mult: '1.5x' },
                    { id: 'Extreme', mult: '2.25x' },
                  ] as { id: DifficultyLevel; mult: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setDifficulty(item.id)}
                    className={`px-1.5 sm:px-2.5 py-2 rounded-lg text-[11px] sm:text-xs font-medium border transition-colors text-center leading-tight flex flex-col sm:block items-center justify-center ${
                      difficulty === item.id
                        ? 'bg-[#10B981] text-[#030712] border-[#10B981] font-semibold'
                        : 'border-[#102E2A]/20 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    <span>{tDiff(item.id)}</span>
                    <span className="hidden sm:inline"> · </span>
                    <span className="opacity-85 sm:opacity-100">
                      {item.mult} {t('common.creditsUnit')}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Real Firebase Authentication */}
        <div className={`${postAuthView !== 'admin' ? 'mt-5 pt-5 border-t border-[#102E2A]/15 dark:border-white/10' : 'mt-5'} space-y-4`}>
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleLogin}
            className="w-full py-2.5 px-4 rounded-xl border border-[#102E2A]/25 dark:border-white/20 bg-white dark:bg-[#030712] text-sm font-semibold flex items-center justify-center gap-2.5 hover:bg-black/5 dark:hover:bg-white/5 transition-colors disabled:opacity-60"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.5 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
              />
            </svg>
            <span>{loading ? t('auth.connectingGoogle') : t('auth.googleBtn')}</span>
          </button>

          {postAuthView !== 'admin' && (
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleGuestLogin()}
              className="w-full py-2.5 px-4 rounded-xl border border-[#FFB800]/50 bg-[#FFB800]/12 text-[#102E2A] dark:text-[#FFB800] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#FFB800]/20 transition-colors disabled:opacity-60"
            >
              <User className="w-4 h-4 shrink-0" />
              <span>{t('auth.guestBtn')}</span>
            </button>
          )}

          <div className="relative flex items-center justify-center text-[11px] uppercase tracking-wider text-[#030712]/50 dark:text-[#F5F1E8]/50">
            <span className="h-px flex-1 bg-[#102E2A]/15 dark:bg-white/10" />
            <span className="px-3">{t('auth.orEmail')}</span>
            <span className="h-px flex-1 bg-[#102E2A]/15 dark:bg-white/10" />
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#102E2A]/10 dark:bg-white/5 text-xs">
            <button
              type="button"
              onClick={() => {
                setAuthTab('signin');
                setError(null);
                setNotice(null);
              }}
              className={`py-2 rounded-lg font-semibold transition-colors ${
                authTab === 'signin'
                  ? 'bg-[#102E2A] text-[#F5F1E8] dark:bg-[#FFB800] dark:text-[#030712]'
                  : 'opacity-70 hover:opacity-100'
              }`}
            >
              {t('auth.emailSignIn')}
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('register');
                setError(null);
                setNotice(null);
              }}
              className={`py-2 rounded-lg font-semibold transition-colors ${
                authTab === 'register'
                  ? 'bg-[#102E2A] text-[#F5F1E8] dark:bg-[#FFB800] dark:text-[#030712]'
                  : 'opacity-70 hover:opacity-100'
              }`}
            >
              {t('auth.createAccount')}
            </button>
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-3">
            {authTab === 'register' && (
              <div>
                <label htmlFor="auth-username" className="block text-xs font-medium mb-1">
                  {t('auth.explorerName')}
                </label>
                <input
                  id="auth-username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. Tenzing Norgay"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#102E2A]/20 dark:border-white/15 bg-white dark:bg-[#030712] text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium mb-1">
                {t('auth.email')}
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#102E2A]/20 dark:border-white/15 bg-white dark:bg-[#030712] text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
              />
            </div>

            {authTab !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="auth-password" className="block text-xs font-medium">
                    {t('auth.password')}
                  </label>
                  {authTab === 'signin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('reset');
                        setError(null);
                        setNotice(null);
                      }}
                      className="text-[11px] font-semibold text-[#FFB800] hover:underline"
                    >
                      {t('auth.forgotPassword')}
                    </button>
                  )}
                </div>
                <input
                  id="auth-password"
                  type="password"
                  required
                  autoComplete={authTab === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('auth.passwordPlaceholder')}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#102E2A]/20 dark:border-white/15 bg-white dark:bg-[#030712] text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
                />
              </div>
            )}

            {authTab === 'register' && (
              <label className="flex items-center gap-2 text-xs text-[#030712]/75 dark:text-[#F5F1E8]/75 cursor-pointer pt-1">
                <Upload className="w-3.5 h-3.5 text-[#FFB800]" />
                <span>{avatarFile ? avatarFile.name : t('auth.optionalPhoto')}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
                  className="sr-only"
                />
              </label>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#10B981] text-[#030712] font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#0ea572] disabled:opacity-60 transition-colors"
            >
              {authTab === 'reset' ? <KeyRound className="w-4 h-4" /> : <Mail className="w-4 h-4" />}
              {loading
                ? t('auth.authenticating')
                : authTab === 'register'
                  ? t('auth.createExplorerAccount')
                  : authTab === 'reset'
                    ? t('auth.sendReset')
                    : t('auth.signInWithEmail')}
            </button>

            {authTab === 'reset' && (
              <button
                type="button"
                onClick={() => {
                  setAuthTab('signin');
                  setError(null);
                  setNotice(null);
                }}
                className="w-full text-center text-xs font-semibold text-[#FFB800] hover:underline"
              >
                {t('auth.backToSignIn')}
              </button>
            )}
          </form>

          {notice && (
            <div className="p-3 rounded-lg bg-[#10B981]/15 border border-[#10B981]/35 text-xs text-[#10B981] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-red-500/15 border border-red-500/30 text-xs text-red-500">
              {error}
            </div>
          )}

          <div className="pt-2 border-t border-[#102E2A]/10 dark:border-white/10 text-center">
            {postAuthView === 'admin' ? (
              <button
                type="button"
                onClick={() => {
                  setPostAuthView(null);
                  setError(null);
                  setNotice(null);
                }}
                className="text-xs font-semibold text-[#102E2A] dark:text-[#F5F1E8]/75 hover:underline"
              >
                {t('auth.backToExplorer')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPostAuthView('admin');
                  setError(null);
                  setNotice(null);
                }}
                className="text-xs font-semibold text-[#8B5CF6] hover:underline"
              >
                {t('auth.adminSignInLink')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
