import React, { useEffect, useState } from 'react';
import { HelpCircle, Lock, Mountain } from 'lucide-react';
import { useQuestStore } from '../store/questStore';
import { DestinationLocation } from '../types/quest';
import { LiveCameraVerifyModal } from './JudgeFeatureModals';

interface LocationArtworkProps {
  location: DestinationLocation;
  revealed?: boolean;
  className?: string;
}

const VARIANT_PALETTES: Record<
  DestinationLocation['artworkVariant'],
  { bg: string; accent: string; ridge: string }
> = {
  station: { bg: 'from-[#102E2A] via-[#0B1E1B] to-[#030712]', accent: '#FFB800', ridge: '#1F4E46' },
  batasia: { bg: 'from-[#0F332B] via-[#102E2A] to-[#030712]', accent: '#10B981', ridge: '#18443C' },
  monastery: { bg: 'from-[#3B1219] via-[#1C0F13] to-[#030712]', accent: '#FFB800', ridge: '#5C1B24' },
  tiger_hill: { bg: 'from-[#2A1B3D] via-[#102E2A] to-[#030712]', accent: '#FFB800', ridge: '#3D2757' },
  chowrasta: { bg: 'from-[#102E2A] via-[#163C35] to-[#030712]', accent: '#F5F1E8', ridge: '#21544B' },
  tea_estate: { bg: 'from-[#0A3622] via-[#102E2A] to-[#030712]', accent: '#10B981', ridge: '#175438' },
  museum: { bg: 'from-[#1E293B] via-[#102E2A] to-[#030712]', accent: '#FFB800', ridge: '#334155' },
  pagoda: { bg: 'from-[#1D2D44] via-[#102E2A] to-[#030712]', accent: '#FFB800', ridge: '#2A4365' },
  rock_garden: { bg: 'from-[#13382C] via-[#0E2421] to-[#030712]', accent: '#10B981', ridge: '#1E5242' },
};

export const LocationArtwork: React.FC<LocationArtworkProps> = ({
  location,
  revealed = true,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const verifiedPhotoUrl = useQuestStore((s) => s.verifiedPhotos[location.id]);
  const palette = VARIANT_PALETTES[location.artworkVariant] || VARIANT_PALETTES.station;

  useEffect(() => {
    setImgFailed(false);
  }, [location.id, verifiedPhotoUrl]);

  if (!revealed) {
    return (
      <>
        <div
          className={`relative w-full h-full overflow-hidden bg-gradient-to-br from-[#102E2A] via-[#0B1416] to-[#030712] flex flex-col justify-between p-4 cursor-pointer ${className}`}
          role="button"
          tabIndex={0}
          onClick={() => setCameraModalOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setCameraModalOpen(true);
            }
          }}
          aria-label={`Mystery Checkpoint #${location.order} — Submit location photo to reveal`}
        >
        <svg
          viewBox="0 0 400 260"
          className="absolute inset-0 w-full h-full opacity-55"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <path
            d="M0 210 L85 125 L155 170 L245 88 L330 152 L400 112 L400 260 L0 260 Z"
            fill="#163C35"
            fillOpacity="0.65"
          />
          <path
            d="M0 232 L115 162 L210 202 L305 142 L400 192 L400 260 L0 260 Z"
            fill="#030712"
            fillOpacity="0.85"
          />
        </svg>

        <div className="relative z-10 flex items-center justify-between text-[11px] font-mono-tabular text-[#FFB800]">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/45 border border-[#FFB800]/30">
            <Lock className="w-3 h-3" />
            MYSTERY #{location.order}
          </span>
        </div>

        <div className="relative z-10 flex flex-col items-center justify-center my-auto text-center gap-1.5">
          <div className="w-11 h-11 rounded-full bg-[#FFB800]/15 border border-[#FFB800]/50 flex items-center justify-center text-[#FFB800]">
            <HelpCircle className="w-5 h-5" />
          </div>
          <p className="text-[11px] font-medium text-[#F5F1E8]/75">
            Submit location photo to reveal
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs font-mono-tabular text-[#F5F1E8]/80">
          <Mountain className="w-4 h-4 text-[#FFB800]" />
          <span>{location.elevationMeters} m ASL</span>
        </div>
      </div>
      <LiveCameraVerifyModal
        open={cameraModalOpen}
        onClose={() => setCameraModalOpen(false)}
        location={location}
      />
      </>
    );
  }

  const resolvedImageSrc = verifiedPhotoUrl || location.imageUrl;

  if (resolvedImageSrc && !imgFailed) {
    return (
      <img
        src={resolvedImageSrc}
        alt={`${location.name} — ${location.subtitle} in Darjeeling`}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setImgFailed(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-gradient-to-br ${palette.bg} flex items-end justify-between p-4 ${className}`}
      role="img"
      aria-label={`${location.name} heritage illustration`}
    >
      <svg
        viewBox="0 0 400 260"
        className="absolute inset-0 w-full h-full opacity-90"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`grad-${location.id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={palette.accent} stopOpacity="0.22" />
            <stop offset="100%" stopColor="#030712" stopOpacity="0.85" />
          </linearGradient>
        </defs>
        <circle cx="315" cy="58" r="28" fill={palette.accent} fillOpacity="0.22" />
        <path
          d="M0 210 L85 115 L155 168 L245 78 L330 148 L400 105 L400 260 L0 260 Z"
          fill={palette.ridge}
          fillOpacity="0.7"
        />
        <path
          d="M0 230 L110 152 L205 198 L295 132 L400 185 L400 260 L0 260 Z"
          fill={`url(#grad-${location.id})`}
        />
        {location.artworkVariant === 'station' || location.artworkVariant === 'museum' ? (
          <g stroke={palette.accent} strokeWidth="2.5" fill="none" opacity="0.85">
            <path d="M20 226 Q200 205 380 226" />
            <rect x="135" y="162" width="120" height="44" rx="4" fill="#102E2A" />
            <rect x="155" y="142" width="22" height="20" fill={palette.accent} />
            <circle cx="160" cy="212" r="10" fill={palette.accent} />
            <circle cx="230" cy="212" r="10" fill={palette.accent} />
          </g>
        ) : location.artworkVariant === 'chowrasta' ? (
          <g stroke={palette.accent} strokeWidth="2" fill="none" opacity="0.8">
            <circle cx="200" cy="175" r="26" />
            <line x1="200" y1="125" x2="200" y2="225" />
            <line x1="150" y1="175" x2="250" y2="175" />
          </g>
        ) : (
          <g stroke={palette.accent} strokeWidth="2" fill="none" opacity="0.8">
            <path d="M80 205 Q160 175 230 198 T360 182" />
            <path d="M110 225 Q190 195 270 218 T380 205" />
          </g>
        )}
      </svg>
      <div className="relative z-10 flex items-center gap-2 text-xs font-mono-tabular text-[#F5F1E8]/85">
        <Mountain className="w-4 h-4 text-[#FFB800]" />
        <span>{location.elevationMeters} m ASL</span>
      </div>
    </div>
  );
};
