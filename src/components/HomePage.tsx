import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  Bot,
  Camera,
  CheckCircle2,
  Coins,
  Compass,
  Gift,
  MapPin,
  Mountain,
  Sparkles,
  TrainFront,
  Trophy,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ACHIEVEMENT_BADGES, FESTIVAL_REWARDS } from '../data/darjeelingLocations';
import { getLocalizedHistorySummary, getLocalizedRiddle } from '../i18n/locationTranslations';
import { REWARD_TRANSLATIONS } from '../i18n/translations';
import { useTranslation } from '../i18n/useTranslation';
import { useQuestStore } from '../store/questStore';
import { DifficultyLevel } from '../types/quest';
import { computeCompletionPercent } from '../utils/questLogic';
import { LocationArtwork } from './LocationArtwork';
import { ToyTrain3D } from './three/ToyTrain3D';

export const HomePage: React.FC = () => {
  const { language, t, tDiff } = useTranslation();
  const {
    locations,
    stamps,
    player,
    preferredDifficulty,
    liveConditions,
    welcomePopupDismissed,
    setActiveView,
    setPostAuthView,
    setAuthModalOpen,
    selectLocation,
    dismissWelcomePopup,
    claimWelcomeCredits,
  } = useQuestStore();

  const [difficultyFilter, setDifficultyFilter] = useState<'All' | DifficultyLevel>('All');
  const [claimingWelcome, setClaimingWelcome] = useState(false);
  const [welcomeError, setWelcomeError] = useState<string | null>(null);
  const [welcomeClaimedToast, setWelcomeClaimedToast] = useState(false);

  const showWelcomePopup = Boolean(
    player && !player.isGuest && player.welcomeBonusClaimed === false && !welcomePopupDismissed
  );

  const handleClaimWelcomeCredits = async () => {
    if (claimingWelcome) return;
    setClaimingWelcome(true);
    setWelcomeError(null);
    const res = await claimWelcomeCredits();
    setClaimingWelcome(false);
    if (res.ok) {
      setWelcomeClaimedToast(true);
      window.setTimeout(() => setWelcomeClaimedToast(false), 5000);
    } else if (!res.alreadyClaimed) {
      setWelcomeError(res.error || t('home.welcomeBonusError'));
    }
  };

  const unlockedIds = new Set(stamps.map((s) => s.locationId));
  const customCount = Math.max(0, locations.length - 20);
  const completionPct = computeCompletionPercent(stamps.length, locations.length);
  const earnedBadgesCount = ACHIEVEMENT_BADGES.filter(
    (b) => stamps.length >= b.requiredStamps
  ).length;
  const activeDiff: DifficultyLevel = player?.difficulty || preferredDifficulty || 'Hard';

  const filteredLocations =
    difficultyFilter === 'All'
      ? locations
      : locations.filter((l) => l.difficulty === difficultyFilter);

  const handleStartAdventure = () => {
    if (player) {
      setActiveView('quest');
    } else {
      setPostAuthView('quest');
      setAuthModalOpen(true);
    }
  };

  const handleExploreMap = () => {
    if (player) {
      setActiveView('quest');
    } else {
      setPostAuthView('quest');
      setAuthModalOpen(true);
    }
  };

  const handleExploreLocation = (locationId: string) => {
    selectLocation(locationId);
    if (player) {
      setActiveView('quest');
    } else {
      setPostAuthView('quest');
      setAuthModalOpen(true);
    }
  };

  return (
    <div className="space-y-10 sm:space-y-16 pb-8 sm:pb-16 overflow-x-clip">
      <AnimatePresence>
        {showWelcomePopup && (
          <motion.aside
            key="welcome-credits-popup"
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            transition={{ duration: 0.25 }}
            role="status"
            aria-live="polite"
            aria-label={t('home.welcomeBonusTitle')}
            className="fixed top-20 right-3 sm:right-6 z-50 w-[min(calc(100vw-1.5rem),23rem)] rounded-2xl border-2 border-[#FFB800] bg-[#F5F1E8] dark:bg-[#0B1416] text-[#030712] dark:text-[#F5F1E8] p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FFB800]/18 border border-[#FFB800]/45 flex items-center justify-center shrink-0">
                <Gift className="w-5 h-5 text-[#FFB800]" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#b47b00] dark:text-[#FFB800]">
                  {t('home.welcomeBonusEyebrow')}
                </p>
                <h3 className="font-display text-sm sm:text-base font-bold leading-snug">
                  {t('home.welcomeBonusTitle')}
                </h3>
                <p className="text-xs text-[#030712]/75 dark:text-[#F5F1E8]/75 leading-relaxed">
                  {t('home.welcomeBonusDesc')}
                </p>
              </div>
              <button
                type="button"
                onClick={dismissWelcomePopup}
                aria-label={t('common.close')}
                className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {welcomeError && (
              <p className="text-xs text-red-600 dark:text-red-400 bg-red-500/10 border border-red-500/25 rounded-lg px-2.5 py-1.5">
                {welcomeError}
              </p>
            )}

            <button
              type="button"
              disabled={claimingWelcome}
              onClick={() => void handleClaimWelcomeCredits()}
              className="w-full py-2.5 px-4 rounded-xl bg-[#FFB800] text-[#030712] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 hover:bg-[#e5a600] disabled:opacity-60 transition-colors shadow-md"
            >
              <Coins className="w-4 h-4" />
              <span>
                {claimingWelcome ? t('home.claimingCreditsBtn') : t('home.claim50CreditsBtn')}
              </span>
            </button>
          </motion.aside>
        )}

        {welcomeClaimedToast && !showWelcomePopup && (
          <motion.div
            key="welcome-credits-claimed-toast"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            role="status"
            aria-live="polite"
            className="fixed top-20 right-3 sm:right-6 z-50 w-[min(calc(100vw-1.5rem),22rem)] rounded-2xl border border-[#10B981]/50 bg-[#0B1416] text-[#F5F1E8] px-4 py-3 shadow-2xl flex items-center gap-2.5 text-xs font-semibold"
          >
            <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
            <span>{t('home.welcomeBonusClaimedToast')}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-Screen Cinematic Hero Section */}
      <section className="relative overflow-hidden border-b border-[#102E2A]/15 dark:border-white/10">
        <div className="absolute inset-0">
          <img
            src="/src/assets/images/hero_darjeeling_expedition_1796230756340.jpg"
            alt="Darjeeling Himalayan Toy Train winding through emerald tea gardens beneath golden mountain sunrise"
            className="w-full h-full object-cover"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(100deg, rgba(3, 7, 12, 0.92) 0%, rgba(16, 46, 42, 0.78) 52%, rgba(3, 7, 12, 0.65) 100%)',
            }}
          />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-16 lg:py-20 grid lg:grid-cols-12 gap-6 lg:gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="lg:col-span-7 min-w-0 space-y-4 sm:space-y-6 text-[#F5F1E8]"
          >
            <p className="text-xs sm:text-sm font-semibold tracking-[0.16em] sm:tracking-[0.18em] uppercase text-[#FFB800]">
              {t('home.eyebrow')}
            </p>

            <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-bold leading-[1.08] tracking-tight">
              {t('home.heroTitle')}
            </h1>

            <p className="text-base sm:text-lg text-[#F5F1E8]/85 max-w-2xl leading-relaxed">
              {t('home.heroDesc')}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleStartAdventure}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#FFB800] text-[#030712] font-bold text-sm sm:text-base hover:bg-[#e5a600] shadow-lg transition-colors"
              >
                <span>{t('home.startAdventure')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleExploreMap}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl border border-[#F5F1E8]/35 bg-[#102E2A]/70 text-[#F5F1E8] font-semibold text-sm sm:text-base hover:bg-[#102E2A] transition-colors"
              >
                <MapPin className="w-4 h-4 text-[#10B981]" />
                <span>{t('home.exploreMysteries')}</span>
              </button>
            </div>

            {/* Key Live Expedition Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-white/15">
              {[
                {
                  label:
                    customCount > 0
                      ? t('home.statCustomMysteries', { count: customCount })
                      : t('home.statHiddenDest'),
                  value: t('home.statSites', { count: locations.length }),
                  live: true,
                },
                {
                  label: liveConditions
                    ? t('home.statLiveWeather', { condition: liveConditions.conditionLabel })
                    : t('home.statSummitAlt'),
                  value: liveConditions ? `${liveConditions.temperatureC}°C` : '2,590 m',
                  live: false,
                },
                { label: t('home.statGeofence'), value: t('home.statSixBadges'), live: false },
                {
                  label: t('home.statSunrise'),
                  value: liveConditions ? liveConditions.sunriseLocal : '05:55',
                  live: false,
                },
              ].map((stat) => (
                <div key={stat.label} className="min-w-0">
                  <p className="font-mono-tabular text-lg sm:text-xl font-bold text-[#FFB800] whitespace-nowrap inline-flex items-center gap-2">
                    <span>{stat.value}</span>
                    {stat.live && (
                      <span
                        className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </p>
                  <p className="text-xs text-[#F5F1E8]/75 mt-0.5 truncate">{stat.label}</p>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Right: Interactive 3D DHR Toy Train Diorama */}
          <div className="lg:col-span-5 min-w-0 w-full">
            <div className="rounded-2xl border border-[#FFB800]/35 bg-[#030712]/80 p-4 shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between text-xs text-[#F5F1E8]/85 pb-2 border-b border-white/10">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#FFB800]">
                  <TrainFront className="w-4 h-4" />
                  {t('home.dioramaTitle')}
                </span>
                <span className="font-mono-tabular text-[#10B981]">DHR 1881</span>
              </div>
              <div className="h-[220px] sm:h-[300px]">
                <ToyTrain3D />
              </div>
              <p className="text-xs text-[#F5F1E8]/70 pt-2">
                {t('home.dioramaCaption')}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Explorer Live Progress, Credits & Achievements Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 sm:p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#10B981]">
                {player ? t('home.welcomeBack', { name: player.username }) : t('home.progressTracker')}
              </p>
              <h2 className="font-display text-lg sm:text-2xl font-bold">
                {player
                  ? t('home.verifiedProgress', {
                      done: stamps.length,
                      total: locations.length,
                      pct: completionPct,
                    })
                  : t('home.signInProgress')}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFB800]/15 border border-[#FFB800]/35 text-xs font-mono-tabular font-bold text-[#b47b00] dark:text-[#FFB800]">
                <Coins className="w-4 h-4 text-[#FFB800]" />
                {t('home.creditsLabel', { count: player?.xp ?? 0 })}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#10B981]/15 border border-[#10B981]/35 text-xs font-mono-tabular font-bold text-[#10B981]">
                <Award className="w-4 h-4" />
                {t('home.badgesCount', { count: earnedBadgesCount })}
              </span>
            </div>
          </div>

          <div className="mt-4 w-full h-2.5 rounded-full bg-[#102E2A]/10 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#10B981] via-[#FFB800] to-[#8B5CF6] transition-all duration-500"
              style={{ width: `${Math.max(2, completionPct)}%` }}
            />
          </div>
        </div>
      </section>

      {/* Featured Real-World Darjeeling Destinations (20 Mysteries, Any Order, Non-Spoiling) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#10B981]">
              {t('home.gridEyebrow')}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1">
              {t('home.gridTitle', { count: locations.length })}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 max-w-full">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#102E2A]/10 dark:bg-white/5 text-xs overflow-x-auto max-w-full">
              {(['All', 'Easy', 'Hard', 'Extreme'] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setDifficultyFilter(level)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    difficultyFilter === level
                      ? 'bg-[#102E2A] text-[#F5F1E8] dark:bg-[#FFB800] dark:text-[#030712]'
                      : 'text-[#030712]/70 dark:text-[#F5F1E8]/70 hover:text-[#030712] dark:hover:text-[#F5F1E8]'
                  }`}
                >
                  {level === 'All' ? t('difficulty.all') : tDiff(level)}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleExploreMap}
              className="text-xs sm:text-sm font-semibold text-[#102E2A] dark:text-[#FFB800] hover:underline inline-flex items-center gap-1 ml-1"
            >
              {t('home.openWorkspace')} <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredLocations.map((loc) => {
            const isUnlocked = unlockedIds.has(loc.id);
            return (
              <article
                key={loc.id}
                className="group rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] overflow-hidden flex flex-col justify-between shadow-sm hover:border-[#FFB800]/60 transition-colors"
              >
                <div>
                  <div className="h-40 overflow-hidden relative">
                    <LocationArtwork
                      location={loc}
                      revealed={isUnlocked}
                      className="group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono-tabular text-[#102E2A]/70 dark:text-[#F5F1E8]/70">
                      <span>
                        #{loc.order} · {tDiff(loc.difficulty)}
                      </span>
                      <span className="text-[#FFB800] font-semibold">+{loc.baseXp} {t('common.creditsUnit')}</span>
                    </div>
                    <h3 className="font-display text-base font-bold text-[#030712] dark:text-[#F5F1E8]">
                      {isUnlocked ? loc.name : t('home.mysteryCardTitle', { order: loc.order })}
                    </h3>
                    <p className="text-xs text-[#030712]/70 dark:text-[#F5F1E8]/70 leading-relaxed line-clamp-3">
                      {isUnlocked
                        ? getLocalizedHistorySummary(loc, language)
                        : `“${getLocalizedRiddle(loc, activeDiff, language)}”`}
                    </p>
                  </div>
                </div>

                <div className="px-4 pb-4 pt-2 flex items-center justify-between border-t border-[#102E2A]/10 dark:border-white/10 text-xs">
                  <span className="font-mono-tabular text-[#030712]/65 dark:text-[#F5F1E8]/65">
                    {isUnlocked ? t('home.verifiedElevation', { elev: loc.elevationMeters }) : t('home.locationHidden')}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleExploreLocation(loc.id)}
                    className="font-semibold text-[#10B981] hover:underline inline-flex items-center gap-1"
                  >
                    {isUnlocked ? t('home.viewStamp') : t('home.solveMystery')} <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Gameplay Instructions & AI Capabilities */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-2 gap-8">
        <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 sm:p-8 space-y-5 min-w-0">
          <div className="flex items-center gap-2 text-[#FFB800] text-xs font-semibold uppercase tracking-wider">
            <Compass className="w-4 h-4" />
            <span>{t('home.howToPlay')}</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold">{t('home.fourStepsTitle')}</h2>
          <ol className="space-y-4 text-sm">
            {[
              {
                step: '01',
                title: t('home.step1Title'),
                desc: t('home.step1Desc'),
              },
              {
                step: '02',
                title: t('home.step2Title'),
                desc: t('home.step2Desc'),
              },
              {
                step: '03',
                title: t('home.step3Title'),
                desc: t('home.step3Desc'),
              },
              {
                step: '04',
                title: t('home.step4Title'),
                desc: t('home.step4Desc'),
              },
            ].map((item) => (
              <li key={item.step} className="flex gap-3.5">
                <span className="font-mono-tabular text-xs font-bold text-[#FFB800] pt-0.5">
                  {item.step}
                </span>
                <div className="min-w-0">
                  <p className="font-semibold">{item.title}</p>
                  <p className="text-xs text-[#030712]/70 dark:text-[#F5F1E8]/70 mt-0.5 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        {/* AI Suite + Rewards */}
        <div className="space-y-6 min-w-0">
          <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-[#102E2A] text-[#F5F1E8] p-4 sm:p-8 space-y-4">
            <div className="flex items-center gap-2 text-[#FFB800] text-xs font-semibold uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>{t('home.geminiEyebrow')}</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold">{t('home.geminiTitle')}</h2>
            <div className="grid sm:grid-cols-3 gap-3 pt-2 text-xs">
              <div className="p-3.5 rounded-xl bg-white/8 border border-white/10 space-y-1.5">
                <Mountain className="w-4 h-4 text-[#FFB800]" />
                <p className="font-semibold">{t('home.card1Title')}</p>
                <p className="text-[#F5F1E8]/75">{t('home.card1Desc')}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-white/8 border border-white/10 space-y-1.5">
                <Camera className="w-4 h-4 text-[#10B981]" />
                <p className="font-semibold">{t('home.card2Title')}</p>
                <p className="text-[#F5F1E8]/75">{t('home.card2Desc')}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-white/8 border border-white/10 space-y-1.5">
                <Bot className="w-4 h-4 text-[#8B5CF6]" />
                <p className="font-semibold">{t('home.card3Title')}</p>
                <p className="text-[#F5F1E8]/75">{t('home.card3Desc')}</p>
              </div>
            </div>
          </div>

          {/* Cloudspire Rewards & 6 Badges Summary */}
          <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#FFB800] shrink-0" />
                {t('home.rewardsTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setActiveView('passport')}
                className="text-xs font-semibold text-[#10B981] hover:underline shrink-0"
              >
                {t('home.viewSixBadges')}
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {FESTIVAL_REWARDS.map((rw) => {
                const localizedReward = REWARD_TRANSLATIONS[language]?.[rw.id];
                return (
                  <div
                    key={rw.id}
                    className="p-3.5 rounded-xl border border-[#102E2A]/10 dark:border-white/10 bg-[#F5F1E8]/60 dark:bg-[#030712] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span className="text-[#FFB800]">{localizedReward?.tier || rw.tier}</span>
                      <span className="font-mono-tabular">
                        {t('home.requiredMysteries', { count: rw.requiredStamps })}
                      </span>
                    </div>
                    <p className="font-semibold text-[#030712] dark:text-[#F5F1E8]">
                      {localizedReward?.title || rw.title}
                    </p>
                    <p className="text-[#030712]/70 dark:text-[#F5F1E8]/70">
                      {localizedReward?.description || rw.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 border-t border-[#102E2A]/15 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#030712]/70 dark:text-[#F5F1E8]/70">
        <div className="flex items-center gap-2">
          <Award className="w-4 h-4 text-[#FFB800]" />
          <span>{t('home.footerTagline')}</span>
        </div>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setActiveView('quest')}
            className="hover:underline"
          >
            {t('common.mysteries')}
          </button>
          <button
            type="button"
            onClick={() => setActiveView('leaderboard')}
            className="hover:underline"
          >
            {t('home.footerRanks')}
          </button>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="hover:underline"
          >
            {t('home.footerSignIn')}
          </button>
        </div>
      </footer>
    </div>
  );
};
