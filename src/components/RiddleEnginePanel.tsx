import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  HelpCircle,
  KeyRound,
  Languages,
  Send,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { syncStampAndLeaderboardToFirestore, syncUserProfileToFirestore } from '../lib/firebase';
import { useQuestStore } from '../store/questStore';
import { DifficultyLevel, LanguageCode } from '../types/quest';
import { calculateLevelFromXp } from '../utils/questLogic';
import { playClickChime, playTreasureFanfare } from '../utils/soundEffects';

export const RiddleEnginePanel: React.FC = () => {
  const {
    player,
    locations,
    selectedLocationId,
    activeRiddle,
    stamps,
    playerCoords,
    demoGpsOverride,
    soundMuted,
    offlineCluesSaved,
    setActiveRiddle,
    revealHint,
    updateAdventureSettings,
    unlockCheckpoint,
    completeDailyChallenge,
    saveOfflineClues,
  } = useQuestStore();

  const [answerInput, setAnswerInput] = useState('');
  const [qrInput, setQrInput] = useState('');
  const [loadingAi, setLoadingAi] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [loadingHint, setLoadingHint] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
    canRetryAiRiddle?: boolean;
  } | null>(null);

  const selectedLocation = useMemo(
    () => locations.find((l) => l.id === selectedLocationId) || locations[0],
    [locations, selectedLocationId]
  );

  const isUnlocked = stamps.some((s) => s.locationId === selectedLocation.id);
  const currentDifficulty: DifficultyLevel = player?.difficulty || 'Explorer';
  const currentLanguage: LanguageCode = player?.language || 'en';
  const effectiveCoords = demoGpsOverride || playerCoords;
  const hintsUsed = activeRiddle?.hintsRevealed.length || 0;

  const handleGenerateAiRiddle = async () => {
    setLoadingAi(true);
    setStatusFeedback(null);
    playClickChime(soundMuted);
    try {
      const res = await fetch('/api/riddles/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId: selectedLocation.id,
          difficulty: currentDifficulty,
          language: currentLanguage,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusFeedback({
          type: 'error',
          message: data.error || 'Could not generate a fresh AI riddle right now.',
          canRetryAiRiddle: Boolean(data.retryable ?? res.status >= 500),
        });
        return;
      }
      setActiveRiddle({
        locationId: selectedLocation.id,
        difficulty: currentDifficulty,
        language: currentLanguage,
        prompt: data.prompt,
        hintsRevealed: [],
        isAiGenerated: true,
        riddleId: data.riddleId || `ai-${Date.now()}`,
      });
      setStatusFeedback({
        type: 'info',
        message: 'Fresh Gemini riddle synthesized. Decode the landmark below!',
      });
    } catch {
      setStatusFeedback({
        type: 'error',
        message: 'Network error reaching the riddle engine. Curated offline clues remain available.',
        canRetryAiRiddle: true,
      });
    } finally {
      setLoadingAi(false);
    }
  };

  const handleRevealNextHint = async () => {
    const nextIndex = hintsUsed;
    if (nextIndex >= 3) return;
    setLoadingHint(true);
    playClickChime(soundMuted);
    try {
      const res = await fetch('/api/riddles/hint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId: selectedLocation.id,
          hintLevel: nextIndex + 1,
          language: currentLanguage,
          currentRiddle: activeRiddle?.prompt || selectedLocation.defaultRiddles[currentDifficulty],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.hint) {
        revealHint(data.hint);
      } else {
        revealHint(selectedLocation.defaultHints[nextIndex] || selectedLocation.subtitle);
        setStatusFeedback({
          type: 'info',
          message: 'Revealed curated trail hint while Gemini AI cools down.',
        });
      }
    } catch {
      revealHint(selectedLocation.defaultHints[nextIndex] || selectedLocation.subtitle);
      setStatusFeedback({
        type: 'info',
        message: 'Revealed curated trail hint offline.',
      });
    } finally {
      setLoadingHint(false);
    }
  };

  const persistUnlockToCloud = async (xpAwarded: number, stampCode: string) => {
    const state = useQuestStore.getState();
    if (state.player && !state.player.isDemo) {
      const nextXp = state.player.xp;
      const updated = { ...state.player, level: calculateLevelFromXp(nextXp) };
      await syncUserProfileToFirestore(updated).catch(() => {});
      const latestStamp = state.stamps[state.stamps.length - 1];
      if (latestStamp) {
        await syncStampAndLeaderboardToFirestore(updated, latestStamp, state.stamps.length).catch(() => {});
      }
      void stampCode;
      void xpAwarded;
    }
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!answerInput.trim()) {
      setStatusFeedback({ type: 'error', message: 'Enter your landmark guess before submitting.' });
      return;
    }
    setVerifying(true);
    setStatusFeedback(null);

    try {
      const res = await fetch('/api/riddles/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId: selectedLocation.id,
          answer: answerInput.trim(),
          difficulty: currentDifficulty,
          hintsUsed,
          streakDays: player?.streakDays || 1,
          playerCoords: effectiveCoords,
          demoMode: Boolean(player?.isDemo || demoGpsOverride),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusFeedback({ type: 'error', message: data.error || 'Verification failed.' });
        return;
      }

      if (!data.correct) {
        setStatusFeedback({ type: 'error', message: data.feedback });
        return;
      }

      if (!data.gpsVerified) {
        setStatusFeedback({ type: 'info', message: data.feedback });
        return;
      }

      unlockCheckpoint({
        location: selectedLocation,
        xpAwarded: data.xpAwarded,
        stampCode: data.stampCode,
        historyExplanation: data.historyExplanation,
        method: 'riddle+gps',
      });
      completeDailyChallenge('riddle');
      playTreasureFanfare(soundMuted);
      setAnswerInput('');
      setStatusFeedback({
        type: 'success',
        message: `${data.feedback} Earned +${data.xpAwarded} XP!`,
      });
      await persistUnlockToCloud(data.xpAwarded, data.stampCode);
    } catch {
      setStatusFeedback({
        type: 'error',
        message: 'Unable to reach verification server. Please check your connection.',
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleVerifyQr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrInput.trim()) return;
    setVerifying(true);
    try {
      const res = await fetch('/api/checkpoints/verify-gps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId: selectedLocation.id,
          qrToken: qrInput.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.verified) {
        unlockCheckpoint({
          location: selectedLocation,
          xpAwarded: selectedLocation.baseXp,
          stampCode: data.stampCode,
          historyExplanation: data.historyExplanation,
          method: 'qr',
        });
        playTreasureFanfare(soundMuted);
        setQrInput('');
        setStatusFeedback({
          type: 'success',
          message: `QR Checkpoint verified for ${selectedLocation.name}!`,
        });
      } else {
        setStatusFeedback({
          type: 'error',
          message: 'QR token did not match this checkpoint.',
        });
      }
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="rounded-xl border border-[#102E2A]/20 dark:border-white/10 bg-white dark:bg-[#0B1416] p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#FFB800]">
            Checkpoint #{selectedLocation.order} · {selectedLocation.elevationMeters} m
          </p>
          <h3 className="text-lg font-bold text-[#030712] dark:text-[#F5F1E8]">
            {isUnlocked ? `${selectedLocation.name} (Unlocked)` : 'Active AI Riddle Challenge'}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="riddle-lang-select">
            Riddle Language
          </label>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#102E2A]/20 dark:border-white/15 text-xs">
            <Languages className="w-3.5 h-3.5 text-[#8B5CF6]" />
            <select
              id="riddle-lang-select"
              value={currentLanguage}
              onChange={(e) =>
                updateAdventureSettings(
                  player?.adventureMode || 'Expedition Challenge',
                  currentDifficulty,
                  e.target.value as LanguageCode
                )
              }
              className="bg-transparent focus:outline-none text-xs font-medium"
            >
              <option value="en" className="bg-[#0B1416] text-[#F5F1E8]">English</option>
              <option value="bn" className="bg-[#0B1416] text-[#F5F1E8]">বাংলা (Bengali)</option>
              <option value="hi" className="bg-[#0B1416] text-[#F5F1E8]">हिन्दी (Hindi)</option>
              <option value="ne" className="bg-[#0B1416] text-[#F5F1E8]">नेपाली (Nepali)</option>
            </select>
          </div>

          <button
            type="button"
            onClick={handleGenerateAiRiddle}
            disabled={loadingAi}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#FFB800] text-[#030712] hover:bg-[#e5a600] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <Wand2 className="w-3.5 h-3.5" />
            {loadingAi ? 'Generating...' : 'New AI Riddle'}
          </button>
        </div>
      </div>

      {/* Difficulty Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-lg bg-[#102E2A]/10 dark:bg-white/5 w-fit">
        {(['Beginner', 'Explorer', 'Legendary'] as DifficultyLevel[]).map((diff) => (
          <button
            key={diff}
            type="button"
            onClick={() =>
              updateAdventureSettings(
                player?.adventureMode || 'Expedition Challenge',
                diff,
                currentLanguage
              )
            }
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              currentDifficulty === diff
                ? 'bg-[#102E2A] text-[#F5F1E8] dark:bg-[#FFB800] dark:text-[#030712]'
                : 'text-[#030712]/70 dark:text-[#F5F1E8]/70 hover:text-[#030712] dark:hover:text-[#F5F1E8]'
            }`}
          >
            {diff}
          </button>
        ))}
      </div>

      {/* Riddle Display */}
      <blockquote className="p-4 rounded-xl bg-[#F5F1E8] dark:bg-[#102E2A]/50 border border-[#102E2A]/15 dark:border-[#FFB800]/25 font-serif italic text-base sm:text-lg leading-relaxed text-[#030712] dark:text-[#F5F1E8]">
        “{activeRiddle?.prompt || selectedLocation.defaultRiddles[currentDifficulty]}”
      </blockquote>

      {/* Progressive Hints */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={handleRevealNextHint}
            disabled={hintsUsed >= 3 || loadingHint}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8B5CF6] hover:underline disabled:opacity-50"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            {loadingHint
              ? 'Loading hint...'
              : hintsUsed >= 3
                ? 'All 3 hints revealed'
                : `Reveal Hint (${hintsUsed}/3)`}
          </button>

          <button
            type="button"
            onClick={saveOfflineClues}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#10B981] hover:underline"
          >
            <Download className="w-3.5 h-3.5" />
            {offlineCluesSaved ? 'Clues Cached Offline' : 'Save Clues Offline'}
          </button>
        </div>

        {activeRiddle && activeRiddle.hintsRevealed.length > 0 && (
          <ul className="space-y-1.5 text-xs text-[#030712]/80 dark:text-[#F5F1E8]/80">
            {activeRiddle.hintsRevealed.map((hint, idx) => (
              <li
                key={idx}
                className="px-3 py-2 rounded-lg bg-[#8B5CF6]/10 border border-[#8B5CF6]/20"
              >
                Hint {idx + 1}: {hint}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Answer Submission Form */}
      {!isUnlocked ? (
        <form onSubmit={handleSubmitAnswer} className="flex flex-col sm:flex-row gap-2">
          <label htmlFor="riddle-answer-input" className="sr-only">
            Enter Darjeeling landmark answer
          </label>
          <input
            id="riddle-answer-input"
            type="text"
            value={answerInput}
            onChange={(e) => setAnswerInput(e.target.value)}
            placeholder="Name the Darjeeling landmark (e.g. Batasia Loop)"
            className="flex-1 px-3.5 py-2.5 rounded-lg border border-[#102E2A]/25 dark:border-white/15 bg-white dark:bg-[#030712] text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
          />
          <button
            type="submit"
            disabled={verifying}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#10B981] text-[#030712] font-semibold text-sm hover:bg-[#0ea572] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            {verifying ? 'Verifying...' : 'Decode & Unlock'}
          </button>
        </form>
      ) : (
        <div className="p-3.5 rounded-lg bg-[#10B981]/15 border border-[#10B981]/30 flex items-start gap-2.5 text-sm">
          <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-[#10B981]">Checkpoint Stamp Collected</p>
            <p className="text-xs text-[#030712]/80 dark:text-[#F5F1E8]/80 mt-1">
              {selectedLocation.historySummary}
            </p>
          </div>
        </div>
      )}

      {/* Optional QR Code Checkpoint Entry */}
      {!isUnlocked && (
        <form onSubmit={handleVerifyQr} className="flex items-center gap-2 pt-2 border-t border-[#102E2A]/10 dark:border-white/10">
          <KeyRound className="w-4 h-4 text-[#FFB800] shrink-0" />
          <label htmlFor="qr-token-input" className="sr-only">
            QR Checkpoint Token
          </label>
          <input
            id="qr-token-input"
            type="text"
            value={qrInput}
            onChange={(e) => setQrInput(e.target.value)}
            placeholder={`Or enter on-site QR code (Demo: ${selectedLocation.qrSecretToken})`}
            className="flex-1 px-3 py-1.5 rounded-lg border border-[#102E2A]/20 dark:border-white/10 bg-transparent text-xs font-mono-tabular focus:outline-none focus:ring-1 focus:ring-[#FFB800]"
          />
          <button
            type="submit"
            disabled={verifying}
            className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[#FFB800]/50 text-[#102E2A] dark:text-[#FFB800] hover:bg-[#FFB800]/10 transition-colors whitespace-nowrap shrink-0"
          >
            Verify QR
          </button>
        </form>
      )}

      {statusFeedback && (
        <div
          role="status"
          className={`p-3 rounded-lg text-xs font-medium flex items-center justify-between gap-2 ${
            statusFeedback.type === 'success'
              ? 'bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30'
              : statusFeedback.type === 'error'
                ? 'bg-red-500/15 text-red-500 border border-red-500/30'
                : 'bg-[#FFB800]/15 text-[#b47b00] dark:text-[#FFB800] border border-[#FFB800]/30'
          }`}
        >
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{statusFeedback.message}</span>
          </div>
          {statusFeedback.canRetryAiRiddle && (
            <button
              type="button"
              onClick={handleGenerateAiRiddle}
              disabled={loadingAi}
              className="px-2.5 py-1 rounded-md bg-red-500 text-white text-[11px] font-semibold hover:bg-red-600 disabled:opacity-50 shrink-0"
            >
              {loadingAi ? 'Retrying...' : 'Retry'}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
