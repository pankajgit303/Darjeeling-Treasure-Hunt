import { PassportStamp, PlayerProfile } from '../types/quest';
import { xpThresholdForLevel } from './questLogic';

export type BadgeTierKey = 'bronze' | 'silver' | 'emerald' | 'amethyst' | 'gold';

export interface LevelBadgeDefinition {
  id: string;
  completedLevel: number;
  requiredNextLevel: number;
  requiredStamps: number;
  requiredXp: number;
  rankLabel: string;
  achievementTitle: string;
  achievementSummary: string;
  tier: BadgeTierKey;
  accentHex: string;
  secondaryHex: string;
  surfaceHex: string;
  motif: 'train' | 'compass' | 'botanist' | 'summit' | 'crown';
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

export const LEVEL_BADGE_DEFINITIONS: LevelBadgeDefinition[] = [
  {
    id: 'level-1-badge',
    completedLevel: 1,
    requiredNextLevel: 2,
    requiredStamps: 1,
    requiredXp: xpThresholdForLevel(2), // 100 XP
    rankLabel: 'Tier I · Trailhead Initiate',
    achievementTitle: 'First Steam Whistle',
    achievementSummary: 'Completed Level 1 by decoding your first Himalayan clue and claiming a Darjeeling heritage checkpoint.',
    tier: 'bronze',
    accentHex: '#E09F5A',
    secondaryHex: '#9A5B25',
    surfaceHex: '#132724',
    motif: 'train',
  },
  {
    id: 'level-2-badge',
    completedLevel: 2,
    requiredNextLevel: 3,
    requiredStamps: 3,
    requiredXp: xpThresholdForLevel(3), // 400 XP
    rankLabel: 'Tier II · Ridge Pathfinder',
    achievementTitle: 'Mist Navigator',
    achievementSummary: 'Completed Level 2 across Darjeeling mountain ridges with 3 verified heritage stamps or 400+ XP.',
    tier: 'silver',
    accentHex: '#E2E8F0',
    secondaryHex: '#94A3B8',
    surfaceHex: '#0F2428',
    motif: 'compass',
  },
  {
    id: 'level-3-badge',
    completedLevel: 3,
    requiredNextLevel: 4,
    requiredStamps: 5,
    requiredXp: xpThresholdForLevel(4), // 900 XP
    rankLabel: 'Tier III · Valley Scholar',
    achievementTitle: 'High-Altitude Botanist',
    achievementSummary: 'Completed Level 3 by mastering tea estate trails, monasteries, and 5+ verified Darjeeling checkpoints.',
    tier: 'emerald',
    accentHex: '#10B981',
    secondaryHex: '#FFB800',
    surfaceHex: '#0C2420',
    motif: 'botanist',
  },
  {
    id: 'level-4-badge',
    completedLevel: 4,
    requiredNextLevel: 5,
    requiredStamps: 7,
    requiredXp: xpThresholdForLevel(5), // 1600 XP
    rankLabel: 'Tier IV · Summit Sentinel',
    achievementTitle: 'Eye of Kanchenjunga',
    achievementSummary: 'Completed Level 4 with 7+ authenticated heritage stamps and high-altitude expedition mastery.',
    tier: 'amethyst',
    accentHex: '#C084FC',
    secondaryHex: '#FFB800',
    surfaceHex: '#161A2E',
    motif: 'summit',
  },
  {
    id: 'level-5-badge',
    completedLevel: 5,
    requiredNextLevel: 6,
    requiredStamps: 9,
    requiredXp: xpThresholdForLevel(6), // 2500 XP
    rankLabel: 'Tier V · Sovereign Explorer',
    achievementTitle: 'Himalayan Grandmaster',
    achievementSummary: 'Completed Level 5 and conquered the full Darjeeling heritage circuit with legendary explorer distinction.',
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
  const recipientName = player?.username?.trim() || 'Darjeeling Explorer';
  const passportId = player?.passportId || 'GHUM26-EXP';
  const currentLevel = player?.level ?? 1;
  const currentXp = player?.xp ?? 0;
  const stampsCount = stamps.length;
  const sortedStamps = [...stamps].sort(
    (a, b) => new Date(a.unlockedAt).getTime() - new Date(b.unlockedAt).getTime()
  );

  return LEVEL_BADGE_DEFINITIONS.map((def) => {
    const effectiveRequiredStamps =
      def.completedLevel === 5 && totalLocations > 0
        ? Math.min(def.requiredStamps, totalLocations)
        : def.requiredStamps;

    const earnedByLevel = currentLevel >= def.requiredNextLevel;
    const earnedByStamps = stampsCount >= effectiveRequiredStamps && effectiveRequiredStamps > 0;
    const earned = earnedByLevel || earnedByStamps;

    const milestoneStamp = sortedStamps[effectiveRequiredStamps - 1];
    const earnedAt = earned
      ? milestoneStamp?.unlockedAt || sortedStamps[sortedStamps.length - 1]?.unlockedAt || new Date().toISOString()
      : null;

    const xpProgress = def.requiredXp > 0 ? Math.min(1, currentXp / def.requiredXp) : 0;
    const stampProgress = effectiveRequiredStamps > 0 ? Math.min(1, stampsCount / effectiveRequiredStamps) : 0;
    const progressPercent = earned ? 100 : Math.min(99, Math.round(Math.max(xpProgress, stampProgress) * 100));

    const progressLabel = earned
      ? `Level ${def.completedLevel} Completed`
      : `${stampsCount}/${effectiveRequiredStamps} checkpoints · ${currentXp}/${def.requiredXp} XP`;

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
      totalLocations,
    };
  });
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
    // Stylized Himalayan steam engine front & track silhouette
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
    // 4-point compass rose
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
    // Twin tea leaves rising above mountain curve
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
  } else if (motif === 'summit') {
    // Kanchenjunga twin peaks with rising sun arc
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
    // Sovereign crown over twin peaks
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

  // Background gradient
  const bgGrad = ctx.createRadialGradient(w / 2, 340, 60, w / 2, h / 2, 820);
  bgGrad.addColorStop(0, badge.surfaceHex);
  bgGrad.addColorStop(0.65, '#071316');
  bgGrad.addColorStop(1, '#030712');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle topographic arcs in background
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

  // Outer card frame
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

  // Header brand line
  ctx.textAlign = 'center';
  ctx.fillStyle = badge.accentHex;
  ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('DARJEELING QUEST AI  ·  OFFICIAL DIGITAL BADGE', w / 2, 132);

  // Medallion rings
  const medalCx = w / 2;
  const medalCy = 375;

  // Outer notched seal ring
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

  // Medallion core disc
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

  // Motif inside medallion
  drawCrestMotif(ctx, badge.motif, medalCx, medalCy - 8, badge.accentHex, badge.secondaryHex);

  // Level completion ribbon across bottom of medallion
  drawRoundedRect(ctx, medalCx - 170, medalCy + 106, 340, 52, 14);
  ctx.fillStyle = badge.accentHex;
  ctx.fill();
  ctx.fillStyle = '#030712';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText(`LEVEL ${badge.completedLevel} COMPLETED`, medalCx, medalCy + 140);

  // Achievement title
  ctx.fillStyle = '#F5F1E8';
  ctx.font = '700 54px Georgia, "Cinzel", serif';
  ctx.fillText(badge.achievementTitle, w / 2, 638);

  // Tier rank subtitle
  ctx.fillStyle = badge.accentHex;
  ctx.font = '600 23px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(badge.rankLabel, w / 2, 686);

  // Hairline divider
  ctx.strokeStyle = badge.accentHex;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(220, 725);
  ctx.lineTo(w - 220, 725);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Awarded to label + Recipient Name
  ctx.fillStyle = '#9CA3AF';
  ctx.font = '500 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Awarded to Explorer', w / 2, 772);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 46px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(badge.recipientName, w / 2, 832);

  // Achievement summary
  ctx.fillStyle = '#D1D5DB';
  ctx.font = '400 23px "Plus Jakarta Sans", system-ui, sans-serif';
  wrapCenteredText(ctx, badge.achievementSummary, w / 2, 892, 840, 34);

  // Footer verification metadata bar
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
    `Passport ${badge.passportId}  ·  ${badge.stampsCount}/${badge.totalLocations} Stamps  ·  ${badge.currentXp} XP`,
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
  link.download = `Darjeeling-Quest-Level-${badge.completedLevel}-${safeUser}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export async function shareDigitalBadge(
  badge: EvaluatedLevelBadge
): Promise<{ ok: boolean; method: 'native-file' | 'native-text' | 'clipboard'; message: string }> {
  const shareTitle = `${badge.achievementTitle} — Level ${badge.completedLevel} Completed`;
  const shareText = `${badge.recipientName} earned the "${badge.achievementTitle}" digital badge (Level ${badge.completedLevel} Completed) on Darjeeling Quest AI with ${badge.stampsCount}/${badge.totalLocations} heritage stamps and ${badge.currentXp} XP. Passport ID: ${badge.passportId}`;
  const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const blob = await renderBadgePngBlob(badge);
      if (blob) {
        const file = new File(
          [blob],
          `Darjeeling-Quest-Level-${badge.completedLevel}-Badge.png`,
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
      // User cancelled share sheet or native share failed; fall through to clipboard if not AbortError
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
