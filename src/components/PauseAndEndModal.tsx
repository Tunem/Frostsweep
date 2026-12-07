import React from 'react';
import { Home, Map, Play, RotateCcw, Trophy } from 'lucide-react';
import { RoundSummary } from '../game/types';

interface PauseModalProps {
  round: number;
  districtName: string;
  onResume: () => void;
  onRestartRound: () => void;
  onOpenStageSelect: () => void;
  onQuitToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  round,
  districtName,
  onResume,
  onRestartRound,
  onOpenStageSelect,
  onQuitToTitle,
}) => {
  return (
    <div className="absolute inset-0 bg-[#0d1522]/65 flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-[#162030] border border-white/16 p-6 shadow-2xl text-center">
        <div className="text-xs font-bold uppercase tracking-widest text-[#9ec4ea] mb-1">
          Block {round} · {districtName}
        </div>
        <h2 className="font-display text-2xl font-bold text-white mb-5">Shift Paused</h2>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 rounded-xl bg-[#e95d28] hover:bg-[#f26b36] text-white font-display font-bold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Resume Shift
          </button>

          <button
            type="button"
            onClick={onRestartRound}
            className="w-full py-2.5 rounded-xl bg-[#1f2d42] hover:bg-[#283952] text-[#e6f0fc] font-semibold text-sm flex items-center justify-center gap-2 border border-white/12 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Retry Block
          </button>

          <button
            type="button"
            onClick={onOpenStageSelect}
            className="w-full py-2.5 rounded-xl bg-[#1f2d42] hover:bg-[#283952] text-[#e6f0fc] font-semibold text-sm flex items-center justify-center gap-2 border border-white/12 transition-colors cursor-pointer"
          >
            <Map className="w-4 h-4 text-[#7dd3fc]" />
            District Select &amp; Garage
          </button>

          <button
            type="button"
            onClick={onQuitToTitle}
            className="w-full py-2.5 rounded-xl bg-[#121a28] hover:bg-[#192436] text-[#9ec4ea] font-semibold text-sm flex items-center justify-center gap-2 border border-white/10 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  summary: RoundSummary;
  totalScore: number;
  onRetryBlock: () => void;
  onOpenStageSelect: () => void;
  onQuitToTitle: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  summary,
  totalScore,
  onRetryBlock,
  onOpenStageSelect,
  onQuitToTitle,
}) => {
  return (
    <div className="absolute inset-0 bg-[#0d1522]/72 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#162030] border border-white/16 p-6 sm:p-7 shadow-2xl text-center">
        <div className="w-12 h-12 rounded-xl bg-[#253349] border border-white/15 flex items-center justify-center mx-auto mb-3">
          <Trophy className="w-6 h-6 text-[#ffd670]" />
        </div>

        <div className="text-xs font-bold uppercase tracking-widest text-[#fb7185] mb-1">
          Time Up on Block {summary.round}
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mb-2">
          Snowstorm Settled In
        </h2>
        <p className="text-sm text-[#b8cbe2] mb-5">
          You cleared <span className="font-bold text-white">{summary.clearedPct}%</span> of {summary.districtName} before time ran out (quota was {summary.targetPct}%). You kept <span className="font-bold text-[#ffd670]">+{summary.coinsEarned}</span> coins!
        </p>

        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="rounded-xl bg-[#101825] border border-white/10 p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#8da8c7]">Shift Score</div>
            <div className="font-mono-num text-xl font-bold text-white">{totalScore.toLocaleString()}</div>
          </div>
          <div className="rounded-xl bg-[#101825] border border-white/10 p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#8da8c7]">Peak Combo</div>
            <div className="font-mono-num text-xl font-bold text-[#ffcf5c]">x{summary.maxCombo}</div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onRetryBlock}
            className="w-full py-3.5 rounded-xl bg-[#e95d28] hover:bg-[#f26b36] text-white font-display font-bold text-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Retry Block {summary.round}
          </button>
          <button
            type="button"
            onClick={onOpenStageSelect}
            className="w-full py-2.5 rounded-xl bg-[#1f2d42] hover:bg-[#283952] text-[#e6f0fc] font-semibold text-sm flex items-center justify-center gap-2 border border-white/12 transition-colors cursor-pointer"
          >
            <Map className="w-4 h-4 text-[#7dd3fc]" />
            District Select &amp; Garage
          </button>
          <button
            type="button"
            onClick={onQuitToTitle}
            className="w-full py-2.5 rounded-xl bg-[#121a28] hover:bg-[#192436] text-[#9ec4ea] font-semibold text-sm flex items-center justify-center gap-2 border border-white/10 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};
