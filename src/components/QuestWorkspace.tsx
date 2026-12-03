import React from 'react';
import { Camera, CheckCircle2, Lock, Mountain } from 'lucide-react';
import { DARJEELING_LOCATIONS } from '../data/darjeelingLocations';
import { useQuestStore } from '../store/questStore';
import { LocationArtwork } from './LocationArtwork';
import { RiddleEnginePanel } from './RiddleEnginePanel';
import { TreasureMap } from './TreasureMap';

interface QuestWorkspaceProps {
  quotaExceeded: boolean;
  onOpenScanner: (mode?: 'photo' | 'qr') => void;
}

export const QuestWorkspace: React.FC<QuestWorkspaceProps> = ({
  quotaExceeded,
  onOpenScanner,
}) => {
  const {
    player,
    locations,
    selectedLocationId,
    selectLocation,
    stamps,
    solvedRiddleIds,
    setPostAuthView,
    setAuthModalOpen,
  } = useQuestStore();
  const safeLocations = locations.length > 0 ? locations : DARJEELING_LOCATIONS;
  const unlockedIds = new Set(stamps.map((s) => s.locationId));
  const selectedLocation =
    safeLocations.find((l) => l.id === selectedLocationId) || safeLocations[0];
  const isSelectedUnlocked = unlockedIds.has(selectedLocation.id);
  const isRiddleSolved = solvedRiddleIds.includes(selectedLocation.id);

  if (!player) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#102E2A] text-[#FFB800] flex items-center justify-center">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="font-display text-3xl font-bold">Sign In to Start Real-World Hunt</h1>
        <p className="text-sm text-[#030712]/75 dark:text-[#F5F1E8]/75 max-w-md mx-auto">
          Darjeeling Quest AI uses real GPS coordinates, live landmark photo verification, and verified explorer accounts. Sign in with Google or Email & Password to unlock the expedition map.
        </p>
        <button
          type="button"
          onClick={() => {
            setPostAuthView('quest');
            setAuthModalOpen(true);
          }}
          className="px-6 py-2.5 rounded-xl bg-[#FFB800] text-[#030712] font-bold text-sm hover:bg-[#e5a600] transition-colors"
        >
          Sign In with Email or Google
        </button>
      </section>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-24 space-y-6">
      {/* Horizontal Checkpoint Selector Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2" role="region" aria-label="Darjeeling Checkpoints">
        {safeLocations.map((loc) => {
          const isSelected = loc.id === selectedLocation.id;
          const isUnlocked = unlockedIds.has(loc.id);
          return (
            <button
              key={loc.id}
              type="button"
              onClick={() => selectLocation(loc.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isSelected
                  ? 'bg-[#FFB800] text-[#030712] border-[#FFB800]'
                  : isUnlocked
                    ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/35'
                    : 'bg-white dark:bg-[#0B1416] border-[#102E2A]/15 dark:border-white/10 hover:border-[#FFB800]/50'
              }`}
            >
              {isUnlocked ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5 opacity-60" />}
              <span>
                {isUnlocked ? `#${loc.order} ${loc.name}` : `#${loc.order} Mystery Site`}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Split Workspace: Map Left + Riddle & Scanner Right */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          <TreasureMap quotaExceeded={quotaExceeded} />

          {/* Selected Destination Cultural Overview Card */}
          <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-white dark:bg-[#0B1416] overflow-hidden grid sm:grid-cols-12">
            <div className="sm:col-span-5 h-44 sm:h-auto">
              <LocationArtwork location={selectedLocation} revealed={isSelectedUnlocked} />
            </div>
            <div className="sm:col-span-7 p-5 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-mono-tabular text-[#FFB800]">
                <span className="inline-flex items-center gap-1">
                  <Mountain className="w-3.5 h-3.5" />
                  {selectedLocation.elevationMeters} m ASL
                </span>
                <span>+{selectedLocation.baseXp} Base XP</span>
              </div>
              <h2 className="font-display text-xl font-bold">
                {isSelectedUnlocked ? selectedLocation.name : `Mystery Checkpoint #${selectedLocation.order}`}
              </h2>
              <p className="text-xs text-[#030712]/75 dark:text-[#F5F1E8]/75 leading-relaxed">
                {isSelectedUnlocked
                  ? selectedLocation.historySummary
                  : isRiddleSolved
                    ? 'Riddle decoded! Visit this Darjeeling landmark and submit a live or uploaded photo using Verify Location to reveal its story and earn XP credit.'
                    : 'This destination is hidden as a mystery. Solve the AI riddle, visit the real-world place, and submit a photo to unlock its story and earn XP credit.'}
              </p>
              <p className="text-xs text-[#10B981] font-medium">
                {isSelectedUnlocked
                  ? selectedLocation.culturalHighlight
                  : `Photo verification required to claim +${selectedLocation.baseXp} Base XP`}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <RiddleEnginePanel
            onOpenPhotoScanner={() => onOpenScanner('photo')}
            onOpenQrScanner={() => onOpenScanner('qr')}
          />

          {/* AI Landmark Scanner Launcher Card */}
          <div className="rounded-2xl border border-[#102E2A]/15 dark:border-white/10 bg-[#102E2A] text-[#F5F1E8] p-5 space-y-3">
            <div className="space-y-1">
              <p className="text-sm font-bold flex items-center gap-2">
                <Camera className="w-4 h-4 text-[#FFB800]" />
                Verify Location · Photo Credit
              </p>
              <p className="text-xs text-[#F5F1E8]/80">
                {isSelectedUnlocked
                  ? `Checkpoint verified! You can re-test the Gemini Landmark Scanner at ${selectedLocation.name}.`
                  : `Visit Mystery Checkpoint #${selectedLocation.order} and submit a photo of the location to earn your XP credit and passport stamp.`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenScanner('photo')}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#FFB800] text-[#030712] font-bold text-xs hover:bg-[#e5a600] whitespace-nowrap"
            >
              Verify Location
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
