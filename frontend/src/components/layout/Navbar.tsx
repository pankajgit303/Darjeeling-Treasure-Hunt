"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Compass,
  Map,
  LayoutDashboard,
  BookOpen,
  Trophy,
  ShieldCheck,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Menu,
  X,
  Sparkles,
  LogOut,
  User as UserIcon,
  Globe,
} from "lucide-react";
import { useQuestStore } from "@/store/useQuestStore";
import { cn } from "@/lib/utils";
import type { LanguageCode } from "@/types/quest";
import { playQuestSound } from "@/lib/sound";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Compass },
  { href: "/play", label: "Quest", icon: Sparkles },
  { href: "/map", label: "GPS Map", icon: Map },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/passport", label: "Passport", icon: BookOpen },
  { href: "/leaderboard", label: "Ranks", icon: Trophy },
  { href: "/admin", label: "Admin", icon: ShieldCheck },
];

const LANGUAGES: Array<{ code: LanguageCode; label: string }> = [
  { code: "en", label: "EN" },
  { code: "bn", label: "বাং" },
  { code: "hi", label: "हिं" },
  { code: "ne", label: "ने" },
];

export function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const {
    user,
    demoMode,
    theme,
    toggleTheme,
    language,
    setLanguage,
    soundEnabled,
    setSoundEnabled,
    setAuthModalOpen,
    logout,
  } = useQuestStore();

  return (
    <header className="sticky top-0 z-50 w-full px-3 pt-3 sm:px-6">
      <nav className="mx-auto flex max-w-7xl items-center justify-between rounded-2xl glass-card px-4 py-2.5 shadow-lg">
        {/* Brand */}
        <Link
          href="/"
          onClick={() => playQuestSound("click", soundEnabled)}
          className="flex items-center gap-2.5"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-forest-700 to-emerald-600 border border-gold/40 shadow-md">
            <Compass className="h-5 w-5 text-gold" />
          </div>
          <div className="leading-tight">
            <span className="block font-heading text-sm font-bold tracking-tight sm:text-base">
              Darjeeling Quest <span className="text-gold">AI</span>
            </span>
            <span className="hidden text-[10px] font-medium uppercase tracking-widest opacity-70 sm:block">
              Ghum Festival 2026
            </span>
          </div>
        </Link>

        {/* Desktop Nav Links */}
        <div className="hidden items-center gap-1 lg:flex">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => playQuestSound("click", soundEnabled)}
                className={cn(
                  "relative flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all",
                  active
                    ? "bg-gold/15 text-gold border border-gold/30"
                    : "opacity-75 hover:opacity-100 hover:bg-white/5"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {demoMode && (
            <span className="hidden rounded-full border border-emerald/40 bg-emerald/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400 xl:inline-flex">
              Hackathon Demo
            </span>
          )}

          {/* Language Picker */}
          <div className="hidden items-center gap-1 rounded-xl border border-white/10 bg-black/15 px-2 py-1 sm:flex">
            <Globe className="h-3.5 w-3.5 text-gold" />
            <select
              aria-label="Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              className="bg-transparent text-xs font-semibold outline-none cursor-pointer"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code} className="bg-midnight text-mist">
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          {/* Sound Toggle */}
          <button
            type="button"
            aria-label={soundEnabled ? "Mute sound effects" : "Enable sound effects"}
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 transition hover:border-gold/40"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4 text-emerald-400" /> : <VolumeX className="h-4 w-4 opacity-55" />}
          </button>

          {/* Theme Toggle */}
          <button
            type="button"
            aria-label="Toggle dark or light theme"
            onClick={toggleTheme}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 transition hover:border-gold/40"
          >
            {theme === "dark" ? <Sun className="h-4 w-4 text-gold" /> : <Moon className="h-4 w-4 text-forest-700" />}
          </button>

          {/* User Pill or Sign In */}
          {user ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="flex items-center gap-2 rounded-xl border border-gold/30 bg-gold/10 px-2.5 py-1 text-xs font-semibold transition hover:bg-gold/20"
              >
                {user.photo_url ? (
                  <img
                    src={user.photo_url}
                    alt={user.display_name}
                    className="h-5 w-5 rounded-full object-cover"
                  />
                ) : (
                  <UserIcon className="h-4 w-4 text-gold" />
                )}
                <span className="hidden max-w-[90px] truncate sm:inline">{user.display_name}</span>
                <span className="rounded-md bg-gold px-1.5 py-0.5 text-[10px] font-bold text-midnight">
                  {user.xp} XP
                </span>
              </button>
              <button
                type="button"
                aria-label="Log out"
                onClick={logout}
                className="hidden h-8 w-8 items-center justify-center rounded-xl border border-white/10 opacity-70 hover:opacity-100 hover:text-red-400 sm:flex"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="rounded-xl bg-gradient-to-r from-gold to-gold-400 px-3.5 py-1.5 text-xs font-bold text-midnight shadow-md transition hover:brightness-105"
            >
              Sign In
            </button>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            aria-label="Toggle Menu"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 lg:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </nav>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="mx-auto mt-2 max-w-7xl rounded-2xl glass-card p-3 shadow-xl lg:hidden"
          >
            <div className="grid grid-cols-2 gap-2">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold",
                      active ? "bg-gold/15 text-gold border border-gold/30" : "hover:bg-white/5"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
