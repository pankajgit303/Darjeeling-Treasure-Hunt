import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Download,
  MapPin,
  Plus,
  QrCode,
  RefreshCw,
  Shield,
  Trash2,
  Users,
  Wand2,
} from 'lucide-react';
import { useQuestStore } from '../store/questStore';
import { DestinationLocation, DifficultyLevel, LanguageCode } from '../types/quest';

export const AdminDashboard: React.FC = () => {
  const {
    player,
    locations,
    events,
    suspiciousLogs,
    leaderboard,
    addOrUpdateLocation,
    deleteLocation,
    toggleEventActive,
    addFestivalEvent,
    resolveSuspiciousLog,
    refreshSuspiciousLogs,
    setAuthModalOpen,
    startDemoExplorer,
  } = useQuestStore();

  const [tab, setTab] = useState<'locations' | 'riddles' | 'qr' | 'events' | 'security'>('locations');
  const [qrImages, setQrImages] = useState<Record<string, string>>({});
  const [locForm, setLocForm] = useState({
    name: '',
    subtitle: '',
    lat: '27.0150',
    lng: '88.2500',
    elevationMeters: '2150',
    baseXp: '200',
  });
  const [eventTitle, setEventTitle] = useState('');
  const [eventVenue, setEventVenue] = useState('');

  // AI Riddle Preview State
  const [previewLocId, setPreviewLocId] = useState(locations[0]?.id || 'batasia-loop');
  const [previewDiff, setPreviewDiff] = useState<DifficultyLevel>('Explorer');
  const [previewLang, setPreviewLang] = useState<LanguageCode>('en');
  const [previewRiddle, setPreviewRiddle] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [generatingPreview, setGeneratingPreview] = useState(false);

  useEffect(() => {
    if (tab !== 'qr') return;
    let cancelled = false;
    const buildQrs = async () => {
      const next: Record<string, string> = {};
      for (const loc of locations) {
        try {
          next[loc.id] = await QRCode.toDataURL(
            JSON.stringify({ locationId: loc.id, qrToken: loc.qrSecretToken }),
            { width: 180, margin: 1 }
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
    if (tab === 'security') {
      void refreshSuspiciousLogs();
    }
  }, [tab, refreshSuspiciousLogs]);

  if (!player?.isAdmin) {
    return (
      <section className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/35 flex items-center justify-center">
          <Shield className="w-7 h-7 text-[#8B5CF6]" />
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold">Organizer Admin Dashboard</h1>
        <p className="text-sm text-[#030712]/75 dark:text-[#F5F1E8]/75 max-w-md mx-auto">
          Manage Darjeeling heritage checkpoints, author Gemini AI riddles, generate printable QR
          badges, oversee live events, and review GPS integrity alerts.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-5 py-2.5 rounded-xl bg-[#8B5CF6] text-white font-semibold text-sm hover:opacity-90 transition-opacity"
          >
            Organizer Sign In
          </button>
          <button
            type="button"
            onClick={() => startDemoExplorer('Expedition Challenge', 'Explorer', true)}
            className="px-5 py-2.5 rounded-xl border border-[#102E2A]/25 dark:border-white/20 text-sm font-semibold hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          >
            Open Organizer Console
          </button>
        </div>
      </section>
    );
  }

  const handleAddLocation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!locForm.name.trim()) return;
    const id = locForm.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const newLoc: DestinationLocation = {
      id: id || `site-${Date.now()}`,
      order: locations.length + 1,
      name: locForm.name.trim(),
      subtitle: locForm.subtitle.trim() || 'Custom Heritage Checkpoint',
      coords: {
        lat: Number(locForm.lat) || 27.015,
        lng: Number(locForm.lng) || 88.25,
      },
      elevationMeters: Number(locForm.elevationMeters) || 2100,
      checkpointRadiusMeters: 220,
      difficulty: 'Explorer',
      baseXp: Number(locForm.baseXp) || 200,
      artworkVariant: 'station',
      historySummary: `${locForm.name.trim()} added by Darjeeling Quest organizers.`,
      culturalHighlight: 'Custom community heritage waypoint.',
      defaultRiddles: {
        Beginner: `Seek the newly charted Darjeeling landmark known as ${locForm.name.trim()}.`,
        Explorer: `Follow mountain coordinates toward ${locForm.name.trim()} to stamp your passport.`,
        Legendary: `At ${locForm.elevationMeters}m above sea level, unlock ${locForm.name.trim()}.`,
      },
      defaultHints: [
        `Target name starts with ${locForm.name.trim().slice(0, 2)}.`,
        'Check coordinates on the interactive map.',
        locForm.subtitle.trim() || 'Darjeeling heritage destination.',
      ],
      stampCode: `DQ26-${id.toUpperCase().slice(0, 8)}`,
      qrSecretToken: `DQ26-${id.toUpperCase().slice(0, 10)}`,
    };
    addOrUpdateLocation(newLoc);
    setLocForm({ name: '', subtitle: '', lat: '27.0150', lng: '88.2500', elevationMeters: '2150', baseXp: '200' });
  };

  const handlePreviewAiRiddle = async () => {
    setGeneratingPreview(true);
    setPreviewError(null);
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
    } catch {
      setPreviewError('Network error requesting Gemini riddle generator.');
    } finally {
      setGeneratingPreview(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#8B5CF6]">
            Expedition Operations
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Admin Command Console
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'locations', label: 'Locations', icon: MapPin },
              { id: 'riddles', label: 'AI Riddles', icon: Wand2 },
              { id: 'qr', label: 'QR Checkpoints', icon: QrCode },
              { id: 'events', label: 'Events & Rewards', icon: Calendar },
              { id: 'security', label: 'Anti-Cheat Logs', icon: AlertTriangle },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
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
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65">Checkpoints</p>
            <p className="font-display text-2xl font-bold font-mono-tabular mt-0.5">{locations.length}</p>
          </div>
          <MapPin className="w-5 h-5 text-[#FFB800]" />
        </div>
        <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65">Active Events</p>
            <p className="font-display text-2xl font-bold font-mono-tabular text-[#10B981] mt-0.5">
              {events.filter((e) => e.active).length}
            </p>
          </div>
          <Calendar className="w-5 h-5 text-[#10B981]" />
        </div>
        <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65">Ranked Explorers</p>
            <p className="font-display text-2xl font-bold font-mono-tabular mt-0.5">{leaderboard.length}</p>
          </div>
          <Users className="w-5 h-5 text-[#8B5CF6]" />
        </div>
        <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65">Integrity Flags</p>
            <p className="font-display text-2xl font-bold font-mono-tabular text-red-500 mt-0.5">
              {suspiciousLogs.filter((l) => l.status === 'flagged').length}
            </p>
          </div>
          <AlertTriangle className="w-5 h-5 text-red-500" />
        </div>
      </div>

      {/* Locations CRUD */}
      {tab === 'locations' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddLocation}
            className="lg:col-span-4 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-5 space-y-3 h-fit"
          >
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#FFB800]" />
              Add Checkpoint Location
            </h2>
            <input
              type="text"
              value={locForm.name}
              onChange={(e) => setLocForm({ ...locForm, name: e.target.value })}
              placeholder="Location Name (e.g. Observatory Hill)"
              className="w-full px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
            />
            <input
              type="text"
              value={locForm.subtitle}
              onChange={(e) => setLocForm({ ...locForm, subtitle: e.target.value })}
              placeholder="Subtitle / Heritage Tag"
              className="w-full px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={locForm.lat}
                onChange={(e) => setLocForm({ ...locForm, lat: e.target.value })}
                placeholder="Latitude"
                className="px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent font-mono-tabular"
              />
              <input
                type="text"
                value={locForm.lng}
                onChange={(e) => setLocForm({ ...locForm, lng: e.target.value })}
                placeholder="Longitude"
                className="px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent font-mono-tabular"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={locForm.elevationMeters}
                onChange={(e) => setLocForm({ ...locForm, elevationMeters: e.target.value })}
                placeholder="Elevation (m)"
                className="px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent font-mono-tabular"
              />
              <input
                type="number"
                value={locForm.baseXp}
                onChange={(e) => setLocForm({ ...locForm, baseXp: e.target.value })}
                placeholder="Base XP"
                className="px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent font-mono-tabular"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#FFB800] text-[#030712] font-bold text-xs hover:bg-[#e5a600]"
            >
              Add Checkpoint
            </button>
          </form>

          <div className="lg:col-span-8 rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-5 space-y-3">
            <h2 className="font-display text-base font-bold">
              Configured Locations ({locations.length})
            </h2>
            <div className="divide-y divide-[#102E2A]/10 dark:divide-white/10 text-xs">
              {locations.map((loc) => (
                <div key={loc.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm">
                      #{loc.order} {loc.name}
                    </p>
                    <p className="font-mono-tabular text-[#030712]/65 dark:text-[#F5F1E8]/65">
                      {loc.coords.lat.toFixed(4)}, {loc.coords.lng.toFixed(4)} · {loc.elevationMeters} m · QR: {loc.qrSecretToken}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteLocation(loc.id)}
                    aria-label={`Delete ${loc.name}`}
                    className="p-2 rounded-lg text-red-500 hover:bg-red-500/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* AI Riddle Generator Preview */}
      {tab === 'riddles' && (
        <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-6 space-y-4">
          <h2 className="font-display text-lg font-bold">AI Riddle Authoring Studio</h2>
          <div className="grid sm:grid-cols-4 gap-3">
            <select
              value={previewLocId}
              onChange={(e) => setPreviewLocId(e.target.value)}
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
              className="px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
            >
              <option value="Beginner" className="bg-[#0B1416] text-[#F5F1E8]">Beginner</option>
              <option value="Explorer" className="bg-[#0B1416] text-[#F5F1E8]">Explorer</option>
              <option value="Legendary" className="bg-[#0B1416] text-[#F5F1E8]">Legendary</option>
            </select>
            <select
              value={previewLang}
              onChange={(e) => setPreviewLang(e.target.value as LanguageCode)}
              className="px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
            >
              <option value="en" className="bg-[#0B1416] text-[#F5F1E8]">English</option>
              <option value="bn" className="bg-[#0B1416] text-[#F5F1E8]">Bengali</option>
              <option value="hi" className="bg-[#0B1416] text-[#F5F1E8]">Hindi</option>
              <option value="ne" className="bg-[#0B1416] text-[#F5F1E8]">Nepali</option>
            </select>
            <button
              type="button"
              onClick={handlePreviewAiRiddle}
              disabled={generatingPreview}
              className="px-4 py-2 rounded-lg bg-[#FFB800] text-[#030712] font-bold text-xs"
            >
              {generatingPreview ? 'Generating...' : 'Generate Gemini Riddle'}
            </button>
          </div>
          {previewError && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-500 flex items-center justify-between gap-2">
              <span>{previewError}</span>
              <button
                type="button"
                onClick={handlePreviewAiRiddle}
                disabled={generatingPreview}
                className="px-2.5 py-1 rounded-md bg-red-500 text-white font-semibold text-[11px]"
              >
                Retry
              </button>
            </div>
          )}
          {previewRiddle && (
            <blockquote className="p-4 rounded-xl bg-[#102E2A]/10 dark:bg-[#102E2A]/50 font-adventure text-base">
              “{previewRiddle}”
            </blockquote>
          )}
        </div>
      )}

      {/* QR Code Generator */}
      {tab === 'qr' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {locations.map((loc) => (
            <div
              key={loc.id}
              className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-5 flex flex-col items-center text-center gap-3"
            >
              <p className="font-display font-bold text-sm">{loc.name}</p>
              {qrImages[loc.id] ? (
                <img
                  src={qrImages[loc.id]}
                  alt={`QR checkpoint badge for ${loc.name}`}
                  className="w-40 h-40 rounded-lg bg-white p-2"
                />
              ) : (
                <div className="w-40 h-40 rounded-lg bg-black/10 flex items-center justify-center text-xs">
                  Generating QR...
                </div>
              )}
              <p className="font-mono-tabular text-xs text-[#FFB800] font-semibold">
                Token: {loc.qrSecretToken}
              </p>
              {qrImages[loc.id] && (
                <a
                  href={qrImages[loc.id]}
                  download={`QR-${loc.id}.png`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#102E2A]/20 dark:border-white/15 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-[#10B981]" />
                  Download PNG
                </a>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Festival Events & Leaderboard Snapshot */}
      {tab === 'events' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">Live Trail Events</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!eventTitle.trim()) return;
                addFestivalEvent({
                  id: `evt-${Date.now()}`,
                  title: eventTitle.trim(),
                  venue: eventVenue.trim() || 'Darjeeling Mall Ridge',
                  timeWindow: '10:00 AM – 04:00 PM IST',
                  active: true,
                  bonusXp: 100,
                });
                setEventTitle('');
                setEventVenue('');
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                placeholder="New trail event title"
                className="flex-1 px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
              />
              <input
                type="text"
                value={eventVenue}
                onChange={(e) => setEventVenue(e.target.value)}
                placeholder="Venue (e.g. Chowrasta)"
                className="sm:w-44 px-3 py-2 rounded-lg text-xs border border-[#102E2A]/20 dark:border-white/15 bg-transparent"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#10B981] text-[#030712] text-xs font-bold shrink-0"
              >
                Add
              </button>
            </form>
            <div className="space-y-2.5 text-xs">
              {events.map((evt) => (
                <div
                  key={evt.id}
                  className="p-3.5 rounded-xl border border-[#102E2A]/10 dark:border-white/10 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-semibold text-sm">{evt.title}</p>
                    <p className="text-[#030712]/65 dark:text-[#F5F1E8]/65">
                      {evt.venue} · {evt.timeWindow} · +{evt.bonusXp} XP
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleEventActive(evt.id)}
                    className={`px-3 py-1.5 rounded-lg font-semibold ${
                      evt.active
                        ? 'bg-[#10B981]/20 text-[#10B981]'
                        : 'bg-black/10 dark:bg-white/10 opacity-70'
                    }`}
                  >
                    {evt.active ? 'Active' : 'Paused'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-6 space-y-3">
            <h2 className="font-display text-lg font-bold">Top Active Explorers ({leaderboard.length})</h2>
            {leaderboard.length === 0 ? (
              <p className="text-xs text-[#030712]/65 dark:text-[#F5F1E8]/65 py-4">
                No explorers ranked yet. Real player unlocks appear here automatically.
              </p>
            ) : (
              <div className="space-y-2 text-xs">
                {leaderboard.slice(0, 6).map((row, idx) => (
                  <div
                    key={row.uid}
                    className="p-3 rounded-xl bg-[#F5F1E8]/60 dark:bg-[#030712] flex items-center justify-between"
                  >
                    <span>
                      #{idx + 1} <strong>{row.username}</strong> ({row.stampsCount}/{locations.length} stamps)
                    </span>
                    <span className="font-mono-tabular text-[#FFB800] font-semibold">{row.xp} XP</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Anti-Cheat & Suspicious Submission Monitor */}
      {tab === 'security' && (
        <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold">GPS Velocity & Submission Integrity Monitor</h2>
            <button
              type="button"
              onClick={() => void refreshSuspiciousLogs()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#102E2A]/20 dark:border-white/15 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh Logs
            </button>
          </div>
          {suspiciousLogs.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#10B981]/10 border border-[#10B981]/25 text-xs text-[#10B981] font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>No suspicious activity detected — all active GPS & riddle checks look clean.</span>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              {suspiciousLogs.map((log) => (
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
                      className="px-3.5 py-2 rounded-lg bg-[#10B981] text-[#030712] font-semibold"
                    >
                      Mark Reviewed
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[#10B981] font-semibold">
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
