import React, { useMemo, useState } from 'react';
import { Award, Check, CheckCircle2, Compass, Crown, Download, Eye, Lock, MapPin, Mountain, Share2 } from 'lucide-react';
import { motion } from 'motion/react';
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
  const { player, locations, stamps, selectLocation, setActiveView, setPostAuthView, setAuthModalOpen, startGuestSession } = useQuestStore();
  const stampMap = new Map(stamps.map((s) => [s.locationId, s]));
  const completionPct = computeCompletionPercent(stamps.length, locations.length);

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
        <h1 className="font-display text-3xl font-bold">Cloudspire Badges & Passport</h1>
        <p className="text-sm text-[#030712]/75 dark:text-[#F5F1E8]/75 max-w-md mx-auto">
          Sign in with Google or Email & Password to track your 6 milestone badges, verified mystery stamps, and final 20/20 Completion Certificate.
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
            Sign In with Email or Google
          </button>
          <button
            type="button"
            onClick={() => {
              startGuestSession();
            }}
            className="px-6 py-2.5 rounded-xl border border-[#FFB800]/50 bg-[#FFB800]/12 text-[#102E2A] dark:text-[#FFB800] font-bold text-sm hover:bg-[#FFB800]/20 transition-colors"
          >
            Continue as Guest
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
            <span>CLOUDSPIRE – DARJEELING · Badges & Passport</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold truncate">
            {player.username}
          </h1>
          <p className="font-mono-tabular text-xs text-[#F5F1E8]/80 break-words">
            Passport {player.passportId} · {player.xp} Credits · {stamps.length}/{locations.length} Verified ({completionPct}%) · {earnedBadges.length}/6 Badges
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
                      ? 'FINAL BADGE Unlocked'
                      : `Badge ${highestEarnedBadge.completedLevel}/6 Earned`}
                  </p>
                  <p className="font-display text-sm sm:text-base font-bold text-white truncate">
                    {highestEarnedBadge.achievementTitle}
                  </p>
                  <p className="text-[11px] text-[#F5F1E8]/70 truncate">
                    {highestEarnedBadge.recipientName} · {earnedBadges.length} of 6 badges unlocked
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
                  <span>Download Badge</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void handleShareBadge(highestEarnedBadge, 'header');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-2.5 rounded-xl border border-[#F5F1E8]/25 text-xs font-semibold text-[#F5F1E8] hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800]"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedBadge(highestEarnedBadge)}
                  aria-label="Inspect highest earned digital badge"
                  className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-2.5 rounded-xl border border-[#F5F1E8]/20 text-xs font-semibold text-[#F5F1E8]/85 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800]"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview</span>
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
                Badge 1 · First Step In Progress
              </p>
              <p className="text-xs text-[#F5F1E8]/80">
                {nextBadge ? nextBadge.progressLabel : 'Verify your first mystery photo within 100 m to unlock First Step.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveView('quest')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FFB800] text-[#030712] font-bold text-xs hover:bg-[#e5a600] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Compass className="w-4 h-4" />
              <span>Unlock First Step</span>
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
                  Official 20/20 Completion Certificate Unlocked
                </span>
                <h2 id="completion-certificate-heading" className="font-adventure text-2xl sm:text-3xl font-bold">
                  Certificate of Completion · {certificate.recipientName}
                </h2>
                <p className="text-xs sm:text-sm text-[#F5F1E8]/80">
                  Completed all {certificate.completedCount}/{certificate.totalLocations} mysteries across CLOUDSPIRE – DARJEELING on{' '}
                  <strong className="text-[#FFB800]">{certificate.formattedDate}</strong> · {certificate.totalCredits} Credits · Passport {certificate.passportId}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => downloadCompletionCertificatePng(certificate)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FFB800] text-[#030712] font-bold text-xs hover:bg-[#e5a600] transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Certificate PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void handleShareCertificate();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#F5F1E8]/25 text-[#F5F1E8] text-xs font-semibold hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Share Certificate</span>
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
                Personalised 20/20 Completion Certificate
              </p>
              <h2 id="completion-certificate-heading" className="font-display text-lg font-bold">
                Complete all 20 mysteries to unlock your Certificate
              </h2>
              <p className="text-xs text-[#030712]/70 dark:text-[#F5F1E8]/70">
                Currently {stamps.length} of {locations.length} mysteries photo-verified. Finishing all 20 unlocks the Ultimate Cloudspire Champion FINAL BADGE and your downloadable &amp; shareable certificate.
              </p>
            </div>
            <div className="font-mono-tabular text-xs font-bold text-[#10B981] shrink-0">
              {stamps.length}/{locations.length} Verified
            </div>
          </div>
        )}
      </section>

      {/* Six Milestone Badges */}
      <section className="space-y-4" aria-labelledby="digital-badges-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="digital-badges-heading" className="font-display text-xl font-bold">
              Six Cloudspire Milestone Badges
            </h2>
            <p className="text-xs text-[#030712]/70 dark:text-[#F5F1E8]/70 mt-0.5">
              Unlocked automatically after verified mystery completions · Download high-resolution PNG cards or share your rank
            </p>
          </div>
          <p className="font-mono-tabular text-xs font-semibold text-[#10B981]">
            {earnedBadges.length} of 6 Badges Earned
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {levelBadges.map((badge) => {
            const feedback = shareFeedbackMap[badge.id];
            const earnedDate = badge.earnedAt
              ? new Date(badge.earnedAt).toLocaleDateString('en-US', {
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
                        ? 'FINAL BADGE · 20 Mysteries'
                        : `Badge ${badge.completedLevel}/6 · ${badge.requiredStamps} ${badge.requiredStamps === 1 ? 'Mystery' : 'Mysteries'}`}
                    </p>
                    <h3 className="font-display text-base font-bold leading-snug">
                      {badge.achievementTitle}
                    </h3>
                    <p className="text-xs font-medium text-[#030712]/75 dark:text-[#F5F1E8]/75">
                      {badge.earned ? `Awarded to ${badge.recipientName}` : badge.rankLabel}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-[#030712]/70 dark:text-[#F5F1E8]/70 leading-relaxed">
                  {badge.achievementSummary}
                </p>

                {badge.earned ? (
                  <div className="space-y-3 pt-3 border-t border-[#102E2A]/10 dark:border-white/10">
                    <p className="font-mono-tabular text-[11px] text-[#030712]/70 dark:text-[#F5F1E8]/70">
                      {badge.stampsCount}/{badge.totalLocations} Mysteries · {badge.currentXp} Credits · Issued {earnedDate}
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
                        <span>Download</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void handleShareBadge(badge, badge.id);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#102E2A]/20 dark:border-white/15 text-xs font-semibold hover:bg-[#102E2A]/5 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800]"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Share</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedBadge(badge)}
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold text-[#030712]/70 dark:text-[#F5F1E8]/75 hover:text-[#FFB800] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800]"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 pt-3 border-t border-[#102E2A]/10 dark:border-white/10">
                    <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#030712]/70 dark:text-[#F5F1E8]/70">
                      <span>{badge.progressLabel}</span>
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

      {/* 20 Verified Mystery Passport Stamps */}
      <section className="space-y-4" aria-labelledby="passport-stamps-heading">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="passport-stamps-heading" className="font-display text-xl font-bold">
            20 Mystery Passport Stamps
          </h2>
          <p className="font-mono-tabular text-xs text-[#030712]/70 dark:text-[#F5F1E8]/70">
            {stamps.length} of {locations.length} Mysteries Photo-Verified
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {locations.map((loc) => {
            const stamp = stampMap.get(loc.id);
            return (
              <motion.div
                key={loc.id}
                initial={{ opacity: 0.85, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 ${
                  stamp
                    ? 'bg-white dark:bg-[#0B1416] border-[#FFB800]/60 shadow-md'
                    : 'bg-[#F5F1E8]/40 dark:bg-[#081012] border-dashed border-[#102E2A]/25 dark:border-white/15'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono-tabular text-xs text-[#FFB800] font-semibold">
                      Mystery #{loc.order} · {loc.difficulty}
                    </p>
                    <h3 className="font-display text-base sm:text-lg font-bold mt-0.5 break-words">
                      {stamp ? loc.name : `Mystery Destination #${loc.order}`}
                    </h3>
                    <p className="text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65">
                      {stamp ? loc.subtitle : 'Solve clue, arrive within 100 m & verify photo'}
                    </p>
                  </div>

                  <div
                    className={`w-14 h-14 rounded-full border-2 flex flex-col items-center justify-center shrink-0 text-[10px] font-mono-tabular font-bold ${
                      stamp
                        ? 'border-[#10B981] text-[#10B981] bg-[#10B981]/10 -rotate-12'
                        : 'border-[#102E2A]/20 dark:border-white/15 text-[#030712]/40 dark:text-[#F5F1E8]/40'
                    }`}
                  >
                    {stamp ? <CheckCircle2 className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                    <span>{stamp ? 'VERIFIED' : 'LOCKED'}</span>
                  </div>
                </div>

                {stamp ? (
                  <div className="p-3 rounded-xl bg-[#102E2A]/10 dark:bg-[#102E2A]/45 text-xs space-y-1">
                    <p className="font-mono-tabular font-semibold text-[#10B981]">
                      Stamp: {stamp.stampCode} · +{stamp.xpAwarded} Credits
                    </p>
                    <p className="text-[#030712]/75 dark:text-[#F5F1E8]/75">
                      Photo-verified on {new Date(stamp.unlockedAt).toLocaleDateString()}
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center justify-between pt-2 border-t border-[#102E2A]/10 dark:border-white/10 text-xs">
                    <span className="inline-flex items-center gap-1 text-[#030712]/65 dark:text-[#F5F1E8]/65">
                      <Mountain className="w-3.5 h-3.5" />
                      +{loc.baseXp} Credits
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        selectLocation(loc.id);
                        setActiveView('quest');
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-[#FFB800] hover:underline whitespace-nowrap shrink-0"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>Solve Mystery</span>
                    </button>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      </section>

      <DigitalBadgeModal badge={selectedBadge} onClose={() => setSelectedBadge(null)} />
    </div>
  );
};
