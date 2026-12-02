import React, { useState } from 'react';
import { Compass, Mail, Shield, Sparkles, Upload, Users, X } from 'lucide-react';
import {
  buildProfileFromFirebaseUser,
  fetchUserProgressFromFirestore,
  registerWithEmailCredentials,
  signInWithEmailCredentials,
  signInWithGooglePopup,
  syncUserProfileToFirestore,
  uploadPlayerAvatar,
} from '../lib/firebase';
import { useQuestStore } from '../store/questStore';
import { AdventureMode, DifficultyLevel } from '../types/quest';

export const AuthModal: React.FC = () => {
  const {
    authModalOpen,
    setAuthModalOpen,
    startDemoExplorer,
    setAuthenticatedPlayer,
    setStamps,
    locations,
    setActiveView,
  } = useQuestStore();

  const [mode, setMode] = useState<AdventureMode>('Expedition Challenge');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Explorer');
  const [authTab, setAuthTab] = useState<'signin' | 'register'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [demoAdmin, setDemoAdmin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!authModalOpen) return null;

  const handleDemoStart = () => {
    startDemoExplorer(mode, difficulty, demoAdmin);
    setActiveView(demoAdmin ? 'admin' : 'dashboard');
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      const user = await signInWithGooglePopup();
      const baseProfile = buildProfileFromFirebaseUser(user, mode, difficulty);
      const hydrated = await syncUserProfileToFirestore(baseProfile);
      setAuthenticatedPlayer(hydrated);
      const savedStamps = await fetchUserProgressFromFirestore(user.uid, locations);
      if (savedStamps.length > 0) setStamps(savedStamps);
      setActiveView('dashboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setError(
        msg.includes('operation-not-allowed')
          ? 'Google Sign-In is not currently enabled on this project. Continue as Guest Explorer below to begin immediately.'
          : msg
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError('Enter both email and password.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const user =
        authTab === 'register'
          ? await registerWithEmailCredentials(
              email.trim(),
              password,
              username.trim() || email.split('@')[0]
            )
          : await signInWithEmailCredentials(email.trim(), password);

      let profile = buildProfileFromFirebaseUser(user, mode, difficulty);
      if (avatarFile) {
        const uploadedUrl = await uploadPlayerAvatar(user.uid, avatarFile);
        profile = { ...profile, avatarUrl: uploadedUrl };
      }
      const hydrated = await syncUserProfileToFirestore(profile);
      setAuthenticatedPlayer(hydrated);
      const savedStamps = await fetchUserProgressFromFirestore(user.uid, locations);
      if (savedStamps.length > 0) setStamps(savedStamps);
      setActiveView('dashboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      setError(
        msg.includes('operation-not-allowed')
          ? 'Email/Password sign-in is disabled right now. Continue as Guest Explorer below.'
          : msg
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-heading"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#F5F1E8] dark:bg-[#0B1416] border border-[#102E2A]/20 dark:border-white/15 p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#102E2A]/15 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <Compass className="w-5 h-5 text-[#FFB800]" />
            <h2 id="auth-modal-heading" className="text-lg font-bold">
              Join Darjeeling Quest AI
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            aria-label="Close sign in dialog"
            className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Adventure Mode & Difficulty Selector */}
        <div className="mt-4 space-y-3">
          <div>
            <p className="text-xs font-semibold text-[#102E2A] dark:text-[#FFB800] mb-1.5">
              Choose Adventure Mode
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(['Solo Adventure', 'Team Adventure', 'Expedition Challenge'] as AdventureMode[]).map(
                (item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setMode(item)}
                    className={`px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                      mode === item
                        ? 'bg-[#102E2A] text-[#F5F1E8] border-[#FFB800] dark:bg-[#FFB800] dark:text-[#030712]'
                        : 'border-[#102E2A]/20 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    {item}
                  </button>
                )
              )}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#102E2A] dark:text-[#FFB800] mb-1.5">
              Difficulty & XP Multiplier
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'Beginner', mult: '1.0x XP' },
                  { id: 'Explorer', mult: '1.5x XP' },
                  { id: 'Legendary', mult: '2.25x XP' },
                ] as { id: DifficultyLevel; mult: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDifficulty(item.id)}
                  className={`px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                    difficulty === item.id
                      ? 'bg-[#10B981] text-[#030712] border-[#10B981] font-semibold'
                      : 'border-[#102E2A]/20 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  {item.id} · {item.mult}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Instant Guest Explorer Mode */}
        <div className="mt-5 p-4 rounded-xl bg-[#102E2A] text-[#F5F1E8] border border-[#FFB800]/45 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-bold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#FFB800]" />
                Guest Explorer Mode
              </p>
              <p className="text-xs text-[#F5F1E8]/80 mt-0.5">
                Play immediately on this device with live GPS, AI riddles, and camera landmark scanning — or sign in below to sync across devices.
              </p>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#F5F1E8]/85">
            <input
              type="checkbox"
              checked={demoAdmin}
              onChange={(e) => setDemoAdmin(e.target.checked)}
              className="accent-[#FFB800]"
            />
            <Shield className="w-3.5 h-3.5 text-[#8B5CF6]" />
            <span>Open Organizer Admin Console</span>
          </label>

          <button
            type="button"
            onClick={handleDemoStart}
            className="w-full py-2.5 rounded-lg bg-[#FFB800] text-[#030712] font-bold text-sm hover:bg-[#e5a600] transition-colors"
          >
            Continue as Guest Explorer
          </button>
        </div>

        {/* Firebase Authentication Options */}
        <div className="mt-5 pt-5 border-t border-[#102E2A]/15 dark:border-white/10 space-y-3">
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleLogin}
            className="w-full py-2.5 px-4 rounded-lg border border-[#102E2A]/25 dark:border-white/20 bg-white dark:bg-[#030712] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          >
            <Users className="w-4 h-4 text-[#FFB800]" />
            Continue with Google Sign-In
          </button>

          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setAuthTab('signin')}
              className={`flex-1 py-1.5 rounded-md font-semibold ${
                authTab === 'signin'
                  ? 'bg-[#102E2A]/15 dark:bg-white/15'
                  : 'opacity-65 hover:opacity-100'
              }`}
            >
              Email Sign In
            </button>
            <button
              type="button"
              onClick={() => setAuthTab('register')}
              className={`flex-1 py-1.5 rounded-md font-semibold ${
                authTab === 'register'
                  ? 'bg-[#102E2A]/15 dark:bg-white/15'
                  : 'opacity-65 hover:opacity-100'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-2.5">
            {authTab === 'register' && (
              <>
                <label htmlFor="auth-username" className="sr-only">
                  Explorer Username
                </label>
                <input
                  id="auth-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Explorer Username"
                  className="w-full px-3.5 py-2 rounded-lg border border-[#102E2A]/20 dark:border-white/15 bg-white dark:bg-[#030712] text-sm"
                />
              </>
            )}
            <label htmlFor="auth-email" className="sr-only">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="w-full px-3.5 py-2 rounded-lg border border-[#102E2A]/20 dark:border-white/15 bg-white dark:bg-[#030712] text-sm"
            />
            <label htmlFor="auth-password" className="sr-only">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (6+ characters)"
              className="w-full px-3.5 py-2 rounded-lg border border-[#102E2A]/20 dark:border-white/15 bg-white dark:bg-[#030712] text-sm"
            />

            {authTab === 'register' && (
              <label className="flex items-center gap-2 text-xs text-[#030712]/75 dark:text-[#F5F1E8]/75 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#FFB800]" />
                <span>{avatarFile ? avatarFile.name : 'Optional profile photo upload'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
                  className="sr-only"
                />
              </label>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-[#10B981] text-[#030712] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#0ea572] disabled:opacity-60"
            >
              <Mail className="w-4 h-4" />
              {loading
                ? 'Authenticating...'
                : authTab === 'register'
                  ? 'Create Explorer Profile'
                  : 'Sign In with Email'}
            </button>
          </form>

          {error && (
            <div className="p-3 rounded-lg bg-red-500/15 border border-red-500/30 text-xs text-red-500">
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
