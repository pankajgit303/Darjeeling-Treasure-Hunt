"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Compass, Sparkles } from "lucide-react";
import { useQuestStore } from "@/store/useQuestStore";
import { playQuestSound } from "@/lib/sound";

export function CinematicLoader() {
  const { loaderDismissed, setLoaderDismissed, soundEnabled } = useQuestStore();
  const [progress, setProgress] = useState(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (loaderDismissed) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      setProgress(100);
      const t = setTimeout(() => setLoaderDismissed(true), 400);
      return () => clearTimeout(t);
    }

    const start = performance.now();
    const duration = 2200;
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgress(pct);
      if (pct < 100) {
        rafId = requestAnimationFrame(tick);
      } else {
        setTimeout(() => setLoaderDismissed(true), 350);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [loaderDismissed, setLoaderDismissed]);

  if (!mounted) return null;

  const statusText =
    progress < 30
      ? "Steaming up the Darjeeling Himalayan Railway..."
      : progress < 65
        ? "Calibrating Kangchenjunga GPS & AI Riddle Engine..."
        : progress < 95
          ? "Polishing Ghum Festival 2026 Explorer Passports..."
          : "All aboard! Adventure awaits.";

  return (
    <AnimatePresence>
      {!loaderDismissed && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#030712] text-[#F5F1E8]"
        >
          {/* Moving Mountain Silhouettes */}
          <motion.svg
            viewBox="0 0 1440 420"
            className="pointer-events-none absolute bottom-0 left-0 w-[120%] opacity-60"
            animate={{ x: [0, -45, 0] }}
            transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
          >
            <path
              d="M0 320 L180 140 L340 240 L560 80 L760 210 L980 110 L1210 230 L1440 130 L1440 420 L0 420 Z"
              fill="#102E2A"
            />
            <path
              d="M560 80 L615 135 L510 132 Z"
              fill="#F5F1E8"
              opacity="0.7"
            />
            <path
              d="M980 110 L1030 155 L935 152 Z"
              fill="#F5F1E8"
              opacity="0.65"
            />
          </motion.svg>

          {/* Floating Mist & Clouds */}
          <motion.div
            animate={{ x: [-40, 40, -40], opacity: [0.2, 0.45, 0.2] }}
            transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
            className="pointer-events-none absolute top-1/4 h-44 w-[38rem] rounded-full bg-emerald/15 blur-3xl"
          />
          <motion.div
            animate={{ x: [50, -50, 50], opacity: [0.15, 0.35, 0.15] }}
            transition={{ duration: 11, repeat: Infinity, ease: "easeInOut" }}
            className="pointer-events-none absolute bottom-1/3 h-40 w-[34rem] rounded-full bg-gold/10 blur-3xl"
          />

          {/* Center Emblem & Rotating Brass Compass */}
          <div className="relative z-10 flex max-w-lg flex-col items-center px-6 text-center">
            <div className="relative mb-6 flex h-24 w-24 items-center justify-center rounded-full border border-gold/40 bg-forest-900/70 shadow-2xl glow-gold">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
              >
                <Compass className="h-12 w-12 text-gold" />
              </motion.div>
              <Sparkles className="absolute -right-1 -top-1 h-5 w-5 text-emerald-400" />
            </div>

            <p className="font-adventure text-xs uppercase tracking-[0.35em] text-gold/90">
              Ghum Festival 2026 • GDG Siliguri
            </p>
            <h1 className="mt-2 font-heading text-3xl font-bold tracking-tight text-mist sm:text-4xl">
              Darjeeling Quest <span className="text-gold">AI</span>
            </h1>

            {/* Animated DHR Toy Train */}
            <div className="relative mt-8 h-20 w-80 overflow-hidden rounded-2xl border border-gold/25 bg-forest-900/60 px-4">
              <div className="absolute bottom-3 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-gold/70 to-transparent" />
              <motion.div
                animate={{ x: [-90, 340] }}
                transition={{ duration: 2.3, repeat: Infinity, ease: "linear" }}
                className="absolute bottom-4 flex items-end gap-1.5"
              >
                {/* Coach */}
                <div className="flex h-7 w-12 items-center justify-around rounded-sm border border-gold/50 bg-forest-700 px-1">
                  <span className="h-2.5 w-2 rounded-xs bg-gold/80" />
                  <span className="h-2.5 w-2 rounded-xs bg-gold/80" />
                </div>
                {/* Steam Locomotive */}
                <div className="relative flex h-9 w-16 items-center justify-center rounded-t-md border border-gold bg-emerald-600/80">
                  <div className="absolute -top-3 right-2 h-3 w-2.5 rounded-t bg-gold" />
                  <motion.div
                    animate={{ y: [-2, -16], opacity: [0.8, 0], scale: [0.6, 1.5] }}
                    transition={{ duration: 0.7, repeat: Infinity }}
                    className="absolute -top-6 right-1 h-3 w-3 rounded-full bg-mist/70 blur-[1px]"
                  />
                  <span className="text-[9px] font-bold tracking-wider text-mist">DHR</span>
                  <div className="absolute -bottom-1.5 left-2 h-3 w-3 rounded-full border border-gold bg-midnight" />
                  <div className="absolute -bottom-1.5 right-2 h-3 w-3 rounded-full border border-gold bg-midnight" />
                </div>
              </motion.div>
            </div>

            {/* 0% - 100% Progress */}
            <div className="mt-6 w-full max-w-xs">
              <div className="mb-2 flex items-center justify-between text-xs text-mist/80">
                <span className="truncate pr-2">{statusText}</span>
                <span className="font-heading font-bold text-gold">{progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-emerald via-gold to-violet"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playQuestSound("whistle", soundEnabled);
                setLoaderDismissed(true);
              }}
              className="mt-6 rounded-full border border-white/15 px-4 py-1.5 text-xs text-mist/70 transition hover:border-gold/50 hover:text-gold"
            >
              Enter Expedition →
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
