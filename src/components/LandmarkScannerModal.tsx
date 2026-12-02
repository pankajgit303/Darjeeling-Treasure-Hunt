import React, { useRef, useState } from 'react';
import { Camera, CheckCircle2, ShieldCheck, Upload, X } from 'lucide-react';
import { useQuestStore } from '../store/questStore';
import { playTreasureFanfare } from '../utils/soundEffects';

interface LandmarkScannerModalProps {
  open: boolean;
  onClose: () => void;
}

export const LandmarkScannerModal: React.FC<LandmarkScannerModalProps> = ({ open, onClose }) => {
  const {
    locations,
    selectedLocationId,
    player,
    playerCoords,
    demoGpsOverride,
    soundMuted,
    unlockCheckpoint,
    completeDailyChallenge,
  } = useQuestStore();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState('image/jpeg');
  const [consentAccepted, setConsentAccepted] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<{
    detectedLandmark: string;
    matchesExpected: boolean;
    confidence: number;
    historicalSignificance: string;
    culturalInformation: string;
    feedback: string;
    gpsVerified: boolean;
    checkpointUnlocked: boolean;
  } | null>(null);

  if (!open) return null;

  const targetLocation = locations.find((l) => l.id === selectedLocationId) || locations[0];
  const effectiveCoords = demoGpsOverride || playerCoords;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMimeType(file.type || 'image/jpeg');
    setScanResult(null);
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyzePhoto = async () => {
    if (!previewDataUrl) {
      setError('Please select or capture a photograph of the landmark first.');
      return;
    }
    setScanning(true);
    setError(null);
    try {
      const res = await fetch('/api/landmarks/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId: targetLocation.id,
          imageBase64: previewDataUrl,
          mimeType,
          playerCoords: effectiveCoords,
          demoMode: Boolean(player?.isDemo || demoGpsOverride),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Gemini Landmark Scanner failed.');
        return;
      }
      setScanResult(data);
      completeDailyChallenge('scanner');

      if (data.checkpointUnlocked) {
        unlockCheckpoint({
          location: targetLocation,
          xpAwarded: targetLocation.baseXp,
          stampCode: targetLocation.stampCode,
          historyExplanation: data.historicalSignificance || targetLocation.historySummary,
          method: 'scanner+gps',
        });
        playTreasureFanfare(soundMuted);
      }
    } catch {
      setError('Network error communicating with AI Landmark Scanner.');
    } finally {
      setScanning(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scanner-modal-title"
    >
      <div className="w-full max-w-xl rounded-2xl bg-[#F5F1E8] dark:bg-[#0B1416] border border-[#102E2A]/20 dark:border-white/15 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#102E2A]/15 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <Camera className="w-5 h-5 text-[#FFB800]" />
            <h2 id="scanner-modal-title" className="text-lg font-bold">
              AI Landmark Scanner — {targetLocation.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Landmark Scanner"
            className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <label className="flex items-start gap-2.5 text-xs text-[#030712]/80 dark:text-[#F5F1E8]/80 p-3 rounded-lg bg-[#102E2A]/10 dark:bg-white/5">
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
              className="mt-0.5 accent-[#10B981]"
            />
            <span>
              <ShieldCheck className="w-3.5 h-3.5 inline mr-1 text-[#10B981]" />
              I consent to analyzing this landmark photograph with Gemini Vision combined with my GPS checkpoint coordinates.
            </span>
          </label>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="border-2 border-dashed border-[#102E2A]/25 dark:border-white/20 rounded-xl p-5 text-center">
            {previewDataUrl ? (
              <div className="space-y-3">
                <img
                  src={previewDataUrl}
                  alt="Captured landmark preview"
                  className="mx-auto max-h-56 rounded-lg object-cover"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-medium text-[#FFB800] hover:underline"
                >
                  Choose another photo
                </button>
              </div>
            ) : (
              <div className="space-y-3 py-4">
                <Upload className="w-8 h-8 mx-auto text-[#FFB800]" />
                <p className="text-sm font-medium">Capture with camera or upload a Darjeeling landmark photo</p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 rounded-lg bg-[#102E2A] text-[#F5F1E8] dark:bg-[#FFB800] dark:text-[#030712] text-xs font-semibold"
                >
                  Select or Capture Photo
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!consentAccepted || !previewDataUrl || scanning}
            onClick={handleAnalyzePhoto}
            className="w-full py-2.5 rounded-lg bg-[#10B981] text-[#030712] font-semibold text-sm hover:bg-[#0ea572] disabled:opacity-50 transition-colors"
          >
            {scanning ? 'Analyzing with Gemini Vision...' : 'Scan Landmark & Verify GPS'}
          </button>

          {error && (
            <div className="p-3 rounded-lg bg-red-500/15 border border-red-500/30 text-xs text-red-500 flex items-center justify-between gap-2">
              <span>{error}</span>
              {previewDataUrl && (
                <button
                  type="button"
                  onClick={handleAnalyzePhoto}
                  disabled={scanning}
                  className="px-2.5 py-1 rounded-md bg-red-500 text-white text-[11px] font-semibold hover:bg-red-600 disabled:opacity-50 shrink-0"
                >
                  {scanning ? 'Retrying...' : 'Retry Scan'}
                </button>
              )}
            </div>
          )}

          {scanResult && (
            <div className="p-4 rounded-xl bg-white dark:bg-[#030712] border border-[#102E2A]/15 dark:border-white/15 space-y-2 text-xs">
              <div className="flex items-center justify-between font-semibold text-sm">
                <span>Detected: {scanResult.detectedLandmark}</span>
                <span className="font-mono-tabular text-[#FFB800]">
                  {scanResult.confidence}% confidence
                </span>
              </div>
              <p className="text-[#030712]/80 dark:text-[#F5F1E8]/80">{scanResult.feedback}</p>
              <p className="text-[#030712]/80 dark:text-[#F5F1E8]/80">
                <strong>History:</strong> {scanResult.historicalSignificance}
              </p>
              <p className="text-[#030712]/80 dark:text-[#F5F1E8]/80">
                <strong>Culture:</strong> {scanResult.culturalInformation}
              </p>
              <div className="pt-2 flex items-center gap-2 font-semibold">
                <CheckCircle2
                  className={`w-4 h-4 ${
                    scanResult.checkpointUnlocked ? 'text-[#10B981]' : 'text-[#FFB800]'
                  }`}
                />
                <span>
                  {scanResult.checkpointUnlocked
                    ? 'Photo + GPS verified! Treasure chest unlocked.'
                    : scanResult.gpsVerified
                      ? 'GPS verified, but photo did not clearly match the target landmark.'
                      : 'Photo analyzed. Enable Demo GPS or move closer to unlock checkpoint.'}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
