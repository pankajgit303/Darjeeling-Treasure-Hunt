import React from 'react';
import { Camera, CheckCircle2, Compass, Lock, Mountain } from 'lucide-react';
import { DARJEELING_LOCATIONS } from '../data/darjeelingLocations';
import { getLocalizedCulturalHighlight, getLocalizedHistorySummary } from '../i18n/locationTranslations';
import { useTranslation } from '../i18n/useTranslation';
import { useQuestStore } from '../store/questStore';
import { LocationArtwork } from './LocationArtwork';
import { RiddleEnginePanel } from './RiddleEnginePanel';
import { TreasureMap } from './TreasureMap';

interface QuestWorkspaceProps {
  quotaExceeded: boolean;
  onOpenScanner: (mode?: 'photo' | 'qr') => void;
}

export const QuestWorkspace: React.FC<QuestWorkspaceProps> = ({
  quotaExceeded,
  onOpenScanner,
}) => {
  const { language, t, tDiff, tMode } = useTranslation();
  const {
    player,
    team,
    locations,
    selectedLocationId,
    selectLocation,
    stamps,
    solvedRiddleIds,
    setActiveView,
    setPostAuthView,
    setAuthModalOpen,
    startGuestSession,
  } = useQuestStore();
  const safeLocations = locations.length > 0 ? locations : DARJEELING_LOCATIONS;
  const unlockedIds = new Set(stamps.map((s) => s.locationId));
  const selectedLocation =
    safeLocations.find((l) => l.id === selectedLocationId) || safeLocations[0];
  const isSelectedUnlocked = unlockedIds.has(selectedLocation.id);
  const isRiddleSolved = solvedRiddleIds.includes(selectedLocation.id);
  const isSelectedRevealed = isSelectedUnlocked || isRiddleSolved;

  if (!player) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#102E2A] text-[#FFB800] flex items-center justify-center">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="font-display text-3xl font-bold">{t('quest.gateTitle')}</h1>
        <p className="text-sm text-[#030712]/75 dark:text-[#F5F1E8]/75 max-w-md mx-auto">
          {t('quest.gateDesc')}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setPostAuthView('quest');
              setAuthModalOpen(true);
            }}
            className="px-6 py-2.5 rounded-xl bg-[#FFB800] text-[#030712] font-bold text-sm hover:bg-[#e5a600] transition-colors"
          >
            {t('quest.signInBtn')}
          </button>
          <button
            type="button"
            onClick={() => {
              startGuestSession();
            }}
            className="px-6 py-2.5 rounded-xl border border-[#FFB800]/50 bg-[#FFB800]/12 text-[#102E2A] dark:text-[#FFB800] font-bold text-sm hover:bg-[#FFB800]/20 transition-colors"
          >
            {t('nav.continueGuest')}
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-3.5 sm:px-6 pt-4 sm:pt-6 pb-4 sm:pb-10 space-y-4 sm:space-y-6">
      {/* Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#10B981]">
            {t('quest.headerEyebrow', { done: stamps.length, total: safeLocations.length })}
          </p>
          <h1 className="font-display text-xl sm:text-3xl font-bold mt-0.5">
            {t('quest.headerTitle')}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {player.adventureMode === 'Team Adventure' ? (
            <button
              type="button"
              onClick={() => setActiveView('dashboard')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#8B5CF6]/40 bg-[#8B5CF6]/12 text-xs font-semibold text-[#8B5CF6] hover:bg-[#8B5CF6]/20 transition-colors"
            >
              {team ? `Squad: ${team.name} · ${team.code}` : 'Team Adventure · Create / Join Squad'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveView('dashboard')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 text-xs font-semibold text-[#10B981] hover:bg-[#10B981]/20 transition-colors"
            >
              {player.adventureMode === 'Expedition Challenge'
                ? `${tMode(player.adventureMode)} · +25% Credits`
                : tMode(player.adventureMode)}
            </button>
          )}
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#FFB800]/35 bg-[#FFB800]/10 text-xs font-mono-tabular font-semibold text-[#FFB800]">
            <Compass className="w-3.5 h-3.5" />
            {t('quest.geofenceActive')}
          </span>
        </div>
      </div>

      {/* Horizontal Checkpoint Selector Strip */}
      <div
        className="flex items-center gap-2 overflow-x-auto pb-2"
        role="region"
        aria-label="Darjeeling Mystery Checkpoints"
      >
        {safeLocations.map((loc) => {
          const isSelected = loc.id === selectedLocation.id;
          const isUnlocked = unlockedIds.has(loc.id);
          const isRevealed = isUnlocked || solvedRiddleIds.includes(loc.id);
          return (
            <button
              key={loc.id}
              type="button"
              onClick={() => selectLocation(loc.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isSelected
                  ? 'bg-[#FFB800] text-[#030712] border-[#FFB800]'
                  : isUnlocked
                    ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/35'
                    : isRevealed
                      ? 'bg-[#8B5CF6]/15 text-[#8B5CF6] border-[#8B5CF6]/35'
                      : 'bg-white dark:bg-[#0B1416] border-[#102E2A]/15 dark:border-white/10 hover:border-[#FFB800]/50'
              }`}
            >
              {isUnlocked ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : isRevealed ? (
                <Compass className="w-3.5 h-3.5" />
              ) : (
                <Lock className="w-3.5 h-3.5 opacity-60" />
              )}
              <span>
                {isRevealed
                  ? `#${loc.order} ${loc.name}`
                  : `#${loc.order} ${t('common.mystery')} · ${tDiff(loc.difficulty)}`}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Split Workspace: Map Left + Riddle & Scanner Right */}
      <div className="grid lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        <div className="lg:col-span-7 min-w-0 space-y-4 sm:space-y-5">
          <TreasureMap quotaExceeded={quotaExceeded} />

          {/* Selected Destination Cultural Overview Card */}
          <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] overflow-hidden grid sm:grid-cols-12">
            <div className="sm:col-span-5 h-40 sm:h-auto">
              <LocationArtwork location={selectedLocation} revealed={isSelectedRevealed} />
            </div>
            <div className="sm:col-span-7 p-4 sm:p-5 space-y-2.5 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular text-[#FFB800]">
                <span className="inline-flex items-center gap-1">
                  <Mountain className="w-3.5 h-3.5" />
                  {selectedLocation.elevationMeters} m · {tDiff(selectedLocation.difficulty)}
                </span>
                <span>{t('quest.baseCredits', { xp: selectedLocation.baseXp })}</span>
              </div>
              <h2 className="font-display text-lg sm:text-xl font-bold">
                {isSelectedRevealed
                  ? selectedLocation.name
                  : t('home.mysteryCardTitle', { order: selectedLocation.order })}
              </h2>
              <p className="text-xs text-[#030712]/75 dark:text-[#F5F1E8]/75 leading-relaxed">
                {isSelectedUnlocked
                  ? getLocalizedHistorySummary(selectedLocation, language)
                  : isRiddleSolved
                    ? t('quest.overviewSolved', { name: selectedLocation.name })
                    : t('quest.overviewLocked')}
              </p>
              <p className="text-xs text-[#10B981] font-medium">
                {isSelectedUnlocked
                  ? getLocalizedCulturalHighlight(selectedLocation, language)
                  : isRiddleSolved
                    ? t('quest.highlightSolved')
                    : t('quest.highlightLocked')}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 min-w-0 space-y-4 sm:space-y-5">
          <RiddleEnginePanel
            onOpenPhotoScanner={() => onOpenScanner('photo')}
            onOpenQrScanner={() => onOpenScanner('qr')}
          />

          {/* AI Landmark Scanner Launcher Card */}
          <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-[#102E2A] text-[#F5F1E8] p-5 space-y-3">
            <div className="space-y-1">
              <p className="text-sm font-bold flex items-center gap-2">
                <Camera className="w-4 h-4 text-[#FFB800]" />
                {isSelectedUnlocked
                  ? t('quest.scannerVerifiedTitle')
                  : t('quest.scannerTitle')}
              </p>
              <p className="text-xs text-[#F5F1E8]/80">
                {isSelectedUnlocked
                  ? t('quest.scannerVerifiedDesc', { name: selectedLocation.name })
                  : isRiddleSolved
                    ? t('quest.scannerSolvedDesc', { name: selectedLocation.name })
                    : t('quest.scannerLockedDesc', { order: selectedLocation.order })}
              </p>
            </div>
            {!isSelectedUnlocked && (
              <button
                type="button"
                disabled={!isRiddleSolved}
                onClick={() => onOpenScanner('photo')}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#FFB800] text-[#030712] font-bold text-xs hover:bg-[#e5a600] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
              >
                {isRiddleSolved
                  ? t('quest.openPhotoVerify')
                  : t('quest.solveFirstBtn')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
