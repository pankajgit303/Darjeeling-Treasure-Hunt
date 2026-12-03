import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  Copy,
  Flame,
  Lock,
  MapPin,
  Sparkles,
  Trophy,
  Upload,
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
import { computeCompletionPercent, xpThresholdForLevel } from '../utils/questLogic';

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
    selectLocation,
    updateUsernameAndAvatar,
    createTeam,
    joinTeam,
  } = useQuestStore();

  const [editingName, setEditingName] = useState(player?.username || '');
  const [nameSavedNotice, setNameSavedNotice] = useState(false);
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
        <h1 className="font-display text-3xl font-bold">Explorer Dashboard</h1>
        <p className="text-sm text-[#030712]/75 dark:text-[#F5F1E8]/75 max-w-md mx-auto">
          Sign in with Google or Email & Password to track real-world XP, daily challenges,
          squad progress, and your Himalayan Explorer Passport.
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
        </div>
      </section>
    );
  }

  const completionPct = computeCompletionPercent(stamps.length, locations.length);
  const unlockedIds = new Set(stamps.map((s) => s.locationId));
  const currentFloor = xpThresholdForLevel(player.level);
  const nextFloor = xpThresholdForLevel(player.level + 1);
  const levelPct = Math.min(
    100,
    Math.max(4, Math.round(((player.xp - currentFloor) / Math.max(1, nextFloor - currentFloor)) * 100))
  );
  const rankIdx = leaderboard.findIndex((e) => e.uid === player.uid);
  const leaderboardRank = rankIdx >= 0 ? `#${rankIdx + 1}` : leaderboard.length > 0 ? `#${leaderboard.length + 1}` : 'Unranked';

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadPlayerAvatar(player.uid, file);
      updateUsernameAndAvatar(player.username, url);
    } catch {
      // Ignore failed storage upload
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {player.emailVerified === false && (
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
      )}

      {/* Top Bento Row: Profile + Level Progress + Rank */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* Player Identity Card */}
        <div className="lg:col-span-5 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-6 space-y-4">
          <div className="flex items-center gap-4">
            <div className="relative w-16 h-16 rounded-2xl bg-[#102E2A] text-[#FFB800] border border-[#FFB800]/50 overflow-hidden flex items-center justify-center shrink-0 font-display text-2xl font-bold">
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
              <p className="text-xs font-semibold text-[#10B981]">
                {player.adventureMode} · {player.difficulty}
              </p>
              <h1 className="font-display text-xl font-bold truncate">{player.username}</h1>
              <p className="font-mono-tabular text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65">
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
              aria-label="Upload profile photo"
              className="p-2 rounded-lg border border-[#102E2A]/20 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/10"
            >
              <Upload className="w-4 h-4 text-[#FFB800]" />
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateUsernameAndAvatar(editingName);
              setNameSavedNotice(true);
              setTimeout(() => setNameSavedNotice(false), 2200);
            }}
            className="flex gap-2 items-center"
          >
            <label htmlFor="dashboard-username-input" className="sr-only">
              Explorer Username
            </label>
            <input
              id="dashboard-username-input"
              type="text"
              value={editingName}
              onChange={(e) => setEditingName(e.target.value)}
              className="flex-1 px-3 py-1.5 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#102E2A] text-[#F5F1E8] dark:bg-white/10 hover:opacity-90"
            >
              {nameSavedNotice ? 'Saved!' : 'Save Name'}
            </button>
          </form>
        </div>

        {/* XP & Adventure Completion Bento */}
        <div className="lg:col-span-4 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-[#102E2A] text-[#F5F1E8] p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-[#F5F1E8]/75">Current Rank & Level</p>
              <p className="font-display text-2xl font-bold text-[#FFB800]">
                Level {player.level} · {player.xp} XP
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-mono-tabular text-[#10B981]">
              <Flame className="w-4 h-4 text-[#FFB800]" />
              <span>{player.streakDays}d Streak</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-mono-tabular text-[#F5F1E8]/80">
              <span>Next Level ({nextFloor} XP)</span>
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
              <span>Darjeeling Trail Completion</span>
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
        <div className="lg:col-span-3 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-6 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65">Expedition Standing</p>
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
              Continue Active Hunt
            </button>
            <button
              type="button"
              onClick={() => setActiveView('passport')}
              className="w-full py-2 px-3 rounded-xl border border-[#102E2A]/20 dark:border-white/15 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Award className="w-3.5 h-3.5 text-[#10B981]" />
              Open Explorer Passport
            </button>
          </div>
        </div>
      </div>

      {/* Second Bento Row: Daily Challenges + Team Adventure + Badges */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* Daily Challenges */}
        <div className="lg:col-span-5 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-6 space-y-4">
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
                <div>
                  <p className="font-semibold flex items-center gap-1.5">
                    {ch.completed && <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />}
                    {ch.title}
                  </p>
                  <p className="text-[#030712]/70 dark:text-[#F5F1E8]/70 mt-0.5">{ch.description}</p>
                </div>
                <span className="font-mono-tabular font-semibold text-[#FFB800] whitespace-nowrap">
                  +{ch.xpReward} XP
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Team Adventure Squad */}
        <div className="lg:col-span-3 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-6 space-y-4">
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
                  Squad XP: {team.totalXp}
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
                    ? 'Create a squad and share its DARJ invite code with fellow explorers.'
                    : 'Enter an existing DARJ invite code or squad name to join.'}
                </p>
                <label htmlFor="team-name-input" className="sr-only">
                  {teamTab === 'create' ? 'Squad Name' : 'Invite Code'}
                </label>
                <input
                  id="team-name-input"
                  type="text"
                  value={teamInput}
                  onChange={(e) => setTeamInput(e.target.value)}
                  placeholder={teamTab === 'create' ? 'Enter squad name' : 'Invite code (e.g. DARJ-4812)'}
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

        {/* Achievement Badges */}
        <div className="lg:col-span-4 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-6 space-y-4">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#FFB800]" />
            Achievement Badges
          </h2>
          <div className="grid grid-cols-1 gap-2">
            {ACHIEVEMENT_BADGES.map((badge) => {
              const earned = stamps.length >= badge.requiredStamps;
              return (
                <div
                  key={badge.id}
                  className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                    earned
                      ? 'bg-[#FFB800]/12 border-[#FFB800]/40'
                      : 'opacity-65 border-[#102E2A]/10 dark:border-white/10'
                  }`}
                >
                  <div>
                    <p className="font-semibold">{badge.title}</p>
                    <p className="text-[11px] text-[#030712]/70 dark:text-[#F5F1E8]/70">
                      {badge.description}
                    </p>
                  </div>
                  <span className="font-mono-tabular font-semibold whitespace-nowrap">
                    {earned ? 'Earned' : `${stamps.length}/${badge.requiredStamps}`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Destinations Progress Grid */}
      <section className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Unlocked & Remaining Checkpoints</h2>
          <button
            type="button"
            onClick={() => setActiveView('quest')}
            className="text-xs font-semibold text-[#10B981] hover:underline"
          >
            Go to Interactive Map
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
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
                    {unlocked ? 'Stamp collected' : `${loc.difficulty} · +${loc.baseXp} XP · Photo required`}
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
