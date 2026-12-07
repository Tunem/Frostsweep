import React from 'react';
import { Flame, Pause, Snowflake, Star, Volume2, VolumeX, Zap } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = ({ hud, muted, onToggleMute, onPause }) => {
  const isUrgent = hud.timeRemaining <= 12;
  const pct = Math.min(100, Math.round(hud.clearedPct));
  const progressRatio = Math.min(1, hud.clearedPct / 100);

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-4 sm:p-5">
      {/* Top Perimeter Cluster */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: District & Snow Cleared Progress */}
        <div className="rounded-xl bg-[#162030]/88 border border-white/14 px-4 py-2.5 min-w-[238px] shadow-lg">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#9ec4ea]">
              Block {hud.round} · {hud.districtName.replace(' (Hard)', '')}
            </span>
            {hud.isHard && (
              <span className="px-1.5 py-0.5 rounded bg-[#be123c]/85 border border-[#fda4af]/40 text-[9px] font-extrabold uppercase tracking-wider text-white">
                Hard
              </span>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-[#e6f0fc]">
              <Snowflake className="w-3.5 h-3.5 text-[#7dd3fc]" />
              Cleared
            </span>
            <span className="font-mono-num text-sm font-bold text-white">
              {pct}% <span className="text-[#8da8c7] font-normal">/ Quota {hud.targetPct}%</span>
            </span>
          </div>
          <div className="relative h-2.5 w-full rounded-full bg-[#0d141f] overflow-hidden border border-white/10">
            <div
              className="h-full rounded-full transition-all duration-150"
              style={{
                width: `${Math.round(progressRatio * 100)}%`,
                backgroundColor: hud.quotaMet ? '#34d399' : '#38bdf8',
              }}
            />
            {/* Quota Threshold Marker */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-[#ffd670]"
              style={{ left: `${hud.targetPct}%` }}
            />
          </div>
          <div
            className={`mt-1.5 text-[10px] font-semibold tracking-wide ${
              hud.quotaMet ? 'text-[#34d399]' : 'text-[#9ec4ea]'
            }`}
          >
            {hud.quotaMet
              ? 'Quota met! Sweep 100% to clear early'
              : `Reach ${hud.targetPct}% by 0:00 · 100% clears early`}
          </div>
        </div>

        {/* Top-Center: Shift Clock */}
        <div
          className={`rounded-xl border px-5 py-2 shadow-lg flex flex-col items-center ${
            isUrgent
              ? 'bg-[#3b1c1f]/92 border-[#fb7185]/45 text-[#fecdd3]'
              : 'bg-[#162030]/88 border-white/14 text-white'
          }`}
        >
          <span className="text-[10px] font-bold uppercase tracking-widest opacity-75">Shift Clock</span>
          <span className="font-mono-num text-2xl font-bold leading-tight">
            {formatClock(hud.timeRemaining)}
          </span>
        </div>

        {/* Top-Right: Score, Coins & Quick Actions */}
        <div className="flex items-center gap-2">
          <div className="rounded-xl bg-[#162030]/88 border border-white/14 px-4 py-2 shadow-lg flex items-center gap-4">
            <div className="text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#9ec4ea]">Score</div>
              <div className="font-mono-num text-base font-bold text-white">
                {hud.score.toLocaleString()}
              </div>
            </div>
            <div className="w-px h-7 bg-white/12" />
            <div className="text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#f6b932]">Coins</div>
              <div className="font-mono-num text-base font-bold text-[#ffd670] flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-[#f6b932] text-[#f6b932]" />
                {hud.coins}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute' : 'Mute'}
            className="pointer-events-auto p-2.5 rounded-xl bg-[#162030]/88 border border-white/14 text-[#dce9f9] hover:bg-[#223249] transition-colors cursor-pointer shadow-lg"
          >
            {muted ? <VolumeX className="w-4 h-4 text-[#f6b932]" /> : <Volume2 className="w-4 h-4 text-[#7dd3fc]" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label="Pause"
            className="pointer-events-auto p-2.5 rounded-xl bg-[#162030]/88 border border-white/14 text-[#dce9f9] hover:bg-[#223249] transition-colors cursor-pointer shadow-lg"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom-Center: Compact Boost, Ice & Drift Combo Strip */}
      <div className="flex items-end justify-center gap-3">
        {/* Combo Indicator (appears cleanly when combo > 1 or drifting) */}
        {(hud.combo > 1 || hud.isDrifting) && (
          <div className="rounded-xl bg-[#162030]/90 border border-[#f6b932]/45 px-4 py-2 shadow-lg min-w-[155px]">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#ffd670]">
                <Flame className="w-3.5 h-3.5 text-[#fb923c]" />
                {hud.isDrifting ? 'Clean Drift' : 'Combo'}
              </span>
              <span className="font-mono-num text-lg font-extrabold text-[#ffcf5c]">
                x{hud.combo}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#0d141f] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#fb923c] transition-all duration-75"
                style={{ width: `${Math.round(hud.comboTimerRatio * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Ice Traction Warning */}
        {hud.isOnIce && (
          <div className="rounded-xl bg-[#0e2638]/92 border border-[#67c8ff]/60 px-3.5 py-2 shadow-lg flex items-center gap-2">
            <Snowflake className="w-4 h-4 text-[#7dd3fc]" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#bae6fd]">
              Ice Slide
            </span>
          </div>
        )}

        {/* Boost Gauge */}
        <div className="rounded-xl bg-[#162030]/88 border border-white/14 px-4 py-2 shadow-lg min-w-[185px]">
          <div className="flex items-center justify-between gap-3 mb-1">
            <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#9ec4ea]">
              <Zap className={`w-3.5 h-3.5 ${hud.isBoosting ? 'text-[#38bdf8]' : 'text-[#7dd3fc]'}`} />
              Salt Boost
            </span>
            <span className="font-mono-num text-xs font-bold text-[#dce9f9]">
              {hud.speedKmh} km/h
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#0d141f] overflow-hidden border border-white/10">
            <div
              className="h-full rounded-full transition-all duration-75"
              style={{
                width: `${Math.round(hud.boostRatio * 100)}%`,
                backgroundColor: hud.isBoosting ? '#38bdf8' : '#0ea5e9',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
