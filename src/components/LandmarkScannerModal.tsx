import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CheckCircle2,
  LocateFixed,
  QrCode,
  ShieldCheck,
  StopCircle,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { logSubmissionToFirestore } from '../lib/firebase';
import { useQuestStore } from '../store/questStore';
import { calculateDistanceMeters } from '../utils/questLogic';
import { playTreasureFanfare } from '../utils/soundEffects';

interface LandmarkScannerModalProps {
  open: boolean;
  initialMode?: 'photo' | 'qr';
  onClose: () => void;
}

export const LandmarkScannerModal: React.FC<LandmarkScannerModalProps> = ({
  open,
  initialMode = 'photo',
  onClose,
}) => {
  const {
    player,
    locations,
    selectedLocationId,
    activeRiddle,
    stamps,
    playerCoords,
    soundMuted,
    setPlayerCoords,
    markRiddleSolved,
    unlockCheckpoint,
    completeDailyChallenge,
  } = useQuestStore();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const qrFileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const [mode, setMode] = useState<'photo' | 'qr'>(initialMode);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState('image/jpeg');
  const [consentAccepted, setConsentAccepted] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qrDetectedToken, setQrDetectedToken] = useState<string | null>(null);
  const [qrMessage, setQrMessage] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<{
    detectedLandmark: string;
    matchesExpected: boolean;
    confidence: number;
    historicalSignificance: string;
    culturalInformation: string;
    feedback: string;
    gpsVerified: boolean;
    xpAwarded?: number;
    checkpointUnlocked: boolean;
  } | null>(null);

  const [lockingGps, setLockingGps] = useState(false);

  const targetLocation = locations.find((l) => l.id === selectedLocationId) || locations[0];
  const isTargetUnlocked = stamps.some((s) => s.locationId === targetLocation.id);
  const displayTargetName = isTargetUnlocked
    ? targetLocation.name
    : `Mystery Checkpoint #${targetLocation.order}`;
  const liveDistanceMeters = playerCoords
    ? calculateDistanceMeters(playerCoords, targetLocation.coords)
    : null;
  const insideGeofence =
    liveDistanceMeters !== null && liveDistanceMeters <= targetLocation.checkpointRadiusMeters;

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError(null);
      setCameraError(null);
      setQrMessage(null);
      setQrDetectedToken(null);
    } else {
      stopCamera();
    }
  }, [open, initialMode, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const requestLiveGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError('Geolocation is unsupported in this browser.');
      return;
    }
    setLockingGps(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLockingGps(false);
        setPlayerCoords(
          {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracyMeters: Math.round(pos.coords.accuracy),
          },
          null
        );
      },
      (err) => {
        setLockingGps(false);
        const msg =
          err.code === err.PERMISSION_DENIED
            ? 'Location permission declined. Allow GPS in browser settings to verify on-site.'
            : 'Unable to lock GPS right now. Step outdoors and try again.';
        setPlayerCoords(null, msg);
        setError(msg);
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 5_000 }
    );
  }, [setPlayerCoords]);

  const verifyQrToken = useCallback(
    async (token: string) => {
      if (!playerCoords) {
        setError('Enable Live GPS before scanning the checkpoint QR code.');
        return;
      }
      setScanning(true);
      setError(null);
      setQrMessage(null);
      try {
        const res = await fetch('/api/checkpoints/verify-gps', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            locationId: targetLocation.id,
            qrToken: token.trim(),
            playerCoords,
            username: player?.username || 'Explorer',
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.verified) {
          void logSubmissionToFirestore({
            locationId: targetLocation.id,
            method: 'qr',
            status: 'verified',
            distanceMeters: data.distanceMeters,
          }).catch(() => {});
          markRiddleSolved(targetLocation.id);
          stopCamera();
          setQrMessage(
            `Plaque QR & GPS verified for ${displayTargetName}! Now capture or upload a photo of the location to earn your XP credit.`
          );
          setMode('photo');
        } else {
          void logSubmissionToFirestore({
            locationId: targetLocation.id,
            method: 'qr',
            status: 'rejected',
            distanceMeters: data.distanceMeters,
          }).catch(() => {});
          setError(data.error || `Scanned "${token}" — not a valid code for ${displayTargetName}.`);
        }
      } catch {
        setError('Unable to verify QR code with server.');
      } finally {
        setScanning(false);
      }
    },
    [displayTargetName, markRiddleSolved, player?.username, playerCoords, stopCamera, targetLocation.id]
  );

  // Live QR decoding loop when cameraActive && mode === 'qr'
  useEffect(() => {
    if (!cameraActive || mode !== 'qr') return;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    let stopped = false;

    const tick = () => {
      if (stopped || !videoRef.current || !ctx) return;
      const video = videoRef.current;
      if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });
        if (code && code.data) {
          setQrDetectedToken(code.data);
          void verifyQrToken(code.data);
          return;
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      stopped = true;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [cameraActive, mode, verifyQrToken]);

  if (!open) return null;

  const startLiveCamera = async () => {
    setCameraError(null);
    setError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Live camera is unavailable in this browser. Upload a photo instead.');
      return;
    }
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError('Camera permission denied or no camera device detected. Upload a photo instead.');
    }
  };

  const capturePhotoFromVideo = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setPreviewDataUrl(dataUrl);
    setMimeType('image/jpeg');
    setScanResult(null);
    stopCamera();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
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

  const handleQrImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (code && code.data) {
          setQrDetectedToken(code.data);
          void verifyQrToken(code.data);
        } else {
          setError('No readable QR code detected in that image.');
        }
      }
      URL.revokeObjectURL(objectUrl);
    };
    img.src = objectUrl;
  };

  const handleAnalyzePhoto = async () => {
    if (!playerCoords) {
      setError('Live GPS must be locked at the checkpoint before submitting a photo.');
      return;
    }
    if (!previewDataUrl) {
      setError('Please capture or upload a photograph of the landmark first.');
      return;
    }
    setScanning(true);
    setError(null);
    try {
      const hintsUsed =
        activeRiddle?.locationId === targetLocation.id ? activeRiddle.hintsRevealed.length : 0;
      const res = await fetch('/api/landmarks/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId: targetLocation.id,
          imageBase64: previewDataUrl,
          mimeType,
          difficulty: player?.difficulty || 'Explorer',
          hintsUsed,
          streakDays: player?.streakDays || 1,
          playerCoords,
          username: player?.username || 'Explorer',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        void logSubmissionToFirestore({
          locationId: targetLocation.id,
          method: 'scanner',
          status: 'rejected',
          distanceMeters: data.distanceMeters,
        }).catch(() => {});
        setError(data.error || 'Gemini Landmark Scanner failed.');
        return;
      }
      setScanResult(data);

      void logSubmissionToFirestore({
        locationId: targetLocation.id,
        method: 'scanner',
        status: data.checkpointUnlocked ? 'verified' : 'rejected',
        distanceMeters: data.distanceMeters,
      }).catch(() => {});

      if (data.checkpointUnlocked) {
        completeDailyChallenge('scanner');
        unlockCheckpoint({
          location: targetLocation,
          xpAwarded: typeof data.xpAwarded === 'number' ? data.xpAwarded : targetLocation.baseXp,
          stampCode: data.stampCode || targetLocation.stampCode,
          historyExplanation:
            data.historyExplanation || data.historicalSignificance || targetLocation.historySummary,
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
            {mode === 'qr' ? (
              <QrCode className="w-5 h-5 text-[#FFB800]" />
            ) : (
              <Camera className="w-5 h-5 text-[#FFB800]" />
            )}
            <h2 id="scanner-modal-title" className="text-lg font-bold">
              {mode === 'qr' ? 'Checkpoint QR Check-In' : 'Verify Location'} — {displayTargetName}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close Landmark Scanner"
            className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Real-World GPS Proximity Strip */}
        <div
          className={`mt-4 p-3 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
            insideGeofence
              ? 'bg-[#10B981]/12 border-[#10B981]/35 text-[#10B981]'
              : 'bg-amber-500/10 border-amber-500/35 text-amber-700 dark:text-amber-300'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <LocateFixed className="w-4 h-4 shrink-0" />
            <span>
              {!playerCoords
                ? 'Live GPS not locked yet. Lock your device coordinates to verify real-world arrival.'
                : insideGeofence
                  ? `GPS verified inside geofence (${liveDistanceMeters}m from checkpoint).`
                  : `GPS locked ${liveDistanceMeters}m away — must be within ${targetLocation.checkpointRadiusMeters}m to unlock.`}
            </span>
          </div>
          <button
            type="button"
            disabled={lockingGps}
            onClick={requestLiveGps}
            className="px-3 py-1.5 rounded-lg bg-[#FFB800] text-[#030712] font-bold text-[11px] hover:bg-[#e5a600] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {lockingGps ? 'Locating...' : playerCoords ? 'Refresh GPS' : 'Enable Live GPS'}
          </button>
        </div>

        {/* Mode Switcher: AI Landmark Photo vs Live QR Code */}
        <div className="mt-4 grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#102E2A]/10 dark:bg-white/5 text-xs">
          <button
            type="button"
            onClick={() => {
              stopCamera();
              setMode('photo');
              setError(null);
            }}
            className={`py-2 rounded-lg font-semibold inline-flex items-center justify-center gap-1.5 ${
              mode === 'photo'
                ? 'bg-[#102E2A] text-[#F5F1E8] dark:bg-[#FFB800] dark:text-[#030712]'
                : 'opacity-75 hover:opacity-100'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            AI Landmark Photo
          </button>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              setMode('qr');
              setError(null);
            }}
            className={`py-2 rounded-lg font-semibold inline-flex items-center justify-center gap-1.5 ${
              mode === 'qr'
                ? 'bg-[#102E2A] text-[#F5F1E8] dark:bg-[#FFB800] dark:text-[#030712]'
                : 'opacity-75 hover:opacity-100'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            Live QR Scanner
          </button>
        </div>

        {mode === 'photo' ? (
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

            <div className="border-2 border-dashed border-[#102E2A]/25 dark:border-white/20 rounded-xl p-5 text-center space-y-3">
              {cameraActive ? (
                <div className="space-y-3">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    autoPlay
                    className="w-full max-h-64 rounded-lg bg-black object-cover"
                  />
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={capturePhotoFromVideo}
                      className="px-4 py-2 rounded-lg bg-[#FFB800] text-[#030712] text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Capture Photo
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="px-3 py-2 rounded-lg border border-[#102E2A]/20 dark:border-white/20 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <StopCircle className="w-3.5 h-3.5 text-red-500" />
                      Stop Camera
                    </button>
                  </div>
                </div>
              ) : previewDataUrl ? (
                <div className="space-y-3">
                  <img
                    src={previewDataUrl}
                    alt="Captured landmark preview"
                    className="mx-auto max-h-56 rounded-lg object-cover"
                  />
                  <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => void startLiveCamera()}
                      className="font-medium text-[#10B981] hover:underline"
                    >
                      Retake with Camera
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="font-medium text-[#FFB800] hover:underline"
                    >
                      Choose Another File
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 py-3">
                  <Upload className="w-8 h-8 mx-auto text-[#FFB800]" />
                  <p className="text-sm font-medium">
                    Capture live with your camera or upload a Darjeeling landmark photo
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => void startLiveCamera()}
                      className="px-4 py-2 rounded-lg bg-[#FFB800] text-[#030712] text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Video className="w-3.5 h-3.5" />
                      Start Live Camera
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2 rounded-lg bg-[#102E2A] text-[#F5F1E8] dark:bg-white/15 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Upload Photo
                    </button>
                  </div>
                </div>
              )}
            </div>

            {cameraError && (
              <div className="p-2.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-xs text-amber-600 dark:text-amber-300">
                {cameraError}
              </div>
            )}

            <button
              type="button"
              disabled={!consentAccepted || !previewDataUrl || !playerCoords || scanning}
              onClick={handleAnalyzePhoto}
              className="w-full py-2.5 rounded-lg bg-[#10B981] text-[#030712] font-semibold text-sm hover:bg-[#0ea572] disabled:opacity-50 transition-colors"
            >
              {scanning ? 'Verifying Location Photo...' : 'Submit Photo & Claim Credit'}
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <input
              ref={qrFileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleQrImageUpload}
              className="hidden"
            />

            <div className="border-2 border-dashed border-[#102E2A]/25 dark:border-white/20 rounded-xl p-5 text-center space-y-3">
              {cameraActive ? (
                <div className="space-y-3">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    autoPlay
                    className="w-full max-h-64 rounded-lg bg-black object-cover"
                  />
                  <p className="text-xs text-[#10B981] font-medium">
                    Point your camera at the checkpoint plaque QR code...
                  </p>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="px-3 py-1.5 rounded-lg border border-[#102E2A]/20 dark:border-white/20 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <StopCircle className="w-3.5 h-3.5 text-red-500" />
                    Stop Camera
                  </button>
                </div>
              ) : (
                <div className="space-y-3 py-3">
                  <QrCode className="w-8 h-8 mx-auto text-[#FFB800]" />
                  <p className="text-sm font-medium">
                    Scan the heritage plaque QR code at {displayTargetName}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => void startLiveCamera()}
                      className="px-4 py-2 rounded-lg bg-[#FFB800] text-[#030712] text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Video className="w-3.5 h-3.5" />
                      Open Camera QR Scanner
                    </button>
                    <button
                      type="button"
                      onClick={() => qrFileInputRef.current?.click()}
                      className="px-4 py-2 rounded-lg bg-[#102E2A] text-[#F5F1E8] dark:bg-white/15 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Decode QR Image
                    </button>
                  </div>
                </div>
              )}
            </div>

            {cameraError && (
              <div className="p-2.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-xs text-amber-600 dark:text-amber-300">
                {cameraError}
              </div>
            )}

            {qrDetectedToken && (
              <div className="p-3 rounded-lg bg-[#102E2A]/10 dark:bg-white/5 text-xs font-mono-tabular">
                Detected QR payload: <strong>{qrDetectedToken}</strong>
              </div>
            )}
          </div>
        )}

        {qrMessage && (
          <div className="mt-4 p-3 rounded-lg bg-[#10B981]/15 border border-[#10B981]/30 text-xs text-[#10B981] font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{qrMessage}</span>
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-red-500/15 border border-red-500/30 text-xs text-red-500 flex items-center justify-between gap-2">
            <span>{error}</span>
            {mode === 'photo' && previewDataUrl && (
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

        {scanResult && mode === 'photo' && (
          <div className="mt-4 p-4 rounded-xl bg-white dark:bg-[#030712] border border-[#102E2A]/15 dark:border-white/15 space-y-2 text-xs">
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
                  ? `Photo verified! Earned +${scanResult.xpAwarded ?? targetLocation.baseXp} XP credit & unlocked passport stamp.`
                  : 'Submitted photo did not clearly match this mystery checkpoint yet. Try another angle at the landmark.'}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
