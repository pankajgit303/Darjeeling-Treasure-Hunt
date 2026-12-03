import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  ChevronDown,
  Compass,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Shield,
  Sun,
  Trophy,
  UserCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { signOutFirebase } from '../lib/firebase';
import { useQuestStore } from '../store/questStore';
import { AppView } from '../types/quest';
import { PWAInstallButton } from './PWAInstallButton';
import darjeelingQuestLogo from '../assets/images/darjeeling_quest_logo_1796298875656.jpg';

const NAV_ITEMS: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Compass },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'quest', label: 'Explore Map', icon: MapPin },
  { id: 'passport', label: 'Passport', icon: Award },
  { id: 'leaderboard', label: 'Rankings', icon: Trophy },
];

export const Navbar: React.FC = () => {
  const {
    theme,
    toggleTheme,
    activeView,
    setActiveView,
    player,
    soundMuted,
    toggleSoundMuted,
    setAuthModalOpen,
    setPostAuthView,
    logoutPlayer,
  } = useQuestStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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

  const handleNav = (view: AppView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  const handleLogout = async () => {
    try {
      await signOutFirebase();
    } catch {
      // Clear local session even if network sign-out fails
    }
    logoutPlayer();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#102E2A]/15 dark:border-white/10 bg-[#F5F1E8]/92 dark:bg-[#030712]/92 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Left: Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus:outline-none"
        >
          <span className="w-10 h-10 rounded-full bg-[#0F2B25] border border-[#FFB800]/70 ring-1 ring-[#FFB800]/25 flex items-center justify-center shadow-md shrink-0 overflow-hidden">
            <img
              src={darjeelingQuestLogo}
              alt="Darjeeling Quest logo"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover scale-125 select-none"
              draggable={false}
            />
          </span>
          <span className="font-display font-bold text-base sm:text-lg tracking-tight text-[#030712] dark:text-[#F5F1E8]">
            Darjeeling Quest
          </span>
        </button>

        {/* Center: Primary Navigation Links */}
        <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#102E2A] text-[#F5F1E8] dark:bg-[#FFB800] dark:text-[#030712]'
                    : 'text-[#030712]/75 dark:text-[#F5F1E8]/75 hover:bg-[#102E2A]/10 dark:hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
          {player?.isAdmin && (
            <button
              type="button"
              onClick={() => handleNav('admin')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'admin'
                  ? 'bg-[#8B5CF6] text-white'
                  : 'text-[#8B5CF6] hover:bg-[#8B5CF6]/10'
              }`}
            >
              <Shield className="w-4 h-4" />
              <span>Admin</span>
            </button>
          )}
        </nav>

        {/* Right: Utility Controls + Single Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />

          <button
            type="button"
            onClick={toggleSoundMuted}
            aria-label={soundMuted ? 'Unmute audio effects' : 'Mute audio effects'}
            className="p-2 rounded-lg border border-[#102E2A]/15 dark:border-white/15 text-[#030712]/80 dark:text-[#F5F1E8]/80 hover:bg-[#102E2A]/10 dark:hover:bg-white/10 transition-colors"
          >
            {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="p-2 rounded-lg border border-[#102E2A]/15 dark:border-white/15 text-[#030712]/80 dark:text-[#F5F1E8]/80 hover:bg-[#102E2A]/10 dark:hover:bg-white/10 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-[#FFB800]" /> : <Moon className="w-4 h-4" />}
          </button>

          {player ? (
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleNav('dashboard')}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#102E2A] text-[#F5F1E8] dark:bg-[#10B981] dark:text-[#030712] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                {player.isAdmin && activeView === 'admin' ? (
                  <>
                    <Shield className="w-3.5 h-3.5" />
                    <span className="font-bold uppercase tracking-wider text-[10px] opacity-90">
                      Admin
                    </span>
                    <span className="max-w-[120px] truncate">{player.username}</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="w-3.5 h-3.5" />
                    <span className="max-w-[110px] truncate">{player.username}</span>
                    <span className="font-mono-tabular opacity-85">Lv.{player.level}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                className="p-2 rounded-lg border border-[#102E2A]/15 dark:border-white/15 text-[#030712]/70 dark:text-[#F5F1E8]/70 hover:text-red-500 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div ref={signInMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setSignInMenuOpen((o) => !o)}
                aria-expanded={signInMenuOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FFB800] text-[#030712] text-xs sm:text-sm font-bold hover:bg-[#e5a600] transition-colors whitespace-nowrap shrink-0"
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
                  className="absolute right-0 mt-2 w-52 rounded-xl border border-[#102E2A]/15 dark:border-white/15 bg-[#F5F1E8] dark:bg-[#0B1416] shadow-xl py-1.5 z-50"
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

          <button
            type="button"
            onClick={() => setMobileMenuOpen((o) => !o)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden p-2 rounded-lg border border-[#102E2A]/15 dark:border-white/15"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#102E2A]/15 dark:border-white/10 bg-[#F5F1E8] dark:bg-[#0B1416] px-4 py-4 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium ${
                    active
                      ? 'bg-[#102E2A] text-[#F5F1E8] dark:bg-[#FFB800] dark:text-[#030712]'
                      : 'bg-white/60 dark:bg-white/5 text-[#030712] dark:text-[#F5F1E8]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            {player?.isAdmin && (
              <button
                type="button"
                onClick={() => handleNav('admin')}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  activeView === 'admin'
                    ? 'bg-[#8B5CF6] text-white'
                    : 'bg-[#8B5CF6]/15 text-[#8B5CF6]'
                }`}
              >
                <Shield className="w-4 h-4" />
                <span>Admin</span>
              </button>
            )}
          </div>
          {player && (
            <div className="pt-2 flex items-center justify-between border-t border-[#102E2A]/10 dark:border-white/10 text-xs">
              <span>
                Signed in as <strong>{player.username}</strong> ({player.xp} XP)
              </span>
              <button type="button" onClick={handleLogout} className="text-red-500 font-semibold">
                Sign Out
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
