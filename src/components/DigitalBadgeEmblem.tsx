import React, { useEffect, useState } from 'react';
import { Camera, Check, Compass, Crown, Download, Leaf, Lock, Mountain, Share2, TrainFront, X } from 'lucide-react';
import {
  downloadBadgePng,
  EvaluatedLevelBadge,
  shareDigitalBadge,
} from '../utils/badgeSystem';

interface DigitalBadgeEmblemProps {
  badge: EvaluatedLevelBadge;
  size?: 'sm' | 'md' | 'lg';
}

export const DigitalBadgeEmblem: React.FC<DigitalBadgeEmblemProps> = ({
  badge,
  size = 'md',
}) => {
  const dimension = size === 'lg' ? 132 : size === 'sm' ? 68 : 92;

  const MotifIcon =
    badge.motif === 'train'
      ? TrainFront
      : badge.motif === 'compass'
        ? Compass
        : badge.motif === 'botanist'
          ? Leaf
          : badge.motif === 'camera'
            ? Camera
            : badge.motif === 'summit'
              ? Mountain
              : Crown;

  const tickIndices = Array.from({ length: 24 }, (_, idx) => idx);

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0 select-none"
      style={{ width: dimension, height: dimension }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 120 120"
        width={dimension}
        height={dimension}
        className="overflow-visible"
      >
        <defs>
          <radialGradient id={`medal-bg-${badge.id}`} cx="50%" cy="35%" r="65%">
            <stop offset="0%" stopColor={badge.earned ? '#183633' : '#141B20'} />
            <stop offset="100%" stopColor="#040B0E" />
          </radialGradient>
        </defs>

        {tickIndices.map((idx) => {
          const angle = (idx * 360) / 24;
          return (
            <line
              key={idx}
              x1="60"
              y1="4"
              x2="60"
              y2={idx % 2 === 0 ? '9' : '7'}
              stroke={badge.earned ? (idx % 2 === 0 ? badge.accentHex : badge.secondaryHex) : '#64748B'}
              strokeOpacity={badge.earned ? (idx % 2 === 0 ? 0.9 : 0.45) : 0.25}
              strokeWidth={idx % 2 === 0 ? '1.8' : '1.2'}
              transform={`rotate(${angle} 60 60)`}
            />
          );
        })}

        <circle
          cx="60"
          cy="60"
          r="46"
          fill={`url(#medal-bg-${badge.id})`}
          stroke={badge.earned ? badge.accentHex : '#475569'}
          strokeOpacity={badge.earned ? 1 : 0.45}
          strokeWidth="2.5"
        />

        <circle
          cx="60"
          cy="60"
          r="40"
          fill="none"
          stroke={badge.earned ? badge.secondaryHex : '#475569'}
          strokeOpacity={badge.earned ? 0.55 : 0.25}
          strokeWidth="1"
          strokeDasharray={badge.earned ? undefined : '3 3'}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center pb-2">
        {badge.earned ? (
          <MotifIcon
            className={size === 'lg' ? 'w-10 h-10' : size === 'sm' ? 'w-5 h-5' : 'w-7 h-7'}
            style={{ color: badge.accentHex }}
          />
        ) : (
          <Lock
            className={size === 'lg' ? 'w-8 h-8' : size === 'sm' ? 'w-4 h-4' : 'w-5 h-5'}
            style={{ color: '#64748B' }}
          />
        )}
      </div>

      <div
        className="absolute -bottom-1 px-2.5 py-0.5 rounded-md font-mono-tabular text-[10px] font-bold tracking-wider shadow-sm whitespace-nowrap"
        style={{
          backgroundColor: badge.earned ? badge.accentHex : '#1E293B',
          color: badge.earned ? '#030712' : '#94A3B8',
          border: badge.earned ? '1px solid rgba(255,255,255,0.28)' : '1px solid rgba(148,163,184,0.25)',
        }}
      >
        {badge.isFinalBadge ? 'FINAL 20' : `${badge.requiredStamps} MYST`}
      </div>
    </div>
  );
};

interface DigitalBadgeModalProps {
  badge: EvaluatedLevelBadge | null;
  onClose: () => void;
}

export const DigitalBadgeModal: React.FC<DigitalBadgeModalProps> = ({ badge, onClose }) => {
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    setShareFeedback(null);
  }, [badge?.id]);

  useEffect(() => {
    if (!badge) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [badge, onClose]);

  if (!badge) return null;

  const issuedDate = badge.earnedAt
    ? new Date(badge.earnedAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });

  const handleShare = async () => {
    setSharing(true);
    try {
      const result = await shareDigitalBadge(badge);
      setShareFeedback(result.message);
    } finally {
      setSharing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="badge-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border bg-[#061214] text-[#F5F1E8] shadow-2xl"
        style={{ borderColor: `${badge.accentHex}66` }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close badge preview"
          className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10 w-9 h-9 rounded-lg flex items-center justify-center bg-white/10 hover:bg-white/20 text-[#F5F1E8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800]"
        >
          <X className="w-4 h-4" />
        </button>

        <div
          className="p-5 sm:p-8 text-center space-y-4 sm:space-y-5"
          style={{
            background: `radial-gradient(circle at 50% 20%, ${badge.surfaceHex}, #030712 85%)`,
          }}
        >
          <p
            className="font-mono-tabular text-[11px] font-semibold tracking-widest uppercase pr-8 sm:pr-0"
            style={{ color: badge.accentHex }}
          >
            CLOUDSPIRE – DARJEELING · Official Digital Badge
          </p>

          <div className="py-1 flex justify-center">
            <DigitalBadgeEmblem badge={badge} size="lg" />
          </div>

          <div className="space-y-1.5">
            <p
              className="font-mono-tabular text-xs font-semibold tracking-wider uppercase"
              style={{ color: badge.accentHex }}
            >
              {badge.isFinalBadge ? 'FINAL BADGE · ' : ''}Badge {badge.completedLevel}/6 · {badge.rankLabel}
            </p>
            <h2
              id="badge-modal-title"
              className="font-adventure text-xl sm:text-3xl font-bold text-[#F5F1E8]"
            >
              {badge.achievementTitle}
            </h2>
          </div>

          <div className="pt-3 border-t border-white/10 space-y-1">
            <p className="text-xs text-[#F5F1E8]/60">Awarded to Explorer</p>
            <p className="font-display text-lg sm:text-xl font-bold text-white">{badge.recipientName}</p>
            <p className="text-xs text-[#F5F1E8]/75 max-w-md mx-auto leading-relaxed pt-1">
              {badge.achievementSummary}
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 sm:px-4 py-2.5 sm:py-3 text-xs font-mono-tabular text-[#F5F1E8]/85 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
            <span>Passport {badge.passportId}</span>
            <span aria-hidden="true">·</span>
            <span>
              {badge.stampsCount}/{badge.totalLocations} Mysteries
            </span>
            <span aria-hidden="true">·</span>
            <span>{badge.currentXp} Credits</span>
            <span aria-hidden="true">·</span>
            <span style={{ color: badge.accentHex }}>Issued {issuedDate}</span>
          </div>
        </div>

        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#030712] border-t border-white/10 space-y-3">
          {shareFeedback && (
            <p className="text-xs text-[#10B981] flex items-center justify-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              <span>{shareFeedback}</span>
            </p>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => {
                void handleShare();
              }}
              disabled={sharing}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-white/20 text-xs font-semibold text-[#F5F1E8] hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800]"
            >
              <Share2 className="w-4 h-4" />
              <span>{sharing ? 'Preparing...' : 'Share Badge'}</span>
            </button>
            <button
              type="button"
              onClick={() => downloadBadgePng(badge)}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-[#030712] transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              style={{ backgroundColor: badge.accentHex }}
            >
              <Download className="w-4 h-4" />
              <span>Download Badge PNG</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
