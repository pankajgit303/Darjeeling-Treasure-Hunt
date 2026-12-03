import { PassportStamp, PlayerProfile } from '../types/quest';

export type BadgeTierKey = 'bronze' | 'silver' | 'emerald' | 'indigo' | 'amethyst' | 'gold';

export interface LevelBadgeDefinition {
  id: string;
  completedLevel: number;
  requiredNextLevel: number;
  requiredStamps: number;
  requiredXp: number;
  isFinalBadge?: boolean;
  rankLabel: string;
  achievementTitle: string;
  achievementSummary: string;
  tier: BadgeTierKey;
  accentHex: string;
  secondaryHex: string;
  surfaceHex: string;
  motif: 'train' | 'compass' | 'botanist' | 'camera' | 'summit' | 'crown';
}

export interface EvaluatedLevelBadge extends LevelBadgeDefinition {
  earned: boolean;
  earnedAt: string | null;
  progressPercent: number;
  progressLabel: string;
  recipientName: string;
  passportId: string;
  currentXp: number;
  stampsCount: number;
  totalLocations: number;
}

export interface CompletionCertificateData {
  unlocked: boolean;
  recipientName: string;
  passportId: string;
  completedCount: number;
  totalLocations: number;
  totalCredits: number;
  completionDateIso: string | null;
  formattedDate: string;
}

export const LEVEL_BADGE_DEFINITIONS: LevelBadgeDefinition[] = [
  {
    id: 'badge-1-first-step',
    completedLevel: 1,
    requiredNextLevel: 2,
    requiredStamps: 1,
    requiredXp: 0,
    rankLabel: 'Badge I · 1 Mystery Verified',
    achievementTitle: 'First Step',
    achievementSummary: 'Completed and photo-verified your very first mystery destination across Cloudspire – Darjeeling.',
    tier: 'bronze',
    accentHex: '#E09F5A',
    secondaryHex: '#9A5B25',
    surfaceHex: '#132724',
    motif: 'train',
  },
  {
    id: 'badge-2-explorer',
    completedLevel: 2,
    requiredNextLevel: 3,
    requiredStamps: 3,
    requiredXp: 0,
    rankLabel: 'Badge II · 3 Mysteries Verified',
    achievementTitle: 'Explorer',
    achievementSummary: 'Solved mysteries and photo-verified 3 authentic Darjeeling heritage checkpoints within 100 metres.',
    tier: 'silver',
    accentHex: '#E2E8F0',
    secondaryHex: '#94A3B8',
    surfaceHex: '#0F2428',
    motif: 'compass',
  },
  {
    id: 'badge-3-adventure-seeker',
    completedLevel: 3,
    requiredNextLevel: 4,
    requiredStamps: 7,
    requiredXp: 0,
    rankLabel: 'Badge III · 7 Mysteries Verified',
    achievementTitle: 'Adventure Seeker',
    achievementSummary: 'Reached 7 verified mystery destinations spanning tea estates, ridge trails, and colonial viewpoints.',
    tier: 'emerald',
    accentHex: '#10B981',
    secondaryHex: '#FFB800',
    surfaceHex: '#0C2420',
    motif: 'botanist',
  },
  {
    id: 'badge-4-master-explorer',
    completedLevel: 4,
    requiredNextLevel: 5,
    requiredStamps: 11,
    requiredXp: 0,
    rankLabel: 'Badge IV · 11 Mysteries Verified',
    achievementTitle: 'Master Explorer',
    achievementSummary: 'Completed 11 photo-verified Darjeeling mysteries across sacred monasteries, museums, and ridge paths.',
    tier: 'indigo',
    accentHex: '#38BDF8',
    secondaryHex: '#FFB800',
    surfaceHex: '#0E1F2E',
    motif: 'camera',
  },
  {
    id: 'badge-5-legendary-explorer',
    completedLevel: 5,
    requiredNextLevel: 6,
    requiredStamps: 15,
    requiredXp: 0,
    rankLabel: 'Badge V · 15 Mysteries Verified',
    achievementTitle: 'Legendary Explorer',
    achievementSummary: 'Verified 15 high-altitude Darjeeling mysteries with unwavering persistence and precision.',
    tier: 'amethyst',
    accentHex: '#C084FC',
    secondaryHex: '#FFB800',
    surfaceHex: '#161A2E',
    motif: 'summit',
  },
  {
    id: 'badge-6-ultimate-champion',
    completedLevel: 6,
    requiredNextLevel: 7,
    requiredStamps: 20,
    requiredXp: 0,
    isFinalBadge: true,
    rankLabel: 'FINAL BADGE · 20/20 Mysteries Verified',
    achievementTitle: 'Ultimate Cloudspire Champion',
    achievementSummary: 'THE FINAL BADGE · Conquered and photo-verified all 20 mysteries of CLOUDSPIRE – DARJEELING.',
    tier: 'gold',
    accentHex: '#FFB800',
    secondaryHex: '#FDE68A',
    surfaceHex: '#102E2A',
    motif: 'crown',
  },
];

export function evaluateLevelBadges(
  player: PlayerProfile | null,
  stamps: PassportStamp[],
  totalLocations: number
): EvaluatedLevelBadge[] {
  const recipientName = player?.username?.trim() || 'Cloudspire Explorer';
  const passportId = player?.passportId || 'CLD26-EXP';
  const currentXp = player?.xp ?? 0;
  const stampsCount = stamps.length;
  const sortedStamps = [...stamps].sort(
    (a, b) => new Date(a.unlockedAt).getTime() - new Date(b.unlockedAt).getTime()
  );
  const resolvedTotal = totalLocations > 0 ? totalLocations : 20;

  return LEVEL_BADGE_DEFINITIONS.map((def) => {
    const effectiveRequiredStamps = def.isFinalBadge
      ? Math.max(def.requiredStamps, resolvedTotal)
      : def.requiredStamps;

    const earned = stampsCount >= effectiveRequiredStamps && effectiveRequiredStamps > 0;
    const milestoneStamp = sortedStamps[effectiveRequiredStamps - 1];
    const earnedAt = earned
      ? milestoneStamp?.unlockedAt || sortedStamps[sortedStamps.length - 1]?.unlockedAt || new Date().toISOString()
      : null;

    const stampProgress = effectiveRequiredStamps > 0 ? Math.min(1, stampsCount / effectiveRequiredStamps) : 0;
    const progressPercent = earned ? 100 : Math.min(99, Math.round(stampProgress * 100));

    const progressLabel = earned
      ? def.isFinalBadge
        ? 'FINAL BADGE Unlocked'
        : `Unlocked (${effectiveRequiredStamps}/${effectiveRequiredStamps} verified)`
      : `${stampsCount}/${effectiveRequiredStamps} verified mysteries`;

    return {
      ...def,
      requiredStamps: effectiveRequiredStamps,
      earned,
      earnedAt,
      progressPercent,
      progressLabel,
      recipientName,
      passportId,
      currentXp,
      stampsCount,
      totalLocations: resolvedTotal,
    };
  });
}

export function evaluateCompletionCertificate(
  player: PlayerProfile | null,
  stamps: PassportStamp[],
  totalLocations: number
): CompletionCertificateData {
  const requiredTotal = Math.max(20, totalLocations || 20);
  const sortedStamps = [...stamps].sort(
    (a, b) => new Date(a.unlockedAt).getTime() - new Date(b.unlockedAt).getTime()
  );
  const unlocked = stamps.length >= requiredTotal;
  const completionDateIso = unlocked
    ? sortedStamps[sortedStamps.length - 1]?.unlockedAt || new Date().toISOString()
    : null;
  const formattedDate = completionDateIso
    ? new Date(completionDateIso).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Pending 20/20 Completion';

  return {
    unlocked,
    recipientName: player?.username?.trim() || 'Cloudspire Explorer',
    passportId: player?.passportId || 'CLD26-EXP',
    completedCount: stamps.length,
    totalLocations: requiredTotal,
    totalCredits: player?.xp ?? 0,
    completionDateIso,
    formattedDate,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCrestMotif(
  ctx: CanvasRenderingContext2D,
  motif: LevelBadgeDefinition['motif'],
  cx: number,
  cy: number,
  accent: string,
  secondary: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (motif === 'train') {
    ctx.beginPath();
    ctx.moveTo(-58, 38);
    ctx.lineTo(58, 38);
    ctx.stroke();

    drawRoundedRect(ctx, -40, -24, 80, 52, 12);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fillStyle = secondary;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-18, -24);
    ctx.lineTo(-10, -48);
    ctx.lineTo(10, -48);
    ctx.lineTo(18, -24);
    ctx.stroke();
  } else if (motif === 'compass') {
    ctx.beginPath();
    ctx.arc(0, 0, 54, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -46);
    ctx.lineTo(13, 0);
    ctx.lineTo(0, 46);
    ctx.lineTo(-13, 0);
    ctx.closePath();
    ctx.fillStyle = accent;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-46, 0);
    ctx.lineTo(0, -13);
    ctx.lineTo(46, 0);
    ctx.lineTo(0, 13);
    ctx.closePath();
    ctx.fillStyle = secondary;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#030712';
    ctx.fill();
  } else if (motif === 'botanist') {
    ctx.beginPath();
    ctx.moveTo(0, 44);
    ctx.quadraticCurveTo(0, -6, 0, -42);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.quadraticCurveTo(-48, 8, -42, -34);
    ctx.quadraticCurveTo(-8, -32, 0, 16);
    ctx.fillStyle = accent;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.quadraticCurveTo(48, -4, 42, -44);
    ctx.quadraticCurveTo(8, -42, 0, 4);
    ctx.fillStyle = secondary;
    ctx.fill();
  } else if (motif === 'camera') {
    drawRoundedRect(ctx, -50, -26, 100, 64, 14);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-22, -26);
    ctx.lineTo(-12, -44);
    ctx.lineTo(12, -44);
    ctx.lineTo(22, -26);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 6, 20, 0, Math.PI * 2);
    ctx.strokeStyle = secondary;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 6, 8, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();
  } else if (motif === 'summit') {
    ctx.beginPath();
    ctx.arc(0, -16, 20, Math.PI, 0);
    ctx.fillStyle = secondary;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-62, 34);
    ctx.lineTo(-22, -18);
    ctx.lineTo(0, 10);
    ctx.lineTo(26, -28);
    ctx.lineTo(62, 34);
    ctx.closePath();
    ctx.strokeStyle = accent;
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-48, 28);
    ctx.lineTo(-54, -22);
    ctx.lineTo(-24, 4);
    ctx.lineTo(0, -36);
    ctx.lineTo(24, 4);
    ctx.lineTo(54, -22);
    ctx.lineTo(48, 28);
    ctx.closePath();
    ctx.fillStyle = accent;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-46, 40);
    ctx.lineTo(46, 40);
    ctx.strokeStyle = secondary;
    ctx.stroke();
  }

  ctx.restore();
}

function wrapCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currentY = y;
  for (let i = 0; i < words.length; i += 1) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
  }
  return currentY;
}

export function renderDigitalBadgeCanvas(badge: EvaluatedLevelBadge): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 1200;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const w = canvas.width;
  const h = canvas.height;

  const bgGrad = ctx.createRadialGradient(w / 2, 340, 60, w / 2, h / 2, 820);
  bgGrad.addColorStop(0, badge.surfaceHex);
  bgGrad.addColorStop(0.65, '#071316');
  bgGrad.addColorStop(1, '#030712');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.strokeStyle = badge.accentHex;
  ctx.globalAlpha = 0.08;
  ctx.lineWidth = 2;
  for (let r = 240; r <= 720; r += 90) {
    ctx.beginPath();
    ctx.arc(w / 2, 390, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = badge.accentHex;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 44, 44, w - 88, h - 88, 36);
  ctx.stroke();

  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 64, 64, w - 128, h - 128, 26);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.textAlign = 'center';
  ctx.fillStyle = badge.accentHex;
  ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('CLOUDSPIRE – DARJEELING  ·  OFFICIAL DIGITAL BADGE', w / 2, 132);

  const medalCx = w / 2;
  const medalCy = 375;

  ctx.save();
  ctx.translate(medalCx, medalCy);
  for (let i = 0; i < 36; i += 1) {
    ctx.rotate((Math.PI * 2) / 36);
    ctx.fillStyle = i % 2 === 0 ? badge.accentHex : badge.secondaryHex;
    ctx.globalAlpha = i % 2 === 0 ? 0.85 : 0.4;
    ctx.fillRect(-3, -172, 6, 14);
  }
  ctx.restore();
  ctx.globalAlpha = 1;

  const medalGrad = ctx.createRadialGradient(medalCx, medalCy - 40, 20, medalCx, medalCy, 152);
  medalGrad.addColorStop(0, '#183532');
  medalGrad.addColorStop(1, '#040B0E');
  ctx.beginPath();
  ctx.arc(medalCx, medalCy, 148, 0, Math.PI * 2);
  ctx.fillStyle = medalGrad;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = badge.accentHex;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(medalCx, medalCy, 130, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = badge.secondaryHex;
  ctx.stroke();

  drawCrestMotif(ctx, badge.motif, medalCx, medalCy - 8, badge.accentHex, badge.secondaryHex);

  drawRoundedRect(ctx, medalCx - 180, medalCy + 106, 360, 52, 14);
  ctx.fillStyle = badge.accentHex;
  ctx.fill();
  ctx.fillStyle = '#030712';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText(
    badge.isFinalBadge ? 'FINAL BADGE · 20/20' : `BADGE ${badge.completedLevel}/6 · ${badge.requiredStamps} MYSTERIES`,
    medalCx,
    medalCy + 140
  );

  ctx.fillStyle = '#F5F1E8';
  ctx.font = '700 50px Georgia, "Cinzel", serif';
  ctx.fillText(badge.achievementTitle, w / 2, 638);

  ctx.fillStyle = badge.accentHex;
  ctx.font = '600 23px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(badge.rankLabel, w / 2, 686);

  ctx.strokeStyle = badge.accentHex;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(220, 725);
  ctx.lineTo(w - 220, 725);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#9CA3AF';
  ctx.font = '500 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Awarded to Explorer', w / 2, 772);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 46px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(badge.recipientName, w / 2, 832);

  ctx.fillStyle = '#D1D5DB';
  ctx.font = '400 23px "Plus Jakarta Sans", system-ui, sans-serif';
  wrapCenteredText(ctx, badge.achievementSummary, w / 2, 892, 840, 34);

  drawRoundedRect(ctx, 110, 996, w - 220, 96, 18);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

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

  ctx.fillStyle = '#F5F1E8';
  ctx.font = '600 21px "JetBrains Mono", monospace';
  ctx.fillText(
    `Passport ${badge.passportId}  ·  ${badge.stampsCount}/${badge.totalLocations} Mysteries  ·  ${badge.currentXp} Credits`,
    w / 2,
    1038
  );

  ctx.fillStyle = badge.accentHex;
  ctx.font = '500 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`Verified Achievement · Issued ${issuedDate}`, w / 2, 1072);

  return canvas;
}

export async function renderBadgePngBlob(badge: EvaluatedLevelBadge): Promise<Blob | null> {
  const canvas = renderDigitalBadgeCanvas(badge);
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export function downloadBadgePng(badge: EvaluatedLevelBadge): void {
  const canvas = renderDigitalBadgeCanvas(badge);
  const safeUser = badge.recipientName.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32) || 'Explorer';
  const link = document.createElement('a');
  link.download = `Cloudspire-Darjeeling-Badge-${badge.completedLevel}-${safeUser}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export async function shareDigitalBadge(
  badge: EvaluatedLevelBadge
): Promise<{ ok: boolean; method: 'native-file' | 'native-text' | 'clipboard'; message: string }> {
  const shareTitle = `${badge.achievementTitle} — Badge ${badge.completedLevel}/6`;
  const shareText = `${badge.recipientName} earned "${badge.achievementTitle}" (${badge.rankLabel}) on CLOUDSPIRE – DARJEELING with ${badge.stampsCount}/${badge.totalLocations} verified mysteries and ${badge.currentXp} credits. Passport ID: ${badge.passportId}`;
  const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const blob = await renderBadgePngBlob(badge);
      if (blob) {
        const file = new File(
          [blob],
          `Cloudspire-Darjeeling-Badge-${badge.completedLevel}.png`,
          { type: 'image/png' }
        );
        if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: shareTitle,
            text: shareText,
            files: [file],
          });
          return {
            ok: true,
            method: 'native-file',
            message: 'Shared your digital badge image.',
          };
        }
      }
      await navigator.share({
        title: shareTitle,
        text: shareText,
        url: shareUrl,
      });
      return {
        ok: true,
        method: 'native-text',
        message: 'Shared your achievement details.',
      };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { ok: false, method: 'native-text', message: 'Share cancelled.' };
      }
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(`${shareTitle}\n${shareText}${shareUrl ? `\n${shareUrl}` : ''}`);
    return {
      ok: true,
      method: 'clipboard',
      message: 'Badge achievement summary copied to clipboard.',
    };
  }

  downloadBadgePng(badge);
  return {
    ok: true,
    method: 'clipboard',
    message: 'Badge PNG downloaded for sharing.',
  };
}

export function renderCompletionCertificateCanvas(
  cert: CompletionCertificateData
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 1120;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const w = canvas.width;
  const h = canvas.height;

  const bgGrad = ctx.createRadialGradient(w / 2, 280, 90, w / 2, h / 2, 1050);
  bgGrad.addColorStop(0, '#102E2A');
  bgGrad.addColorStop(0.55, '#071417');
  bgGrad.addColorStop(1, '#030712');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Topographic radial seals
  ctx.save();
  ctx.strokeStyle = '#FFB800';
  ctx.globalAlpha = 0.06;
  ctx.lineWidth = 2;
  for (let r = 180; r <= 780; r += 100) {
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Ornate border frames
  ctx.strokeStyle = '#FFB800';
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 48, 48, w - 96, h - 96, 32);
  ctx.stroke();

  ctx.strokeStyle = '#10B981';
  ctx.globalAlpha = 0.38;
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 72, 72, w - 144, h - 144, 22);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Header emblem
  drawCrestMotif(ctx, 'crown', w / 2, 175, '#FFB800', '#FDE68A');

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFB800';
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.fillText('CLOUDSPIRE – DARJEELING  ·  OFFICIAL EXPEDITION RECORD', w / 2, 262);

  ctx.fillStyle = '#F5F1E8';
  ctx.font = '700 62px Georgia, "Cinzel", serif';
  ctx.fillText('Certificate of Completion', w / 2, 344);

  ctx.fillStyle = '#10B981';
  ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('ULTIMATE CLOUDSPIRE CHAMPION · ALL 20 MYSTERIES VERIFIED', w / 2, 392);

  ctx.strokeStyle = '#FFB800';
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(280, 434);
  ctx.lineTo(w - 280, 434);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#9CA3AF';
  ctx.font = '500 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('This honours and certifies that', w / 2, 496);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 64px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(cert.recipientName, w / 2, 582);

  ctx.strokeStyle = '#FFB800';
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(420, 608);
  ctx.lineTo(w - 420, 608);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#D1D5DB';
  ctx.font = '400 26px "Plus Jakarta Sans", system-ui, sans-serif';
  wrapCenteredText(
    ctx,
    `has successfully solved every riddle, navigated to within 100 metres, and photographically verified all ${cert.completedCount} of ${cert.totalLocations} Himalayan heritage mysteries across Darjeeling.`,
    w / 2,
    672,
    1120,
    40
  );

  // Verification strip
  drawRoundedRect(ctx, 160, 825, w - 320, 150, 22);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 184, 0, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#F5F1E8';
  ctx.font = '600 24px "JetBrains Mono", monospace';
  ctx.fillText(
    `Completion Date: ${cert.formattedDate}   ·   Passport: ${cert.passportId}`,
    w / 2,
    886
  );

  ctx.fillStyle = '#10B981';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText(
    `${cert.completedCount}/${cert.totalLocations} Mysteries Photo-Verified   ·   ${cert.totalCredits} Total Credits   ·   6/6 Badges Unlocked`,
    w / 2,
    936
  );

  ctx.fillStyle = '#9CA3AF';
  ctx.font = '500 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('CLOUDSPIRE – DARJEELING · Digital Heritage Archive', w / 2, 1028);

  return canvas;
}

export async function renderCertificatePngBlob(
  cert: CompletionCertificateData
): Promise<Blob | null> {
  const canvas = renderCompletionCertificateCanvas(cert);
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export function downloadCompletionCertificatePng(cert: CompletionCertificateData): void {
  const canvas = renderCompletionCertificateCanvas(cert);
  const safeUser = cert.recipientName.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32) || 'Champion';
  const link = document.createElement('a');
  link.download = `Cloudspire-Darjeeling-Certificate-${safeUser}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export async function shareCompletionCertificate(
  cert: CompletionCertificateData
): Promise<{ ok: boolean; method: 'native-file' | 'native-text' | 'clipboard'; message: string }> {
  const shareTitle = `CLOUDSPIRE – DARJEELING Completion Certificate — ${cert.recipientName}`;
  const shareText = `${cert.recipientName} earned the Ultimate Cloudspire Champion FINAL BADGE on CLOUDSPIRE – DARJEELING after verifying all ${cert.completedCount}/${cert.totalLocations} mysteries (${cert.totalCredits} credits) on ${cert.formattedDate}. Passport ID: ${cert.passportId}`;
  const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const blob = await renderCertificatePngBlob(cert);
      if (blob) {
        const file = new File(
          [blob],
          `Cloudspire-Darjeeling-Certificate-${cert.passportId}.png`,
          { type: 'image/png' }
        );
        if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: shareTitle,
            text: shareText,
            files: [file],
          });
          return {
            ok: true,
            method: 'native-file',
            message: 'Shared your personalised completion certificate.',
          };
        }
      }
      await navigator.share({
        title: shareTitle,
        text: shareText,
        url: shareUrl,
      });
      return {
        ok: true,
        method: 'native-text',
        message: 'Shared your completion achievement.',
      };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { ok: false, method: 'native-text', message: 'Share cancelled.' };
      }
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(`${shareTitle}\n${shareText}${shareUrl ? `\n${shareUrl}` : ''}`);
    return {
      ok: true,
      method: 'clipboard',
      message: 'Completion certificate summary copied to clipboard.',
    };
  }

  downloadCompletionCertificatePng(cert);
  return {
    ok: true,
    method: 'clipboard',
    message: 'Completion certificate PNG downloaded for sharing.',
  };
}
