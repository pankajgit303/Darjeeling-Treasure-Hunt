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
  LogOut,
  MapPin,
  RefreshCw,
  Share2,
  Trophy,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { ACHIEVEMENT_BADGES } from '../data/darjeelingLocations';
import { BADGE_TRANSLATIONS } from '../i18n/translations';
import { useTranslation } from '../i18n/useTranslation';
import {
  refreshFirebaseUser,
  resendVerificationEmail,
  resolveAdminStatus,
  uploadPlayerAvatar,
} from '../lib/firebase';
import { CreditsRewardsModal } from './JudgeFeatureModals';
import { useQuestStore } from '../store/questStore';
import { AdventureMode } from '../types/quest';
import {
  computeCompletionPercent,
  normalizeDifficulty,
  xpThresholdForLevel,
} from '../utils/questLogic';

const MODES: AdventureMode[] = ['Solo Adventure', 'Team Adventure', 'Expedition Challenge'];

export const PlayerDashboard: React.FC = () => {
  const { language, t, tDiff, tMode } = useTranslation();
  const {
    player,
    locations,
    stamps,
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
    leaveTeam,
    refreshTeam,
  } = useQuestStore();

  const [editingName, setEditingName] = useState(player?.username || '');
  const [nameSavedNotice, setNameSavedNotice] = useState(false);
  const [avatarNotice, setAvatarNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [teamTab, setTeamTab] = useState<'create' | 'join'>('create');
  const [teamInput, setTeamInput] = useState('');
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamError, setTeamError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [rewardsModalOpen, setRewardsModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [verificationNotice, setVerificationNotice] = useState<string | null>(null);
  const [checkingVerification, setCheckingVerification] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (player?.username) {
      setEditingName(player.username);
    }
  }, [player?.username]);

  useEffect(() => {
    if (player?.teamId && !player.isGuest) {
      void refreshTeam();
    }
  }, [player?.teamId, player?.isGuest, refreshTeam]);

  if (!player) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#102E2A] text-[#FFB800] flex items-center justify-center">
          <Compass className="w-7 h-7" />
        </div>
        <h1 className="font-display text-3xl font-bold">{t('dash.gateTitle')}</h1>
        <p className="text-sm text-[#030712]/75 dark:text-[#F5F1E8]/75 max-w-md mx-auto">
          {t('dash.gateDesc')}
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
            {t('quest.signInBtn')}
          </button>
          <button
            type="button"
            onClick={() => {
              startGuestSession();
            }}
            className="px-6 py-2.5 rounded-xl border border-[#FFB800]/50 bg-[#FFB800]/12 text-[#102E2A] dark:text-[#FFB800] font-bold text-sm hover:bg-[#FFB800]/20 transition-colors"
          >
            {t('nav.continueGuest')}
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
    rankIdx >= 0 ? `#${rankIdx + 1}` : leaderboard.length > 0 ? `#${leaderboard.length + 1}` : t('dash.unranked');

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
              {t('dash.guestActive')}
            </p>
            <p className="text-[#030712]/75 dark:text-[#F5F1E8]/75">
              {t('dash.guestDesc')}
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
            {t('dash.switchAccount')}
          </button>
        </div>
      ) : player.emailVerified === false && player.email ? (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5">
            <p className="font-semibold text-amber-700 dark:text-[#FFB800]">
              {t('dash.verifyEmail', { email: player.email })}
            </p>
            <p className="text-[#030712]/75 dark:text-[#F5F1E8]/75">
              {verificationNotice || t('dash.verifyEmailDefault')}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleResendVerification()}
              className="px-3 py-1.5 rounded-lg border border-amber-500/40 font-semibold hover:bg-amber-500/15"
            >
              {t('dash.resendEmail')}
            </button>
            <button
              type="button"
              disabled={checkingVerification}
              onClick={() => void handleRefreshVerification()}
              className="px-3 py-1.5 rounded-lg bg-[#FFB800] text-[#030712] font-bold hover:bg-[#e5a600] disabled:opacity-60"
            >
              {checkingVerification ? t('dash.checking') : t('dash.verifiedBtn')}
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
                {tMode(player.adventureMode)} · {tDiff(normalizedDiff)}
              </p>
              <h1 className="font-display text-lg sm:text-xl font-bold truncate">{player.username}</h1>
              <p className="font-mono-tabular text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65 truncate">
                {t('dash.passportId', { id: player.passportId })}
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
              aria-label={t('dash.changePhoto')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#102E2A]/20 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/10 text-xs font-semibold shrink-0 disabled:opacity-60"
            >
              <Camera className="w-3.5 h-3.5 text-[#FFB800]" />
              <span>{uploading ? t('dash.saving') : t('dash.changePhoto')}</span>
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
              {t('dash.displayNamePlaceholder')}
            </label>
            <input
              id="dashboard-username-input"
              type="text"
              value={editingName}
              onChange={(e) => setEditingName(e.target.value)}
              placeholder={t('dash.displayNamePlaceholder')}
              className="flex-1 min-w-0 px-3 py-2 sm:py-1.5 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
            />
            <button
              type="submit"
              className="px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold bg-[#102E2A] text-[#F5F1E8] dark:bg-white/10 hover:opacity-90 whitespace-nowrap shrink-0"
            >
              {nameSavedNotice ? t('dash.saved') : t('dash.saveName')}
            </button>
          </form>

          {/* Profile Adventure Mode Customisation */}
          <div className="pt-2 border-t border-[#102E2A]/10 dark:border-white/10 space-y-2.5 text-xs">
            <div>
              <p className="font-semibold text-[#030712]/70 dark:text-[#F5F1E8]/70 mb-1.5">
                {t('dash.expeditionMode')}
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {MODES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      updateAdventureSettings(m, normalizedDiff);
                      if (m === 'Team Adventure' && !team) {
                        document.getElementById('team-adventure-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }
                    }}
                    className={`py-1.5 px-1 rounded-lg font-semibold border text-[11px] truncate transition-colors ${
                      player.adventureMode === m
                        ? 'bg-[#102E2A] text-[#F5F1E8] dark:bg-[#10B981] dark:text-[#030712] border-transparent'
                        : 'border-[#102E2A]/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    {tMode(m, true)}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-[#030712]/70 dark:text-[#F5F1E8]/70">
                {player.adventureMode === 'Solo Adventure'
                  ? 'Personal pace · 1.0x standard credits.'
                  : player.adventureMode === 'Team Adventure'
                    ? team
                      ? `Squad active: ${team.name} (${team.code})`
                      : 'Squad mode · Create or join a squad below to pool credits.'
                    : 'Expedition Challenge · +25% bonus credits on verified mysteries.'}
              </p>
            </div>
          </div>
        </div>

        {/* Credits & Progress Bento */}
        <div className="lg:col-span-4 min-w-0 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-[#102E2A] text-[#F5F1E8] p-4 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start sm:items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setRewardsModalOpen(true)}
              title="Redeem Credits at Local Darjeeling Partners"
              className="min-w-0 text-left hover:opacity-90 transition-opacity"
            >
              <p className="text-xs text-[#F5F1E8]/75">{t('dash.creditsAndLevel')}</p>
              <p className="font-display text-xl sm:text-2xl font-bold text-[#FFB800] flex items-center gap-2 mt-0.5">
                <Coins className="w-5 h-5 shrink-0" />
                <span>
                  {t('dash.creditsLv', {
                    xp: player.xp.toLocaleString(),
                    level: player.level,
                  })}
                </span>
              </p>
            </button>
            <div className="flex items-center gap-1.5 text-xs font-mono-tabular text-[#10B981] shrink-0">
              <Flame className="w-4 h-4 text-[#FFB800]" />
              <span>{t('dash.streak', { days: player.streakDays })}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-white/10 p-3">
              <p className="text-[#F5F1E8]/70">{t('dash.mysteriesVerified')}</p>
              <p className="font-mono-tabular text-lg font-bold text-[#10B981]">
                {stamps.length}/{locations.length}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-3">
              <p className="text-[#F5F1E8]/70">{t('dash.badgesEarned')}</p>
              <p className="font-mono-tabular text-lg font-bold text-[#FFB800]">
                {earnedBadgesCount}/6
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-mono-tabular text-[#F5F1E8]/80">
              <span>{t('dash.nextLevel', { xp: nextFloor })}</span>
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
              <span>{t('dash.trailCompletion')}</span>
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
            <p className="text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65">{t('dash.topTenStanding')}</p>
            <p className="font-display text-3xl font-bold text-[#FFB800] mt-1">{leaderboardRank}</p>
            <p className="text-xs text-[#030712]/75 dark:text-[#F5F1E8]/75 mt-1">
              {t('dash.activeBonusEvents', { count: events.filter((e) => e.active).length })}
            </p>
          </div>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setActiveView('quest')}
              className="w-full py-2.5 px-3 rounded-xl bg-[#FFB800] text-[#030712] font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-[#e5a600]"
            >
              <MapPin className="w-3.5 h-3.5" />
              {t('dash.solveMysteriesBtn')}
            </button>
            <button
              type="button"
              onClick={() => setActiveView('passport')}
              className="w-full py-2 px-3 rounded-xl border border-[#102E2A]/20 dark:border-white/15 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Award className="w-3.5 h-3.5 text-[#10B981]" />
              {t('dash.badgesCertBtn')}
            </button>
          </div>
        </div>
      </div>

      {/* Second Bento Row: Team Adventure + 6 Achievement Badges */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* Team Adventure Squad */}
        <div id="team-adventure-card" className="lg:col-span-5 min-w-0 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 sm:p-6 space-y-4">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <Users className="w-5 h-5 text-[#8B5CF6]" />
            {t('dash.teamAdventure')}
          </h2>
          {team ? (
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-[#8B5CF6]/12 border border-[#8B5CF6]/30">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-sm">{team.name}</p>
                  {team.leaderUid === player.uid && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFB800]/20 text-[#FFB800]">
                      Leader
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 mt-1.5">
                  <p className="font-mono-tabular text-[#8B5CF6] font-semibold">
                    {t('dash.inviteLabel', { code: team.code })}
                  </p>
                  <div className="flex items-center gap-2.5">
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
                      {copiedCode ? t('dash.copied') : t('dash.copy')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const shareText = `Join my Cloudspire squad "${team.name}"! Use invite code: ${team.code}`;
                        if (typeof navigator !== 'undefined' && navigator.share) {
                          void navigator.share({
                            title: `Cloudspire Squad: ${team.name}`,
                            text: shareText,
                            url: window.location.origin,
                          }).catch(() => {});
                        } else {
                          void navigator.clipboard?.writeText(shareText);
                          setCopiedCode(true);
                          setTimeout(() => setCopiedCode(false), 1800);
                        }
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8B5CF6] hover:underline"
                    >
                      <Share2 className="w-3 h-3" />
                      Share
                    </button>
                  </div>
                </div>
                <p className="mt-1.5 text-[#030712]/75 dark:text-[#F5F1E8]/75">
                  {t('dash.squadCredits', { xp: team.totalXp })}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold">
                  {t('dash.explorersCount', { count: team.members.length })}
                </p>
                <div className="flex items-center gap-2">
                  {!player.isGuest && (
                    <button
                      type="button"
                      disabled={teamLoading}
                      onClick={async () => {
                        setTeamLoading(true);
                        await refreshTeam();
                        setTeamLoading(false);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#030712]/70 dark:text-[#F5F1E8]/70 hover:text-[#FFB800] disabled:opacity-50"
                      title="Refresh squad members & credits"
                    >
                      <RefreshCw className={`w-3 h-3 ${teamLoading ? 'animate-spin' : ''}`} />
                      Refresh
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={teamLoading}
                    onClick={async () => {
                      setTeamLoading(true);
                      await leaveTeam();
                      setTeamLoading(false);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-500 hover:underline disabled:opacity-50"
                  >
                    <LogOut className="w-3 h-3" />
                    Leave Squad
                  </button>
                </div>
              </div>
              <ul className="space-y-1 text-[#030712]/80 dark:text-[#F5F1E8]/80 max-h-36 overflow-y-auto pr-1">
                {team.members.map((m, idx) => (
                  <li key={`${m}-${idx}`} className="flex items-center justify-between">
                    <span>· {m}</span>
                    {idx === 0 && (
                      <span className="text-[10px] opacity-60">Founder</span>
                    )}
                  </li>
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
                  {t('dash.createSquad')}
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
                  {t('dash.joinCode')}
                </button>
              </div>
              <form onSubmit={handleTeamSubmit} className="space-y-2.5">
                <p className="text-[#030712]/75 dark:text-[#F5F1E8]/75 leading-relaxed">
                  {teamTab === 'create' ? t('dash.createSquadHint') : t('dash.joinSquadHint')}
                </p>
                <label htmlFor="team-name-input" className="sr-only">
                  {teamTab === 'create' ? t('dash.createSquad') : t('dash.joinCode')}
                </label>
                <input
                  id="team-name-input"
                  type="text"
                  value={teamInput}
                  onChange={(e) =>
                    setTeamInput(teamTab === 'join' ? e.target.value.toUpperCase() : e.target.value)
                  }
                  placeholder={
                    teamTab === 'create'
                      ? t('dash.squadNamePlaceholder')
                      : t('dash.inviteCodePlaceholder')
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
                />
                {teamError && <p className="text-[11px] text-red-500">{teamError}</p>}
                <button
                  type="submit"
                  disabled={teamLoading}
                  className="w-full py-2 rounded-lg bg-[#8B5CF6] text-white font-semibold hover:opacity-90 disabled:opacity-60"
                >
                  {teamLoading
                    ? t('dash.saving')
                    : teamTab === 'create'
                      ? t('dash.createSquad')
                      : t('dash.joinSquadBtn')}
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Six Cloudspire Badges */}
        <div className="lg:col-span-7 min-w-0 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#FFB800] shrink-0" />
              <span>{t('dash.milestoneBadgesCount', { count: earnedBadgesCount })}</span>
            </h2>
            <button
              type="button"
              onClick={() => setActiveView('passport')}
              className="text-xs font-semibold text-[#10B981] hover:underline shrink-0"
            >
              {t('dash.viewBadgesCert')}
            </button>
          </div>
          <div className="grid sm:grid-cols-2 gap-2">
            {ACHIEVEMENT_BADGES.map((badge) => {
              const earned = stamps.length >= badge.requiredStamps;
              const localizedTitle = BADGE_TRANSLATIONS[language]?.[badge.id]?.title || badge.title;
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
                    <p className="font-semibold truncate">{localizedTitle}</p>
                    <p className="text-[11px] text-[#030712]/70 dark:text-[#F5F1E8]/70 truncate">
                      {badge.requiredStamps}{' '}
                      {badge.requiredStamps === 1 ? t('common.mystery') : t('common.mysteries')}
                    </p>
                  </div>
                  <span className="font-mono-tabular font-semibold whitespace-nowrap text-[#FFB800]">
                    {earned ? t('dash.earned') : `${stamps.length}/${badge.requiredStamps}`}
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
            {t('dash.gridHeading', { done: stamps.length, total: locations.length })}
          </h2>
          <button
            type="button"
            onClick={() => setActiveView('quest')}
            className="text-xs font-semibold text-[#10B981] hover:underline shrink-0"
          >
            {t('dash.goToMap')}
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
                    {unlocked ? loc.name : t('dash.mysteryCheckpoint', { order: loc.order })}
                  </p>
                  <p className="text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65 truncate">
                    {unlocked
                      ? t('dash.photoVerifiedCredited')
                      : `${tDiff(normalizeDifficulty(loc.difficulty))} · +${loc.baseXp} ${t('common.creditsUnit')}`}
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
      <CreditsRewardsModal
        open={rewardsModalOpen}
        onClose={() => setRewardsModalOpen(false)}
        onViewDashboard={() => setRewardsModalOpen(false)}
      />
    </div>
  );
};
