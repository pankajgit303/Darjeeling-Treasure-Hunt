import React, { useEffect, useState } from 'react';
import { Compass, SkipForward, TrainFront } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslation } from '../i18n/useTranslation';

interface LoadingScreenProps {
  onComplete: () => void;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);
  const { t } = useTranslation();

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setProgress(100);
      const timer = window.setTimeout(onComplete, 180);
      return () => window.clearTimeout(timer);
    }

    const startTime = Date.now();
    const duration = 2200;

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgress(pct);
      if (pct >= 100) {
        window.clearInterval(interval);
        window.setTimeout(onComplete, 260);
      }
    }, 35);

    return () => window.clearInterval(interval);
  }, [onComplete]);

  return (
    <div
      data-testid="loading-screen"
      className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#030712] text-[#F5F1E8]"
    >
      {/* Atmospheric Mountain Backdrop & Mist */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 28%, rgba(16, 46, 42, 0.72), rgba(3, 7, 12, 0.96) 72%)',
          }}
        />
        {/* Moving Clouds */}
        <div className="animate-cloud-slow absolute top-14 left-[8%] w-64 h-16 rounded-full bg-[#F5F1E8]/8 blur-2xl" />
        <div className="animate-cloud-slow absolute top-28 right-[12%] w-80 h-20 rounded-full bg-[#FFB800]/10 blur-3xl" />

        {/* Layered Himalayan Mountain Silhouettes */}
        <svg
          viewBox="0 0 1440 420"
          className="absolute bottom-24 left-0 w-full h-[300px] sm:h-[360px]"
          preserveAspectRatio="none"
        >
          <motion.path
            initial={{ x: -18 }}
            animate={{ x: 0 }}
            transition={{ duration: 2.2, ease: 'easeOut' }}
            d="M0 320 L180 140 L340 245 L560 88 L780 215 L1010 98 L1240 210 L1440 130 L1440 420 L0 420 Z"
            fill="#102E2A"
            fillOpacity="0.65"
          />
          <motion.path
            initial={{ x: 22 }}
            animate={{ x: 0 }}
            transition={{ duration: 2.2, ease: 'easeOut' }}
            d="M0 350 L210 210 L420 295 L680 155 L920 270 L1180 170 L1440 250 L1440 420 L0 420 Z"
            fill="#0A1D1B"
          />
          <path
            d="M0 385 Q720 355 1440 385"
            stroke="#FFB800"
            strokeOpacity="0.35"
            strokeWidth="3"
            fill="none"
            strokeDasharray="10 8"
          />
        </svg>

        {/* Drifting Fog Layer */}
        <div className="animate-mist absolute bottom-20 left-0 right-0 h-28 bg-gradient-to-t from-[#030712] via-[#F5F1E8]/10 to-transparent" />
      </div>

      {/* Top Strip */}
      <header className="relative z-10 flex items-center justify-between gap-2 px-4 py-4 sm:px-10 sm:py-5">
        <div className="flex items-center gap-2 min-w-0 text-xs sm:text-sm font-semibold tracking-wide text-[#F5F1E8]/85">
          <Compass className="w-4 h-4 sm:w-5 sm:h-5 text-[#FFB800] animate-spin shrink-0" style={{ animationDuration: '9s' }} />
          <span className="truncate">{t('loading.header')}</span>
        </div>

        <button
          type="button"
          onClick={onComplete}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/20 text-xs font-semibold text-[#F5F1E8] hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
        >
          <SkipForward className="w-3.5 h-3.5 text-[#FFB800]" />
          {t('loading.skipIntro')}
        </button>
      </header>

      {/* Center Brand & Animated Toy Train */}
      <div className="relative z-10 flex flex-col items-center justify-center px-4 sm:px-6 text-center">
        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#102E2A] border border-[#FFB800]/50 flex items-center justify-center shadow-2xl mb-4 sm:mb-6">
          <Compass className="w-8 h-8 sm:w-9 sm:h-9 text-[#FFB800]" />
        </div>

        <h1 className="font-display text-2xl sm:text-5xl font-bold tracking-tight text-[#F5F1E8]">
          {t('brand.full')}
        </h1>
        <p className="mt-2 font-adventure text-xs sm:text-base tracking-[0.18em] sm:tracking-[0.22em] uppercase text-[#FFB800]">
          {t('loading.tagline')}
        </p>

        {/* Animated Toy Train Moving Along Narrow-Gauge Track */}
        <div className="relative w-full max-w-xl mt-8 sm:mt-10 h-14 overflow-hidden border-b border-[#FFB800]/40">
          <motion.div
            initial={{ x: '-10%' }}
            animate={{ x: `${Math.min(82, progress * 0.82)}%` }}
            transition={{ ease: 'linear', duration: 0.1 }}
            className="absolute bottom-1 left-0 flex items-center gap-2 text-[#FFB800]"
          >
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#102E2A] border border-[#FFB800]/50 shadow-lg">
              <TrainFront className="w-5 h-5 text-[#FFB800]" />
              <span className="text-xs font-semibold text-[#F5F1E8] whitespace-nowrap">
                {t('loading.toyTrain')}
              </span>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Bottom Progress Bar */}
      <div className="relative z-10 w-full max-w-xl mx-auto px-4 sm:px-6 pb-8 sm:pb-10">
        <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular text-[#F5F1E8]/80 mb-2">
          <span className="truncate">{t('loading.preparing')}</span>
          <span className="text-[#FFB800] font-semibold shrink-0">{progress}%</span>
        </div>
        <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#10B981] via-[#FFB800] to-[#F5F1E8] transition-all duration-75"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
};
