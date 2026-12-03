import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Sparkles, X } from 'lucide-react';
import { getLocalizedHistorySummary } from '../i18n/locationTranslations';
import { useTranslation } from '../i18n/useTranslation';
import { useQuestStore } from '../store/questStore';
import { TreasureChest3D } from './three/TreasureChest3D';

export const TreasureUnlockModal: React.FC = () => {
  const { language, t } = useTranslation();
  const { lastTreasureUnlock, dismissTreasureModal, setActiveView } = useQuestStore();
  const [chestOpened, setChestOpened] = useState(false);

  useEffect(() => {
    if (!lastTreasureUnlock) {
      setChestOpened(false);
      return;
    }
    const timer = window.setTimeout(() => setChestOpened(true), 240);
    return () => window.clearTimeout(timer);
  }, [lastTreasureUnlock]);

  if (!lastTreasureUnlock) return null;

  const localizedSummary =
    language !== 'en' &&
    (!lastTreasureUnlock.historyExplanation ||
      lastTreasureUnlock.historyExplanation === lastTreasureUnlock.location.historySummary)
      ? getLocalizedHistorySummary(lastTreasureUnlock.location, language)
      : lastTreasureUnlock.historyExplanation ||
        getLocalizedHistorySummary(lastTreasureUnlock.location, language);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="treasure-unlock-title"
    >
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#0B1416] text-[#F5F1E8] border border-[#FFB800]/50 p-4 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[#FFB800] text-xs font-semibold uppercase tracking-wider min-w-0">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span className="truncate">{t('treasure.unlockedEyebrow')}</span>
          </div>
          <button
            type="button"
            onClick={dismissTreasureModal}
            aria-label={t('common.close')}
            className="p-1.5 rounded-lg hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3D Animated Treasure Chest */}
        <div className="mt-2 rounded-xl bg-[#030712] border border-white/10 overflow-hidden">
          <TreasureChest3D opened={chestOpened} />
        </div>

        <div className="mt-4 text-center space-y-1.5 sm:space-y-2">
          <h2 id="treasure-unlock-title" className="font-display text-xl sm:text-2xl font-bold text-[#F5F1E8]">
            {lastTreasureUnlock.location.name}
          </h2>
          <p className="font-mono-tabular text-xs sm:text-sm font-semibold text-[#10B981]">
            {t('treasure.creditsStamp', {
              xp: lastTreasureUnlock.xpAwarded,
              code: lastTreasureUnlock.stampCode,
            })}
          </p>
        </div>

        <div className="mt-4 p-3.5 sm:p-4 rounded-xl bg-[#102E2A]/60 border border-white/10 text-xs sm:text-sm text-[#F5F1E8]/90 leading-relaxed">
          <p className="font-semibold text-[#FFB800] mb-1 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
            {t('treasure.verifiedStory')}
          </p>
          <p>{localizedSummary}</p>
        </div>

        <div className="mt-4 sm:mt-5 flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={() => {
              dismissTreasureModal();
              setActiveView('passport');
            }}
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#FFB800] text-[#030712] font-bold text-sm hover:bg-[#e5a600]"
          >
            <Award className="w-4 h-4" />
            {t('treasure.viewPassport')}
          </button>
          <button
            type="button"
            onClick={dismissTreasureModal}
            className="flex-1 py-2.5 px-4 rounded-lg border border-white/20 text-sm font-semibold hover:bg-white/10"
          >
            {t('treasure.continue')}
          </button>
        </div>
      </div>
    </div>
  );
};
