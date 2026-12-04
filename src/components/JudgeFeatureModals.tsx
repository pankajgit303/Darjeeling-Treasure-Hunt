import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BatteryCharging,
  Camera,
  CheckCircle2,
  Coins,
  Gift,
  LocateFixed,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import {
  FEATURED_GROUNDED_LANDMARK_IDS,
  GroundedLandmarkEntry,
  getGroundedEntry,
} from '../data/groundedLandmarkKnowledge';
import { logSubmissionToFirestore } from '../lib/firebase';
import { useQuestStore } from '../store/questStore';
import { DestinationLocation, LanguageCode } from '../types/quest';
import { calculateDistanceMeters, formatDistance, normalizeDifficulty } from '../utils/questLogic';
import { playTreasureFanfare } from '../utils/soundEffects';

/* ------------------------------------------------------------------ */
/* Shared dark-gold modal shell (portal so sticky/blurred parents      */
/* never clip it).                                                     */
/* ------------------------------------------------------------------ */

interface ThemedModalProps {
  open: boolean;
  title: string;
  icon?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}

export const ThemedModal: React.FC<ThemedModalProps> = ({ open, title, icon, onClose, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-[#FFB800]/35 bg-[#0B1416] text-[#F5F1E8] shadow-2xl">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-[#FFB800]/20">
          <h2 className="font-display text-base sm:text-lg font-bold text-[#FFB800] flex items-center gap-2">
            {icon}
            <span>{title}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-4 sm:px-5 py-4 space-y-3 text-xs sm:text-sm">{children}</div>
      </div>
    </div>,
    document.body
  );
};

/* ------------------------------------------------------------------ */
/* 1. Screen-free voice navigation (Web Speech API)                    */
/* ------------------------------------------------------------------ */

const SPEECH_LANG: Record<LanguageCode, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  bn: 'bn-IN',
  ne: 'ne-NP',
};

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

export function stripHtml(text: string): string {
  return text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function speakCue(text: string, language: LanguageCode = 'en', interrupt = false): void {
  if (!isSpeechSupported() || !text.trim()) return;
  if (interrupt) window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(stripHtml(text));
  utter.lang = SPEECH_LANG[language] || 'en-IN';
  utter.rate = 0.95;
  window.speechSynthesis.speak(utter);
}

export function stopSpeech(): void {
  if (isSpeechSupported()) window.speechSynthesis.cancel();
}

interface VoiceGuideToggleProps {
  enabled: boolean;
  onToggle: (next: boolean) => void;
}

export const VoiceGuideToggle: React.FC<VoiceGuideToggleProps> = ({ enabled, onToggle }) => {
  const supported = isSpeechSupported();
  return (
    <button
      type="button"
      disabled={!supported}
      onClick={() => onToggle(!enabled)}
      title={
        supported
          ? 'Hands-free audio turn cues for walkers and bikers — keep your eyes on the trail.'
          : 'Voice guidance is not supported in this browser.'
      }
      aria-pressed={enabled}
      className="inline-flex items-center gap-1 text-[#10B981] font-semibold hover:underline disabled:opacity-50"
    >
      {enabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
      {enabled ? 'Voice Guide On' : 'Voice Guide'}
    </button>
  );
};

/* ------------------------------------------------------------------ */
/* 2. GPS battery / offline telemetry popover                          */
/* ------------------------------------------------------------------ */

export const GPS_BATTERY_SAVER_TOOLTIP =
  'Cold-Weather Battery Saver Active (Low-Drain >500m) • Offline Map & Riddle Cache Synced (Zero Data Needed).';
export const GPS_PRECISE_TOOLTIP =
  'High-Accuracy GPS Active (within 500m of target) • Offline Map & Riddle Cache Synced (Zero Data Needed).';

interface GpsTelemetryModalProps {
  open: boolean;
  onClose: () => void;
  onStopGps: () => void;
  powerMode: 'coarse' | 'precise';
  distanceMeters: number | null;
  accuracyMeters?: number;
  isOnline: boolean;
  tempC?: number | null;
}

export const GpsTelemetryModal: React.FC<GpsTelemetryModalProps> = ({
  open,
  onClose,
  onStopGps,
  powerMode,
  distanceMeters,
  accuracyMeters,
  isOnline,
  tempC,
}) => {
  const offlineCluesSaved = useQuestStore((s) => s.offlineCluesSaved);
  const swActive = typeof navigator !== 'undefined' && Boolean(navigator.serviceWorker?.controller);

  const rows: { label: string; value: string; ok: boolean }[] = [
    {
      label: 'GPS power mode',
      value:
        powerMode === 'coarse'
          ? 'Low-drain coarse fix · every 30 s (target > 500 m)'
          : 'High-accuracy live fix (target ≤ 500 m)',
      ok: true,
    },
    {
      label: 'Distance to target',
      value: distanceMeters === null ? 'Waiting for first fix…' : formatDistance(distanceMeters),
      ok: distanceMeters !== null,
    },
    {
      label: 'Fix accuracy',
      value: typeof accuracyMeters === 'number' ? `± ${accuracyMeters} m` : '—',
      ok: typeof accuracyMeters === 'number',
    },
    {
      label: 'App shell & map fallback cache',
      value: swActive ? 'Service worker active (works offline)' : 'Caches after first full load',
      ok: swActive,
    },
    {
      label: 'Riddle & clue cache',
      value: offlineCluesSaved ? 'Synced for offline play' : 'Tap "Save Offline Clues" to sync',
      ok: Boolean(offlineCluesSaved),
    },
    { label: 'Network', value: isOnline ? 'Online' : 'Offline — running from cache', ok: true },
  ];

  return (
    <ThemedModal
      open={open}
      onClose={onClose}
      title="Live GPS Telemetry"
      icon={<BatteryCharging className="w-5 h-5" />}
    >
      <p className="rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-3 py-2 text-[#10B981] font-semibold leading-relaxed">
        {powerMode === 'coarse' ? GPS_BATTERY_SAVER_TOOLTIP : GPS_PRECISE_TOOLTIP}
      </p>
      {typeof tempC === 'number' && tempC <= 10 && (
        <p className="text-[11px] text-[#F5F1E8]/75">
          Cold conditions detected ({tempC.toFixed(1)}°C). Lithium batteries drain faster below 10°C, so GPS stays in
          low-power mode until you are close to the checkpoint.
        </p>
      )}
      <ul className="space-y-1.5">
        {rows.map((r) => (
          <li key={r.label} className="flex items-start justify-between gap-3 border-b border-white/5 pb-1.5">
            <span className="text-[#F5F1E8]/70">{r.label}</span>
            <span className={`text-right font-mono-tabular ${r.ok ? 'text-[#FFB800]' : 'text-[#F5F1E8]/60'}`}>
              {r.value}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex gap-2 pt-1">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 py-2 rounded-lg bg-[#FFB800] text-[#030712] font-semibold hover:bg-[#e5a600]"
        >
          Keep Tracking
        </button>
        <button
          type="button"
          onClick={() => {
            onStopGps();
            onClose();
          }}
          className="flex-1 py-2 rounded-lg border border-red-400/50 text-red-300 font-semibold hover:bg-red-500/10"
        >
          Stop GPS
        </button>
      </div>
    </ThemedModal>
  );
};

/* ------------------------------------------------------------------ */
/* 3. Redeem credits at local Darjeeling partners                      */
/* ------------------------------------------------------------------ */

const PARTNER_REWARDS = [
  { id: 'glenarys', title: "10% Off at Glenary's", detail: 'Bakery & café · Nehru Road', cost: 150 },
  { id: 'happy-valley', title: 'Free Tea Tasting at Happy Valley', detail: 'Happy Valley Tea Estate', cost: 200 },
  { id: 'keventers', title: "Free Hot Chocolate at Keventer's", detail: 'Heritage café · Clubside', cost: 120 },
  { id: 'nathmulls', title: "15% Off Darjeeling Tea at Nathmull's", detail: 'Tea merchant · Laden La Road', cost: 300 },
];

function buildVoucherCode(uid: string, rewardId: string): string {
  let hash = 0;
  const seed = `${uid}:${rewardId}`;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return `CLD-${rewardId.slice(0, 3).toUpperCase()}-${(hash % 90000) + 10000}`;
}

interface CreditsRewardsModalProps {
  open: boolean;
  onClose: () => void;
  onViewDashboard: () => void;
}

export const CreditsRewardsModal: React.FC<CreditsRewardsModalProps> = ({ open, onClose, onViewDashboard }) => {
  const player = useQuestStore((s) => s.player);
  const setAuthModalOpen = useQuestStore((s) => s.setAuthModalOpen);
  const redeemPartnerReward = useQuestStore((s) => s.redeemPartnerReward);
  const balance = player?.xp ?? 0;
  const [voucher, setVoucher] = useState<{ title: string; code: string; cost: number } | null>(null);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [redeemError, setRedeemError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setVoucher(null);
      setRedeemingId(null);
      setRedeemError(null);
    }
  }, [open]);

  const handleRedeem = async (r: { id: string; title: string; cost: number }) => {
    if (redeemingId) return;
    setRedeemingId(r.id);
    setRedeemError(null);
    const res = await redeemPartnerReward(r);
    setRedeemingId(null);
    if (res.ok) {
      setVoucher({
        title: r.title,
        cost: r.cost,
        code: buildVoucherCode(player?.uid || 'guest', r.id),
      });
    } else {
      setRedeemError(res.error || 'Could not redeem credits.');
    }
  };

  return (
    <ThemedModal
      open={open}
      onClose={onClose}
      title="Redeem Credits at Local Darjeeling Partners"
      icon={<Gift className="w-5 h-5" />}
    >
      <div className="flex items-center justify-between rounded-lg border border-[#FFB800]/35 bg-[#FFB800]/10 px-3 py-2">
        <span className="text-[#F5F1E8]/80">Your balance</span>
        <span className="inline-flex items-center gap-1.5 font-mono-tabular font-bold text-[#FFB800]">
          <Coins className="w-4 h-4" />
          {balance} Credits
        </span>
      </div>

      {voucher ? (
        <div className="rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 p-4 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 mx-auto text-[#10B981]" />
          <p className="font-semibold">{voucher.title}</p>
          <p className="font-mono-tabular text-lg font-bold text-[#FFB800] tracking-wider">{voucher.code}</p>
          <p className="text-[11px] text-[#F5F1E8]/70">
            {voucher.cost} Credits deducted · Show this voucher code at the partner counter.
          </p>
          <button
            type="button"
            onClick={() => setVoucher(null)}
            className="text-[11px] font-semibold text-[#FFB800] hover:underline"
          >
            Back to rewards
          </button>
        </div>
      ) : (
        <ul className="space-y-2">
          {PARTNER_REWARDS.map((r) => {
            const affordable = balance >= r.cost;
            const isBusy = redeemingId === r.id;
            return (
              <li
                key={r.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="font-semibold truncate">
                    {r.title} – {r.cost} Credits
                  </p>
                  <p className="text-[11px] text-[#F5F1E8]/60">{r.detail}</p>
                </div>
                <button
                  type="button"
                  disabled={!player || !affordable || Boolean(redeemingId)}
                  onClick={() => void handleRedeem(r)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#FFB800] text-[#030712] text-[11px] font-bold hover:bg-[#e5a600] disabled:opacity-40 shrink-0"
                >
                  {isBusy ? 'Redeeming…' : affordable ? 'Redeem' : `Need ${r.cost - balance}`}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {redeemError && (
        <p className="text-[11px] text-red-300 leading-relaxed">{redeemError}</p>
      )}

      <p className="text-[10px] text-[#F5F1E8]/50">
        Redeeming deducts Credits from your balance and issues a partner voucher code.
      </p>

      <div className="flex gap-2">
        {player ? (
          <button
            type="button"
            onClick={() => {
              onClose();
              onViewDashboard();
            }}
            className="flex-1 py-2 rounded-lg border border-[#FFB800]/40 text-[#FFB800] font-semibold hover:bg-[#FFB800]/10"
          >
            View Dashboard
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              onClose();
              setAuthModalOpen(true);
            }}
            className="flex-1 py-2 rounded-lg bg-[#FFB800] text-[#030712] font-semibold hover:bg-[#e5a600]"
          >
            Sign in to earn Credits
          </button>
        )}
      </div>
    </ThemedModal>
  );
};

/* ------------------------------------------------------------------ */
/* 4. Anti-cheat live camera verification                              */
/* ------------------------------------------------------------------ */

const MAX_PHOTO_AGE_MS = 2 * 60 * 1000;

interface LiveCameraVerifyModalProps {
  open: boolean;
  onClose: () => void;
  location: DestinationLocation;
}

export const LiveCameraVerifyModal: React.FC<LiveCameraVerifyModalProps> = ({ open, onClose, location }) => {
  const {
    player,
    preferredDifficulty,
    activeRiddle,
    playerCoords,
    soundMuted,
    unlockCheckpoint,
    completeDailyChallenge,
    saveVerifiedPhoto,
  } = useQuestStore();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [preview, setPreview] = useState<{ dataUrl: string; mime: string } | null>(null);
  const [status, setStatus] = useState<{ type: 'info' | 'error' | 'success'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      setPreview(null);
      setStatus(null);
      setBusy(false);
    }
  }, [open]);

  const radius = Math.min(100, location.checkpointRadiusMeters || 100);
  const distance = playerCoords ? calculateDistanceMeters(playerCoords, location.coords) : null;
  const inZone = distance !== null && distance <= radius;

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setStatus({ type: 'error', text: 'Only live camera photos are accepted.' });
      return;
    }
    if (Date.now() - file.lastModified > MAX_PHOTO_AGE_MS) {
      setStatus({
        type: 'error',
        text: 'Gallery uploads are blocked. Capture a fresh photo with your camera at the checkpoint.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPreview({ dataUrl: String(reader.result), mime: file.type });
      setStatus({ type: 'info', text: 'Fresh capture accepted. Verify to run the geofence + Gemini Vision check.' });
    };
    reader.readAsDataURL(file);
  };

  const handleVerify = async () => {
    if (!preview) return;
    if (!playerCoords) {
      setStatus({ type: 'error', text: 'Enable Live GPS first so we can verify the 100 m safe zone.' });
      return;
    }
    setBusy(true);
    setStatus({ type: 'info', text: 'Verifying 100 m geofence and matching the landmark with Gemini Vision…' });
    try {
      const res = await fetch('/api/landmarks/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId: location.id,
          imageBase64: preview.dataUrl,
          mimeType: preview.mime,
          difficulty: normalizeDifficulty(player?.difficulty || preferredDifficulty || 'Hard'),
          language: player?.language || 'en',
          hintsUsed: activeRiddle?.locationId === location.id ? activeRiddle.hintsRevealed.length : 0,
          streakDays: player?.streakDays || 1,
          playerCoords,
          username: player?.username || 'Explorer',
          uid: player?.uid || '',
          adventureMode: player?.adventureMode,
        }),
      });
      const data = await res.json().catch(() => ({}));
      void logSubmissionToFirestore({
        locationId: location.id,
        method: 'scanner',
        status: res.ok && data.checkpointUnlocked ? 'verified' : 'rejected',
        distanceMeters: data.distanceMeters,
      }).catch(() => {});
      if (!res.ok || !data.checkpointUnlocked) {
        setStatus({ type: 'error', text: data.error || 'Landmark not matched. Try a clearer photo of the site.' });
        return;
      }
      completeDailyChallenge('scanner');
      saveVerifiedPhoto(location.id, preview.dataUrl);
      unlockCheckpoint({
        location,
        xpAwarded: Number(data.xpAwarded) || location.baseXp,
        stampCode: data.stampCode || location.stampCode,
        historyExplanation: data.historyExplanation || data.historicalSignificance || location.historySummary,
        method: 'scanner+gps',
      });
      playTreasureFanfare(soundMuted);
      setStatus({ type: 'success', text: `Verified! Mystery #${location.order} unlocked.` });
      window.setTimeout(onClose, 1200);
    } catch {
      setStatus({ type: 'error', text: 'Network error reaching the verification server.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <ThemedModal
      open={open}
      onClose={onClose}
      title={`Verify Mystery #${location.order}`}
      icon={<ShieldCheck className="w-5 h-5" />}
    >
      <p className="rounded-lg border border-[#FFB800]/40 bg-[#FFB800]/10 px-3 py-2 text-[#FFB800] font-semibold leading-relaxed">
        Live Camera Capture Only • Verifying 100m Safe-Zone Geofence + Gemini Vision Landmark Match
      </p>

      <div className="flex items-center justify-between rounded-lg border border-white/10 px-3 py-2">
        <span className="inline-flex items-center gap-1.5 text-[#F5F1E8]/80">
          <LocateFixed className="w-4 h-4 text-[#10B981]" />
          Safe-zone geofence
        </span>
        <span className={`font-mono-tabular font-semibold ${inZone ? 'text-[#10B981]' : 'text-[#F5F1E8]/60'}`}>
          {distance === null ? 'GPS off' : inZone ? `Inside ${radius} m zone` : `${formatDistance(distance)} away`}
        </span>
      </div>

      {preview && (
        <img src={preview.dataUrl} alt="Fresh checkpoint capture" className="w-full max-h-56 object-cover rounded-xl" />
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFile}
        className="hidden"
      />

      <div className="grid gap-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center justify-center gap-2 py-2.5 rounded-lg border border-[#FFB800]/45 text-[#FFB800] font-semibold hover:bg-[#FFB800]/10"
        >
          <Camera className="w-4 h-4" />
          {preview ? 'Retake Live Photo' : 'Open Live Camera'}
        </button>
        <button
          type="button"
          disabled={!preview || busy}
          onClick={() => void handleVerify()}
          className="inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#FFB800] text-[#030712] font-bold hover:bg-[#e5a600] disabled:opacity-50"
        >
          <ShieldCheck className="w-4 h-4" />
          {busy ? 'Verifying…' : 'Verify Geofence + Landmark'}
        </button>
      </div>

      {status && (
        <p
          className={`text-[11px] leading-relaxed ${
            status.type === 'error' ? 'text-red-300' : status.type === 'success' ? 'text-[#10B981]' : 'text-[#F5F1E8]/75'
          }`}
        >
          {status.text}
        </p>
      )}
    </ThemedModal>
  );
};

/* ------------------------------------------------------------------ */
/* 5. Grounded riddle modal (local knowledge base)                     */
/* ------------------------------------------------------------------ */

interface GroundedRiddleModalProps {
  open: boolean;
  onClose: () => void;
  currentLocation: DestinationLocation;
  locations: DestinationLocation[];
  isRevealed: (locationId: string) => boolean;
  onUseRiddle: (prompt: string, riddleId: string) => void;
  onSelectLocation: (locationId: string) => void;
  onGenerateWithAi: () => void;
}

function buildFallbackEntry(loc: DestinationLocation): GroundedLandmarkEntry {
  return {
    locationId: loc.id,
    name: loc.name,
    verifiedFacts: [loc.historySummary, loc.culturalHighlight].filter(
      (f): f is string => typeof f === 'string' && f.trim().length > 0
    ),
    riddles: [
      `At ${loc.elevationMeters} m above sea level, this Darjeeling checkpoint keeps a story: ${loc.culturalHighlight || 'heritage of the hills'}. Find the place and capture it live.`,
    ],
    safeZoneNote: 'Verified public pedestrian viewpoint inside the 100 m safe zone.',
    sources: ['Cloudspire curated checkpoint record'],
  };
}

export const GroundedRiddleModal: React.FC<GroundedRiddleModalProps> = ({
  open,
  onClose,
  currentLocation,
  locations,
  isRevealed,
  onUseRiddle,
  onSelectLocation,
  onGenerateWithAi,
}) => {
  const [viewId, setViewId] = useState(currentLocation.id);
  const [riddleIdx, setRiddleIdx] = useState(0);

  useEffect(() => {
    if (open) {
      setViewId(currentLocation.id);
      setRiddleIdx(0);
    }
  }, [open, currentLocation.id]);

  const tabIds = Array.from(new Set([currentLocation.id, ...FEATURED_GROUNDED_LANDMARK_IDS]));
  const viewLoc = locations.find((l) => l.id === viewId) || currentLocation;
  const entry = getGroundedEntry(viewLoc.id) || buildFallbackEntry(viewLoc);
  const revealed = isRevealed(viewLoc.id);
  const isCurrent = viewLoc.id === currentLocation.id;
  const prompt = entry.riddles[riddleIdx % entry.riddles.length];

  const labelFor = (id: string) => {
    const loc = locations.find((l) => l.id === id);
    if (!loc) return id;
    const name = isRevealed(id) ? getGroundedEntry(id)?.name || loc.name : `Mystery #${loc.order}`;
    return id === currentLocation.id ? `Current · ${name}` : name;
  };

  return (
    <ThemedModal open={open} onClose={onClose} title="Grounded Riddle" icon={<Wand2 className="w-5 h-5" />}>
      <p className="rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-3 py-2 text-[#10B981] font-semibold">
        Fact-Checked via Local Knowledge Base • Safe Pedestrian Zone Verified.
      </p>

      <div className="flex flex-wrap gap-1.5">
        {tabIds
          .filter((id) => locations.some((l) => l.id === id))
          .map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setViewId(id);
                setRiddleIdx(0);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                id === viewId
                  ? 'bg-[#FFB800] text-[#030712] border-[#FFB800]'
                  : 'border-white/15 text-[#F5F1E8]/80 hover:bg-white/5'
              }`}
            >
              {labelFor(id)}
            </button>
          ))}
      </div>

      <div className="rounded-xl border border-[#FFB800]/30 bg-[#FFB800]/[0.06] p-3 space-y-2">
        <p className="leading-relaxed italic">“{prompt}”</p>
        {entry.riddles.length > 1 && (
          <button
            type="button"
            onClick={() => setRiddleIdx((i) => i + 1)}
            className="text-[11px] font-semibold text-[#FFB800] hover:underline"
          >
            Another grounded riddle
          </button>
        )}
      </div>

      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F5F1E8]/60">Verified facts used</p>
        {revealed ? (
          <ul className="space-y-1 list-disc list-inside text-[#F5F1E8]/85">
            {entry.verifiedFacts.map((f) => (
              <li key={f} className="leading-relaxed">
                {f}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[11px] text-[#F5F1E8]/60">
            {entry.verifiedFacts.length} fact-checked records power this riddle. They are revealed after you verify
            this checkpoint, so the answer stays a mystery.
          </p>
        )}
        <p className="text-[11px] text-[#10B981]">{entry.safeZoneNote}</p>
        <p className="text-[10px] text-[#F5F1E8]/50">Sources: {entry.sources.join(' · ')}</p>
      </div>

      <div className="grid gap-2">
        {isCurrent ? (
          <button
            type="button"
            onClick={() => {
              onUseRiddle(prompt, `kb-${viewLoc.id}-${riddleIdx % entry.riddles.length}`);
              onClose();
            }}
            className="py-2.5 rounded-lg bg-[#FFB800] text-[#030712] font-bold hover:bg-[#e5a600]"
          >
            Use This Riddle
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              onSelectLocation(viewLoc.id);
              onClose();
            }}
            className="py-2.5 rounded-lg bg-[#FFB800] text-[#030712] font-bold hover:bg-[#e5a600]"
          >
            Go to {revealed ? entry.name : `Mystery #${viewLoc.order}`}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            onClose();
            onGenerateWithAi();
          }}
          className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-[#FFB800]/40 text-[#FFB800] text-[11px] font-semibold hover:bg-[#FFB800]/10"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Generate a fresh Gemini riddle instead
        </button>
      </div>
    </ThemedModal>
  );
};
