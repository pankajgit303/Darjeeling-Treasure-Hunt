import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  Bot,
  Brain,
  Camera,
  CheckCircle2,
  Coins,
  Compass,
  HelpCircle,
  Lightbulb,
  MapPin,
  Mountain,
  Puzzle,
  Sparkles,
  TrainFront,
  Trophy,
} from 'lucide-react';
import { motion } from 'motion/react';
import { ACHIEVEMENT_BADGES, FESTIVAL_REWARDS } from '../data/darjeelingLocations';
import { LOGIC_CHALLENGES } from '../data/logicChallenges';
import { useQuestStore } from '../store/questStore';
import { DifficultyLevel, LogicChallenge } from '../types/quest';
import { computeCompletionPercent, normalizeAnswer } from '../utils/questLogic';
import { LocationArtwork } from './LocationArtwork';
import { ToyTrain3D } from './three/ToyTrain3D';

export const HomePage: React.FC = () => {
  const {
    locations,
    stamps,
    player,
    preferredDifficulty,
    solvedLogicIds,
    liveConditions,
    setActiveView,
    setPostAuthView,
    setAuthModalOpen,
    selectLocation,
    completeLogicChallenge,
  } = useQuestStore();

  const [difficultyFilter, setDifficultyFilter] = useState<'All' | DifficultyLevel>('All');
  const [logicInputs, setLogicInputs] = useState<Record<string, string>>({});
  const [logicHintsOpen, setLogicHintsOpen] = useState<Record<string, boolean>>({});
  const [logicFeedback, setLogicFeedback] = useState<
    Record<string, { ok: boolean; message: string }>
  >({});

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

  const handleSubmitLogic = (challenge: LogicChallenge) => {
    const rawGuess = (logicInputs[challenge.id] || '').trim();
    if (!rawGuess) {
      setLogicFeedback((prev) => ({
        ...prev,
        [challenge.id]: { ok: false, message: 'Select or enter an answer first.' },
      }));
      return;
    }
    const normalizedGuess = normalizeAnswer(rawGuess);
    const validAnswers = [challenge.correctAnswer, ...(challenge.acceptedAliases || [])].map(
      normalizeAnswer
    );
    const isCorrect = validAnswers.includes(normalizedGuess);
    if (!isCorrect) {
      setLogicFeedback((prev) => ({
        ...prev,
        [challenge.id]: {
          ok: false,
          message: 'Not quite! Toggle the hint or re-check the numbers and wording.',
        },
      }));
      return;
    }
    const newlyAwarded = completeLogicChallenge(challenge.id, challenge.xpReward);
    setLogicFeedback((prev) => ({
      ...prev,
      [challenge.id]: {
        ok: true,
        message: newlyAwarded
          ? player
            ? `Correct! +${challenge.xpReward} Credits added. ${challenge.explanation}`
            : `Correct! Sign in anytime to bank bonus credits. ${challenge.explanation}`
          : challenge.explanation,
      },
    }));
  };

  return (
    <div className="space-y-16 pb-16 overflow-x-hidden">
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

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20 grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="lg:col-span-7 min-w-0 space-y-6 text-[#F5F1E8]"
          >
            <p className="text-xs sm:text-sm font-semibold tracking-[0.18em] uppercase text-[#FFB800]">
              CLOUDSPIRE – DARJEELING · 20 Heritage Mysteries
            </p>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.06] tracking-tight">
              Every Mountain Hides a Mystery.
            </h1>

            <p className="text-base sm:text-lg text-[#F5F1E8]/85 max-w-2xl leading-relaxed">
              Solve unique riddles in any order, reveal hidden Darjeeling destinations, reach within
              100 metres with live GPS routing, verify by photo, and earn 6 Cloudspire Badges &amp;
              your personalised Completion Certificate.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleStartAdventure}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#FFB800] text-[#030712] font-bold text-sm sm:text-base hover:bg-[#e5a600] shadow-lg transition-colors"
              >
                <span>Start Your Adventure</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleExploreMap}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl border border-[#F5F1E8]/35 bg-[#102E2A]/70 text-[#F5F1E8] font-semibold text-sm sm:text-base hover:bg-[#102E2A] transition-colors"
              >
                <MapPin className="w-4 h-4 text-[#10B981]" />
                <span>Explore 20 Mysteries</span>
              </button>
            </div>

            {/* Key Live Expedition Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-white/15">
              {[
                {
                  label:
                    customCount > 0
                      ? `Mysteries · +${customCount} Custom`
                      : 'Hidden Destinations',
                  value: `${locations.length} Sites`,
                  live: true,
                },
                {
                  label: liveConditions ? `Live · ${liveConditions.conditionLabel}` : 'Summit Altitude',
                  value: liveConditions ? `${liveConditions.temperatureC}°C` : '2,590 m',
                  live: false,
                },
                { label: '100m GPS Geofence', value: '6 Badges', live: false },
                {
                  label: 'Sunrise (IST)',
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
                  Live 3D Darjeeling Toy Train Diorama
                </span>
                <span className="font-mono-tabular text-[#10B981]">DHR 1881</span>
              </div>
              <div className="h-[260px] sm:h-[300px]">
                <ToyTrain3D />
              </div>
              <p className="text-xs text-[#F5F1E8]/70 pt-2">
                Narrow-gauge steam heritage meets Gemini AI riddles, 100m GPS trails, and logic challenges.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Explorer Live Progress, Credits & Achievements Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-5 sm:p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#10B981]">
                {player ? `Welcome back, ${player.username}` : 'CLOUDSPIRE Progress Tracker'}
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold">
                {player
                  ? `${stamps.length} of ${locations.length} Mysteries Verified (${completionPct}%)`
                  : 'Sign In to Track Verified Mysteries, Credits & 6 Cloudspire Badges'}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFB800]/15 border border-[#FFB800]/35 text-xs font-mono-tabular font-bold text-[#b47b00] dark:text-[#FFB800]">
                <Coins className="w-4 h-4 text-[#FFB800]" />
                {player?.xp ?? 0} Credits
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#10B981]/15 border border-[#10B981]/35 text-xs font-mono-tabular font-bold text-[#10B981]">
                <Award className="w-4 h-4" />
                {earnedBadgesCount}/6 Badges
              </span>
              <a
                href="#logic-section"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#8B5CF6] text-white text-xs font-semibold hover:opacity-90"
              >
                <Brain className="w-3.5 h-3.5" />
                Logic Challenges ({solvedLogicIds.length}/{LOGIC_CHALLENGES.length})
              </a>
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

      {/* Clearly Visible Logic Section on Home Screen */}
      <section id="logic-section" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#8B5CF6] flex items-center gap-1.5">
              <Brain className="w-3.5 h-3.5" />
              CLOUDSPIRE Logic Arena
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1">
              Interactive Logic Puzzles, Brain Teasers &amp; Reasoning
            </h2>
            <p className="text-xs sm:text-sm text-[#030712]/70 dark:text-[#F5F1E8]/70 mt-1">
              Sharpen your mind between mountain checkpoints and earn bonus credits for every solved challenge.
            </p>
          </div>
          <span className="px-3 py-1.5 rounded-xl border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 text-xs font-mono-tabular font-semibold text-[#8B5CF6]">
            {solvedLogicIds.length}/{LOGIC_CHALLENGES.length} Logic Solved
          </span>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {LOGIC_CHALLENGES.map((challenge) => {
            const isSolved = solvedLogicIds.includes(challenge.id);
            const fb = logicFeedback[challenge.id];
            const showHint = Boolean(logicHintsOpen[challenge.id]);
            const selectedVal = logicInputs[challenge.id] || '';
            return (
              <article
                key={challenge.id}
                className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isSolved
                    ? 'border-[#10B981]/45 bg-[#10B981]/8 dark:bg-[#10B981]/10'
                    : 'border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#8B5CF6]">
                      {challenge.category === 'Puzzle' ? (
                        <Puzzle className="w-3.5 h-3.5" />
                      ) : challenge.category === 'Brain Teaser' ? (
                        <Lightbulb className="w-3.5 h-3.5 text-[#FFB800]" />
                      ) : (
                        <Brain className="w-3.5 h-3.5" />
                      )}
                      {challenge.category}
                    </span>
                    <span className="font-mono-tabular font-bold text-[#FFB800]">
                      {isSolved ? 'Solved' : `+${challenge.xpReward} Credits`}
                    </span>
                  </div>

                  <h3 className="font-display text-base font-bold">{challenge.title}</h3>
                  <p className="text-xs text-[#030712]/80 dark:text-[#F5F1E8]/80 leading-relaxed">
                    {challenge.prompt}
                  </p>

                  {challenge.inputType === 'choice' && challenge.choices ? (
                    <div className="grid grid-cols-1 gap-1.5 pt-1">
                      {challenge.choices.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          disabled={isSolved}
                          onClick={() =>
                            setLogicInputs((prev) => ({ ...prev, [challenge.id]: opt }))
                          }
                          className={`text-left px-3 py-2 rounded-lg text-xs border transition-colors ${
                            selectedVal === opt || (isSolved && opt === challenge.correctAnswer)
                              ? 'bg-[#102E2A] text-[#F5F1E8] border-[#FFB800] dark:bg-[#FFB800] dark:text-[#030712] font-semibold'
                              : 'border-[#102E2A]/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <input
                      type="text"
                      disabled={isSolved}
                      value={isSolved ? challenge.correctAnswer : selectedVal}
                      onChange={(e) =>
                        setLogicInputs((prev) => ({ ...prev, [challenge.id]: e.target.value }))
                      }
                      placeholder="Enter your numeric or short answer..."
                      className="w-full px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-white dark:bg-[#030712] focus:outline-none focus:ring-1 focus:ring-[#FFB800]"
                    />
                  )}

                  {showHint && (
                    <p className="p-2.5 rounded-lg bg-[#8B5CF6]/10 border border-[#8B5CF6]/25 text-[11px] text-[#030712]/85 dark:text-[#F5F1E8]/85">
                      Hint: {challenge.hint}
                    </p>
                  )}

                  {(fb || isSolved) && (
                    <p
                      className={`p-2.5 rounded-lg text-[11px] leading-relaxed flex items-start gap-1.5 ${
                        isSolved || fb?.ok
                          ? 'bg-[#10B981]/12 text-[#10B981] border border-[#10B981]/30'
                          : 'bg-red-500/12 text-red-500 border border-red-500/30'
                      }`}
                    >
                      {(isSolved || fb?.ok) && <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />}
                      <span>{fb?.message || challenge.explanation}</span>
                    </p>
                  )}
                </div>

                {!isSolved && (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#102E2A]/10 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() =>
                        setLogicHintsOpen((prev) => ({
                          ...prev,
                          [challenge.id]: !prev[challenge.id],
                        }))
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#8B5CF6] hover:underline"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      {showHint ? 'Hide Hint' : 'Show Hint'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSubmitLogic(challenge)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#FFB800] text-[#030712] text-xs font-bold hover:bg-[#e5a600]"
                    >
                      Check Answer
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Featured Real-World Darjeeling Destinations (20 Mysteries, Any Order, Non-Spoiling) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#10B981]">
              Solve in Any Order · Names Hidden Until Decoded
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1">
              {locations.length} Hidden Darjeeling Mysteries
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#102E2A]/10 dark:bg-white/5 text-xs">
              {(['All', 'Easy', 'Hard', 'Extreme'] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setDifficultyFilter(level)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                    difficultyFilter === level
                      ? 'bg-[#102E2A] text-[#F5F1E8] dark:bg-[#FFB800] dark:text-[#030712]'
                      : 'text-[#030712]/70 dark:text-[#F5F1E8]/70 hover:text-[#030712] dark:hover:text-[#F5F1E8]'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleExploreMap}
              className="text-xs sm:text-sm font-semibold text-[#102E2A] dark:text-[#FFB800] hover:underline inline-flex items-center gap-1 ml-1"
            >
              Open Mysteries Workspace <ArrowRight className="w-4 h-4" />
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
                        #{loc.order} · {loc.difficulty}
                      </span>
                      <span className="text-[#FFB800] font-semibold">+{loc.baseXp} Credits</span>
                    </div>
                    <h3 className="font-display text-base font-bold text-[#030712] dark:text-[#F5F1E8]">
                      {isUnlocked ? loc.name : `Mystery #${loc.order}`}
                    </h3>
                    <p className="text-xs text-[#030712]/70 dark:text-[#F5F1E8]/70 leading-relaxed line-clamp-3">
                      {isUnlocked ? loc.historySummary : `“${loc.defaultRiddles[activeDiff]}”`}
                    </p>
                  </div>
                </div>

                <div className="px-4 pb-4 pt-2 flex items-center justify-between border-t border-[#102E2A]/10 dark:border-white/10 text-xs">
                  <span className="font-mono-tabular text-[#030712]/65 dark:text-[#F5F1E8]/65">
                    {isUnlocked ? `${loc.elevationMeters} m · Verified` : 'Location Hidden'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleExploreLocation(loc.id)}
                    className="font-semibold text-[#10B981] hover:underline inline-flex items-center gap-1"
                  >
                    {isUnlocked ? 'View Stamp' : 'Solve Mystery'} <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Gameplay Instructions & AI Capabilities */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-2 gap-8">
        <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2 text-[#FFB800] text-xs font-semibold uppercase tracking-wider">
            <Compass className="w-4 h-4" />
            <span>How to Play</span>
          </div>
          <h2 className="font-display text-2xl font-bold">Four Steps to Cloudspire Champion</h2>
          <ol className="space-y-4 text-sm">
            {[
              {
                step: '01',
                title: 'Choose Any Mystery & Difficulty',
                desc: 'Pick any of the 20 mysteries in any order across Easy, Hard, or Extreme tiers, solo or with a team.',
              },
              {
                step: '02',
                title: 'Decode the Clues First',
                desc: 'Destination names and maps remain secret until you solve the mystery answer accurately.',
              },
              {
                step: '03',
                title: 'Follow GPS Route Within 100 Metres',
                desc: 'Navigate via Walking, Bike, or Car mode. Once within 100m, camera and gallery verification unlock.',
              },
              {
                step: '04',
                title: 'Verify Photo, Earn Credits & Collect 6 Badges',
                desc: 'Claim verified credits once per site, unlock 6 milestone badges, and earn your 20/20 Completion Certificate.',
              },
            ].map((item) => (
              <li key={item.step} className="flex gap-3.5">
                <span className="font-mono-tabular text-xs font-bold text-[#FFB800] pt-0.5">
                  {item.step}
                </span>
                <div>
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
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-[#102E2A] text-[#F5F1E8] p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2 text-[#FFB800] text-xs font-semibold uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>Gemini AI Architecture</span>
            </div>
            <h2 className="font-display text-2xl font-bold">Real AI Clues, GPS &amp; Photo Verification</h2>
            <div className="grid sm:grid-cols-3 gap-3 pt-2 text-xs">
              <div className="p-3.5 rounded-xl bg-white/8 border border-white/10 space-y-1.5">
                <Mountain className="w-4 h-4 text-[#FFB800]" />
                <p className="font-semibold">Dynamic Riddle Engine</p>
                <p className="text-[#F5F1E8]/75">20 non-spoiling clues across Easy, Hard, Extreme.</p>
              </div>
              <div className="p-3.5 rounded-xl bg-white/8 border border-white/10 space-y-1.5">
                <Camera className="w-4 h-4 text-[#10B981]" />
                <p className="font-semibold">100m Photo Scanner</p>
                <p className="text-[#F5F1E8]/75">Camera &amp; gallery photo check fused with GPS.</p>
              </div>
              <div className="p-3.5 rounded-xl bg-white/8 border border-white/10 space-y-1.5">
                <Bot className="w-4 h-4 text-[#8B5CF6]" />
                <p className="font-semibold">Cloudspire AI Bot</p>
                <p className="text-[#F5F1E8]/75">Centered 4-language assistant for clues &amp; history.</p>
              </div>
            </div>
          </div>

          {/* Cloudspire Rewards & 6 Badges Summary */}
          <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#FFB800]" />
                6 Cloudspire Milestone Rewards
              </h3>
              <button
                type="button"
                onClick={() => setActiveView('passport')}
                className="text-xs font-semibold text-[#10B981] hover:underline"
              >
                View 6 Badges
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {FESTIVAL_REWARDS.map((rw) => (
                <div
                  key={rw.id}
                  className="p-3.5 rounded-xl border border-[#102E2A]/10 dark:border-white/10 bg-[#F5F1E8]/60 dark:bg-[#030712] text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-semibold">
                    <span className="text-[#FFB800]">{rw.tier}</span>
                    <span className="font-mono-tabular">{rw.requiredStamps} Mysteries</span>
                  </div>
                  <p className="font-semibold text-[#030712] dark:text-[#F5F1E8]">{rw.title}</p>
                  <p className="text-[#030712]/70 dark:text-[#F5F1E8]/70">{rw.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 border-t border-[#102E2A]/15 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#030712]/70 dark:text-[#F5F1E8]/70">
        <div className="flex items-center gap-2">
          <Award className="w-4 h-4 text-[#FFB800]" />
          <span>CLOUDSPIRE – DARJEELING — Discover. Decode. Explore.</span>
        </div>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setActiveView('quest')}
            className="hover:underline"
          >
            Mysteries
          </button>
          <button
            type="button"
            onClick={() => setActiveView('leaderboard')}
            className="hover:underline"
          >
            Top 10 Ranks
          </button>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="hover:underline"
          >
            Organizer / Explorer Sign In
          </button>
        </div>
      </footer>
    </div>
  );
};
