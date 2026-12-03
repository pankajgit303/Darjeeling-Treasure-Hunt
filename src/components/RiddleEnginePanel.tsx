import React, { useEffect, useMemo, useState } from 'react';
import { Camera, CheckCircle2, Download, HelpCircle, KeyRound, Languages, Lock, QrCode, Send, Sparkles, Wand2 } from 'lucide-react';
import { DARJEELING_LOCATIONS } from '../data/darjeelingLocations';
import { getLocalizedHint, getLocalizedHistorySummary, getLocalizedRiddle } from '../i18n/locationTranslations';
import { LANGUAGE_DISPLAY_NAMES, SUPPORTED_LANGUAGES } from '../i18n/translations';
import { useTranslation } from '../i18n/useTranslation';
import { logSubmissionToFirestore } from '../lib/firebase';
import { useQuestStore } from '../store/questStore';
import { DifficultyLevel, LanguageCode } from '../types/quest';
import {
  CLUE_COST_CREDITS,
  CLUE_NUMBERS,
  ClueNumber,
  getClueText,
} from '../utils/clueCredits';
import { normalizeDifficulty } from '../utils/questLogic';
import { playClickChime, playTreasureFanfare } from '../utils/soundEffects';
import { GroundedRiddleModal } from './JudgeFeatureModals';

interface RiddleEnginePanelProps {
  onOpenPhotoScanner?: () => void;
  onOpenQrScanner?: () => void;
}

export const RiddleEnginePanel: React.FC<RiddleEnginePanelProps> = ({
  onOpenPhotoScanner,
  onOpenQrScanner,
}) => {
  const { t, tDiff } = useTranslation();
  const {
    player,
    preferredDifficulty,
    preferredLanguage,
    locations,
    selectedLocationId,
    activeRiddle,
    solvedRiddleIds,
    unlockedClues,
    stamps,
    playerCoords,
    soundMuted,
    offlineCluesSaved,
    setActiveRiddle,
    markRiddleSolved,
    revealHint,
    purchaseClueWithCredits,
    updateAdventureSettings,
    unlockCheckpoint,
    saveOfflineClues,
    refreshSuspiciousLogs,
    selectLocation,
  } = useQuestStore();

  const [answerInput, setAnswerInput] = useState('');
  const [qrInput, setQrInput] = useState('');
  const [loadingAi, setLoadingAi] = useState(false);
  const [groundedModalOpen, setGroundedModalOpen] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [loadingHint, setLoadingHint] = useState(false);
  const [confirmingClue, setConfirmingClue] = useState<ClueNumber | null>(null);
  const [purchasingClue, setPurchasingClue] = useState(false);
  const [clueError, setClueError] = useState<string | null>(null);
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

  useEffect(() => {
    setConfirmingClue(null);
    setClueError(null);
  }, [selectedLocation.id]);

  const unlockedForLocation = unlockedClues[selectedLocation.id] || [];

  const isUnlocked = stamps.some((s) => s.locationId === selectedLocation.id);
  const isRiddleSolved = solvedRiddleIds.includes(selectedLocation.id);
  const isRevealed = isUnlocked || isRiddleSolved;
  const currentDifficulty: DifficultyLevel = normalizeDifficulty(
    player?.difficulty || preferredDifficulty || 'Hard'
  );
  const currentLanguage: LanguageCode = player?.language || preferredLanguage || 'en';
  const hintsUsed = activeRiddle?.hintsRevealed.length || 0;
  const displayedRiddlePrompt =
    activeRiddle &&
    activeRiddle.locationId === selectedLocation.id &&
    activeRiddle.language === currentLanguage
      ? activeRiddle.prompt
      : getLocalizedRiddle(selectedLocation, currentDifficulty, currentLanguage);

  const handleConfirmCluePurchase = async (clueNumber: ClueNumber) => {
    if (purchasingClue) return;
    setPurchasingClue(true);
    setClueError(null);
    playClickChime(soundMuted);
    try {
      const res = await purchaseClueWithCredits(selectedLocation.id, clueNumber);
      if (res.ok) {
        setConfirmingClue(null);
      } else {
        setClueError(res.error || 'Could not unlock this clue.');
      }
    } finally {
      setPurchasingClue(false);
    }
  };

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
        message: t('riddle.aiReadyNotice'),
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
          currentRiddle: displayedRiddlePrompt,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.hint) {
        revealHint(data.hint);
      } else {
        revealHint(getLocalizedHint(selectedLocation, nextIndex, currentLanguage));
        setStatusFeedback({
          type: 'info',
          message: 'Revealed curated trail hint.',
        });
      }
    } catch {
      revealHint(getLocalizedHint(selectedLocation, nextIndex, currentLanguage));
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
      setStatusFeedback({ type: 'error', message: t('riddle.enterGuessError') });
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
          language: currentLanguage,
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
      playTreasureFanfare(soundMuted);
      setAnswerInput('');
      setStatusFeedback({
        type: 'success',
        message:
          data.feedback ||
          `Destination unlocked: ${selectedLocation.name}! Reach within 100 metres and complete QR or photo verification to claim credits.`,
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
    if (isUnlocked) {
      setStatusFeedback({
        type: 'error',
        message: t('riddle.duplicateBlocked'),
      });
      return;
    }
    setVerifying(true);
    setStatusFeedback(null);
    try {
      const res = await fetch('/api/checkpoints/verify-gps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId: selectedLocation.id,
          qrToken: qrInput.trim(),
          playerCoords,
          difficulty: currentDifficulty,
          adventureMode: player?.adventureMode,
          hintsUsed,
          streakDays: player?.streakDays || 1,
          username: player?.username || 'Explorer',
          uid: player?.uid || '',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.verified && data.checkpointUnlocked && Number(data.xpAwarded) > 0) {
        void logSubmissionToFirestore({
          locationId: selectedLocation.id,
          method: 'qr',
          status: 'verified',
          distanceMeters: data.distanceMeters,
        }).catch(() => {});
        markRiddleSolved(selectedLocation.id);
        unlockCheckpoint({
          location: selectedLocation,
          xpAwarded: data.xpAwarded,
          stampCode: data.stampCode || selectedLocation.stampCode,
          historyExplanation: data.historyExplanation || selectedLocation.historySummary,
          method: 'qr',
        });
        playTreasureFanfare(soundMuted);
        setQrInput('');
        setStatusFeedback({
          type: 'success',
          message: t('riddle.qrVerifiedFeedback', {
            xp: data.xpAwarded,
            name: selectedLocation.name,
          }),
        });
      } else if (res.status === 409 || data.duplicateReward) {
        setStatusFeedback({
          type: 'error',
          message:
            data.error ||
            'Duplicate reward prevented: you have already verified and claimed credits for this mystery.',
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
            {t('home.mysteryCardTitle', { order: selectedLocation.order })} · {tDiff(selectedLocation.difficulty)} · {selectedLocation.elevationMeters} m
          </p>
          <h3 className="text-base sm:text-lg font-bold text-[#030712] dark:text-[#F5F1E8]">
            {isUnlocked
              ? t('riddle.verifiedTitle', { name: selectedLocation.name })
              : isRiddleSolved
                ? t('riddle.mapUnlockedTitle', { name: selectedLocation.name })
                : t('riddle.hiddenTitle', { order: selectedLocation.order })}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="riddle-lang-select">
            {t('settings.languageLabel')}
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
              {SUPPORTED_LANGUAGES.map((code) => (
                <option key={code} value={code} className="bg-[#0B1416] text-[#F5F1E8]">
                  {LANGUAGE_DISPLAY_NAMES[code]}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setGroundedModalOpen(true)}
            disabled={loadingAi}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#FFB800] text-[#030712] hover:bg-[#e5a600] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <Wand2 className="w-3.5 h-3.5" />
            {loadingAi ? t('riddle.generating') : t('riddle.newAiRiddle')}
          </button>
        </div>
      </div>

      {/* Three-Clue Credit System */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#102E2A]/10 dark:bg-white/5 w-full sm:w-fit">
          {CLUE_NUMBERS.map((clueNum) => {
            const clueUnlocked = unlockedForLocation.includes(clueNum);
            const isConfirming = confirmingClue === clueNum;
            return (
              <button
                key={clueNum}
                type="button"
                disabled={purchasingClue}
                onClick={() => {
                  setClueError(null);
                  if (clueUnlocked) {
                    setConfirmingClue(null);
                    return;
                  }
                  setConfirmingClue((prev) => (prev === clueNum ? null : clueNum));
                }}
                className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1.5 ${
                  clueUnlocked
                    ? 'bg-[#10B981]/20 text-[#10B981]'
                    : isConfirming
                      ? 'bg-[#102E2A] text-[#F5F1E8] dark:bg-[#FFB800] dark:text-[#030712]'
                      : 'text-[#030712]/70 dark:text-[#F5F1E8]/70 hover:text-[#030712] dark:hover:text-[#F5F1E8]'
                }`}
              >
                {clueUnlocked ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('riddle.clueUnlocked', { num: clueNum })}</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3 h-3 shrink-0 opacity-75" />
                    <span>{t('riddle.clueCost', { num: clueNum, cost: CLUE_COST_CREDITS })}</span>
                  </>
                )}
              </button>
            );
          })}
        </div>

        {confirmingClue !== null && !unlockedForLocation.includes(confirmingClue) && (
          <div
            role="region"
            aria-label={t('riddle.confirmPaymentTitle', {
              cost: CLUE_COST_CREDITS,
              num: confirmingClue,
              balance: player?.xp ?? 0,
            })}
            className="p-3 rounded-lg border border-[#FFB800]/35 bg-[#FFB800]/10 text-xs space-y-2"
          >
            <p className="font-medium text-[#030712] dark:text-[#F5F1E8]">
              {t('riddle.confirmPaymentTitle', {
                cost: CLUE_COST_CREDITS,
                num: confirmingClue,
                balance: player?.xp ?? 0,
              })}
            </p>
            {(player?.xp ?? 0) < CLUE_COST_CREDITS && (
              <p className="text-red-500 font-medium">
                {t('riddle.insufficientCredits', { cost: CLUE_COST_CREDITS })}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={purchasingClue || (player?.xp ?? 0) < CLUE_COST_CREDITS}
                onClick={() => void handleConfirmCluePurchase(confirmingClue)}
                className="px-3 py-1.5 rounded-md bg-[#FFB800] text-[#030712] font-semibold hover:bg-[#e5a600] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {purchasingClue
                  ? t('riddle.unlocking')
                  : t('riddle.confirmBtn', { cost: CLUE_COST_CREDITS })}
              </button>
              <button
                type="button"
                disabled={purchasingClue}
                onClick={() => {
                  setConfirmingClue(null);
                  setClueError(null);
                }}
                className="px-3 py-1.5 rounded-md border border-[#102E2A]/20 dark:border-white/15 font-medium hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        )}

        {clueError && (
          <p role="alert" className="text-xs font-medium text-red-500">
            {clueError}
          </p>
        )}

        {unlockedForLocation.length > 0 && (
          <ul className="space-y-1.5 text-xs text-[#030712]/80 dark:text-[#F5F1E8]/80">
            {CLUE_NUMBERS.filter((num) => unlockedForLocation.includes(num)).map((num) => (
              <li
                key={num}
                className="px-3 py-2 rounded-lg bg-[#10B981]/10 border border-[#10B981]/25"
              >
                <span className="font-semibold text-[#10B981]">
                  {t('riddle.cluePrefix', { num })}
                </span>{' '}
                {getClueText(selectedLocation, num, currentLanguage)}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Riddle Display */}
      <blockquote className="p-3.5 sm:p-4 rounded-xl bg-[#F5F1E8] dark:bg-[#102E2A]/50 border border-[#102E2A]/15 dark:border-[#FFB800]/25 font-serif italic text-sm sm:text-lg leading-relaxed text-[#030712] dark:text-[#F5F1E8]">
        “{displayedRiddlePrompt}”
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
              ? t('riddle.loadingHint')
              : hintsUsed >= 3
                ? t('riddle.allHintsRevealed')
                : t('riddle.revealHint', { used: hintsUsed })}
          </button>

          <button
            type="button"
            onClick={saveOfflineClues}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#10B981] hover:underline"
          >
            <Download className="w-3.5 h-3.5" />
            {offlineCluesSaved ? t('riddle.cluesCached') : t('riddle.saveOffline')}
          </button>
        </div>

        {activeRiddle && activeRiddle.hintsRevealed.length > 0 && (
          <ul className="space-y-1.5 text-xs text-[#030712]/80 dark:text-[#F5F1E8]/80">
            {activeRiddle.hintsRevealed.map((hint, idx) => (
              <li
                key={idx}
                className="px-3 py-2 rounded-lg bg-[#8B5CF6]/10 border border-[#8B5CF6]/20"
              >
                {t('riddle.hintPrefix', { num: idx + 1 })}{' '}
                {activeRiddle.language === currentLanguage
                  ? hint
                  : getLocalizedHint(selectedLocation, idx, currentLanguage)}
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
                {t('riddle.answerPlaceholder')}
              </label>
              <input
                id="riddle-answer-input"
                type="text"
                value={answerInput}
                onChange={(e) => setAnswerInput(e.target.value)}
                placeholder={t('riddle.answerPlaceholder')}
                className="flex-1 px-3.5 py-2.5 rounded-lg border border-[#102E2A]/25 dark:border-white/15 bg-white dark:bg-[#030712] text-sm focus:outline-none focus:ring-2 focus:ring-[#FFB800]"
              />
              <button
                type="submit"
                disabled={verifying}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#102E2A] text-[#F5F1E8] dark:bg-white/15 font-semibold text-sm hover:opacity-90 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                <Send className="w-4 h-4 text-[#FFB800]" />
                {verifying ? t('riddle.checking') : t('riddle.decodeBtn')}
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-[#10B981]/12 border border-[#10B981]/30 text-xs text-[#10B981] font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {t('riddle.revealedBanner', {
                    name: selectedLocation.name,
                    xp: selectedLocation.baseXp,
                  })}
                </span>
              </div>

              {onOpenPhotoScanner && (
                <button
                  type="button"
                  onClick={onOpenPhotoScanner}
                  className="w-full py-3 px-5 rounded-xl bg-[#FFB800] text-[#030712] font-bold text-sm hover:bg-[#e5a600] transition-colors inline-flex items-center justify-center gap-2 shadow-sm"
                >
                  <Camera className="w-4 h-4" />
                  {t('riddle.verifyPhotoBtn')}
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="p-3.5 rounded-lg bg-[#10B981]/15 border border-[#10B981]/30 flex items-start gap-2.5 text-sm">
          <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-[#10B981]">{t('riddle.completedTitle')}</p>
            <p className="text-xs text-[#030712]/80 dark:text-[#F5F1E8]/80 mt-1">
              {getLocalizedHistorySummary(selectedLocation, currentLanguage)}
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
              {t('riddle.qrPlaceholder')}
            </label>
            <input
              id="qr-token-input"
              type="text"
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              placeholder={t('riddle.qrPlaceholder')}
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
                {t('riddle.scanQr')}
              </button>
            )}
            <button
              type="submit"
              disabled={verifying}
              className="flex-1 sm:flex-initial px-3 py-2 sm:py-1.5 rounded-lg text-xs font-medium border border-[#FFB800]/50 text-[#102E2A] dark:text-[#FFB800] hover:bg-[#FFB800]/10 transition-colors whitespace-nowrap shrink-0"
            >
              {t('riddle.verifyQr')}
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
              {loadingAi ? t('common.retrying') : t('common.retry')}
            </button>
          )}
        </div>
      )}
      <GroundedRiddleModal
        open={groundedModalOpen}
        onClose={() => setGroundedModalOpen(false)}
        currentLocation={selectedLocation}
        locations={locations.length > 0 ? locations : DARJEELING_LOCATIONS}
        isRevealed={(id) =>
          stamps.some((s) => s.locationId === id) || solvedRiddleIds.includes(id)
        }
        onUseRiddle={(prompt, riddleId) => {
          setActiveRiddle({
            locationId: selectedLocation.id,
            difficulty: currentDifficulty,
            language: currentLanguage,
            prompt,
            hintsRevealed: [],
            isAiGenerated: false,
            riddleId,
          });
          setStatusFeedback({
            type: 'info',
            message: 'Fact-Checked via Local Knowledge Base • Safe Pedestrian Zone Verified.',
          });
        }}
        onSelectLocation={(id) => selectLocation(id)}
        onGenerateWithAi={handleGenerateAiRiddle}
      />
    </div>
  );
};
