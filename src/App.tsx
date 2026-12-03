/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Component, ErrorInfo, ReactNode, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthModal } from './components/AuthModal';
import { ExplorerPassport } from './components/ExplorerPassport';
import { HomePage } from './components/HomePage';
import { LandmarkScannerModal } from './components/LandmarkScannerModal';
import { LeaderboardView } from './components/LeaderboardView';
import { LoadingScreen } from './components/LoadingScreen';
import { Navbar } from './components/Navbar';
import { PlayerDashboard } from './components/PlayerDashboard';
import { OfflineIndicator } from './components/PWAInstallButton';
import { QuestBotWidget } from './components/QuestBotWidget';
import { QuestWorkspace } from './components/QuestWorkspace';
import { TreasureUnlockModal } from './components/TreasureUnlockModal';
import {
  auth,
  buildProfileFromFirebaseUser,
  fetchTodayDailyChallengesFromFirestore,
  fetchUnlockedCluesFromFirestore,
  fetchUserProgressFromFirestore,
  seedDefaultLocationsIfEmptyInFirestore,
  subscribeLocationsFromFirestore,
  syncUserProfileToFirestore,
} from './lib/firebase';
import { useQuestStore } from './store/questStore';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(err: Error): ErrorBoundaryState {
    return { hasError: true, message: err.message || 'Unexpected application error.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('CLOUDSPIRE – DARJEELING ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#030712] text-[#F5F1E8]">
          <div className="max-w-md w-full rounded-2xl border border-[#FFB800]/40 bg-[#0B1416] p-6 text-center space-y-4">
            <h1 className="font-display text-xl font-bold text-[#FFB800]">
              Expedition Interrupted
            </h1>
            <p className="text-xs text-[#F5F1E8]/80">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#FFB800] text-[#030712] text-xs font-bold"
            >
              Reload CLOUDSPIRE – DARJEELING
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const {
    theme,
    activeView,
    introComplete,
    player,
    preferredLanguage,
    setActiveView,
    setIntroComplete,
    setAuthenticatedPlayer,
    setStamps,
    hydrateWorldData,
    setLocationsFromLiveSync,
  } = useQuestStore();
  const activeLanguage = player?.language || preferredLanguage || 'en';

  const [quotaExceeded, setQuotaExceeded] = useState(
    () => typeof window !== 'undefined' && window.__gmpFallbackReason === 'quota'
  );
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerMode, setScannerMode] = useState<'photo' | 'qr'>('photo');

  // Sync ?autostart=1 query param or Maps retry reload state to resume Explore Map cleanly
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      setIntroComplete(true);
    }
    try {
      if (window.sessionStorage.getItem('dq_resume_quest_after_reload') === '1') {
        window.sessionStorage.removeItem('dq_resume_quest_after_reload');
        setIntroComplete(true);
        setActiveView('quest');
      }
    } catch {
      // Ignore storage access errors in restricted browsers
    }
  }, [setActiveView, setIntroComplete]);

  // Hydrate persistent locations, events, leaderboard, anti-cheat logs & live Darjeeling weather
  useEffect(() => {
    void hydrateWorldData();
  }, [hydrateWorldData]);

  // Subscribe to real-time Firestore checkpoint additions, edits, clears & resets
  useEffect(() => {
    const unsub = subscribeLocationsFromFirestore((liveLocations) => {
      setLocationsFromLiveSync(liveLocations);
      void fetch('/api/locations/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locations: liveLocations }),
      }).catch(() => {});
    });
    return () => unsub();
  }, [setLocationsFromLiveSync]);

  // Apply light/dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Keep <html lang="..."> synced with selected expedition language
  useEffect(() => {
    document.documentElement.lang = activeLanguage;
  }, [activeLanguage]);

  // Listen for Case A Google Maps quota exceeded signal
  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Subscribe once to persistent Firebase Auth sessions and restore Firestore progress
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      const store = useQuestStore.getState();
      if (!fbUser) {
        if (!store.player?.isGuest) {
          store.logoutPlayer();
        }
        store.setAuthReady(true);
        return;
      }

      store.setAuthReady(true);
      if (store.authFlowInProgress) {
        return;
      }

      const currentPlayer = store.player;
      const sameUser = Boolean(currentPlayer && currentPlayer.uid === fbUser.uid);
      const baseProfile = {
        ...buildProfileFromFirebaseUser(
          fbUser,
          sameUser ? currentPlayer!.adventureMode : 'Expedition Challenge',
          sameUser ? currentPlayer!.difficulty : store.preferredDifficulty || 'Hard'
        ),
        language: sameUser ? currentPlayer!.language : store.preferredLanguage || 'en',
        ...(sameUser && currentPlayer?.username ? { username: currentPlayer.username } : {}),
        ...(sameUser && currentPlayer?.avatarUrl ? { avatarUrl: currentPlayer.avatarUrl } : {}),
      };
      if (!sameUser || currentPlayer?.emailVerified !== fbUser.emailVerified) {
        setAuthenticatedPlayer(baseProfile);
      }

      void syncUserProfileToFirestore(baseProfile)
        .then(async (hydrated) => {
          setAuthenticatedPlayer({
            ...hydrated,
            language: sameUser ? currentPlayer!.language : store.preferredLanguage || hydrated.language,
          });
          if (hydrated.isAdmin) {
            void seedDefaultLocationsIfEmptyInFirestore(useQuestStore.getState().locations).catch(() => {});
          }
          const locs = useQuestStore.getState().locations;
          const [stamps, unlockedClues, completedDailyIds] = await Promise.all([
            fetchUserProgressFromFirestore(fbUser.uid, locs),
            fetchUnlockedCluesFromFirestore(fbUser.uid).catch(() => ({})),
            fetchTodayDailyChallengesFromFirestore(fbUser.uid).catch(() => []),
          ]);
          setStamps(stamps);
          useQuestStore.getState().setUnlockedClues(unlockedClues);
          useQuestStore.getState().setCompletedDailyChallengeIds(completedDailyIds);
        })
        .catch(() => {});
    });
    return () => unsub();
  }, [setAuthenticatedPlayer, setStamps]);

  return (
    <AppErrorBoundary>
      <div
        data-theme={theme}
        data-active-view={activeView}
        className="min-h-screen overflow-x-clip bg-[#F5F1E8] text-[#030712] dark:bg-[#030712] dark:text-[#F5F1E8] transition-colors"
      >
        {quotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        {!introComplete && <LoadingScreen onComplete={() => setIntroComplete(true)} />}

        <Navbar />

        <main className="pb-[calc(5rem+env(safe-area-inset-bottom))] sm:pb-24">
          {activeView === 'home' && <HomePage />}
          {activeView === 'dashboard' && <PlayerDashboard />}
          {activeView === 'quest' && (
            <QuestWorkspace
              quotaExceeded={quotaExceeded}
              onOpenScanner={(mode = 'photo') => {
                setScannerMode(mode);
                setScannerOpen(true);
              }}
            />
          )}
          {activeView === 'passport' && <ExplorerPassport />}
          {activeView === 'leaderboard' && <LeaderboardView />}
          {activeView === 'admin' && <AdminDashboard />}
        </main>

        <AuthModal />
        <LandmarkScannerModal
          open={scannerOpen}
          initialMode={scannerMode}
          onClose={() => setScannerOpen(false)}
        />
        <TreasureUnlockModal />
        <QuestBotWidget />
        <OfflineIndicator />
      </div>
    </AppErrorBoundary>
  );
}
