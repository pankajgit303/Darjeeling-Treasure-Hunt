import {
  AdventureMode,
  DestinationLocation,
  DifficultyLevel,
  LeaderboardEntry,
} from '../types/quest';

function randomTokenSuffix(length = 4): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function slugifyLocationName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
}

export function generateAutoStampCode(
  name: string,
  elevationMeters: number | string = 2100,
  suffix = randomTokenSuffix(3)
): string {
  const cleanWord = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, '')
    .split(/\s+/)
    .filter(Boolean)[0] || 'DARJ';
  const prefix = cleanWord.slice(0, 6);
  const elev = Math.max(100, Math.round(Number(elevationMeters) || 2100));
  return `${prefix}-${elev}-${suffix}`;
}

export function generateAutoQrToken(
  name: string,
  suffix = randomTokenSuffix(4)
): string {
  const slug = slugifyLocationName(name).toUpperCase().replace(/-/g, '').slice(0, 6) || 'SITE';
  return `CLD26-${slug}-${suffix}`;
}

export function buildCheckpointQrPayload(locationId: string, qrSecretToken: string): string {
  return JSON.stringify({ locationId, qrToken: qrSecretToken });
}

export async function downloadPrintableQrPosterPng(
  loc: DestinationLocation,
  qrDataUrl: string,
  hideNameAsMystery = true
): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 960;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#030712';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#102E2A';
  ctx.fillRect(28, 28, canvas.width - 56, canvas.height - 56);

  ctx.strokeStyle = '#FFB800';
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, canvas.width - 84, canvas.height - 84);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFB800';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('CLOUDSPIRE – DARJEELING · CHECKPOINT BADGE', canvas.width / 2, 108);

  ctx.fillStyle = '#F5F1E8';
  ctx.font = 'bold 36px Georgia, serif';
  ctx.fillText(
    hideNameAsMystery ? `Mystery Checkpoint #${loc.order}` : loc.name,
    canvas.width / 2,
    172
  );

  ctx.fillStyle = '#10B981';
  ctx.font = '600 18px sans-serif';
  ctx.fillText(
    `${loc.elevationMeters} m ASL · +${loc.baseXp} Credits · ${loc.difficulty}`,
    canvas.width / 2,
    214
  );

  // White card behind QR
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(180, 260, 360, 360);

  await new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 200, 280, 320, 320);
      resolve();
    };
    img.onerror = () => resolve();
    img.src = qrDataUrl;
  });

  ctx.fillStyle = '#FFB800';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(`TOKEN: ${loc.qrSecretToken}`, canvas.width / 2, 686);

  ctx.fillStyle = '#F5F1E8';
  ctx.font = '18px monospace';
  ctx.fillText(`PASSPORT STAMP: ${loc.stampCode}`, canvas.width / 2, 728);

  ctx.fillStyle = '#D1D5DB';
  ctx.font = '18px sans-serif';
  ctx.fillText('Scan with CLOUDSPIRE – DARJEELING to verify arrival', canvas.width / 2, 804);
  ctx.fillText('and unlock your Explorer Passport stamp.', canvas.width / 2, 834);

  const link = document.createElement('a');
  link.download = `Checkpoint-Poster-${loc.id}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export async function downloadAutoPassportCardPng(opts: {
  username: string;
  passportId: string;
  mode: AdventureMode;
  difficulty: DifficultyLevel;
  qrDataUrl: string;
}): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 560;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#030712';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#102E2A';
  ctx.fillRect(24, 24, canvas.width - 48, canvas.height - 48);

  ctx.strokeStyle = '#FFB800';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFB800';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('CLOUDSPIRE – DARJEELING · EXPEDITION PASSPORT', 76, 98);

  ctx.fillStyle = '#F5F1E8';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(opts.username, 76, 178);

  ctx.fillStyle = '#10B981';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(`PASSPORT ID: ${opts.passportId}`, 76, 232);

  ctx.fillStyle = '#E5E7EB';
  ctx.font = '20px sans-serif';
  ctx.fillText(`Mode: ${opts.mode}`, 76, 304);
  ctx.fillText(`Difficulty: ${opts.difficulty}`, 76, 342);
  ctx.fillText(`Issued: ${new Date().toLocaleDateString()}`, 76, 380);

  ctx.fillStyle = '#9CA3AF';
  ctx.font = '16px sans-serif';
  ctx.fillText('Present this pass at Darjeeling heritage checkpoints & pavilions.', 76, 466);

  // QR pass on right
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(650, 130, 236, 236);
  await new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 666, 146, 204, 204);
      resolve();
    };
    img.onerror = () => resolve();
    img.src = opts.qrDataUrl;
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFB800';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(opts.passportId, 768, 398);

  const link = document.createElement('a');
  link.download = `Explorer-Passport-${opts.passportId}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function exportLocationsJson(locations: DestinationLocation[]): void {
  const blob = new Blob([JSON.stringify(locations, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `cloudspire-darjeeling-locations-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportLeaderboardCsv(leaderboard: LeaderboardEntry[]): void {
  const header = ['Rank', 'Username', 'UID', 'Level', 'Credits', 'Verified Mysteries', 'Mode', 'Team'];
  const rows = leaderboard.map((entry, idx) => [
    String(idx + 1),
    `"${entry.username.replace(/"/g, '""')}"`,
    entry.uid,
    String(entry.level),
    String(entry.xp),
    String(entry.stampsCount),
    `"${entry.mode}"`,
    `"${(entry.teamName || '').replace(/"/g, '""')}"`,
  ]);
  const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `cloudspire-darjeeling-rankings-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
