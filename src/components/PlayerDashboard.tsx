import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  Camera,
  CheckCircle2,
  Coins,
  Compass,
  Copy,
  Flame,
  Lock,
  MapPin,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { ACHIEVEMENT_BADGES } from '../data/darjeelingLocations';
import {
  refreshFirebaseUser,
  resendVerificationEmail,
  resolveAdminStatus,
  uploadPlayerAvatar,
} from '../lib/firebase';
import { useQuestStore } from '../store/questStore';
import { AdventureMode, DifficultyLevel } from '../types/quest';
import {
  computeCompletionPercent,
  normalizeDifficulty,
  xpThresholdForLevel,
} from '../utils/questLogic';

const MODES: AdventureMode[] = ['Solo Adventure', 'Team Adventure', 'Expedition Challenge'];
const DIFFICULTIES: DifficultyLevel[] = ['Easy', 'Hard', 'Extreme'];

export const PlayerDashboard: React.FC = () => {
  const {
    player,
    locations,
    stamps,
    dailyChallenges,
    leaderboard,
    team,
    events,
    setActiveView,
    setPostAuthView,
    setAuthModalOpen,
    setAuthenticatedPlayer,
    startGuestSession,
    selectLocation,
    updateUsernameAndAvatar,
    updateAdventureSettings,
    createTeam,
    joinTeam,
  } = useQuestStore();

  const [editingName, setEditingName] = useState(player?.username || '');
  const [nameSavedNotice, setNameSavedNotice] = useState(false);
  const [avatarNotice, setAvatarNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [teamTab, setTeamTab] = useState<'create' | 'join'>('create');
  const [teamInput, setTeamInput] = useState('');
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamError, setTeamError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [verificationNotice, setVerificationNotice] = useState<string | null>(null);
  const [checkingVerification, setCheckingVerification] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (player?.username) {
      setEditingName(player.username);
    }
  }, [player?.username]);

  if (!player) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#102E2A] text-[#FFB800] flex items-center justify-center">
          <Compass className="w-7 h-7" />
        </div>
        <h1 className="font-display text-3xl font-bold">Explorer Profile</h1>
        <p className="text-sm text-[#030712]/75 dark:text-[#F5F1E8]/75 max-w-md mx-auto">
          Sign in with Google or Email &amp; Password to customise your profile photo, track verified
          credits across all 20 CLOUDSPIRE – DARJEELING mysteries, and unlock all 6 badges.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setPostAuthView('dashboard');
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

  const normalizedDiff = normalizeDifficulty(player.difficulty);
  const completionPct = computeCompletionPercent(stamps.length, locations.length);
  const unlockedIds = new Set(stamps.map((s) => s.locationId));
  const earnedBadgesCount = ACHIEVEMENT_BADGES.filter((b) => stamps.length >= b.requiredStamps).length;
  const currentFloor = xpThresholdForLevel(player.level);
  const nextFloor = xpThresholdForLevel(player.level + 1);
  const levelPct = Math.min(
    100,
    Math.max(4, Math.round(((player.xp - currentFloor) / Math.max(1, nextFloor - currentFloor)) * 100))
  );
  const rankIdx = leaderboard.findIndex((e) => e.uid === player.uid);
  const leaderboardRank =
    rankIdx >= 0 ? `#${rankIdx + 1}` : leaderboard.length > 0 ? `#${leaderboard.length + 1}` : 'Unranked';

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setAvatarNotice({ type: 'error', text: 'Please select a valid image file (JPG, PNG, or WebP).' });
      return;
    }
    setUploading(true);
    setAvatarNotice(null);
    try {
      const url = await uploadPlayerAvatar(player.uid, file);
      updateUsernameAndAvatar(player.username, url);
      setAvatarNotice({ type: 'success', text: 'Profile picture updated and saved.' });
      window.setTimeout(() => setAvatarNotice(null), 3000);
    } catch (err) {
      setAvatarNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to upload profile picture right now.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleResendVerification = async () => {
    setVerificationNotice(null);
    try {
      await resendVerificationEmail();
      setVerificationNotice(`Verification email sent to ${player.email}.`);
    } catch (err) {
      setVerificationNotice(err instanceof Error ? err.message : 'Unable to send verification email.');
    }
  };

  const handleRefreshVerification = async () => {
    setCheckingVerification(true);
    setVerificationNotice(null);
    try {
      const refreshed = await refreshFirebaseUser();
      if (refreshed) {
        const isAdmin = await resolveAdminStatus(refreshed);
        setAuthenticatedPlayer({
          ...player,
          emailVerified: refreshed.emailVerified,
          isAdmin,
        });
        setVerificationNotice(
          refreshed.emailVerified
            ? 'Email verified! Your explorer profile is fully verified.'
            : 'Email is not verified yet. Open the link in your inbox, then click Refresh.'
        );
      }
    } finally {
      setCheckingVerification(false);
    }
  };

  const handleTeamSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamInput.trim()) return;
    setTeamLoading(true);
    setTeamError(null);
    const result = teamTab === 'create' ? await createTeam(teamInput) : await joinTeam(teamInput);
    setTeamLoading(false);
    if (result.ok) {
      setTeamInput('');
    } else {
      setTeamError(result.error || 'Could not update squad.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6">
      {player.isGuest ? (
        <div className="rounded-xl border border-[#FFB800]/35 bg-[#FFB800]/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5">
            <p className="font-semibold text-[#102E2A] dark:text-[#FFB800]">
              Guest Explorer Mode Active
            </p>
            <p className="text-[#030712]/75 dark:text-[#F5F1E8]/75">
              Your mysteries, credits, profile photo, and badges are saved locally in this browser. Sign in with Google or Email anytime to sync across devices.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setPostAuthView('dashboard');
              setAuthModalOpen(true);
            }}
            className="px-3.5 py-1.5 rounded-lg bg-[#FFB800] text-[#030712] font-bold hover:bg-[#e5a600] shrink-0"
          >
            Sign In / Switch Account
          </button>
        </div>
      ) : player.emailVerified === false && player.email ? (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5">
            <p className="font-semibold text-amber-700 dark:text-[#FFB800]">
              Verify your email address ({player.email})
            </p>
            <p className="text-[#030712]/75 dark:text-[#F5F1E8]/75">
              {verificationNotice || 'Confirm the verification link sent to your inbox to secure your explorer passport.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleResendVerification()}
              className="px-3 py-1.5 rounded-lg border border-amber-500/40 font-semibold hover:bg-amber-500/15"
            >
              Resend Email
            </button>
            <button
              type="button"
              disabled={checkingVerification}
              onClick={() => void handleRefreshVerification()}
              className="px-3 py-1.5 rounded-lg bg-[#FFB800] text-[#030712] font-bold hover:bg-[#e5a600] disabled:opacity-60"
            >
              {checkingVerification ? 'Checking...' : "I've Verified"}
            </button>
          </div>
        </div>
      ) : null}

      {/* Top Bento Row: Profile + Credits/Progress + Standing */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* Player Identity & Customisation Card */}
        <div className="lg:col-span-5 min-w-0 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3.5 sm:gap-4">
            <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#102E2A] text-[#FFB800] border border-[#FFB800]/50 overflow-hidden flex items-center justify-center shrink-0 font-display text-xl sm:text-2xl font-bold">
              {player.avatarUrl ? (
                <img
                  src={player.avatarUrl}
                  alt={player.username}
                  className="w-full h-full object-cover"
                />
              ) : (
                player.username.slice(0, 2).toUpperCase()
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#10B981] truncate">
                {player.adventureMode} · {normalizedDiff}
              </p>
              <h1 className="font-display text-lg sm:text-xl font-bold truncate">{player.username}</h1>
              <p className="font-mono-tabular text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65 truncate">
                Passport {player.passportId}
              </p>
            </div>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={uploading}
              aria-label="Upload or change profile picture"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#102E2A]/20 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/10 text-xs font-semibold shrink-0 disabled:opacity-60"
            >
              <Camera className="w-3.5 h-3.5 text-[#FFB800]" />
              <span>{uploading ? 'Saving...' : 'Change Photo'}</span>
            </button>
          </div>

          {avatarNotice && (
            <p
              className={`text-xs px-3 py-2 rounded-lg ${
                avatarNotice.type === 'success'
                  ? 'bg-[#10B981]/15 text-[#10B981]'
                  : 'bg-red-500/15 text-red-500'
              }`}
            >
              {avatarNotice.text}
            </p>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!editingName.trim()) return;
              updateUsernameAndAvatar(editingName.trim());
              setNameSavedNotice(true);
              setTimeout(() => setNameSavedNotice(false), 2200);
            }}
            className="flex gap-2 items-center"
          >
            <label htmlFor="dashboard-username-input" className="sr-only">
              Explorer Display Name
            </label>
            <input
              id="dashboard-username-input"
              type="text"
              value={editingName}
              onChange={(e) => setEditingName(e.target.value)}
              placeholder="Display name"
              className="flex-1 min-w-0 px-3 py-2 sm:py-1.5 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
            />
            <button
              type="submit"
              className="px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold bg-[#102E2A] text-[#F5F1E8] dark:bg-white/10 hover:opacity-90 whitespace-nowrap shrink-0"
            >
              {nameSavedNotice ? 'Saved!' : 'Save Name'}
            </button>
          </form>

          {/* Profile Adventure Mode & Difficulty Customisation */}
          <div className="pt-2 border-t border-[#102E2A]/10 dark:border-white/10 space-y-2.5 text-xs">
            <div>
              <p className="font-semibold text-[#030712]/70 dark:text-[#F5F1E8]/70 mb-1.5">
                Preferred Difficulty
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {DIFFICULTIES.map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => updateAdventureSettings(player.adventureMode, diff)}
                    className={`py-1.5 rounded-lg font-semibold border transition-colors ${
                      normalizedDiff === diff
                        ? 'bg-[#FFB800] text-[#030712] border-[#FFB800]'
                        : 'border-[#102E2A]/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    {diff}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="font-semibold text-[#030712]/70 dark:text-[#F5F1E8]/70 mb-1.5">
                Expedition Mode
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {MODES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => updateAdventureSettings(m, normalizedDiff)}
                    className={`py-1.5 px-1 rounded-lg font-semibold border text-[11px] truncate transition-colors ${
                      player.adventureMode === m
                        ? 'bg-[#102E2A] text-[#F5F1E8] dark:bg-[#10B981] dark:text-[#030712] border-transparent'
                        : 'border-[#102E2A]/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    {m.replace(' Adventure', '').replace(' Challenge', '')}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Credits & Progress Bento */}
        <div className="lg:col-span-4 min-w-0 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-[#102E2A] text-[#F5F1E8] p-4 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start sm:items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs text-[#F5F1E8]/75">Explorer Credits &amp; Level</p>
              <p className="font-display text-xl sm:text-2xl font-bold text-[#FFB800] flex items-center gap-2 mt-0.5">
                <Coins className="w-5 h-5 shrink-0" />
                <span>{player.xp.toLocaleString()} Credits · Lv.{player.level}</span>
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-mono-tabular text-[#10B981] shrink-0">
              <Flame className="w-4 h-4 text-[#FFB800]" />
              <span>{player.streakDays}d Streak</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-white/10 p-3">
              <p className="text-[#F5F1E8]/70">Mysteries Verified</p>
              <p className="font-mono-tabular text-lg font-bold text-[#10B981]">
                {stamps.length}/{locations.length}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-3">
              <p className="text-[#F5F1E8]/70">Badges Earned</p>
              <p className="font-mono-tabular text-lg font-bold text-[#FFB800]">
                {earnedBadgesCount}/6
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-mono-tabular text-[#F5F1E8]/80">
              <span>Next Level ({nextFloor} Credits)</span>
              <span>{levelPct}%</span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-white/15 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${levelPct}%` }}
                transition={{ duration: 0.6 }}
                className="h-full bg-[#FFB800]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-mono-tabular text-[#F5F1E8]/80">
              <span>CLOUDSPIRE Trail Completion</span>
              <span>
                {stamps.length}/{locations.length} ({completionPct}%)
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-white/15 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${completionPct}%` }}
                transition={{ duration: 0.6 }}
                className="h-full bg-[#10B981]"
              />
            </div>
          </div>
        </div>

        {/* Leaderboard & Quick Actions Card */}
        <div className="lg:col-span-3 min-w-0 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 sm:p-6 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65">Top 10 Standing</p>
            <p className="font-display text-3xl font-bold text-[#FFB800] mt-1">{leaderboardRank}</p>
            <p className="text-xs text-[#030712]/75 dark:text-[#F5F1E8]/75 mt-1">
              {events.filter((e) => e.active).length} active trail bonus events
            </p>
          </div>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setActiveView('quest')}
              className="w-full py-2.5 px-3 rounded-xl bg-[#FFB800] text-[#030712] font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-[#e5a600]"
            >
              <MapPin className="w-3.5 h-3.5" />
              Solve Mysteries
            </button>
            <button
              type="button"
              onClick={() => setActiveView('passport')}
              className="w-full py-2 px-3 rounded-xl border border-[#102E2A]/20 dark:border-white/15 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Award className="w-3.5 h-3.5 text-[#10B981]" />
              Badges &amp; Certificate
            </button>
          </div>
        </div>
      </div>

      {/* Second Bento Row: Daily Challenges + Team Adventure + 6 Achievement Badges */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* Daily Challenges */}
        <div className="lg:col-span-4 min-w-0 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 sm:p-6 space-y-4">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#FFB800]" />
            Daily Challenges
          </h2>
          <div className="space-y-2.5">
            {dailyChallenges.map((ch) => (
              <div
                key={ch.id}
                className={`p-3.5 rounded-xl border text-xs flex items-start justify-between gap-3 ${
                  ch.completed
                    ? 'bg-[#10B981]/12 border-[#10B981]/35'
                    : 'bg-[#F5F1E8]/60 dark:bg-[#030712] border-[#102E2A]/10 dark:border-white/10'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold flex items-center gap-1.5">
                    {ch.completed && <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0" />}
                    <span>{ch.title}</span>
                  </p>
                  <p className="text-[#030712]/70 dark:text-[#F5F1E8]/70 mt-0.5">{ch.description}</p>
                </div>
                <span className="font-mono-tabular font-semibold text-[#FFB800] whitespace-nowrap shrink-0">
                  +{ch.xpReward} Credits
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Team Adventure Squad */}
        <div className="lg:col-span-3 min-w-0 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 sm:p-6 space-y-4">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <Users className="w-5 h-5 text-[#8B5CF6]" />
            Team Adventure
          </h2>
          {team ? (
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-[#8B5CF6]/12 border border-[#8B5CF6]/30">
                <p className="font-bold text-sm">{team.name}</p>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <p className="font-mono-tabular text-[#8B5CF6]">Invite: {team.code}</p>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(team.code);
                      setCopiedCode(true);
                      setTimeout(() => setCopiedCode(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FFB800] hover:underline"
                  >
                    <Copy className="w-3 h-3" />
                    {copiedCode ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="mt-1 text-[#030712]/75 dark:text-[#F5F1E8]/75">
                  Squad Credits: {team.totalXp}
                </p>
              </div>
              <p className="font-semibold">Explorers ({team.members.length})</p>
              <ul className="space-y-1 text-[#030712]/80 dark:text-[#F5F1E8]/80">
                {team.members.map((m) => (
                  <li key={m}>· {m}</li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-1.5 bg-[#102E2A]/10 dark:bg-white/5 p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setTeamTab('create');
                    setTeamError(null);
                  }}
                  className={`py-1.5 rounded-md font-semibold ${
                    teamTab === 'create' ? 'bg-[#8B5CF6] text-white' : 'opacity-75'
                  }`}
                >
                  Create Squad
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTeamTab('join');
                    setTeamError(null);
                  }}
                  className={`py-1.5 rounded-md font-semibold ${
                    teamTab === 'join' ? 'bg-[#8B5CF6] text-white' : 'opacity-75'
                  }`}
                >
                  Join Code
                </button>
              </div>
              <form onSubmit={handleTeamSubmit} className="space-y-2.5">
                <p className="text-[#030712]/75 dark:text-[#F5F1E8]/75 leading-relaxed">
                  {teamTab === 'create'
                    ? 'Create a squad and share its invite code with fellow explorers.'
                    : 'Enter an existing invite code or squad name to join.'}
                </p>
                <label htmlFor="team-name-input" className="sr-only">
                  {teamTab === 'create' ? 'Squad Name' : 'Invite Code'}
                </label>
                <input
                  id="team-name-input"
                  type="text"
                  value={teamInput}
                  onChange={(e) => setTeamInput(e.target.value)}
                  placeholder={teamTab === 'create' ? 'Enter squad name' : 'Invite code (e.g. CLD-4812)'}
                  className="w-full px-3 py-2 rounded-lg border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
                />
                {teamError && <p className="text-[11px] text-red-500">{teamError}</p>}
                <button
                  type="submit"
                  disabled={teamLoading}
                  className="w-full py-2 rounded-lg bg-[#8B5CF6] text-white font-semibold hover:opacity-90 disabled:opacity-60"
                >
                  {teamLoading
                    ? 'Saving...'
                    : teamTab === 'create'
                      ? 'Create Squad'
                      : 'Join Squad'}
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Six Cloudspire Badges */}
        <div className="lg:col-span-5 min-w-0 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#FFB800] shrink-0" />
              <span>6 Milestone Badges ({earnedBadgesCount}/6)</span>
            </h2>
            <button
              type="button"
              onClick={() => setActiveView('passport')}
              className="text-xs font-semibold text-[#10B981] hover:underline shrink-0"
            >
              View Badges &amp; Certificate
            </button>
          </div>
          <div className="grid sm:grid-cols-2 gap-2">
            {ACHIEVEMENT_BADGES.map((badge) => {
              const earned = stamps.length >= badge.requiredStamps;
              return (
                <div
                  key={badge.id}
                  className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                    earned
                      ? 'bg-[#FFB800]/12 border-[#FFB800]/40'
                      : 'opacity-70 border-[#102E2A]/10 dark:border-white/10'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{badge.title}</p>
                    <p className="text-[11px] text-[#030712]/70 dark:text-[#F5F1E8]/70 truncate">
                      {badge.requiredStamps} {badge.requiredStamps === 1 ? 'mystery' : 'mysteries'}
                    </p>
                  </div>
                  <span className="font-mono-tabular font-semibold whitespace-nowrap text-[#FFB800]">
                    {earned ? 'Earned' : `${stamps.length}/${badge.requiredStamps}`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 20 Mysteries Progress Grid */}
      <section className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold">
            20 Darjeeling Mysteries ({stamps.length}/{locations.length} Completed)
          </h2>
          <button
            type="button"
            onClick={() => setActiveView('quest')}
            className="text-xs font-semibold text-[#10B981] hover:underline shrink-0"
          >
            Go to Mysteries &amp; Map
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {locations.map((loc) => {
            const unlocked = unlockedIds.has(loc.id);
            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => {
                  selectLocation(loc.id);
                  setActiveView('quest');
                }}
                className={`text-left p-4 rounded-xl border transition-colors flex items-center justify-between gap-3 ${
                  unlocked
                    ? 'bg-[#10B981]/12 border-[#10B981]/35'
                    : 'bg-[#F5F1E8]/50 dark:bg-[#030712] border-[#102E2A]/10 dark:border-white/10 hover:border-[#FFB800]/50'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-mono-tabular text-[#FFB800]">
                    #{loc.order} · {loc.elevationMeters} m
                  </p>
                  <p className="font-semibold text-sm truncate">
                    {unlocked ? loc.name : `Mystery Checkpoint #${loc.order}`}
                  </p>
                  <p className="text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65 truncate">
                    {unlocked
                      ? 'Photo verified · Credited'
                      : `${normalizeDifficulty(loc.difficulty)} · +${loc.baseXp} Credits`}
                  </p>
                </div>
                {unlocked ? (
                  <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" />
                ) : (
                  <div className="flex items-center gap-1 text-xs font-semibold text-[#FFB800] shrink-0">
                    <Lock className="w-3.5 h-3.5" />
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
