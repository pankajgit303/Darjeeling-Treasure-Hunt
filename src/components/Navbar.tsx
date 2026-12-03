import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  ChevronDown,
  Coins,
  Compass,
  LogOut,
  MapPin,
  Moon,
  Settings,
  Shield,
  Sun,
  Trophy,
  User,
  UserCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { signOutFirebase } from '../lib/firebase';
import { useQuestStore } from '../store/questStore';
import { AdventureMode, AppView, DifficultyLevel, LanguageCode } from '../types/quest';
import { PWAInstallButton } from './PWAInstallButton';
import darjeelingQuestLogo from '../assets/images/darjeeling_quest_logo_1796298875656.jpg';

const BOTTOM_NAV_ITEMS: {
  id: AppView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home', icon: Compass },
  { id: 'quest', label: 'Mysteries', icon: MapPin },
  { id: 'passport', label: 'Badges', icon: Award },
  { id: 'leaderboard', label: 'Ranks', icon: Trophy },
  { id: 'dashboard', label: 'Profile', icon: User },
];

export const Navbar: React.FC = () => {
  const {
    theme,
    toggleTheme,
    activeView,
    setActiveView,
    player,
    preferredDifficulty,
    preferredLanguage,
    soundMuted,
    toggleSoundMuted,
    settingsModalOpen,
    setSettingsModalOpen,
    updateAdventureSettings,
    setAuthModalOpen,
    setPostAuthView,
    startGuestSession,
    logoutPlayer,
  } = useQuestStore();

  const [signInMenuOpen, setSignInMenuOpen] = useState(false);
  const signInMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!signInMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (signInMenuRef.current && !signInMenuRef.current.contains(e.target as Node)) {
        setSignInMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSignInMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [signInMenuOpen]);

  useEffect(() => {
    if (!settingsModalOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsModalOpen(false);
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [settingsModalOpen, setSettingsModalOpen]);

  const handleNav = (view: AppView) => {
    setActiveView(view);
  };

  const handleLogout = async () => {
    try {
      await signOutFirebase();
    } catch {
      // Clear local session even if network sign-out fails
    }
    logoutPlayer();
    setSettingsModalOpen(false);
  };

  const handleProfileClick = () => {
    if (player) {
      handleNav('dashboard');
    } else {
      setPostAuthView('dashboard');
      setAuthModalOpen(true);
    }
  };

  const currentMode: AdventureMode = player?.adventureMode || 'Expedition Challenge';
  const currentDifficulty: DifficultyLevel = player?.difficulty || preferredDifficulty || 'Hard';
  const currentLanguage: LanguageCode = player?.language || preferredLanguage || 'en';
  const totalCredits = player?.xp ?? 0;
  const initials = player?.username ? player.username.trim().slice(0, 2).toUpperCase() : '';

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#102E2A]/15 dark:border-white/10 bg-[#F5F1E8]/92 dark:bg-[#030712]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Brand Logo & CLOUDSPIRE – DARJEELING */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="flex items-center gap-2 sm:gap-2.5 text-left focus:outline-none min-w-0 flex-1"
          >
            <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#0F2B25] border border-[#FFB800]/70 ring-1 ring-[#FFB800]/25 flex items-center justify-center shadow-md shrink-0 overflow-hidden">
              <img
                src={darjeelingQuestLogo}
                alt="CLOUDSPIRE – DARJEELING logo"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover scale-125 select-none"
                draggable={false}
              />
            </span>
            <span className="font-display font-bold text-sm sm:text-base lg:text-lg tracking-tight text-[#030712] dark:text-[#F5F1E8] truncate">
              <span className="sm:hidden">CLOUDSPIRE</span>
              <span className="hidden sm:inline">CLOUDSPIRE – DARJEELING</span>
            </span>
          </button>

          {/* Right Top Bar Controls: Coin Credits, Settings, Dark/Light Mode, Profile Picture (or Sign In) */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <div className="hidden md:block">
              <PWAInstallButton />
            </div>

            {/* Coin Icon Showing Total Credits */}
            <button
              type="button"
              onClick={() => handleNav(player ? 'dashboard' : 'leaderboard')}
              title="Total Expedition Credits"
              aria-label={`Total credits: ${totalCredits}`}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 min-h-[36px] sm:min-h-0 py-1.5 rounded-lg border border-[#FFB800]/45 bg-[#FFB800]/12 text-[#b47b00] dark:text-[#FFB800] text-xs font-mono-tabular font-bold hover:bg-[#FFB800]/20 transition-colors whitespace-nowrap shrink-0"
            >
              <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FFB800]" />
              <span>{totalCredits}</span>
            </button>

            {/* Dark / Light Mode Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-[#102E2A]/15 dark:border-white/15 text-[#030712]/80 dark:text-[#F5F1E8]/80 hover:bg-[#102E2A]/10 dark:hover:bg-white/10 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[#FFB800]" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Settings Button */}
            <button
              type="button"
              onClick={() => setSettingsModalOpen(true)}
              title="Settings"
              aria-label="Open expedition settings"
              className="p-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-[#102E2A]/15 dark:border-white/15 text-[#030712]/80 dark:text-[#F5F1E8]/80 hover:bg-[#102E2A]/10 dark:hover:bg-white/10 transition-colors"
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* Profile Picture Button / Sign In */}
            {player ? (
              <button
                type="button"
                onClick={handleProfileClick}
                title={`${player.username} — Open Profile`}
                aria-label="Open explorer profile"
                className="inline-flex items-center gap-2 pl-1 pr-1 sm:pr-2.5 py-1 rounded-full border border-[#FFB800]/50 bg-[#102E2A] text-[#F5F1E8] hover:opacity-95 transition-opacity shrink-0"
              >
                <span className="w-7 h-7 rounded-full bg-[#030712] text-[#FFB800] border border-[#FFB800]/60 overflow-hidden flex items-center justify-center text-[11px] font-bold shrink-0">
                  {player.avatarUrl ? (
                    <img
                      src={player.avatarUrl}
                      alt={player.username}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    initials || <User className="w-3.5 h-3.5" />
                  )}
                </span>
                <span className="hidden sm:inline text-xs font-semibold max-w-[96px] truncate">
                  {player.username}
                </span>
              </button>
            ) : (
              <div ref={signInMenuRef} className="relative flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleProfileClick}
                  title="Explorer Profile"
                  aria-label="Sign in to view profile"
                  className="hidden sm:flex w-8 h-8 rounded-full border border-[#102E2A]/20 dark:border-white/20 bg-white/70 dark:bg-white/10 items-center justify-center hover:border-[#FFB800]"
                >
                  <User className="w-4 h-4 text-[#030712]/80 dark:text-[#F5F1E8]/80" />
                </button>
                <button
                  type="button"
                  onClick={() => setSignInMenuOpen((o) => !o)}
                  aria-expanded={signInMenuOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-1 px-2.5 sm:px-3 min-h-[36px] sm:min-h-0 py-1.5 rounded-lg bg-[#FFB800] text-[#030712] text-xs font-bold hover:bg-[#e5a600] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Sign In</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${signInMenuOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {signInMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Sign in options"
                    className="absolute right-0 top-11 w-52 rounded-xl border border-[#102E2A]/15 dark:border-white/15 bg-[#F5F1E8] dark:bg-[#0B1416] shadow-xl py-1.5 z-50"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setSignInMenuOpen(false);
                        setPostAuthView(null);
                        setAuthModalOpen(true);
                      }}
                      className="w-full px-3.5 py-2.5 text-left text-xs sm:text-sm font-semibold flex items-center gap-2.5 text-[#030712] dark:text-[#F5F1E8] hover:bg-[#102E2A]/10 dark:hover:bg-white/10 transition-colors"
                    >
                      <UserCheck className="w-4 h-4 text-[#10B981]" />
                      <span>Explorer Sign In</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setSignInMenuOpen(false);
                        startGuestSession();
                        handleNav('quest');
                      }}
                      className="w-full px-3.5 py-2.5 text-left text-xs sm:text-sm font-semibold flex items-center gap-2.5 text-[#FFB800] hover:bg-[#FFB800]/10 transition-colors"
                    >
                      <User className="w-4 h-4 text-[#FFB800]" />
                      <span>Continue as Guest</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setSignInMenuOpen(false);
                        setPostAuthView('admin');
                        setAuthModalOpen(true);
                      }}
                      className="w-full px-3.5 py-2.5 text-left text-xs sm:text-sm font-semibold flex items-center gap-2.5 text-[#8B5CF6] hover:bg-[#8B5CF6]/10 transition-colors"
                    >
                      <Shield className="w-4 h-4 text-[#8B5CF6]" />
                      <span>Admin Sign In</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Fixed Bottom Navigation: 5 Functional Sections */}
      <nav
        aria-label="Bottom Navigation"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-[#102E2A]/15 dark:border-white/10 bg-[#F5F1E8]/95 dark:bg-[#030712]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div className="max-w-3xl mx-auto px-1.5 sm:px-2 h-14 sm:h-16 grid grid-cols-5 gap-1 items-center">
          {BOTTOM_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 sm:gap-1 min-h-[44px] py-1 rounded-xl text-[10px] sm:text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#102E2A] text-[#FFB800] dark:bg-[#FFB800] dark:text-[#030712]'
                    : 'text-[#030712]/70 dark:text-[#F5F1E8]/70 hover:bg-[#102E2A]/10 dark:hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                <span className="truncate max-w-full px-0.5">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Centered Settings Modal */}
      {settingsModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-modal-title"
          onClick={() => setSettingsModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#FFB800]/35 bg-[#F5F1E8] dark:bg-[#0B1416] p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#102E2A]/15 dark:border-white/10">
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-[#FFB800]" />
                <h2 id="settings-modal-title" className="font-display text-lg font-bold">
                  Expedition Settings
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSettingsModalOpen(false)}
                aria-label="Close settings"
                className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Theme & Sound */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-[#102E2A]/20 dark:border-white/15 font-semibold hover:bg-black/5 dark:hover:bg-white/5"
                >
                  {theme === 'dark' ? (
                    <>
                      <Sun className="w-4 h-4 text-[#FFB800]" />
                      <span>Light Mode</span>
                    </>
                  ) : (
                    <>
                      <Moon className="w-4 h-4" />
                      <span>Dark Mode</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={toggleSoundMuted}
                  className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-[#102E2A]/20 dark:border-white/15 font-semibold hover:bg-black/5 dark:hover:bg-white/5"
                >
                  {soundMuted ? (
                    <>
                      <VolumeX className="w-4 h-4 text-red-500" />
                      <span>Audio Muted</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4 text-[#10B981]" />
                      <span>Audio Active</span>
                    </>
                  )}
                </button>
              </div>

              {/* Difficulty */}
              <div className="space-y-1.5">
                <p className="font-semibold text-[#102E2A] dark:text-[#FFB800]">
                  Default Mystery Difficulty
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(['Easy', 'Hard', 'Extreme'] as DifficultyLevel[]).map((diff) => (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => updateAdventureSettings(currentMode, diff, currentLanguage)}
                      className={`py-2 rounded-lg font-semibold border transition-colors ${
                        currentDifficulty === diff
                          ? 'bg-[#10B981] text-[#030712] border-[#10B981]'
                          : 'border-[#102E2A]/20 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5'
                      }`}
                    >
                      {diff}
                    </button>
                  ))}
                </div>
              </div>

              {/* Adventure Mode */}
              <div className="space-y-1.5">
                <p className="font-semibold text-[#102E2A] dark:text-[#FFB800]">Adventure Mode</p>
                <div className="grid grid-cols-3 gap-2">
                  {(['Solo Adventure', 'Team Adventure', 'Expedition Challenge'] as AdventureMode[]).map(
                    (mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => updateAdventureSettings(mode, currentDifficulty, currentLanguage)}
                        className={`px-2 py-2 rounded-lg font-medium border transition-colors ${
                          currentMode === mode
                            ? 'bg-[#102E2A] text-[#F5F1E8] border-[#FFB800] dark:bg-[#FFB800] dark:text-[#030712]'
                            : 'border-[#102E2A]/20 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5'
                        }`}
                      >
                        {mode.replace(' Adventure', '').replace(' Challenge', '')}
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Language */}
              <div className="space-y-1.5">
                <label
                  htmlFor="settings-lang-select"
                  className="block font-semibold text-[#102E2A] dark:text-[#FFB800]"
                >
                  Riddle &amp; AI Guide Language
                </label>
                <select
                  id="settings-lang-select"
                  value={currentLanguage}
                  onChange={(e) =>
                    updateAdventureSettings(
                      currentMode,
                      currentDifficulty,
                      e.target.value as LanguageCode
                    )
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#102E2A]/20 dark:border-white/15 bg-white dark:bg-[#030712]"
                >
                  <option value="en">English</option>
                  <option value="bn">বাংলা (Bengali)</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                  <option value="ne">नेपाली (Nepali)</option>
                </select>
              </div>

              {/* Account Actions */}
              <div className="pt-3 border-t border-[#102E2A]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                {player?.isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsModalOpen(false);
                      setActiveView('admin');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#8B5CF6]/15 text-[#8B5CF6] font-semibold hover:bg-[#8B5CF6]/25"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Open Admin Console</span>
                  </button>
                )}

                {player?.isGuest && (
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsModalOpen(false);
                      setAuthModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#FFB800]/15 text-[#FFB800] font-semibold hover:bg-[#FFB800]/25"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Sign In with Google / Email</span>
                  </button>
                )}

                {player ? (
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-500/15 text-red-500 font-semibold hover:bg-red-500/25 ml-auto"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{player.isGuest ? 'Exit Guest Mode' : 'Sign Out'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsModalOpen(false);
                      setAuthModalOpen(true);
                    }}
                    className="w-full py-2.5 rounded-xl bg-[#FFB800] text-[#030712] font-bold hover:bg-[#e5a600]"
                  >
                    Sign In / Create Account
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
