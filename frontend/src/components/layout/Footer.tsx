"use client";

import React from "react";
import Link from "next/link";
import { Compass, Sparkles, MapPin } from "lucide-react";
import { useQuestStore } from "@/store/useQuestStore";

export function Footer() {
  const { setLoaderDismissed } = useQuestStore();

  return (
    <footer className="mt-24 border-t border-white/10 bg-forest-900/40 backdrop-blur-md">
      <div className="mx-auto grid max-w-7xl gap-8 px-6 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest-700 border border-gold/40">
              <Compass className="h-5 w-5 text-gold" />
            </div>
            <div>
              <h3 className="font-heading text-lg font-bold">
                Darjeeling Quest <span className="text-gold">AI</span>
              </h3>
              <p className="text-xs opacity-70">Discover. Decode. Explore.</p>
            </div>
          </div>
          <p className="mt-4 max-w-md text-sm opacity-75 leading-relaxed">
            Built for <strong>Ghum Festival 2026 — GDG Siliguri</strong> (Challenge 02: Darjeeling
            Treasure Hunt). Transforming Darjeeling&apos;s UNESCO heritage railway, monasteries, tea
            estates, and alpine viewpoints into an intelligent gamified expedition.
          </p>
          <button
            type="button"
            onClick={() => setLoaderDismissed(false)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-gold/30 px-3 py-1 text-xs font-medium text-gold transition hover:bg-gold/10"
          >
            <Sparkles className="h-3.5 w-3.5" /> Replay Toy Train Intro
          </button>
        </div>

        <div>
          <h4 className="font-heading text-sm font-bold uppercase tracking-wider text-gold">
            Expedition
          </h4>
          <ul className="mt-3 space-y-2 text-sm opacity-80">
            <li><Link href="/play" className="hover:text-gold">Start Quest</Link></li>
            <li><Link href="/map" className="hover:text-gold">Interactive GPS Map</Link></li>
            <li><Link href="/dashboard" className="hover:text-gold">Player Dashboard</Link></li>
            <li><Link href="/passport" className="hover:text-gold">Explorer Passport</Link></li>
            <li><Link href="/leaderboard" className="hover:text-gold">Global Leaderboard</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-heading text-sm font-bold uppercase tracking-wider text-gold">
            Trail Safety &amp; Tech
          </h4>
          <ul className="mt-3 space-y-2 text-xs opacity-75">
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>Always follow public pathways &amp; authorized viewpoints.</span>
            </li>
            <li>Powered by Google Gemini AI, Firebase, Google Maps &amp; React Three Fiber.</li>
            <li>Accessible Offline Clue Caching &amp; PWA enabled.</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs opacity-60">
        © 2026 Darjeeling Quest AI • Crafted for Ghum Festival 2026 × GDG Siliguri
      </div>
    </footer>
  );
}
