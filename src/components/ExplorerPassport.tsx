import React, { useMemo, useState } from 'react';
import { Award, Check, Compass, Crown, Download, Eye, Lock, Share2 } from 'lucide-react';
import { motion } from 'motion/react';
import { BADGE_TRANSLATIONS } from '../i18n/translations';
import { useTranslation } from '../i18n/useTranslation';
import { useQuestStore } from '../store/questStore';
import {
  downloadBadgePng,
  downloadCompletionCertificatePng,
  EvaluatedLevelBadge,
  evaluateCompletionCertificate,
  evaluateLevelBadges,
  shareCompletionCertificate,
  shareDigitalBadge,
} from '../utils/badgeSystem';
import { computeCompletionPercent } from '../utils/questLogic';
import { DigitalBadgeEmblem, DigitalBadgeModal } from './DigitalBadgeEmblem';

export const ExplorerPassport: React.FC = () => {
  const { language, t } = useTranslation();
  const { player, locations, stamps, setActiveView, setPostAuthView, setAuthModalOpen, startGuestSession } = useQuestStore();
  const completionPct = computeCompletionPercent(stamps.length, locations.length);
  const dateLocale =
    language === 'bn' ? 'bn-IN' : language === 'hi' ? 'hi-IN' : language === 'ne' ? 'ne-NP' : 'en-US';

  const levelBadges = useMemo(
    () => evaluateLevelBadges(player, stamps, locations.length),
    [player, stamps, locations.length]
  );

  const certificate = useMemo(
    () => evaluateCompletionCertificate(player, stamps, locations.length),
    [player, stamps, locations.length]
  );

  const earnedBadges = useMemo(
    () => levelBadges.filter((b) => b.earned),
    [levelBadges]
  );

  const highestEarnedBadge = earnedBadges.length > 0 ? earnedBadges[earnedBadges.length - 1] : null;
  const nextBadge = levelBadges.find((b) => !b.earned) || null;

  const [selectedBadge, setSelectedBadge] = useState<EvaluatedLevelBadge | null>(null);
  const [shareFeedbackMap, setShareFeedbackMap] = useState<Record<string, string>>({});

  if (!player) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#102E2A] text-[#FFB800] flex items-center justify-center">
          <Award className="w-7 h-7" />
        </div>
        <h1 className="font-display text-3xl font-bold">{t('passport.gateTitle')}</h1>
        <p className="text-sm text-[#030712]/75 dark:text-[#F5F1E8]/75 max-w-md mx-auto">
          {t('passport.gateDesc')}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setPostAuthView('passport');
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

  const setTransientFeedback = (scopeKey: string, message: string) => {
    setShareFeedbackMap((prev) => ({ ...prev, [scopeKey]: message }));
    window.setTimeout(() => {
      setShareFeedbackMap((prev) => {
        const next = { ...prev };
        delete next[scopeKey];
        return next;
      });
    }, 3200);
  };

  const handleShareBadge = async (badge: EvaluatedLevelBadge, scopeKey: string) => {
    const res = await shareDigitalBadge(badge);
    setTransientFeedback(scopeKey, res.message);
  };

  const handleShareCertificate = async () => {
    const res = await shareCompletionCertificate(certificate);
    setTransientFeedback('certificate', res.message);
  };

  return (
    <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-6 sm:space-y-8">
      {/* Passport Cover Header */}
      <div className="rounded-2xl border border-[#FFB800]/45 bg-[#102E2A] text-[#F5F1E8] p-4 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 sm:gap-6">
        <div className="space-y-2 min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#FFB800]">
            <Award className="w-4 h-4 shrink-0" />
            <span>{t('passport.headerEyebrow')}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold truncate">
            {player.username}
          </h1>
          <p className="font-mono-tabular text-xs text-[#F5F1E8]/80 break-words">
            {t('passport.statsLine', {
              id: player.passportId,
              xp: player.xp,
              done: stamps.length,
              total: locations.length,
              pct: completionPct,
              badges: earnedBadges.length,
            })}
          </p>
        </div>

        {highestEarnedBadge ? (
          <div className="rounded-xl border border-[#FFB800]/35 bg-[#061816]/85 p-3.5 sm:p-4 space-y-3 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <DigitalBadgeEmblem badge={highestEarnedBadge} size="sm" />
                <div className="min-w-0 flex-1">
                  <p
                    className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider"
                    style={{ color: highestEarnedBadge.accentHex }}
                  >
                    {highestEarnedBadge.isFinalBadge
                      ? t('passport.finalBadge')
                      : t('passport.badgeEarnedNum', { level: highestEarnedBadge.completedLevel })}
                  </p>
                  <p className="font-display text-sm sm:text-base font-bold text-white truncate">
                    {BADGE_TRANSLATIONS[language]?.[highestEarnedBadge.id]?.title ||
                      highestEarnedBadge.achievementTitle}
                  </p>
                  <p className="text-[11px] text-[#F5F1E8]/70 truncate">
                    {t('passport.badgesUnlockedOf', {
                      name: highestEarnedBadge.recipientName,
                      count: earnedBadges.length,
                    })}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => downloadBadgePng(highestEarnedBadge)}
                  className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-[#FFB800] text-[#030712] font-bold text-xs hover:bg-[#e5a600] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t('passport.downloadBadge')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void handleShareBadge(highestEarnedBadge, 'header');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-2.5 rounded-xl border border-[#F5F1E8]/25 text-xs font-semibold text-[#F5F1E8] hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800]"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{t('passport.share')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedBadge(highestEarnedBadge)}
                  aria-label={t('passport.preview')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-2.5 rounded-xl border border-[#F5F1E8]/20 text-xs font-semibold text-[#F5F1E8]/85 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800]"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{t('passport.preview')}</span>
                </button>
              </div>
            </div>
            {shareFeedbackMap.header && (
              <p className="text-[11px] text-[#10B981] flex items-center gap-1">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{shareFeedbackMap.header}</span>
              </p>
            )}
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-xl border border-white/15 bg-[#061816]/75 p-4">
            <div className="space-y-0.5">
              <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#FFB800]">
                {t('passport.firstStepTitle')}
              </p>
              <p className="text-xs text-[#F5F1E8]/80">
                {nextBadge
                  ? t('passport.verifiedFraction', {
                      done: stamps.length,
                      total: nextBadge.requiredStamps,
                    })
                  : t('quest.scannerLockedDesc', { order: 1 })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveView('quest')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FFB800] text-[#030712] font-bold text-xs hover:bg-[#e5a600] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Compass className="w-4 h-4" />
              <span>{t('passport.unlockFirstStep')}</span>
            </button>
          </div>
        )}
      </div>

      {/* Personalized 20/20 Completion Certificate */}
      <section aria-labelledby="completion-certificate-heading">
        {certificate.unlocked ? (
          <div className="rounded-2xl border-2 border-[#FFB800]/70 bg-gradient-to-br from-[#102E2A] via-[#071619] to-[#030712] text-[#F5F1E8] p-4 sm:p-8 shadow-xl space-y-5">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFB800]/20 text-[#FFB800] font-mono-tabular text-[11px] font-bold uppercase tracking-wider">
                  <Crown className="w-3.5 h-3.5" />
                  {t('passport.certUnlockedBadge')}
                </span>
                <h2 id="completion-certificate-heading" className="font-adventure text-2xl sm:text-3xl font-bold">
                  {t('passport.certTitle', { name: certificate.recipientName })}
                </h2>
                <p className="text-xs sm:text-sm text-[#F5F1E8]/80">
                  {t('passport.certDesc', {
                    done: certificate.completedCount,
                    total: certificate.totalLocations,
                    date: certificate.formattedDate,
                    xp: certificate.totalCredits,
                    id: certificate.passportId,
                  })}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => downloadCompletionCertificatePng(certificate)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FFB800] text-[#030712] font-bold text-xs hover:bg-[#e5a600] transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>{t('passport.downloadCert')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void handleShareCertificate();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#F5F1E8]/25 text-[#F5F1E8] text-xs font-semibold hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                >
                  <Share2 className="w-4 h-4" />
                  <span>{t('passport.shareCert')}</span>
                </button>
              </div>
            </div>
            {shareFeedbackMap.certificate && (
              <p className="text-xs text-[#10B981] flex items-center gap-1.5">
                <Check className="w-4 h-4 shrink-0" />
                <span>{shareFeedbackMap.certificate}</span>
              </p>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#102E2A]/30 dark:border-[#FFB800]/35 bg-white/80 dark:bg-[#0B1416] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <p className="font-mono-tabular text-[11px] font-bold uppercase tracking-wider text-[#FFB800] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                {t('passport.certLockedLabel')}
              </p>
              <h2 id="completion-certificate-heading" className="font-display text-lg font-bold">
                {t('passport.certLockedHeading')}
              </h2>
              <p className="text-xs text-[#030712]/70 dark:text-[#F5F1E8]/70">
                {t('passport.certLockedDesc', { done: stamps.length, total: locations.length })}
              </p>
            </div>
            <div className="font-mono-tabular text-xs font-bold text-[#10B981] shrink-0">
              {t('passport.verifiedFraction', { done: stamps.length, total: locations.length })}
            </div>
          </div>
        )}
      </section>

      {/* Six Milestone Badges */}
      <section className="space-y-4" aria-labelledby="digital-badges-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="digital-badges-heading" className="font-display text-xl font-bold">
              {t('passport.sixBadgesHeading')}
            </h2>
            <p className="text-xs text-[#030712]/70 dark:text-[#F5F1E8]/70 mt-0.5">
              {t('passport.sixBadgesSub')}
            </p>
          </div>
          <p className="font-mono-tabular text-xs font-semibold text-[#10B981]">
            {t('passport.earnedFraction', { count: earnedBadges.length })}
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {levelBadges.map((badge) => {
            const feedback = shareFeedbackMap[badge.id];
            const localizedBadge = BADGE_TRANSLATIONS[language]?.[badge.id];
            const badgeTitle = localizedBadge?.title || badge.achievementTitle;
            const badgeSummary = localizedBadge?.description || badge.achievementSummary;
            const earnedDate = badge.earnedAt
              ? new Date(badge.earnedAt).toLocaleDateString(dateLocale, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })
              : null;

            return (
              <motion.article
                key={badge.id}
                initial={{ opacity: 0.9, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className={`rounded-2xl border p-5 flex flex-col justify-between gap-5 transition-colors ${
                  badge.earned
                    ? 'bg-white dark:bg-[#0B1416] shadow-md'
                    : 'bg-[#F5F1E8]/45 dark:bg-[#081012] border-dashed border-[#102E2A]/25 dark:border-white/15'
                }`}
                style={
                  badge.earned
                    ? { borderColor: `${badge.accentHex}70` }
                    : undefined
                }
              >
                <div className="flex items-start gap-4">
                  <DigitalBadgeEmblem badge={badge} size="md" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p
                      className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider"
                      style={{ color: badge.earned ? badge.accentHex : undefined }}
                    >
                      {badge.isFinalBadge
                        ? t('passport.finalBadgeLabel')
                        : t('passport.badgeCardMeta', {
                            level: badge.completedLevel,
                            req: badge.requiredStamps,
                            unit: badge.requiredStamps === 1 ? t('common.mystery') : t('common.mysteries'),
                          })}
                    </p>
                    <h3 className="font-display text-base font-bold leading-snug">
                      {badgeTitle}
                    </h3>
                    <p className="text-xs font-medium text-[#030712]/75 dark:text-[#F5F1E8]/75">
                      {badge.earned
                        ? t('passport.awardedTo', { name: badge.recipientName })
                        : t('passport.verifiedFraction', {
                            done: badge.stampsCount,
                            total: badge.requiredStamps,
                          })}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-[#030712]/70 dark:text-[#F5F1E8]/70 leading-relaxed">
                  {badgeSummary}
                </p>

                {badge.earned ? (
                  <div className="space-y-3 pt-3 border-t border-[#102E2A]/10 dark:border-white/10">
                    <p className="font-mono-tabular text-[11px] text-[#030712]/70 dark:text-[#F5F1E8]/70">
                      {t('passport.issuedLine', {
                        done: badge.stampsCount,
                        total: badge.totalLocations,
                        xp: badge.currentXp,
                        date: earnedDate || '',
                      })}
                    </p>

                    {feedback && (
                      <p className="text-[11px] text-[#10B981] flex items-center gap-1">
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>{feedback}</span>
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => downloadBadgePng(badge)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-[#030712] transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800]"
                        style={{ backgroundColor: badge.accentHex }}
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{t('passport.download')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void handleShareBadge(badge, badge.id);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#102E2A]/20 dark:border-white/15 text-xs font-semibold hover:bg-[#102E2A]/5 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800]"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>{t('passport.share')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedBadge(badge)}
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold text-[#030712]/70 dark:text-[#F5F1E8]/75 hover:text-[#FFB800] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800]"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{t('passport.preview')}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 pt-3 border-t border-[#102E2A]/10 dark:border-white/10">
                    <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#030712]/70 dark:text-[#F5F1E8]/70">
                      <span>
                        {t('passport.verifiedFraction', {
                          done: badge.stampsCount,
                          total: badge.requiredStamps,
                        })}
                      </span>
                      <span>{badge.progressPercent}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#102E2A]/10 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${badge.progressPercent}%`,
                          backgroundColor: badge.accentHex,
                        }}
                      />
                    </div>
                  </div>
                )}
              </motion.article>
            );
          })}
        </div>
      </section>

      <DigitalBadgeModal badge={selectedBadge} onClose={() => setSelectedBadge(null)} />
    </div>
  );
};
