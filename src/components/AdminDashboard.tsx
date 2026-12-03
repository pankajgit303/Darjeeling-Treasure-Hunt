import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  Award,
  BadgeCheck,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  LocateFixed,
  MapPin,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Users,
  Wand2,
} from 'lucide-react';
import { DARJEELING_LOCATIONS } from '../data/darjeelingLocations';
import {
  refreshFirebaseUser,
  resendVerificationEmail,
  resetAllUsersInFirestore,
  resolveAdminStatus,
  signOutFirebase,
} from '../lib/firebase';
import { useQuestStore } from '../store/questStore';
import {
  AdventureMode,
  DestinationLocation,
  DifficultyLevel,
  LanguageCode,
} from '../types/quest';
import {
  buildCheckpointQrPayload,
  downloadAutoPassportCardPng,
  downloadPrintableQrPosterPng,
  exportLeaderboardCsv,
  exportLocationsJson,
  generateAutoQrToken,
  generateAutoStampCode,
  slugifyLocationName,
} from '../utils/adminGenerators';
import { downloadBadgePng, evaluateLevelBadges } from '../utils/badgeSystem';
import { generatePassportId } from '../utils/questLogic';

type AdminTab = 'locations' | 'qr' | 'passports' | 'riddles' | 'events' | 'security';

interface MysteryLocationFormState {
  editingId: string | null;
  name: string;
  subtitle: string;
  lat: string;
  lng: string;
  elevationMeters: string;
  checkpointRadiusMeters: string;
  difficulty: DifficultyLevel;
  baseXp: string;
  artworkVariant: DestinationLocation['artworkVariant'];
  stampCode: string;
  qrSecretToken: string;
  stampLockedManual: boolean;
  qrLockedManual: boolean;
  historySummary: string;
  culturalHighlight: string;
  easyRiddle: string;
  hardRiddle: string;
  extremeRiddle: string;
  hint1: string;
  hint2: string;
  hint3: string;
}

interface IssuedWalkInPassport {
  id: string;
  username: string;
  passportId: string;
  mode: AdventureMode;
  difficulty: DifficultyLevel;
  qrDataUrl: string;
  issuedAt: string;
}

function createEmptyForm(): MysteryLocationFormState {
  return {
    editingId: null,
    name: '',
    subtitle: '',
    lat: '27.0360',
    lng: '88.2627',
    elevationMeters: '2150',
    checkpointRadiusMeters: '100',
    difficulty: 'Hard',
    baseXp: '200',
    artworkVariant: 'station',
    stampCode: generateAutoStampCode('Darjeeling', 2150),
    qrSecretToken: generateAutoQrToken('Darjeeling'),
    stampLockedManual: false,
    qrLockedManual: false,
    historySummary: '',
    culturalHighlight: '',
    easyRiddle: '',
    hardRiddle: '',
    extremeRiddle: '',
    hint1: '',
    hint2: '',
    hint3: '',
  };
}

export const AdminDashboard: React.FC = () => {
  const {
    player,
    locations,
    events,
    suspiciousLogs,
    leaderboard,
    addOrUpdateLocation,
    deleteLocation,
    clearCustomLocations,
    resetLocationsToDefaults,
    toggleEventActive,
    addFestivalEvent,
    deleteFestivalEvent,
    resolveSuspiciousLog,
    refreshSuspiciousLogs,
    setAuthModalOpen,
    setPostAuthView,
    setAuthenticatedPlayer,
    logoutPlayer,
    selectLocation,
    setActiveView,
    setLeaderboard,
    setSuspiciousLogs,
    setStamps,
    setUnlockedClues,
    setTeam,
  } = useQuestStore();

  const [tab, setTab] = useState<AdminTab>('locations');

  // Mystery & Location Builder State
  const [locForm, setLocForm] = useState<MysteryLocationFormState>(() => createEmptyForm());
  const [builderQrPreview, setBuilderQrPreview] = useState<string>('');
  const [draftingMystery, setDraftingMystery] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [locSaveNotice, setLocSaveNotice] = useState<string | null>(null);
  const [locSearch, setLocSearch] = useState('');
  const [confirmClearCustomPending, setConfirmClearCustomPending] = useState(false);
  const [confirmResetPending, setConfirmResetPending] = useState(false);

  // QR Checkpoints State
  const [qrImages, setQrImages] = useState<Record<string, string>>({});
  const [hidePosterNames, setHidePosterNames] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Auto Passports State
  const [passportName, setPassportName] = useState('');
  const [passportMode, setPassportMode] = useState<AdventureMode>('Expedition Challenge');
  const [passportDiff, setPassportDiff] = useState<DifficultyLevel>('Hard');
  const [passportSeed, setPassportSeed] = useState(() => `walkin-${Date.now()}`);
  const [passportQrUrl, setPassportQrUrl] = useState('');
  const [issuedPassports, setIssuedPassports] = useState<IssuedWalkInPassport[]>([]);
  const [passportSearch, setPassportSearch] = useState('');

  // Events State
  const [eventTitle, setEventTitle] = useState('');
  const [eventVenue, setEventVenue] = useState('');
  const [eventTimeWindow, setEventTimeWindow] = useState('10:00 AM – 04:00 PM IST');
  const [eventBonusXp, setEventBonusXp] = useState('120');

  // AI Riddle Studio State
  const [previewLocId, setPreviewLocId] = useState(locations[0]?.id || 'batasia-loop');
  const [previewDiff, setPreviewDiff] = useState<DifficultyLevel>('Hard');
  const [previewLang, setPreviewLang] = useState<LanguageCode>('en');
  const [previewRiddle, setPreviewRiddle] = useState<string | null>(null);
  const [previewHints, setPreviewHints] = useState<string[]>([]);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [generatingPreview, setGeneratingPreview] = useState(false);
  const [riddleSavedNotice, setRiddleSavedNotice] = useState<string | null>(null);

  // Security Filter State
  const [securityFilter, setSecurityFilter] = useState<'all' | 'flagged' | 'cleared'>('all');
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(false);

  // Explorer Reset State
  const [confirmResetUsersPending, setConfirmResetUsersPending] = useState(false);
  const [resettingUsers, setResettingUsers] = useState(false);
  const [resetUsersNotice, setResetUsersNotice] = useState<string | null>(null);

  const generatedPassportId = useMemo(
    () => generatePassportId(`${passportSeed}:${passportName.trim() || 'explorer'}`),
    [passportSeed, passportName]
  );

  // Keep builder live QR preview synced with current name/token
  useEffect(() => {
    let cancelled = false;
    const targetId = locForm.editingId || slugifyLocationName(locForm.name) || 'new-mystery-site';
    const payload = buildCheckpointQrPayload(targetId, locForm.qrSecretToken);
    QRCode.toDataURL(payload, { width: 140, margin: 1 })
      .then((url) => {
        if (!cancelled) setBuilderQrPreview(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [locForm.editingId, locForm.name, locForm.qrSecretToken]);

  // Keep Auto Passport QR synced
  useEffect(() => {
    if (tab !== 'passports') return;
    let cancelled = false;
    const payload = JSON.stringify({
      passportId: generatedPassportId,
      explorer: passportName.trim() || 'Darjeeling Explorer',
      mode: passportMode,
      difficulty: passportDiff,
    });
    QRCode.toDataURL(payload, { width: 180, margin: 1 })
      .then((url) => {
        if (!cancelled) setPassportQrUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [tab, generatedPassportId, passportName, passportMode, passportDiff]);

  // Keep QR Checkpoints tab QR images synced
  useEffect(() => {
    if (tab !== 'qr') return;
    let cancelled = false;
    const buildQrs = async () => {
      const next: Record<string, string> = {};
      for (const loc of locations) {
        try {
          next[loc.id] = await QRCode.toDataURL(
            buildCheckpointQrPayload(loc.id, loc.qrSecretToken),
            { width: 220, margin: 1 }
          );
        } catch {
          // Ignore single QR error
        }
      }
      if (!cancelled) setQrImages(next);
    };
    void buildQrs();
    return () => {
      cancelled = true;
    };
  }, [tab, locations]);

  useEffect(() => {
    if (player?.isAdmin && tab === 'security') {
      void refreshSuspiciousLogs();
    }
  }, [player?.isAdmin, tab, refreshSuspiciousLogs]);

  // Ensure previewLocId and edited checkpoint remain valid when locations update live
  useEffect(() => {
    if (locations.length > 0 && !locations.some((l) => l.id === previewLocId)) {
      setPreviewLocId(locations[0].id);
    }
  }, [locations, previewLocId]);

  useEffect(() => {
    if (locForm.editingId && !locations.some((l) => l.id === locForm.editingId)) {
      setLocForm(createEmptyForm());
    }
  }, [locations, locForm.editingId]);

  const directoryExplorers = useMemo(() => {
    const map = new Map(leaderboard.map((entry) => [entry.uid, entry]));
    if (player && !map.has(player.uid)) {
      map.set(player.uid, {
        uid: player.uid,
        username: player.username,
        xp: player.xp,
        level: player.level,
        stampsCount: 0,
        mode: player.adventureMode,
        teamName: player.teamName,
        isCurrentUser: true,
      });
    }
    const q = passportSearch.trim().toLowerCase();
    return Array.from(map.values())
      .map((entry) => ({
        ...entry,
        passportId:
          player && entry.uid === player.uid
            ? player.passportId
            : generatePassportId(entry.uid),
      }))
      .filter((entry) => {
        if (!q) return true;
        return (
          entry.username.toLowerCase().includes(q) ||
          entry.passportId.toLowerCase().includes(q)
        );
      });
  }, [leaderboard, player, passportSearch]);

  const copyTextWithNotice = async (key: string, value: string) => {
    try {
      await navigator.clipboard?.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 2000);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  if (!player?.isAdmin) {
    const handleRefreshAdminStatus = async () => {
      setCheckingAuth(true);
      setAuthNotice(null);
      try {
        const refreshed = await refreshFirebaseUser();
        if (refreshed && player) {
          const isAdmin = await resolveAdminStatus(refreshed);
          setAuthenticatedPlayer({
            ...player,
            emailVerified: refreshed.emailVerified,
            isAdmin,
          });
          if (!refreshed.emailVerified) {
            setAuthNotice('Your email is still unverified. Click the link in your inbox first, then refresh.');
          } else if (!isAdmin) {
            setAuthNotice(`Signed in as ${refreshed.email}, which does not have organizer admin permissions.`);
          }
        }
      } finally {
        setCheckingAuth(false);
      }
    };

    const handleResendAdminVerification = async () => {
      try {
        await resendVerificationEmail();
        setAuthNotice(`Verification email sent to ${player?.email}.`);
      } catch (err) {
        setAuthNotice(err instanceof Error ? err.message : 'Unable to send verification email.');
      }
    };

    const handleSwitchToAdminAccount = async () => {
      try {
        await signOutFirebase();
      } catch {
        // Ignore sign-out network errors and clear local session
      }
      logoutPlayer();
      setPostAuthView('admin');
      setAuthModalOpen(true);
    };

    return (
      <section className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/35 flex items-center justify-center">
          <Shield className="w-7 h-7 text-[#8B5CF6]" />
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold">Admin Dashboard Access</h1>

        {!player ? (
          <>
            <p className="text-sm text-[#030712]/75 dark:text-[#F5F1E8]/75 max-w-md mx-auto">
              Only authorized administrator accounts can access the Admin Dashboard. Sign in using <strong>Continue with Google</strong> or <strong>Email &amp; Password</strong>.
            </p>
            <button
              type="button"
              onClick={() => {
                setPostAuthView('admin');
                setAuthModalOpen(true);
              }}
              className="px-6 py-2.5 rounded-xl bg-[#8B5CF6] text-white font-semibold text-sm hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              Sign In as Admin
            </button>
          </>
        ) : !player.emailVerified ? (
          <>
            <p className="text-sm text-[#030712]/75 dark:text-[#F5F1E8]/75 max-w-md mx-auto">
              Signed in as <strong>{player.email}</strong>. Email verification is required before accessing admin controls.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => void handleResendAdminVerification()}
                className="px-4 py-2.5 rounded-xl border border-[#8B5CF6]/40 text-sm font-semibold hover:bg-[#8B5CF6]/10"
              >
                Resend Verification Email
              </button>
              <button
                type="button"
                disabled={checkingAuth}
                onClick={() => void handleRefreshAdminStatus()}
                className="px-5 py-2.5 rounded-xl bg-[#8B5CF6] text-white font-semibold text-sm hover:opacity-90 disabled:opacity-60"
              >
                {checkingAuth ? 'Checking...' : 'Refresh Verification Status'}
              </button>
              <button
                type="button"
                onClick={() => void handleSwitchToAdminAccount()}
                className="px-4 py-2.5 rounded-xl border border-[#102E2A]/20 dark:border-white/15 text-sm font-semibold hover:bg-black/5 dark:hover:bg-white/5"
              >
                Switch Account
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-[#030712]/75 dark:text-[#F5F1E8]/75 max-w-md mx-auto">
              Signed in as <strong>{player.email}</strong>. Admin Dashboard access is restricted exclusively to authorized administrator accounts.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => void handleSwitchToAdminAccount()}
                className="px-5 py-2.5 rounded-xl bg-[#8B5CF6] text-white font-semibold text-sm hover:opacity-90"
              >
                Sign Out &amp; Switch to Admin Account
              </button>
            </div>
          </>
        )}

        {authNotice && (
          <p className="text-xs text-[#FFB800] max-w-md mx-auto">{authNotice}</p>
        )}
      </section>
    );
  }

  const handleNameOrElevationChange = (nextName: string, nextElev: string) => {
    setLocForm((prev) => ({
      ...prev,
      name: nextName,
      elevationMeters: nextElev,
      stampCode:
        prev.stampLockedManual || prev.editingId
          ? prev.stampCode
          : generateAutoStampCode(nextName || 'Darjeeling', nextElev),
      qrSecretToken:
        prev.qrLockedManual || prev.editingId
          ? prev.qrSecretToken
          : generateAutoQrToken(nextName || 'Darjeeling'),
    }));
  };

  const handleUseBrowserGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setDraftError('Browser geolocation is unavailable in this session.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDraftError(null);
        setLocForm((prev) => ({
          ...prev,
          lat: pos.coords.latitude.toFixed(4),
          lng: pos.coords.longitude.toFixed(4),
        }));
      },
      () => {
        setDraftError('Unable to read device GPS. Enter coordinates manually.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleAutoDraftMystery = async () => {
    if (!locForm.name.trim()) {
      setDraftError('Enter a location name first so Gemini can craft non-spoiling mystery clues.');
      return;
    }
    setDraftingMystery(true);
    setDraftError(null);
    try {
      const res = await fetch('/api/admin/draft-mystery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: locForm.name.trim(),
          subtitle: locForm.subtitle.trim(),
          elevationMeters: Number(locForm.elevationMeters) || 2150,
          notes: locForm.historySummary.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.defaultRiddles) {
        setDraftError(data.error || 'Unable to draft mystery clues.');
        return;
      }
      setLocForm((prev) => ({
        ...prev,
        easyRiddle: data.defaultRiddles.Easy || prev.easyRiddle,
        hardRiddle: data.defaultRiddles.Hard || prev.hardRiddle,
        extremeRiddle: data.defaultRiddles.Extreme || prev.extremeRiddle,
        hint1: data.defaultHints?.[0] || prev.hint1,
        hint2: data.defaultHints?.[1] || prev.hint2,
        hint3: data.defaultHints?.[2] || prev.hint3,
        historySummary: data.historySummary || prev.historySummary,
        culturalHighlight: data.culturalHighlight || prev.culturalHighlight,
      }));
    } catch {
      setDraftError('Network error reaching AI mystery drafting service.');
    } finally {
      setDraftingMystery(false);
    }
  };

  const handleSaveMysteryLocation = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = locForm.name.trim();
    if (!cleanName) {
      setDraftError('Please enter a destination name.');
      return;
    }

    const existing = locForm.editingId
      ? locations.find((l) => l.id === locForm.editingId)
      : undefined;
    const baseSlug = slugifyLocationName(cleanName) || `site-${Date.now()}`;
    const finalId = existing
      ? existing.id
      : locations.some((l) => l.id === baseSlug)
        ? `${baseSlug}-${Date.now().toString().slice(-4)}`
        : baseSlug;

    const elev = Number(locForm.elevationMeters) || 2100;
    const autoStamp = locForm.stampCode.trim() || generateAutoStampCode(cleanName, elev);
    const autoQr = locForm.qrSecretToken.trim().toUpperCase() || generateAutoQrToken(cleanName);

    const hardRiddle =
      locForm.hardRiddle.trim() ||
      `Seek the misty Himalayan waypoint at ${elev}m above sea level, where heritage trails converge.`;
    const easyRiddle =
      locForm.easyRiddle.trim() ||
      `Follow the mountain compass to this ${locForm.subtitle.trim() || 'Darjeeling heritage'} landmark.`;
    const extremeRiddle =
      locForm.extremeRiddle.trim() ||
      `At ${Number(locForm.lat || 27.03).toFixed(3)}°N in the Darjeeling hills, decode the quiet guardian at ${elev}m.`;

    const hints = [
      locForm.hint1.trim() || `Located around ${elev} m above sea level.`,
      locForm.hint2.trim() || (locForm.subtitle.trim() || 'Check the interactive map geofence zone.'),
      locForm.hint3.trim() || `Submit a clear photograph or scan the checkpoint QR badge within 100m to verify.`,
    ];

    const savedLoc: DestinationLocation = {
      id: finalId,
      order: existing ? existing.order : locations.length + 1,
      name: cleanName,
      subtitle: locForm.subtitle.trim() || 'Custom Heritage Mystery',
      coords: {
        lat: Number(locForm.lat) || 27.036,
        lng: Number(locForm.lng) || 88.2627,
      },
      elevationMeters: elev,
      checkpointRadiusMeters: Math.min(100, Math.max(20, Number(locForm.checkpointRadiusMeters) || 100)),
      difficulty: locForm.difficulty,
      baseXp: Math.max(50, Number(locForm.baseXp) || 200),
      artworkVariant: locForm.artworkVariant,
      historySummary:
        locForm.historySummary.trim() ||
        `${cleanName} (${elev} m) is a curated CLOUDSPIRE – DARJEELING mystery checkpoint.`,
      culturalHighlight:
        locForm.culturalHighlight.trim() || 'Curated Darjeeling heritage trail waypoint.',
      defaultRiddles: {
        Easy: easyRiddle,
        Hard: hardRiddle,
        Extreme: extremeRiddle,
      },
      defaultHints: hints,
      stampCode: autoStamp,
      qrSecretToken: autoQr,
    };

    addOrUpdateLocation(savedLoc);
    setDraftError(null);
    setLocSaveNotice(
      `${existing ? 'Updated' : 'Published'} "${savedLoc.name}" · Auto Stamp ${savedLoc.stampCode} · Auto QR ${savedLoc.qrSecretToken}`
    );
    window.setTimeout(() => setLocSaveNotice(null), 5000);
    setLocForm(createEmptyForm());
  };

  const handleLoadForEdit = (loc: DestinationLocation) => {
    setLocForm({
      editingId: loc.id,
      name: loc.name,
      subtitle: loc.subtitle,
      lat: String(loc.coords.lat),
      lng: String(loc.coords.lng),
      elevationMeters: String(loc.elevationMeters),
      checkpointRadiusMeters: String(loc.checkpointRadiusMeters),
      difficulty: loc.difficulty,
      baseXp: String(loc.baseXp),
      artworkVariant: loc.artworkVariant,
      stampCode: loc.stampCode,
      qrSecretToken: loc.qrSecretToken,
      stampLockedManual: true,
      qrLockedManual: true,
      historySummary: loc.historySummary,
      culturalHighlight: loc.culturalHighlight,
      easyRiddle: loc.defaultRiddles.Easy,
      hardRiddle: loc.defaultRiddles.Hard,
      extremeRiddle: loc.defaultRiddles.Extreme,
      hint1: loc.defaultHints[0] || '',
      hint2: loc.defaultHints[1] || '',
      hint3: loc.defaultHints[2] || '',
    });
    setDraftError(null);
  };

  const handleRotateSingleQr = (loc: DestinationLocation) => {
    const rotated = {
      ...loc,
      qrSecretToken: generateAutoQrToken(loc.name),
    };
    addOrUpdateLocation(rotated);
  };

  const handleRotateAllQrs = () => {
    locations.forEach((loc) => {
      addOrUpdateLocation({
        ...loc,
        qrSecretToken: generateAutoQrToken(loc.name),
      });
    });
  };

  const handleIssueWalkInPassport = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = passportName.trim() || 'Darjeeling Explorer';
    const nextSeed = `walkin-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newId = generatePassportId(`${passportSeed}:${cleanName}`);
    const payload = JSON.stringify({
      passportId: newId,
      explorer: cleanName,
      mode: passportMode,
      difficulty: passportDiff,
    });
    const qrDataUrl =
      passportQrUrl ||
      (await QRCode.toDataURL(payload, { width: 180, margin: 1 }).catch(() => ''));

    const created: IssuedWalkInPassport = {
      id: `pass-${Date.now()}`,
      username: cleanName,
      passportId: newId,
      mode: passportMode,
      difficulty: passportDiff,
      qrDataUrl,
      issuedAt: new Date().toISOString(),
    };
    setIssuedPassports((prev) => [created, ...prev].slice(0, 12));
    setPassportName('');
    setPassportSeed(nextSeed);
  };

  const handlePreviewAiRiddle = async () => {
    setGeneratingPreview(true);
    setPreviewError(null);
    setRiddleSavedNotice(null);
    try {
      const res = await fetch('/api/riddles/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locationId: previewLocId,
          difficulty: previewDiff,
          language: previewLang,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.prompt) {
        setPreviewError(data.error || 'Unable to generate preview.');
        return;
      }
      setPreviewRiddle(data.prompt);
      setPreviewHints(Array.isArray(data.hints) ? data.hints : []);
    } catch {
      setPreviewError('Network error requesting Gemini riddle generator.');
    } finally {
      setGeneratingPreview(false);
    }
  };

  const handleApplyPreviewRiddleToLocation = () => {
    if (!previewRiddle) return;
    const loc = locations.find((l) => l.id === previewLocId);
    if (!loc) return;
    addOrUpdateLocation({
      ...loc,
      defaultRiddles: {
        ...loc.defaultRiddles,
        [previewDiff]: previewRiddle,
      },
      defaultHints: previewHints.length > 0 ? previewHints : loc.defaultHints,
    });
    setRiddleSavedNotice(`Saved ${previewDiff} riddle to "${loc.name}".`);
  };

  const handleResetAllUsers = async () => {
    setResettingUsers(true);
    setResetUsersNotice(null);
    try {
      const serverRes = await fetch('/api/admin/reset-users', { method: 'POST' });
      const serverData = (await serverRes.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!serverRes.ok || !serverData.ok) {
        throw new Error(serverData.error || 'Server user reset failed.');
      }

      const fsRes = await resetAllUsersInFirestore();
      setLeaderboard([]);
      setSuspiciousLogs([]);
      setStamps([]);
      setUnlockedClues({});
      setTeam(null);
      if (player) {
        setAuthenticatedPlayer({
          ...player,
          xp: 0,
          level: 1,
          welcomeBonusClaimed: false,
          teamId: undefined,
          teamName: undefined,
        });
      }
      setConfirmResetUsersPending(false);
      setResetUsersNotice(
        `Reset complete: cleared leaderboard, teams, submissions, and ${fsRes.deletedUsers} Firestore user profiles (${fsRes.deletedRecords} records).`
      );
    } catch (err) {
      setResetUsersNotice(err instanceof Error ? err.message : 'Unable to reset explorer accounts.');
    } finally {
      setResettingUsers(false);
    }
  };

  const filteredLocations = locations.filter((l) => {
    const q = locSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      l.name.toLowerCase().includes(q) ||
      l.stampCode.toLowerCase().includes(q) ||
      l.qrSecretToken.toLowerCase().includes(q) ||
      l.subtitle.toLowerCase().includes(q)
    );
  });

  const filteredSecurityLogs = suspiciousLogs.filter((log) => {
    if (securityFilter === 'all') return true;
    return log.status === securityFilter;
  });

  const totalBaseXpPool = locations.reduce((acc, l) => acc + l.baseXp, 0);
  const flaggedCount = suspiciousLogs.filter((l) => l.status === 'flagged').length;
  const defaultLocationIds = new Set(DARJEELING_LOCATIONS.map((d) => d.id));
  const customLocationsCount = locations.filter((l) => !defaultLocationIds.has(l.id)).length;

  return (
    <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6">
      {/* Header + Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#8B5CF6]">
            Expedition Operations
          </p>
          <h1 className="font-display text-xl sm:text-3xl font-bold mt-1">
            Admin Command Console
          </h1>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto max-w-full pb-1 sm:pb-0 sm:flex-wrap">
          {(
            [
              { id: 'locations', label: 'Mysteries & Locations', icon: MapPin },
              { id: 'qr', label: 'Auto QR Checkpoints', icon: QrCode },
              { id: 'passports', label: 'Auto Passports', icon: KeyRound },
              { id: 'riddles', label: 'AI Riddles', icon: Wand2 },
              { id: 'events', label: 'Events & Rankings', icon: Calendar },
              { id: 'security', label: 'Anti-Cheat Logs', icon: AlertTriangle },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                  tab === item.id
                    ? 'bg-[#8B5CF6] text-white border-[#8B5CF6]'
                    : 'border-[#102E2A]/20 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Admin KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="min-w-0 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-3.5 sm:p-4 flex items-center justify-between gap-2.5 sm:gap-3">
          <div className="min-w-0">
            <p className="text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65">Mysteries Active</p>
            <p className="font-display text-xl sm:text-2xl font-bold font-mono-tabular mt-0.5">
              {locations.length}
              <span className="block sm:inline text-xs font-normal text-[#FFB800] sm:ml-2">
                {totalBaseXpPool} Credits pool
              </span>
            </p>
          </div>
          <MapPin className="w-5 h-5 text-[#FFB800] shrink-0" />
        </div>
        <div className="min-w-0 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-3.5 sm:p-4 flex items-center justify-between gap-2.5 sm:gap-3">
          <div className="min-w-0">
            <p className="text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65">Live Events</p>
            <p className="font-display text-xl sm:text-2xl font-bold font-mono-tabular text-[#10B981] mt-0.5">
              {events.filter((e) => e.active).length}
              <span className="block sm:inline text-xs font-normal text-[#030712]/55 dark:text-[#F5F1E8]/55 sm:ml-2">
                of {events.length}
              </span>
            </p>
          </div>
          <Calendar className="w-5 h-5 text-[#10B981] shrink-0" />
        </div>
        <div className="min-w-0 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-3.5 sm:p-4 flex items-center justify-between gap-2.5 sm:gap-3">
          <div className="min-w-0">
            <p className="text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65">Ranked Explorers</p>
            <p className="font-display text-xl sm:text-2xl font-bold font-mono-tabular mt-0.5">{leaderboard.length}</p>
          </div>
          <Users className="w-5 h-5 text-[#8B5CF6] shrink-0" />
        </div>
        <button
          type="button"
          onClick={() => setTab('security')}
          className="min-w-0 text-left rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-3.5 sm:p-4 flex items-center justify-between gap-2.5 sm:gap-3 hover:border-[#FFB800]/50 transition-colors"
        >
          <div className="min-w-0">
            <p className="text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65">Integrity Flags</p>
            <p
              className={`font-display text-xl sm:text-2xl font-bold font-mono-tabular mt-0.5 ${
                flaggedCount > 0 ? 'text-red-500' : 'text-[#10B981]'
              }`}
            >
              {flaggedCount}
            </p>
          </div>
          <AlertTriangle className={`w-5 h-5 shrink-0 ${flaggedCount > 0 ? 'text-red-500' : 'text-[#10B981]'}`} />
        </button>
      </div>

      {/* TAB 1: Mysteries & Locations Studio + Auto Passport Stamp + Auto QR */}
      {tab === 'locations' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveMysteryLocation}
            className="lg:col-span-5 min-w-0 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#FFB800]" />
                <span>{locForm.editingId ? 'Edit Mystery Checkpoint' : 'Add Mystery with Location'}</span>
              </h2>
              {locForm.editingId && (
                <button
                  type="button"
                  onClick={() => setLocForm(createEmptyForm())}
                  className="text-xs font-semibold text-[#8B5CF6] hover:underline whitespace-nowrap shrink-0"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            {locSaveNotice && (
              <div className="p-3 rounded-xl bg-[#10B981]/15 border border-[#10B981]/35 text-xs text-[#10B981] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{locSaveNotice}</span>
              </div>
            )}

            {/* Auto-Generated Passport Stamp & QR Token Preview */}
            <div className="rounded-xl border border-[#FFB800]/35 bg-[#102E2A] text-[#F5F1E8] p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#FFB800]">
                      Auto Passport Stamp
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setLocForm((prev) => ({
                          ...prev,
                          stampLockedManual: true,
                          stampCode: generateAutoStampCode(prev.name || 'Darjeeling', prev.elevationMeters),
                        }))
                      }
                      className="text-[11px] text-[#10B981] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Regenerate
                    </button>
                  </div>
                  <input
                    type="text"
                    value={locForm.stampCode}
                    onChange={(e) =>
                      setLocForm((prev) => ({
                        ...prev,
                        stampLockedManual: true,
                        stampCode: e.target.value.toUpperCase(),
                      }))
                    }
                    aria-label="Passport stamp code"
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-[#030712]/70 border border-white/15 font-mono-tabular text-xs text-[#10B981]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#FFB800]">
                      Auto QR Checkpoint Token
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setLocForm((prev) => ({
                          ...prev,
                          qrLockedManual: true,
                          qrSecretToken: generateAutoQrToken(prev.name || 'Darjeeling'),
                        }))
                      }
                      className="text-[11px] text-[#10B981] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Regenerate
                    </button>
                  </div>
                  <input
                    type="text"
                    value={locForm.qrSecretToken}
                    onChange={(e) =>
                      setLocForm((prev) => ({
                        ...prev,
                        qrLockedManual: true,
                        qrSecretToken: e.target.value.toUpperCase(),
                      }))
                    }
                    aria-label="QR secret token"
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-[#030712]/70 border border-white/15 font-mono-tabular text-xs text-[#FFB800]"
                  />
                </div>
              </div>

              {builderQrPreview && (
                <div className="shrink-0 self-center sm:self-auto text-center space-y-1">
                  <img
                    src={builderQrPreview}
                    alt="Live auto-generated checkpoint QR preview"
                    className="w-20 h-20 rounded-lg bg-white p-1"
                  />
                  <p className="text-[10px] font-mono-tabular text-[#F5F1E8]/70">Live QR</p>
                </div>
              )}
            </div>

            {/* Location Identity & Coordinates */}
            <div className="space-y-2.5">
              <input
                type="text"
                value={locForm.name}
                onChange={(e) => handleNameOrElevationChange(e.target.value, locForm.elevationMeters)}
                placeholder="Landmark Name (e.g. Observatory Hill)"
                className="w-full px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
              />
              <input
                type="text"
                value={locForm.subtitle}
                onChange={(e) => setLocForm({ ...locForm, subtitle: e.target.value })}
                placeholder="Heritage Subtitle (e.g. Sacred Ridge Shrine)"
                className="w-full px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
              />

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <input
                  type="text"
                  value={locForm.lat}
                  onChange={(e) => setLocForm({ ...locForm, lat: e.target.value })}
                  placeholder="Lat"
                  className="col-span-1 sm:col-span-2 px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent font-mono-tabular"
                />
                <input
                  type="text"
                  value={locForm.lng}
                  onChange={(e) => setLocForm({ ...locForm, lng: e.target.value })}
                  placeholder="Lng"
                  className="col-span-1 sm:col-span-2 px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent font-mono-tabular"
                />
                <button
                  type="button"
                  onClick={handleUseBrowserGps}
                  title="Fill with current GPS location"
                  aria-label="Use current GPS coordinates"
                  className="col-span-2 sm:col-span-1 px-2 py-2 rounded-lg border border-[#102E2A]/20 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#10B981]"
                >
                  <LocateFixed className="w-4 h-4" />
                  <span className="sm:hidden">Use GPS</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="number"
                  value={locForm.elevationMeters}
                  onChange={(e) => handleNameOrElevationChange(locForm.name, e.target.value)}
                  placeholder="Elev (m)"
                  className="px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent font-mono-tabular"
                />
                <input
                  type="number"
                  value={locForm.checkpointRadiusMeters}
                  onChange={(e) => setLocForm({ ...locForm, checkpointRadiusMeters: e.target.value })}
                  placeholder="Zone (≤100m)"
                  className="px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent font-mono-tabular"
                />
                <input
                  type="number"
                  value={locForm.baseXp}
                  onChange={(e) => setLocForm({ ...locForm, baseXp: e.target.value })}
                  placeholder="Base Credits"
                  className="px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent font-mono-tabular"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={locForm.difficulty}
                  onChange={(e) =>
                    setLocForm({ ...locForm, difficulty: e.target.value as DifficultyLevel })
                  }
                  aria-label="Checkpoint difficulty"
                  className="px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
                >
                  <option value="Easy" className="bg-[#0B1416] text-[#F5F1E8]">
                    Difficulty: Easy
                  </option>
                  <option value="Hard" className="bg-[#0B1416] text-[#F5F1E8]">
                    Difficulty: Hard
                  </option>
                  <option value="Extreme" className="bg-[#0B1416] text-[#F5F1E8]">
                    Difficulty: Extreme
                  </option>
                </select>
                <select
                  value={locForm.artworkVariant}
                  onChange={(e) =>
                    setLocForm({
                      ...locForm,
                      artworkVariant: e.target.value as DestinationLocation['artworkVariant'],
                    })
                  }
                  aria-label="Artwork theme"
                  className="px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
                >
                  <option value="station" className="bg-[#0B1416] text-[#F5F1E8]">Theme: Heritage Station</option>
                  <option value="batasia" className="bg-[#0B1416] text-[#F5F1E8]">Theme: Spiral Loop</option>
                  <option value="monastery" className="bg-[#0B1416] text-[#F5F1E8]">Theme: Monastery</option>
                  <option value="tiger_hill" className="bg-[#0B1416] text-[#F5F1E8]">Theme: Sunrise Peak</option>
                  <option value="chowrasta" className="bg-[#0B1416] text-[#F5F1E8]">Theme: Mall Plaza</option>
                  <option value="tea_estate" className="bg-[#0B1416] text-[#F5F1E8]">Theme: Tea Estate</option>
                  <option value="museum" className="bg-[#0B1416] text-[#F5F1E8]">Theme: Railway Museum</option>
                  <option value="pagoda" className="bg-[#0B1416] text-[#F5F1E8]">Theme: Peace Pagoda</option>
                  <option value="rock_garden" className="bg-[#0B1416] text-[#F5F1E8]">Theme: Rock Waterfall</option>
                </select>
              </div>
            </div>

            {/* Mystery Riddles & AI Auto-Draft */}
            <div className="pt-2 border-t border-[#102E2A]/10 dark:border-white/10 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#8B5CF6]">Mystery Clues & Heritage Lore</p>
                <button
                  type="button"
                  onClick={() => void handleAutoDraftMystery()}
                  disabled={draftingMystery}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#8B5CF6] text-white text-[11px] font-semibold hover:opacity-90 disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{draftingMystery ? 'Drafting...' : 'Auto-Draft Mystery with AI'}</span>
                </button>
              </div>

              {draftError && (
                <p className="text-[11px] text-red-500 bg-red-500/10 border border-red-500/25 rounded-lg p-2">
                  {draftError}
                </p>
              )}

              <textarea
                rows={2}
                value={locForm.hardRiddle}
                onChange={(e) => setLocForm({ ...locForm, hardRiddle: e.target.value })}
                placeholder="Primary Hard Mystery Riddle (never name the landmark directly)"
                className="w-full px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent resize-none"
              />
              <div className="grid sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={locForm.easyRiddle}
                  onChange={(e) => setLocForm({ ...locForm, easyRiddle: e.target.value })}
                  placeholder="Easy riddle (optional)"
                  className="px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
                />
                <input
                  type="text"
                  value={locForm.extremeRiddle}
                  onChange={(e) => setLocForm({ ...locForm, extremeRiddle: e.target.value })}
                  placeholder="Extreme cryptic riddle (optional)"
                  className="px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={locForm.hint1}
                  onChange={(e) => setLocForm({ ...locForm, hint1: e.target.value })}
                  placeholder="Hint 1"
                  className="px-2.5 py-2 sm:py-1.5 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
                />
                <input
                  type="text"
                  value={locForm.hint2}
                  onChange={(e) => setLocForm({ ...locForm, hint2: e.target.value })}
                  placeholder="Hint 2"
                  className="px-2.5 py-2 sm:py-1.5 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
                />
                <input
                  type="text"
                  value={locForm.hint3}
                  onChange={(e) => setLocForm({ ...locForm, hint3: e.target.value })}
                  placeholder="Hint 3"
                  className="px-2.5 py-2 sm:py-1.5 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
                />
              </div>

              <input
                type="text"
                value={locForm.historySummary}
                onChange={(e) => setLocForm({ ...locForm, historySummary: e.target.value })}
                placeholder="Verified history summary (revealed upon unlock)"
                className="w-full px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
              />
              <input
                type="text"
                value={locForm.culturalHighlight}
                onChange={(e) => setLocForm({ ...locForm, culturalHighlight: e.target.value })}
                placeholder="Cultural highlight note"
                className="w-full px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#FFB800] text-[#030712] font-bold text-xs hover:bg-[#e5a600] transition-colors"
            >
              {locForm.editingId
                ? 'Save Mystery Updates'
                : 'Publish Mystery + Auto Passport & QR'}
            </button>
          </form>

          {/* Configured Mystery Checkpoints Directory */}
          <div className="lg:col-span-7 min-w-0 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <h2 className="font-display text-base font-bold">
                  Configured Mysteries ({filteredLocations.length}/{locations.length})
                </h2>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#10B981]/15 text-[#10B981] text-[11px] font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
                  Live
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportLocationsJson(locations)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#102E2A]/20 dark:border-white/15 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5 text-[#10B981]" />
                  <span>Export JSON</span>
                </button>
                {customLocationsCount > 0 &&
                  (confirmClearCustomPending ? (
                    <button
                      type="button"
                      onClick={() => {
                        clearCustomLocations();
                        setConfirmClearCustomPending(false);
                        setLocSaveNotice(
                          `Cleared ${customLocationsCount} custom checkpoint${customLocationsCount === 1 ? '' : 's'} live across all views.`
                        );
                        window.setTimeout(() => setLocSaveNotice(null), 5000);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFB800] text-[#030712] text-xs font-bold whitespace-nowrap shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Confirm Clear ({customLocationsCount})</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmClearCustomPending(true);
                        window.setTimeout(() => setConfirmClearCustomPending(false), 4000);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#FFB800]/50 text-[#FFB800] text-xs font-semibold hover:bg-[#FFB800]/10 whitespace-nowrap shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear Custom ({customLocationsCount})</span>
                    </button>
                  ))}
                {confirmResetPending ? (
                  <button
                    type="button"
                      onClick={() => {
                      resetLocationsToDefaults();
                      setConfirmResetPending(false);
                      setConfirmClearCustomPending(false);
                      setLocSaveNotice('Restored default 20 CLOUDSPIRE – DARJEELING mysteries live.');
                      window.setTimeout(() => setLocSaveNotice(null), 5000);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Confirm Restore 20 Defaults</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmResetPending(true);
                      window.setTimeout(() => setConfirmResetPending(false), 4000);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#102E2A]/20 dark:border-white/15 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Defaults</span>
                  </button>
                )}
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
              <input
                type="text"
                value={locSearch}
                onChange={(e) => setLocSearch(e.target.value)}
                placeholder="Search mysteries by name, stamp code, or QR token..."
                className="w-full pl-9 pr-3 py-2 rounded-xl text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
              />
            </div>

            {filteredLocations.length === 0 ? (
              <p className="text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65 py-6 text-center">
                No checkpoints match your search filter.
              </p>
            ) : (
              <div className="divide-y divide-[#102E2A]/10 dark:divide-white/10 text-xs">
                {filteredLocations.map((loc) => (
                  <div key={loc.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="font-semibold text-sm">
                        #{loc.order} {loc.name}
                        <span className="ml-2 text-xs font-normal text-[#030712]/60 dark:text-[#F5F1E8]/60">
                          · {loc.difficulty} · +{loc.baseXp} Credits
                        </span>
                      </p>
                      <p className="font-mono-tabular text-[#030712]/65 dark:text-[#F5F1E8]/65">
                        {loc.coords.lat.toFixed(4)}, {loc.coords.lng.toFixed(4)} · {loc.elevationMeters} m · {loc.checkpointRadiusMeters}m zone
                      </p>
                      <p className="font-mono-tabular text-[11px] text-[#10B981]">
                        Stamp: {loc.stampCode} <span className="text-[#030712]/40 dark:text-[#F5F1E8]/40">·</span>{' '}
                        <span className="text-[#FFB800]">QR: {loc.qrSecretToken}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleLoadForEdit(loc)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#102E2A]/20 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/10 font-semibold whitespace-nowrap shrink-0"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#8B5CF6]" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          selectLocation(loc.id);
                          setActiveView('quest');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#102E2A]/20 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/10 font-semibold whitespace-nowrap shrink-0"
                      >
                        <MapPin className="w-3.5 h-3.5 text-[#10B981]" />
                        <span>Map</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          deleteLocation(loc.id);
                          setLocSaveNotice(`Removed "${loc.name}" live across all views.`);
                          window.setTimeout(() => setLocSaveNotice(null), 5000);
                        }}
                        aria-label={`Delete ${loc.name}`}
                        className="p-2 rounded-lg text-red-500 hover:bg-red-500/10 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Auto QR Checkpoints */}
      {tab === 'qr' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold">Auto QR Checkpoint Generator</h2>
              <p className="text-xs text-[#030712]/70 dark:text-[#F5F1E8]/70">
                Every mystery location automatically mints a scannable QR checkpoint token & printable poster card.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setHidePosterNames((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#102E2A]/20 dark:border-white/15 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 whitespace-nowrap shrink-0"
              >
                {hidePosterNames ? <EyeOff className="w-3.5 h-3.5 text-[#FFB800]" /> : <Eye className="w-3.5 h-3.5 text-[#10B981]" />}
                <span>{hidePosterNames ? 'Poster Mode: Mystery (#)' : 'Poster Mode: Named'}</span>
              </button>
              <button
                type="button"
                onClick={handleRotateAllQrs}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#8B5CF6] text-white text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Auto-Rotate All QR Tokens</span>
              </button>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {locations.map((loc) => (
              <div
                key={loc.id}
                className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-5 flex flex-col items-center text-center gap-3"
              >
                <div>
                  <p className="font-mono-tabular text-[11px] text-[#FFB800] font-semibold">
                    #{loc.order} · Stamp {loc.stampCode}
                  </p>
                  <p className="font-display font-bold text-base mt-0.5">{loc.name}</p>
                </div>

                {qrImages[loc.id] ? (
                  <img
                    src={qrImages[loc.id]}
                    alt={`QR checkpoint badge for ${loc.name}`}
                    className="w-44 h-44 rounded-xl bg-white p-2 border border-black/10"
                  />
                ) : (
                  <div className="w-44 h-44 rounded-xl bg-black/10 flex items-center justify-center text-xs">
                    Generating QR...
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular text-xs text-[#FFB800] font-semibold">
                    {loc.qrSecretToken}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyTextWithNotice(`qr-${loc.id}`, loc.qrSecretToken)}
                    aria-label={`Copy QR token for ${loc.name}`}
                    className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 text-[#10B981]"
                  >
                    {copiedKey === `qr-${loc.id}` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {qrImages[loc.id] && (
                    <button
                      type="button"
                      onClick={() => void downloadPrintableQrPosterPng(loc, qrImages[loc.id], hidePosterNames)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFB800] text-[#030712] text-xs font-bold hover:bg-[#e5a600] whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Poster</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRotateSingleQr(loc)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#102E2A]/20 dark:border-white/15 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[#8B5CF6]" />
                    <span>Rotate Token</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: Auto Passports & Explorer Credentials */}
      {tab === 'passports' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Auto-Issue Walk-in / Event Explorer Passport */}
          <form
            onSubmit={(e) => void handleIssueWalkInPassport(e)}
            className="lg:col-span-5 min-w-0 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#FFB800]" />
                <span>Auto Explorer Passport Issuer</span>
              </h2>
              <button
                type="button"
                onClick={() => setPassportSeed(`walkin-${Date.now()}-${Math.random()}`)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#10B981] hover:underline whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                New ID
              </button>
            </div>

            <div className="rounded-xl bg-[#102E2A] text-[#F5F1E8] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 border border-[#FFB800]/40">
              <div className="space-y-1 min-w-0 w-full sm:w-auto">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FFB800]">
                  Auto Passport Credential
                </p>
                <p className="font-display text-base font-bold truncate">
                  {passportName.trim() || 'Darjeeling Explorer'}
                </p>
                <p className="font-mono-tabular text-xs text-[#10B981]">{generatedPassportId}</p>
                <p className="text-[11px] text-[#F5F1E8]/75">
                  {passportMode} · {passportDiff}
                </p>
              </div>
              {passportQrUrl && (
                <img
                  src={passportQrUrl}
                  alt="Auto-generated explorer passport QR pass"
                  className="w-20 h-20 rounded-lg bg-white p-1 shrink-0 self-center sm:self-auto"
                />
              )}
            </div>

            <input
              type="text"
              value={passportName}
              onChange={(e) => setPassportName(e.target.value)}
              placeholder="Explorer Full Name (e.g. Ananya Roy)"
              className="w-full px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={passportMode}
                onChange={(e) => setPassportMode(e.target.value as AdventureMode)}
                aria-label="Passport adventure mode"
                className="px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
              >
                <option value="Solo Adventure" className="bg-[#0B1416] text-[#F5F1E8]">Solo Adventure</option>
                <option value="Team Adventure" className="bg-[#0B1416] text-[#F5F1E8]">Team Adventure</option>
                <option value="Expedition Challenge" className="bg-[#0B1416] text-[#F5F1E8]">Expedition Challenge</option>
              </select>
              <select
                value={passportDiff}
                onChange={(e) => setPassportDiff(e.target.value as DifficultyLevel)}
                aria-label="Passport difficulty"
                className="px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
              >
                <option value="Easy" className="bg-[#0B1416] text-[#F5F1E8]">Easy</option>
                <option value="Hard" className="bg-[#0B1416] text-[#F5F1E8]">Hard</option>
                <option value="Extreme" className="bg-[#0B1416] text-[#F5F1E8]">Extreme</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#FFB800] text-[#030712] font-bold text-xs hover:bg-[#e5a600] whitespace-nowrap shrink-0"
              >
                Issue Auto Passport
              </button>
              <button
                type="button"
                onClick={() =>
                  void downloadAutoPassportCardPng({
                    username: passportName.trim() || 'Darjeeling Explorer',
                    passportId: generatedPassportId,
                    mode: passportMode,
                    difficulty: passportDiff,
                    qrDataUrl: passportQrUrl,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#102E2A]/20 dark:border-white/15 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-[#10B981]" />
                <span>Download Card</span>
              </button>
            </div>

            {issuedPassports.length > 0 && (
              <div className="pt-3 border-t border-[#102E2A]/10 dark:border-white/10 space-y-2">
                <p className="text-xs font-bold">Recently Issued Passports ({issuedPassports.length})</p>
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {issuedPassports.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-[#F5F1E8]/60 dark:bg-[#030712] flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{item.username}</p>
                        <p className="font-mono-tabular text-[11px] text-[#10B981]">{item.passportId}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void copyTextWithNotice(item.id, item.passportId)}
                          className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
                          aria-label={`Copy ${item.passportId}`}
                        >
                          {copiedKey === item.id ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void downloadAutoPassportCardPng({
                              username: item.username,
                              passportId: item.passportId,
                              mode: item.mode,
                              difficulty: item.difficulty,
                              qrDataUrl: item.qrDataUrl,
                            })
                          }
                          className="p-1.5 rounded-lg text-[#FFB800] hover:bg-[#FFB800]/10"
                          aria-label={`Download card for ${item.username}`}
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </form>

          {/* Explorer Passports & Digital Badges Directory */}
          <div className="lg:col-span-7 min-w-0 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold">
                  Active Explorer Passports & Badges ({directoryExplorers.length})
                </h2>
                <p className="text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65">
                  Auto-synced Passport IDs and level-wise digital badge eligibility
                </p>
              </div>
              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
                <input
                  type="text"
                  value={passportSearch}
                  onChange={(e) => setPassportSearch(e.target.value)}
                  placeholder="Filter by explorer or ID..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
                />
              </div>
            </div>

            {directoryExplorers.length === 0 ? (
              <p className="text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65 py-6 text-center">
                No explorers registered yet.
              </p>
            ) : (
              <div className="divide-y divide-[#102E2A]/10 dark:divide-white/10 text-xs">
                {directoryExplorers.map((entry) => {
                  const mockStamps = Array.from({ length: entry.stampsCount }, (_, idx) => ({
                    locationId: `stamp-${idx}`,
                    locationName: `Checkpoint ${idx + 1}`,
                    stampCode: `DQ-${idx + 1}`,
                    unlockedAt: new Date().toISOString(),
                    xpAwarded: 200,
                    method: 'scanner+gps' as const,
                    elevationMeters: 2100,
                  }));
                  const badges = evaluateLevelBadges(
                    {
                      uid: entry.uid,
                      username: entry.username,
                      email: '',
                      avatarUrl: '',
                      passportId: entry.passportId,
                      xp: entry.xp,
                      level: entry.level,
                      streakDays: 1,
                      adventureMode: entry.mode,
                      difficulty: 'Hard',
                      language: 'en',
                      isAdmin: false,
                    },
                    mockStamps,
                    locations.length
                  );
                  const earned = badges.filter((b) => b.earned);
                  const highest = earned.length > 0 ? earned[earned.length - 1] : null;

                  return (
                    <div key={entry.uid} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="font-semibold text-sm flex items-center gap-1.5">
                          <span>{entry.username}</span>
                          {highest && <BadgeCheck className="w-4 h-4 text-[#10B981]" />}
                        </p>
                        <p className="font-mono-tabular text-[#030712]/70 dark:text-[#F5F1E8]/70">
                          {entry.passportId} · Level {entry.level} · {entry.xp} Credits · {entry.stampsCount}/{locations.length} Verified
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {highest ? (
                          <button
                            type="button"
                            onClick={() => downloadBadgePng(highest)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFB800] text-[#030712] font-bold whitespace-nowrap shrink-0"
                          >
                            <Award className="w-3.5 h-3.5" />
                            <span>Badge {highest.completedLevel}/6</span>
                          </button>
                        ) : (
                          <span className="font-mono-tabular text-[11px] text-[#030712]/55 dark:text-[#F5F1E8]/55">
                            Badge 1 in progress
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: AI Riddle Authoring Studio */}
      {tab === 'riddles' && (
        <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 sm:p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold">AI Riddle Authoring Studio</h2>
            <p className="text-xs text-[#030712]/70 dark:text-[#F5F1E8]/70">
              Generate atmospheric multilingual Gemini riddles for any checkpoint and publish them directly to the mystery trail.
            </p>
          </div>
          <div className="grid sm:grid-cols-4 gap-3">
            <select
              value={previewLocId}
              onChange={(e) => setPreviewLocId(e.target.value)}
              aria-label="Select checkpoint for AI riddle"
              className="px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
            >
              {locations.map((l) => (
                <option key={l.id} value={l.id} className="bg-[#0B1416] text-[#F5F1E8]">
                  {l.name}
                </option>
              ))}
            </select>
            <select
              value={previewDiff}
              onChange={(e) => setPreviewDiff(e.target.value as DifficultyLevel)}
              aria-label="Select riddle difficulty"
              className="px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
            >
              <option value="Easy" className="bg-[#0B1416] text-[#F5F1E8]">Easy</option>
              <option value="Hard" className="bg-[#0B1416] text-[#F5F1E8]">Hard</option>
              <option value="Extreme" className="bg-[#0B1416] text-[#F5F1E8]">Extreme</option>
            </select>
            <select
              value={previewLang}
              onChange={(e) => setPreviewLang(e.target.value as LanguageCode)}
              aria-label="Select riddle language"
              className="px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
            >
              <option value="en" className="bg-[#0B1416] text-[#F5F1E8]">English</option>
              <option value="bn" className="bg-[#0B1416] text-[#F5F1E8]">Bengali</option>
              <option value="hi" className="bg-[#0B1416] text-[#F5F1E8]">Hindi</option>
              <option value="ne" className="bg-[#0B1416] text-[#F5F1E8]">Nepali</option>
            </select>
            <button
              type="button"
              onClick={() => void handlePreviewAiRiddle()}
              disabled={generatingPreview}
              className="px-4 py-2 rounded-lg bg-[#FFB800] text-[#030712] font-bold text-xs whitespace-nowrap shrink-0"
            >
              {generatingPreview ? 'Generating...' : 'Generate Gemini Riddle'}
            </button>
          </div>
          {previewError && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-500 flex items-center justify-between gap-2">
              <span>{previewError}</span>
              <button
                type="button"
                onClick={() => void handlePreviewAiRiddle()}
                disabled={generatingPreview}
                className="px-2.5 py-1 rounded-md bg-red-500 text-white font-semibold text-[11px] whitespace-nowrap shrink-0"
              >
                Retry
              </button>
            </div>
          )}
          {previewRiddle && (
            <div className="space-y-3">
              <blockquote className="p-4 rounded-xl bg-[#102E2A]/10 dark:bg-[#102E2A]/50 font-adventure text-base">
                “{previewRiddle}”
              </blockquote>
              {previewHints.length > 0 && (
                <ul className="text-xs text-[#030712]/75 dark:text-[#F5F1E8]/75 space-y-1">
                  {previewHints.map((h, i) => (
                    <li key={i}>
                      <span className="font-mono-tabular text-[#FFB800]">Hint {i + 1}:</span> {h}
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleApplyPreviewRiddleToLocation}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#10B981] text-[#030712] text-xs font-bold whitespace-nowrap shrink-0"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Save Riddle to Checkpoint ({previewDiff})</span>
                </button>
                {riddleSavedNotice && (
                  <span className="text-xs text-[#10B981] font-medium">{riddleSavedNotice}</span>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: Events & Rankings */}
      {tab === 'events' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="min-w-0 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 sm:p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">Live Trail Events</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!eventTitle.trim()) return;
                addFestivalEvent({
                  id: `evt-${Date.now()}`,
                  title: eventTitle.trim(),
                  venue: eventVenue.trim() || 'Darjeeling Mall Ridge',
                  timeWindow: eventTimeWindow.trim() || '10:00 AM – 04:00 PM IST',
                  active: true,
                  bonusXp: Math.max(25, Number(eventBonusXp) || 100),
                });
                setEventTitle('');
                setEventVenue('');
              }}
              className="space-y-2.5"
            >
              <div className="grid sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder="New trail event title"
                  className="px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
                />
                <input
                  type="text"
                  value={eventVenue}
                  onChange={(e) => setEventVenue(e.target.value)}
                  placeholder="Venue (e.g. Chowrasta)"
                  className="px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={eventTimeWindow}
                  onChange={(e) => setEventTimeWindow(e.target.value)}
                  placeholder="Time window"
                  className="flex-1 px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
                />
                <input
                  type="number"
                  value={eventBonusXp}
                  onChange={(e) => setEventBonusXp(e.target.value)}
                  placeholder="Bonus XP"
                  className="sm:w-28 px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent font-mono-tabular"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#10B981] text-[#030712] text-xs font-bold shrink-0 whitespace-nowrap"
                >
                  Add Event
                </button>
              </div>
            </form>

            <div className="space-y-2.5 text-xs">
              {events.map((evt) => (
                <div
                  key={evt.id}
                  className="p-3.5 rounded-xl border border-[#102E2A]/10 dark:border-white/10 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-sm truncate">{evt.title}</p>
                    <p className="text-[#030712]/65 dark:text-[#F5F1E8]/65">
                      {evt.venue} · {evt.timeWindow} · +{evt.bonusXp} Credits
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleEventActive(evt.id)}
                      className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap ${
                        evt.active
                          ? 'bg-[#10B981]/20 text-[#10B981]'
                          : 'bg-black/10 dark:bg-white/10 opacity-70'
                      }`}
                    >
                      {evt.active ? 'Active' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteFestivalEvent(evt.id)}
                      aria-label={`Delete event ${evt.title}`}
                      className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="min-w-0 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold">Top Active Explorers ({leaderboard.length})</h2>
              <button
                type="button"
                onClick={() => exportLeaderboardCsv(leaderboard)}
                disabled={leaderboard.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#102E2A]/20 dark:border-white/15 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#10B981]" />
                <span>Export CSV</span>
              </button>
            </div>
            {leaderboard.length === 0 ? (
              <p className="text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65 py-4">
                No explorers ranked yet. Real player unlocks appear here automatically.
              </p>
            ) : (
              <div className="space-y-2 text-xs">
                {leaderboard.slice(0, 10).map((row, idx) => (
                  <div
                    key={row.uid}
                    className="p-3 rounded-xl bg-[#F5F1E8]/60 dark:bg-[#030712] flex items-center justify-between gap-3"
                  >
                    <span className="truncate">
                      #{idx + 1} <strong>{row.username}</strong> · {row.stampsCount}/{locations.length} verified · Lv.{row.level}
                    </span>
                    <span className="font-mono-tabular text-[#FFB800] font-semibold shrink-0">{row.xp} Credits</span>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-4 border-t border-[#102E2A]/10 dark:border-white/10 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-red-500">Reset All Explorer Accounts &amp; Progress</p>
                  <p className="text-[11px] text-[#030712]/65 dark:text-[#F5F1E8]/65">
                    Clears all rankings, teams, progress, and Firestore user profiles while preserving destinations &amp; events.
                  </p>
                </div>
                {!confirmResetUsersPending ? (
                  <button
                    type="button"
                    onClick={() => setConfirmResetUsersPending(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/15 text-red-500 border border-red-500/30 text-xs font-semibold hover:bg-red-500/25 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset All Users</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={resettingUsers}
                      onClick={() => void handleResetAllUsers()}
                      className="px-3 py-1.5 rounded-lg bg-red-500 text-white text-xs font-bold hover:bg-red-600 disabled:opacity-60 whitespace-nowrap"
                    >
                      {resettingUsers ? 'Resetting...' : 'Confirm Full Reset'}
                    </button>
                    <button
                      type="button"
                      disabled={resettingUsers}
                      onClick={() => setConfirmResetUsersPending(false)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#102E2A]/20 dark:border-white/15 text-xs font-semibold whitespace-nowrap"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
              {resetUsersNotice && (
                <p className="text-xs text-[#10B981] bg-[#10B981]/10 border border-[#10B981]/25 rounded-lg px-3 py-2">
                  {resetUsersNotice}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: Anti-Cheat & Suspicious Submission Monitor */}
      {tab === 'security' && (
        <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-base sm:text-lg font-bold">GPS Velocity & Submission Integrity Monitor</h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#102E2A]/10 dark:bg-white/5 text-xs">
                {(['all', 'flagged', 'cleared'] as const).map((statusKey) => (
                  <button
                    key={statusKey}
                    type="button"
                    onClick={() => setSecurityFilter(statusKey)}
                    className={`px-2.5 py-1 rounded-md font-semibold capitalize whitespace-nowrap ${
                      securityFilter === statusKey
                        ? 'bg-[#8B5CF6] text-white'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    {statusKey}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void refreshSuspiciousLogs()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#102E2A]/20 dark:border-white/15 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh Logs</span>
              </button>
            </div>
          </div>

          {filteredSecurityLogs.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#10B981]/10 border border-[#10B981]/25 text-xs text-[#10B981] font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {suspiciousLogs.length === 0
                  ? 'No suspicious activity detected — all active GPS & riddle checks look clean.'
                  : 'No logs match the selected filter.'}
              </span>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              {filteredSecurityLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-4 rounded-xl border border-[#102E2A]/15 dark:border-white/10 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <p className="font-semibold text-sm">
                      {log.username} · {log.locationName}
                    </p>
                    <p className="text-[#030712]/75 dark:text-[#F5F1E8]/75">{log.reason}</p>
                    <p className="font-mono-tabular text-[#FFB800]">
                      Speed: {log.speedKmh} km/h · {new Date(log.timestamp).toLocaleString()}
                    </p>
                  </div>
                  {log.status === 'flagged' ? (
                    <button
                      type="button"
                      onClick={() => resolveSuspiciousLog(log.id)}
                      className="px-3.5 py-2 rounded-lg bg-[#10B981] text-[#030712] font-semibold whitespace-nowrap shrink-0"
                    >
                      Mark Reviewed
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[#10B981] font-semibold whitespace-nowrap shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      Cleared
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
