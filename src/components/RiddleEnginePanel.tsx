import React, { useMemo, useState } from 'react';
import { Camera, CheckCircle2, Download, HelpCircle, KeyRound, Languages, QrCode, Send, Sparkles, Wand2 } from 'lucide-react';
import { DARJEELING_LOCATIONS } from '../data/darjeelingLocations';
import { logSubmissionToFirestore } from '../lib/firebase';
import { useQuestStore } from '../store/questStore';
import { DifficultyLevel, LanguageCode } from '../types/quest';
import { normalizeDifficulty } from '../utils/questLogic';
import { playClickChime, playTreasureFanfare } from '../utils/soundEffects';

interface RiddleEnginePanelProps {
  onOpenPhotoScanner?: () => void;
  onOpenQrScanner?: () => void;
}

export const RiddleEnginePanel: React.FC<RiddleEnginePanelProps> = ({
  onOpenPhotoScanner,
  onOpenQrScanner,
}) => {
  const {
    player,
    preferredDifficulty,
    preferredLanguage,
    locations,
    selectedLocationId,
    activeRiddle,
    solvedRiddleIds,
    stamps,
    playerCoords,
    soundMuted,
    offlineCluesSaved,
    setActiveRiddle,
    markRiddleSolved,
    revealHint,
    updateAdventureSettings,
    completeDailyChallenge,
    saveOfflineClues,
    refreshSuspiciousLogs,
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
    () =>
      locations.find((l) => l.id === selectedLocationId) ||
      locations[0] ||
      DARJEELING_LOCATIONS[0],
    [locations, selectedLocationId]
  );

  const isUnlocked = stamps.some((s) => s.locationId === selectedLocation.id);
  const isRiddleSolved = solvedRiddleIds.includes(selectedLocation.id);
  const isRevealed = isUnlocked || isRiddleSolved;
  const currentDifficulty: DifficultyLevel = normalizeDifficulty(
    player?.difficulty || preferredDifficulty || 'Hard'
  );
  const currentLanguage: LanguageCode = player?.language || preferredLanguage || 'en';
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
        message: 'Fresh Gemini riddle synthesized. Decode the mystery below!',
      });
    } catch {
      setStatusFeedback({
        type: 'error',
        message: 'Network error reaching the riddle engine. Curated clues remain active.',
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
        revealHint(selectedLocation.defaultHints[nextIndex] || 'Look closely at elevation and railway clues.');
        setStatusFeedback({
          type: 'info',
          message: 'Revealed curated trail hint.',
        });
      }
    } catch {
      revealHint(selectedLocation.defaultHints[nextIndex] || 'Look closely at elevation and railway clues.');
      setStatusFeedback({
        type: 'info',
        message: 'Revealed curated trail hint offline.',
      });
    } finally {
      setLoadingHint(false);
    }
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!answerInput.trim()) {
      setStatusFeedback({ type: 'error', message: 'Enter your mystery guess before submitting.' });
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
          playerCoords,
          username: player?.username || 'Explorer',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusFeedback({ type: 'error', message: data.error || 'Verification failed.' });
        return;
      }

      if (!data.correct) {
        void logSubmissionToFirestore({
          locationId: selectedLocation.id,
          method: 'riddle',
          status: data.suspicious ? 'flagged' : 'rejected',
          distanceMeters: data.distanceMeters,
        }).catch(() => {});
        setStatusFeedback({ type: 'error', message: data.feedback });
        void refreshSuspiciousLogs();
        return;
      }

      void logSubmissionToFirestore({
        locationId: selectedLocation.id,
        method: 'riddle',
        status: data.suspicious ? 'flagged' : 'verified',
        distanceMeters: data.distanceMeters,
      }).catch(() => {});
      markRiddleSolved(selectedLocation.id);
      completeDailyChallenge('riddle');
      playTreasureFanfare(soundMuted);
      setAnswerInput('');
      setStatusFeedback({
        type: 'success',
        message:
          data.feedback ||
          `Destination unlocked: ${selectedLocation.name}! Follow the live GPS map within 100 metres and verify a photo to claim credits.`,
      });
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
          playerCoords,
          username: player?.username || 'Explorer',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.verified) {
        void logSubmissionToFirestore({
          locationId: selectedLocation.id,
          method: 'qr',
          status: 'verified',
          distanceMeters: data.distanceMeters,
        }).catch(() => {});
        markRiddleSolved(selectedLocation.id);
        playClickChime(soundMuted);
        setQrInput('');
        setStatusFeedback({
          type: 'info',
          message:
            'Checkpoint QR & 100m GPS confirmed! Now submit a photo via Verify Location to earn your credits.',
        });
      } else {
        void logSubmissionToFirestore({
          locationId: selectedLocation.id,
          method: 'qr',
          status: 'rejected',
          distanceMeters: data.distanceMeters,
        }).catch(() => {});
        setStatusFeedback({
          type: 'error',
          message: data.error || 'QR token or 100m GPS check did not match this checkpoint.',
        });
      }
    } catch {
      setStatusFeedback({
        type: 'error',
        message: 'Unable to reach verification server. Please check your connection.',
      });
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="rounded-xl border border-[#102E2A]/20 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 sm:p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#FFB800]">
            Mystery #{selectedLocation.order} · {selectedLocation.difficulty} · {selectedLocation.elevationMeters} m
          </p>
          <h3 className="text-base sm:text-lg font-bold text-[#030712] dark:text-[#F5F1E8]">
            {isUnlocked
              ? `${selectedLocation.name} (Verified)`
              : isRiddleSolved
                ? `${selectedLocation.name} (Map Unlocked)`
                : `Hidden Mystery #${selectedLocation.order}`}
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

      {/* Difficulty Tabs: Easy | Hard | Extreme */}
      <div className="flex items-center gap-1 p-1 rounded-lg bg-[#102E2A]/10 dark:bg-white/5 w-full sm:w-fit">
        {(['Easy', 'Hard', 'Extreme'] as DifficultyLevel[]).map((diff) => (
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
            className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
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
      <blockquote className="p-3.5 sm:p-4 rounded-xl bg-[#F5F1E8] dark:bg-[#102E2A]/50 border border-[#102E2A]/15 dark:border-[#FFB800]/25 font-serif italic text-sm sm:text-lg leading-relaxed text-[#030712] dark:text-[#F5F1E8]">
        “{activeRiddle?.prompt || selectedLocation.defaultRiddles[currentDifficulty]}”
      </blockquote>

      {/* Progressive Hints */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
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

      {/* Answer Submission & 100m Photo Verify CTA */}
      {!isUnlocked ? (
        <div className="space-y-3">
          {!isRiddleSolved ? (
            <form onSubmit={handleSubmitAnswer} className="flex flex-col sm:flex-row gap-2">
              <label htmlFor="riddle-answer-input" className="sr-only">
                Guess the Darjeeling destination
              </label>
              <input
                id="riddle-answer-input"
                type="text"
                value={answerInput}
                onChange={(e) => setAnswerInput(e.target.value)}
                placeholder="Name the hidden Darjeeling place..."
                className="flex-1 px-3.5 py-2.5 rounded-lg border border-[#102E2A]/25 dark:border-white/15 bg-white dark:bg-[#030712] text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
              />
              <button
                type="submit"
                disabled={verifying}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#102E2A] text-[#F5F1E8] dark:bg-white/15 font-semibold text-sm hover:opacity-90 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                <Send className="w-4 h-4 text-[#FFB800]" />
                {verifying ? 'Checking...' : 'Decode Mystery'}
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-[#10B981]/12 border border-[#10B981]/30 text-xs text-[#10B981] font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Destination revealed: <strong>{selectedLocation.name}</strong>! Reach within 100m on the map and verify a photo to claim +{selectedLocation.baseXp} Base Credits.
                </span>
              </div>

              {onOpenPhotoScanner && (
                <button
                  type="button"
                  onClick={onOpenPhotoScanner}
                  className="w-full py-3 px-5 rounded-xl bg-[#FFB800] text-[#030712] font-bold text-sm hover:bg-[#e5a600] transition-colors inline-flex items-center justify-center gap-2 shadow-sm"
                >
                  <Camera className="w-4 h-4" />
                  Verify Location Photo (Within 100m)
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="p-3.5 rounded-lg bg-[#10B981]/15 border border-[#10B981]/30 flex items-start gap-2.5 text-sm">
          <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-[#10B981]">Mystery Verified &amp; Completed</p>
            <p className="text-xs text-[#030712]/80 dark:text-[#F5F1E8]/80 mt-1">
              {selectedLocation.historySummary}
            </p>
          </div>
        </div>
      )}

      {/* Optional On-Site QR Code Entry (Only after destination unlocked) */}
      {!isUnlocked && isRevealed && (
        <form
          onSubmit={handleVerifyQr}
          className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-2 border-t border-[#102E2A]/10 dark:border-white/10"
        >
          <div className="flex items-center gap-2 w-full sm:w-auto sm:flex-1 min-w-0">
            <KeyRound className="w-4 h-4 text-[#FFB800] shrink-0" />
            <label htmlFor="qr-token-input" className="sr-only">
              QR Checkpoint Token
            </label>
            <input
              id="qr-token-input"
              type="text"
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              placeholder="Optional on-site QR token"
              className="flex-1 min-w-0 px-3 py-2 sm:py-1.5 rounded-lg border border-[#102E2A]/20 dark:border-white/10 bg-transparent text-xs font-mono-tabular focus:outline-none focus:ring-1 focus:ring-[#FFB800]"
            />
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {onOpenQrScanner && (
              <button
                type="button"
                onClick={onOpenQrScanner}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 px-2.5 py-2 sm:py-1.5 rounded-lg text-xs font-medium border border-[#102E2A]/20 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/10 whitespace-nowrap shrink-0"
              >
                <QrCode className="w-3.5 h-3.5 text-[#10B981]" />
                Scan QR
              </button>
            )}
            <button
              type="submit"
              disabled={verifying}
              className="flex-1 sm:flex-initial px-3 py-2 sm:py-1.5 rounded-lg text-xs font-medium border border-[#FFB800]/50 text-[#102E2A] dark:text-[#FFB800] hover:bg-[#FFB800]/10 transition-colors whitespace-nowrap shrink-0"
            >
              Verify QR
            </button>
          </div>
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
