import React from 'react';
import { Award, CheckCircle2, Download, Lock, MapPin, Mountain } from 'lucide-react';
import { motion } from 'motion/react';
import { useQuestStore } from '../store/questStore';
import { computeCompletionPercent } from '../utils/questLogic';

export const ExplorerPassport: React.FC = () => {
  const { player, locations, stamps, selectLocation, setActiveView } = useQuestStore();
  const stampMap = new Map(stamps.map((s) => [s.locationId, s]));
  const completionPct = computeCompletionPercent(stamps.length, locations.length);

  const handleDownloadCertificate = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 820;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Deep Himalayan background & gold border
    ctx.fillStyle = '#030712';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#102E2A';
    ctx.fillRect(36, 36, canvas.width - 72, canvas.height - 72);

    ctx.strokeStyle = '#FFB800';
    ctx.lineWidth = 4;
    ctx.strokeRect(48, 48, canvas.width - 96, canvas.height - 96);

    ctx.fillStyle = '#FFB800';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DARJEELING QUEST AI · EXPEDITION PASSPORT', 600, 130);

    ctx.fillStyle = '#F5F1E8';
    ctx.font = 'bold 48px Georgia, serif';
    ctx.fillText('HIMALAYAN EXPLORER CERTIFICATE', 600, 210);

    ctx.fillStyle = '#10B981';
    ctx.font = '600 22px sans-serif';
    ctx.fillText('Official Digital Treasure Hunt Verification', 600, 260);

    ctx.fillStyle = '#F5F1E8';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(player?.username || 'Himalayan_Explorer', 600, 365);

    ctx.fillStyle = '#F5F1E8';
    ctx.font = '24px sans-serif';
    ctx.fillText(
      `Passport ID: ${player?.passportId || 'GHUM26-000001'}  ·  Level ${player?.level || 1}  ·  ${player?.xp || 0} XP`,
      600,
      430
    );

    ctx.fillStyle = '#FFB800';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(
      `${stamps.length} of ${locations.length} Darjeeling Heritage Checkpoints Unlocked (${completionPct}%)`,
      600,
      510
    );

    ctx.fillStyle = '#F5F1E8';
    ctx.font = '18px monospace';
    const stampSummary =
      stamps.length > 0
        ? stamps.map((s) => s.stampCode).join('  ·  ').slice(0, 90)
        : 'DARJEELING QUEST AI · EXPEDITION IN PROGRESS';
    ctx.fillText(stampSummary, 600, 585);

    ctx.fillStyle = '#10B981';
    ctx.font = '600 18px sans-serif';
    ctx.fillText(
      `Issued ${new Date().toLocaleDateString()} · Darjeeling Quest AI`,
      600,
      700
    );

    const link = document.createElement('a');
    link.download = `Darjeeling-Quest-Certificate-${player?.passportId || '2026'}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Passport Cover Header */}
      <div className="rounded-2xl border border-[#FFB800]/45 bg-[#102E2A] text-[#F5F1E8] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#FFB800]">
            <Award className="w-4 h-4" />
            <span>Himalayan Explorer Passport</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">
            {player?.username || 'Guest Explorer'}
          </h1>
          <p className="font-mono-tabular text-xs text-[#F5F1E8]/80">
            Passport ID: {player?.passportId || 'GHUM26-GUEST'} · {stamps.length}/{locations.length} Stamps ({completionPct}%)
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadCertificate}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#FFB800] text-[#030712] font-bold text-sm hover:bg-[#e5a600] transition-colors"
        >
          <Download className="w-4 h-4" />
          Download Completion Certificate
        </button>
      </div>

      {/* 9 Animated Passport Stamp Seals */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {locations.map((loc) => {
          const stamp = stampMap.get(loc.id);
          return (
            <motion.div
              key={loc.id}
              initial={{ opacity: 0.85, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
                stamp
                  ? 'bg-white dark:bg-[#0B1416] border-[#FFB800]/60 shadow-md'
                  : 'bg-[#F5F1E8]/40 dark:bg-[#081012] border-dashed border-[#102E2A]/25 dark:border-white/15'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono-tabular text-xs text-[#FFB800] font-semibold">
                    #{loc.order} · {loc.elevationMeters} m
                  </p>
                  <h2 className="font-display text-lg font-bold mt-0.5">
                    {stamp ? loc.name : `Mystery Checkpoint #${loc.order}`}
                  </h2>
                  <p className="text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65">
                    {stamp ? loc.subtitle : 'Submit a location photo to reveal & stamp'}
                  </p>
                </div>

                {/* Circular Passport Stamp Seal */}
                <div
                  className={`w-14 h-14 rounded-full border-2 flex flex-col items-center justify-center shrink-0 text-[10px] font-mono-tabular font-bold ${
                    stamp
                      ? 'border-[#10B981] text-[#10B981] bg-[#10B981]/10 -rotate-12'
                      : 'border-[#102E2A]/20 dark:border-white/15 text-[#030712]/40 dark:text-[#F5F1E8]/40'
                  }`}
                >
                  {stamp ? <CheckCircle2 className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                  <span>{stamp ? 'VERIFIED' : 'LOCKED'}</span>
                </div>
              </div>

              {stamp ? (
                <div className="p-3 rounded-xl bg-[#102E2A]/10 dark:bg-[#102E2A]/45 text-xs space-y-1">
                  <p className="font-mono-tabular font-semibold text-[#10B981]">
                    Stamp: {stamp.stampCode} · +{stamp.xpAwarded} XP
                  </p>
                  <p className="text-[#030712]/75 dark:text-[#F5F1E8]/75">
                    Unlocked via {stamp.method.toUpperCase()} on{' '}
                    {new Date(stamp.unlockedAt).toLocaleDateString()}
                  </p>
                </div>
              ) : (
                <div className="flex items-center justify-between pt-2 border-t border-[#102E2A]/10 dark:border-white/10 text-xs">
                  <span className="inline-flex items-center gap-1 text-[#030712]/65 dark:text-[#F5F1E8]/65">
                    <Mountain className="w-3.5 h-3.5" />
                    +{loc.baseXp} base XP
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      selectLocation(loc.id);
                      setActiveView('quest');
                    }}
                    className="inline-flex items-center gap-1 font-semibold text-[#FFB800] hover:underline"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    Unlock Now
                  </button>
                </div>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
