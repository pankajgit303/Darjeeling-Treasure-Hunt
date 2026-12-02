import React, { useEffect, useState } from 'react';
import { RefreshCw, Trophy, Users } from 'lucide-react';
import { fetchLeaderboardFromFirestore } from '../lib/firebase';
import { useQuestStore } from '../store/questStore';
import { LeaderboardEntry } from '../types/quest';

export const LeaderboardView: React.FC = () => {
  const { leaderboard, player, team } = useQuestStore();
  const [cloudRows, setCloudRows] = useState<LeaderboardEntry[] | null>(null);
  const [syncing, setSyncing] = useState(false);

  const loadCloud = async () => {
    setSyncing(true);
    try {
      const rows = await fetchLeaderboardFromFirestore();
      if (rows.length > 0) setCloudRows(rows);
    } catch {
      // Fall back cleanly to Zustand local + seed leaderboard
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    void loadCloud();
  }, []);

  const mergedRows = (() => {
    const map = new Map<string, LeaderboardEntry>();
    leaderboard.forEach((e) => map.set(e.uid, e));
    cloudRows?.forEach((e) => {
      const existing = map.get(e.uid);
      map.set(e.uid, {
        ...existing,
        ...e,
        isCurrentUser: player?.uid === e.uid,
      });
    });
    return Array.from(map.values()).sort((a, b) => b.xp - a.xp);
  })();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#FFB800]">
            Live Expedition Standings
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1 flex items-center gap-2">
            <Trophy className="w-7 h-7 text-[#FFB800]" />
            Himalayan Explorer Leaderboard
          </h1>
        </div>

        <button
          type="button"
          onClick={() => void loadCloud()}
          disabled={syncing}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#102E2A]/20 dark:border-white/15 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
          Sync Cloud Rankings
        </button>
      </div>

      {team && (
        <div className="p-4 rounded-2xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/35 flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[#8B5CF6]" />
            <span>
              Your Squad: <strong>{team.name}</strong> ({team.code})
            </span>
          </div>
          <span className="font-mono-tabular font-bold text-[#FFB800]">{team.totalXp} Team XP</span>
        </div>
      )}

      <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#102E2A]/15 dark:border-white/10 text-xs uppercase text-[#030712]/65 dark:text-[#F5F1E8]/65">
            <tr>
              <th className="py-3.5 px-4">Rank</th>
              <th className="py-3.5 px-4">Explorer</th>
              <th className="py-3.5 px-4">Mode / Team</th>
              <th className="py-3.5 px-4 text-right">Stamps</th>
              <th className="py-3.5 px-4 text-right">Level</th>
              <th className="py-3.5 px-4 text-right">Total XP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#102E2A]/10 dark:divide-white/10">
            {mergedRows.map((entry, idx) => {
              const isMe = entry.isCurrentUser || entry.uid === player?.uid;
              return (
                <tr
                  key={entry.uid}
                  className={isMe ? 'bg-[#FFB800]/12 font-semibold' : 'hover:bg-black/3 dark:hover:bg-white/3'}
                >
                  <td className="py-3.5 px-4 font-mono-tabular text-[#FFB800]">#{idx + 1}</td>
                  <td className="py-3.5 px-4">
                    {entry.username} {isMe ? '(You)' : ''}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#030712]/70 dark:text-[#F5F1E8]/70">
                    {entry.teamName ? `${entry.teamName} · ` : ''}
                    {entry.mode}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-tabular">{entry.stampsCount}/9</td>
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
    </div>
  );
};
