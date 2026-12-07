import React from 'react';
import { Map, Volume2, VolumeX } from 'lucide-react';
import { MAX_STAGES, SaveData, STAGE_CATALOG } from '../game/types';

interface TitleScreenProps {
  save: SaveData;
  onContinue: () => void;
  onOpenStageSelect: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  save,
  onContinue,
  onOpenStageSelect,
  muted,
  onToggleMute,
}) => {
  const hasProgress =
    save.highestUnlockedStage > 1 ||
    save.coins > 0 ||
    save.upgrades.blade > 1 ||
    save.upgrades.engine > 1 ||
    save.upgrades.boost > 1 ||
    save.upgrades.grip > 1 ||
    save.upgrades.thermal > 1 ||
    save.upgrades.magnet > 1;

  const targetStage = Math.min(MAX_STAGES, Math.max(1, save.highestUnlockedStage));
  const stageMeta = STAGE_CATALOG[targetStage - 1];

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-7 sm:p-11">
      {/* Top-right sound toggle */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="pointer-events-auto flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#182334]/88 border border-white/15 text-[#e9f1fc] hover:bg-[#223249] transition-colors text-sm font-semibold cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4 text-[#f6b932]" /> : <Volume2 className="w-4 h-4 text-[#7dd3fc]" />}
          <span>{muted ? 'Muted' : 'Sound On'}</span>
        </button>
      </div>

      {/* Left-aligned title lockup over calm negative space */}
      <div className="max-w-md my-auto pointer-events-auto">
        <div className="inline-block rounded-2xl bg-[#162030]/88 border border-white/15 p-6 sm:p-8 shadow-2xl">
          {/* Bespoke Inline SVG Title Lockup */}
          <svg
            viewBox="0 0 380 104"
            className="w-full max-w-[330px] h-auto mb-3"
            role="img"
            aria-label="Frostsweep"
          >
            <defs>
              <linearGradient id="bladeGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffcf5c" />
                <stop offset="100%" stopColor="#e95d28" />
              </linearGradient>
              <linearGradient id="iceText" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#b8d9ff" />
              </linearGradient>
            </defs>
            <path
              d="M8 58 L26 24 L54 24 L40 58 Z"
              fill="url(#bladeGrad)"
              stroke="#162030"
              strokeWidth="2.5"
            />
            <path d="M12 63 L42 63 L48 53 L18 53 Z" fill="#dbeafe" opacity="0.9" />
            <rect x="46" y="34" width="12" height="16" rx="2.5" fill="#e95d28" />
            <rect x="49" y="29" width="6" height="5" rx="1.5" fill="#ffcf5c" />

            <text
              x="72"
              y="56"
              fill="url(#iceText)"
              fontFamily="Fredoka, Plus Jakarta Sans, sans-serif"
              fontWeight="700"
              fontSize="44"
              letterSpacing="1.5"
            >
              FROSTSWEEP
            </text>
            <text
              x="74"
              y="82"
              fill="#9ec4ea"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="700"
              fontSize="13"
              letterSpacing="3.4"
            >
              ISOMETRIC SNOW PATROL
            </text>
          </svg>

          <p className="text-[#cde0f5] text-sm leading-relaxed mb-5">
            Clear snowed-in town blocks before dusk, chain clean-drift combos around icy corners, and kit out your plow between shifts.
          </p>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onContinue}
              className="w-full py-3.5 px-6 rounded-xl bg-[#e95d28] hover:bg-[#f26b36] active:translate-y-0.5 text-white font-display font-bold text-lg tracking-wide shadow-lg border border-[#ff9b6a]/40 transition-all cursor-pointer"
            >
              {hasProgress ? `Continue · Block ${targetStage} (${stageMeta.districtName})` : 'Start Shift'}
            </button>

            <button
              type="button"
              onClick={onOpenStageSelect}
              className="w-full py-2.5 px-5 rounded-xl bg-[#1e2c40] hover:bg-[#273952] text-[#dce9f9] font-semibold text-sm flex items-center justify-center gap-2 border border-white/14 transition-colors cursor-pointer"
            >
              <Map className="w-4 h-4 text-[#7dd3fc]" />
              <span>District Select &amp; Garage</span>
            </button>
          </div>

          <div className="mt-4 pt-3.5 border-t border-white/10 text-xs font-medium text-[#9eb6d3] tracking-wide text-center">
            WASD / Arrows Drive · Space Boost · Esc Pause
          </div>
        </div>
      </div>

      <div />
    </div>
  );
};
