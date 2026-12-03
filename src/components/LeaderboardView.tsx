import React, { useEffect, useState } from 'react';
import { RefreshCw, Trophy, Users } from 'lucide-react';
import { useTranslation } from '../i18n/useTranslation';
import { fetchLeaderboardFromFirestore } from '../lib/firebase';
import { useQuestStore } from '../store/questStore';
import { LeaderboardEntry } from '../types/quest';

export const LeaderboardView: React.FC = () => {
  const { t, tMode } = useTranslation();
  const { leaderboard, locations, player, team, setLeaderboard, setActiveView } = useQuestStore();
  const [cloudRows, setCloudRows] = useState<LeaderboardEntry[] | null>(null);
  const [syncing, setSyncing] = useState(false);

  const loadCloud = async () => {
    setSyncing(true);
    try {
      const [serverRes, firestoreRows] = await Promise.allSettled([
        fetch('/api/leaderboard?limit=10').then((r) => (r.ok ? r.json() : null)),
        fetchLeaderboardFromFirestore(),
      ]);

      const combined: LeaderboardEntry[] = [];
      if (serverRes.status === 'fulfilled') {
        const payload = serverRes.value as { leaderboard?: LeaderboardEntry[] } | null;
        if (payload?.leaderboard) {
          combined.push(...payload.leaderboard);
          setLeaderboard(payload.leaderboard);
        }
      }
      if (firestoreRows.status === 'fulfilled' && firestoreRows.value.length > 0) {
        combined.push(...firestoreRows.value);
      }
      setCloudRows(combined);
    } catch {
      // Keep current synced state
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    void loadCloud();
  }, []);

  const topTenRows = (() => {
    const byUid: Record<string, LeaderboardEntry> = {};
    leaderboard.forEach((e) => {
      byUid[e.uid] = e;
    });
    cloudRows?.forEach((e) => {
      const existing = byUid[e.uid];
      byUid[e.uid] = {
        ...existing,
        ...e,
        avatarUrl: e.avatarUrl || existing?.avatarUrl,
        xp: Math.max(existing?.xp ?? 0, e.xp),
        stampsCount: Math.max(existing?.stampsCount ?? 0, e.stampsCount),
        isCurrentUser: player?.uid === e.uid,
      };
    });
    if (player && (player.xp > 0 || byUid[player.uid])) {
      const existing = byUid[player.uid];
      byUid[player.uid] = {
        uid: player.uid,
        username: player.username,
        avatarUrl: player.avatarUrl || existing?.avatarUrl,
        xp: Math.max(existing?.xp ?? 0, player.xp),
        level: Math.max(existing?.level ?? 1, player.level),
        stampsCount: existing?.stampsCount ?? 0,
        mode: player.adventureMode,
        teamName: player.teamName,
        isCurrentUser: true,
      };
    }
    return Object.values(byUid)
      .sort((a, b) => b.xp - a.xp || b.stampsCount - a.stampsCount)
      .slice(0, 10);
  })();

  return (
    <div className="max-w-5xl mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#FFB800]">
            {t('lb.eyebrow')}
          </p>
          <h1 className="font-display text-xl sm:text-3xl font-bold mt-1 flex items-center gap-2">
            <Trophy className="w-6 h-6 sm:w-7 sm:h-7 text-[#FFB800] shrink-0" />
            <span>{t('lb.title')}</span>
          </h1>
        </div>

        <button
          type="button"
          onClick={() => void loadCloud()}
          disabled={syncing}
          className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl border border-[#102E2A]/20 dark:border-white/15 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
          {t('lb.syncBtn')}
        </button>
      </div>

      {team && (
        <div className="p-3.5 sm:p-4 rounded-2xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/35 flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <Users className="w-5 h-5 text-[#8B5CF6] shrink-0" />
            <span className="truncate">
              {t('lb.yourSquad')} <strong>{team.name}</strong> ({team.code})
            </span>
          </div>
          <span className="font-mono-tabular font-bold text-[#FFB800] shrink-0">
            {t('lb.teamCredits', { xp: team.totalXp })}
          </span>
        </div>
      )}

      <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] overflow-hidden">
        {topTenRows.length === 0 ? (
          <div className="p-8 sm:p-10 text-center space-y-3">
            <p className="font-display text-lg font-bold">{t('lb.emptyTitle')}</p>
            <p className="text-xs text-[#030712]/70 dark:text-[#F5F1E8]/70 max-w-md mx-auto">
              {t('lb.emptyDesc')}
            </p>
            <button
              type="button"
              onClick={() => setActiveView('quest')}
              className="px-4 py-2 rounded-xl bg-[#FFB800] text-[#030712] text-xs font-bold hover:bg-[#e5a600]"
            >
              {t('lb.solveFirst')}
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Compact Ranking Cards (< md) */}
            <div className="md:hidden divide-y divide-[#102E2A]/10 dark:divide-white/10">
              {topTenRows.map((entry, idx) => {
                const isMe = entry.isCurrentUser || entry.uid === player?.uid;
                const initials = entry.username.trim().slice(0, 2).toUpperCase() || 'EX';
                return (
                  <div
                    key={entry.uid}
                    className={`p-3.5 flex items-center justify-between gap-3 ${
                      isMe ? 'bg-[#FFB800]/12' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="font-mono-tabular text-xs font-bold text-[#FFB800] w-6 shrink-0">
                        #{idx + 1}
                      </span>
                      <span className="w-9 h-9 rounded-full bg-[#102E2A] text-[#FFB800] border border-[#FFB800]/45 overflow-hidden flex items-center justify-center text-xs font-bold shrink-0">
                        {entry.avatarUrl ? (
                          <img
                            src={entry.avatarUrl}
                            alt={entry.username}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          initials
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm truncate ${isMe ? 'font-bold' : 'font-semibold'}`}>
                          {entry.username} {isMe ? t('lb.youSuffix') : ''}
                        </p>
                        <p className="text-[11px] text-[#030712]/70 dark:text-[#F5F1E8]/70 truncate">
                          {entry.teamName ? `${entry.teamName} · ` : ''}
                          {tMode(entry.mode)}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-0.5">
                      <p className="font-mono-tabular text-sm font-bold text-[#10B981]">
                        {entry.xp} <span className="text-[10px] font-normal">{t('common.creditsShort')}</span>
                      </p>
                      <p className="font-mono-tabular text-[11px] text-[#030712]/65 dark:text-[#F5F1E8]/65">
                        {entry.stampsCount}/{locations.length} · Lv.{entry.level}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Full Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#102E2A]/15 dark:border-white/10 text-xs uppercase text-[#030712]/65 dark:text-[#F5F1E8]/65">
                  <tr>
                    <th className="py-3.5 px-4">{t('lb.colRank')}</th>
                    <th className="py-3.5 px-4">{t('lb.colExplorer')}</th>
                    <th className="py-3.5 px-4">{t('lb.colModeTeam')}</th>
                    <th className="py-3.5 px-4 text-right">{t('lb.colMysteries')}</th>
                    <th className="py-3.5 px-4 text-right">{t('lb.colLevel')}</th>
                    <th className="py-3.5 px-4 text-right">{t('lb.colCredits')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#102E2A]/10 dark:divide-white/10">
                  {topTenRows.map((entry, idx) => {
                    const isMe = entry.isCurrentUser || entry.uid === player?.uid;
                    const initials = entry.username.trim().slice(0, 2).toUpperCase() || 'EX';
                    return (
                      <tr
                        key={entry.uid}
                        className={isMe ? 'bg-[#FFB800]/12 font-semibold' : 'hover:bg-black/3 dark:hover:bg-white/3'}
                      >
                        <td className="py-3.5 px-4 font-mono-tabular text-[#FFB800]">#{idx + 1}</td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-8 h-8 rounded-full bg-[#102E2A] text-[#FFB800] border border-[#FFB800]/45 overflow-hidden flex items-center justify-center text-xs font-bold shrink-0">
                              {entry.avatarUrl ? (
                                <img
                                  src={entry.avatarUrl}
                                  alt={entry.username}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                initials
                              )}
                            </span>
                            <span className="truncate">
                              {entry.username} {isMe ? t('lb.youSuffix') : ''}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#030712]/70 dark:text-[#F5F1E8]/70">
                          {entry.teamName ? `${entry.teamName} · ` : ''}
                          {tMode(entry.mode)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-tabular">
                          {entry.stampsCount}/{locations.length}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-tabular">Lv.{entry.level}</td>
                        <td className="py-3.5 px-4 text-right font-mono-tabular text-[#10B981]">
                          {entry.xp}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
