import React from 'react';
import {
  ArrowRight,
  Award,
  Bot,
  Camera,
  Compass,
  MapPin,
  Mountain,
  Sparkles,
  TrainFront,
  Trophy,
} from 'lucide-react';
import { motion } from 'motion/react';
import { FESTIVAL_REWARDS } from '../data/darjeelingLocations';
import { useQuestStore } from '../store/questStore';
import { LocationArtwork } from './LocationArtwork';
import { ToyTrain3D } from './three/ToyTrain3D';

export const HomePage: React.FC = () => {
  const {
    locations,
    stamps,
    player,
    liveConditions,
    setActiveView,
    setPostAuthView,
    setAuthModalOpen,
    selectLocation,
  } = useQuestStore();

  const unlockedIds = new Set(stamps.map((s) => s.locationId));

  const customCount = Math.max(0, locations.length - 9);

  const handleStartAdventure = () => {
    if (player) {
      setActiveView('dashboard');
    } else {
      setPostAuthView('dashboard');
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
    <div className="space-y-20 pb-20 overflow-x-hidden">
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

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-24 grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="lg:col-span-7 min-w-0 space-y-6 text-[#F5F1E8]"
          >
            <p className="text-xs sm:text-sm font-semibold tracking-[0.18em] uppercase text-[#FFB800]">
              Darjeeling Himalayan Heritage · AI Treasure Hunt
            </p>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.06] tracking-tight">
              Every Mountain Hides a Mystery.
            </h1>

            <p className="text-base sm:text-lg text-[#F5F1E8]/85 max-w-2xl leading-relaxed">
              Solve AI-powered riddles, uncover hidden mystery checkpoints across Darjeeling, click
              a photo to verify your location, and earn points to climb the leaderboard.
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
                <span>Explore the Map</span>
              </button>
            </div>

            {/* Key Live Expedition Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-white/15">
              {[
                {
                  label:
                    customCount > 0
                      ? `Checkpoints · +${customCount} Custom`
                      : 'Heritage Checkpoints',
                  value: `${locations.length} Sites`,
                  live: true,
                },
                {
                  label: liveConditions ? `Live · ${liveConditions.conditionLabel}` : 'Summit Altitude',
                  value: liveConditions ? `${liveConditions.temperatureC}°C` : '2,590 m',
                  live: false,
                },
                { label: 'EN · বাংলা · हिं · ने', value: '4 Languages', live: false },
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
                Narrow-gauge steam heritage meets Gemini AI riddles and real-world GPS trails.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Real-World Darjeeling Destinations */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#10B981]">
              Mystery Himalayan Trail
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1">
              {locations.length} Hidden Treasure Checkpoints
            </h2>
          </div>
          <button
            type="button"
            onClick={handleExploreMap}
            className="text-sm font-semibold text-[#102E2A] dark:text-[#FFB800] hover:underline inline-flex items-center gap-1"
          >
            Open Live GPS Map <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {locations.map((loc) => {
            const isUnlocked = unlockedIds.has(loc.id);
            const activeDiff = player?.difficulty || 'Explorer';
            return (
              <article
                key={loc.id}
                className="group rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] overflow-hidden flex flex-col justify-between shadow-sm hover:border-[#FFB800]/60 transition-colors"
              >
                <div>
                  <div className="h-44 overflow-hidden relative">
                    <LocationArtwork
                      location={loc}
                      revealed={isUnlocked}
                      className="group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                  <div className="p-5 space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono-tabular text-[#102E2A]/70 dark:text-[#F5F1E8]/70">
                      <span>
                        #{loc.order} · {loc.difficulty}
                      </span>
                      <span className="text-[#FFB800] font-semibold">+{loc.baseXp} XP</span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#030712] dark:text-[#F5F1E8]">
                      {isUnlocked ? loc.name : `Mystery Checkpoint #${loc.order}`}
                    </h3>
                    <p className="text-xs text-[#030712]/70 dark:text-[#F5F1E8]/70 leading-relaxed line-clamp-2">
                      {isUnlocked ? loc.historySummary : `“${loc.defaultRiddles[activeDiff]}”`}
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-2 flex items-center justify-between border-t border-[#102E2A]/10 dark:border-white/10 text-xs">
                  <span className="font-mono-tabular text-[#030712]/65 dark:text-[#F5F1E8]/65">
                    {isUnlocked
                      ? `${loc.elevationMeters} m · ${loc.coords.lat.toFixed(3)}°N`
                      : `${loc.elevationMeters} m · Location Hidden`}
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
          <h2 className="font-display text-2xl font-bold">Four Steps to Legendary Status</h2>
          <ol className="space-y-4 text-sm">
            {[
              {
                step: '01',
                title: 'Select Mode & Difficulty',
                desc: 'Play Solo, join a Team Adventure, or compete in the Expedition Challenge across Beginner, Explorer, or Legendary tiers.',
              },
              {
                step: '02',
                title: 'Solve AI-Powered Riddles',
                desc: 'Every checkpoint stays hidden as a mystery. Decode poetic AI clues in English, Bengali, Hindi, or Nepali to uncover where to go.',
              },
              {
                step: '03',
                title: 'Visit the Location & Click a Photo',
                desc: 'Travel to the real-world spot, press Verify Location, and submit a photo of the landmark for Gemini Vision verification.',
              },
              {
                step: '04',
                title: 'Earn Points & Climb the Leaderboard',
                desc: 'Receive your XP credit and passport stamp after photo submission, unlock 3D treasures, and rise on the explorer leaderboard.',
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
            <h2 className="font-display text-2xl font-bold">Built with Real Multimodal AI</h2>
            <div className="grid sm:grid-cols-3 gap-3 pt-2 text-xs">
              <div className="p-3.5 rounded-xl bg-white/8 border border-white/10 space-y-1.5">
                <Mountain className="w-4 h-4 text-[#FFB800]" />
                <p className="font-semibold">Dynamic Riddle Engine</p>
                <p className="text-[#F5F1E8]/75">Server-verified clues & cultural explanations.</p>
              </div>
              <div className="p-3.5 rounded-xl bg-white/8 border border-white/10 space-y-1.5">
                <Camera className="w-4 h-4 text-[#10B981]" />
                <p className="font-semibold">AI Landmark Scanner</p>
                <p className="text-[#F5F1E8]/75">Photo recognition fused with GPS geofencing.</p>
              </div>
              <div className="p-3.5 rounded-xl bg-white/8 border border-white/10 space-y-1.5">
                <Bot className="w-4 h-4 text-[#8B5CF6]" />
                <p className="font-semibold">QuestBot Guide</p>
                <p className="text-[#F5F1E8]/75">4-language assistant for history & hints.</p>
              </div>
            </div>
          </div>

          {/* Festival Rewards */}
          <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#FFB800]" />
                Himalayan Explorer Rewards
              </h3>
              <button
                type="button"
                onClick={() => setActiveView('passport')}
                className="text-xs font-semibold text-[#10B981] hover:underline"
              >
                Open Passport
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
                    <span className="font-mono-tabular">{rw.requiredStamps} Stamps</span>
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
          <span>Darjeeling Quest AI — Discover. Decode. Explore.</span>
        </div>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setActiveView('quest')}
            className="hover:underline"
          >
            Explore Map
          </button>
          <button
            type="button"
            onClick={() => setActiveView('leaderboard')}
            className="hover:underline"
          >
            Leaderboard
          </button>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="hover:underline"
          >
            Organizer / Player Sign In
          </button>
        </div>
      </footer>
    </div>
  );
};
