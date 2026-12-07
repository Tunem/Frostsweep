import React, { useState } from 'react';
import {
  ArrowLeft,
  Flame,
  Gauge,
  Lock,
  Magnet,
  Play,
  RotateCcw,
  ShieldCheck,
  Star,
  Thermometer,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  getUpgradeCost,
  SaveData,
  STAGE_CATALOG,
  UPGRADE_SPECS,
  UpgradeKey,
} from '../game/types';

interface StageSelectModalProps {
  save: SaveData;
  onSelectStage: (round: number) => void;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onResetSave: () => void;
  onBack: () => void;
}

const ICONS: Record<UpgradeKey, React.ReactNode> = {
  blade: <Wrench className="w-4 h-4 text-[#ffcf5c]" />,
  engine: <Gauge className="w-4 h-4 text-[#fb923c]" />,
  boost: <Zap className="w-4 h-4 text-[#38bdf8]" />,
  grip: <ShieldCheck className="w-4 h-4 text-[#34d399]" />,
  thermal: <Thermometer className="w-4 h-4 text-[#fb7185]" />,
  magnet: <Magnet className="w-4 h-4 text-[#c084fc]" />,
};

export const StageSelectModal: React.FC<StageSelectModalProps> = ({
  save,
  onSelectStage,
  onBuyUpgrade,
  onResetSave,
  onBack,
}) => {
  const [tab, setTab] = useState<'stages' | 'garage'>('stages');
  const [confirmReset, setConfirmReset] = useState(false);

  const normalStages = STAGE_CATALOG.filter((s) => !s.isHard);
  const hardStages = STAGE_CATALOG.filter((s) => s.isHard);

  const renderStageCard = (st: (typeof STAGE_CATALOG)[number]) => {
    const unlocked = st.round <= save.highestUnlockedStage;
    const rec = save.stageRecords[st.round];

    return (
      <div
        key={st.round}
        className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
          unlocked
            ? st.isHard
              ? 'bg-[#21253a] border-[#fb7185]/28 hover:border-[#fb7185]/60'
              : 'bg-[#1b273a] border-white/14 hover:border-[#7dd3fc]/45'
            : 'bg-[#111926] border-white/6 opacity-70'
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="flex items-center gap-1.5">
              <span
                className={`text-[11px] font-bold uppercase tracking-wider ${
                  st.isHard ? 'text-[#fda4af]' : 'text-[#7dd3fc]'
                }`}
              >
                Block {st.round} · {st.layoutTag}
              </span>
              {st.isHard && (
                <span className="px-1.5 py-0.5 rounded bg-[#be123c] text-[9px] font-extrabold uppercase tracking-wider text-white">
                  Hard
                </span>
              )}
            </div>
            {/* Star rating */}
            <div className="flex items-center gap-0.5">
              {[1, 2, 3].map((sIdx) => (
                <Star
                  key={sIdx}
                  className={`w-3.5 h-3.5 ${
                    rec && rec.stars >= sIdx
                      ? 'fill-[#f6b932] text-[#f6b932]'
                      : 'text-[#33445e]'
                  }`}
                />
              ))}
            </div>
          </div>

          <h3 className="font-display text-lg font-bold text-white mb-0.5">
            {st.districtName}
          </h3>
          <div className="text-[11px] font-semibold text-[#ffd670]/90 mb-2">
            {st.atmosphereTag} · Quota {st.targetPct}% ({st.timeLimit}s)
          </div>
          <p className="text-xs text-[#b8cbe2] leading-relaxed">{st.description}</p>
        </div>

        <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
          {rec ? (
            <div className="text-[11px] font-mono-num text-[#9ec4ea]">
              Best: <span className="text-white font-bold">{rec.bestPct}%</span> ·{' '}
              {rec.bestScore.toLocaleString()}
            </div>
          ) : (
            <div className="text-[11px] text-[#7a92b0]">
              {unlocked ? 'Ready to plow' : `Clear Block ${st.round - 1}`}
            </div>
          )}

          {unlocked ? (
            <button
              type="button"
              onClick={() => onSelectStage(st.round)}
              className={`px-3.5 py-1.5 rounded-lg font-display font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer ${
                st.isHard
                  ? 'bg-[#e95d28] hover:bg-[#f26b36] text-white'
                  : 'bg-[#22c55e] hover:bg-[#2dd46b] text-[#09150e]'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Deploy
            </button>
          ) : (
            <span className="px-2.5 py-1.5 rounded-lg bg-[#0e1520] text-[#6d829e] text-xs font-bold flex items-center gap-1">
              <Lock className="w-3 h-3" />
              Locked
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="absolute inset-0 bg-[#0d1522]/78 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-[#162030] border border-white/16 shadow-2xl p-5 sm:p-7 text-[#f1f6fc]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/12">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl bg-[#1f2d42] hover:bg-[#2a3c57] border border-white/12 text-[#dce9f9] transition-colors cursor-pointer"
              aria-label="Back to Title"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-[#9ec4ea]">
                Town Dispatch · 16 Districts
              </div>
              <h2 className="font-display text-2xl font-bold text-white">Districts &amp; Plow Garage</h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Tab Switcher */}
            <div className="flex rounded-xl bg-[#0e1622] p-1 border border-white/10">
              <button
                type="button"
                onClick={() => setTab('stages')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  tab === 'stages' ? 'bg-[#e95d28] text-white' : 'text-[#9ec4ea] hover:text-white'
                }`}
              >
                Districts (16)
              </button>
              <button
                type="button"
                onClick={() => setTab('garage')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  tab === 'garage' ? 'bg-[#e95d28] text-white' : 'text-[#9ec4ea] hover:text-white'
                }`}
              >
                Garage Upgrades
              </button>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-[#0e1622] border border-[#f6b932]/35 px-3.5 py-2">
              <Star className="w-4 h-4 fill-[#f6b932] text-[#f6b932]" />
              <span className="font-mono-num text-base font-bold text-[#ffd670]">{save.coins}</span>
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto py-4 pr-1 flex-1">
          {tab === 'stages' ? (
            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[#9ec4ea]">
                    Normal Shift · Blocks 1–8
                  </h3>
                  <span className="text-[11px] text-[#7a92b0]">
                    Meet quota by 0:00 or sweep 100% early
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {normalStages.map(renderStageCard)}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[#fda4af]">
                    Hard Blizzard Shift · Blocks 9–16
                  </h3>
                  <span className="text-[11px] text-[#7a92b0]">
                    Heavier snowpack, sheet ice &amp; bonus coin payouts
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {hardStages.map(renderStageCard)}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {UPGRADE_SPECS.map((spec) => {
                const level = save.upgrades[spec.key];
                const isMax = level >= spec.maxLevel;
                const cost = getUpgradeCost(spec, level);
                const canAfford = !isMax && save.coins >= cost;

                return (
                  <div
                    key={spec.key}
                    className="rounded-xl bg-[#1d2a3d] border border-white/12 p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-1.5">
                          {ICONS[spec.key]}
                          <span className="font-display font-bold text-sm text-white">{spec.name}</span>
                        </div>
                        <span className="font-mono-num text-[11px] font-bold text-[#9ec4ea]">
                          {spec.statLabel(level)}
                        </span>
                      </div>
                      <p className="text-xs text-[#b8cbe2] leading-snug">{spec.tagline}</p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1">
                        {Array.from({ length: spec.maxLevel }).map((_, idx) => (
                          <div
                            key={idx}
                            className={`h-2 w-3.5 rounded-sm ${
                              idx < level ? 'bg-[#f6b932]' : 'bg-[#0f1724] border border-white/10'
                            }`}
                          />
                        ))}
                      </div>

                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyUpgrade(spec.key)}
                        className={`px-3 py-1.5 rounded-lg font-mono-num text-xs font-bold flex items-center gap-1 transition-colors ${
                          isMax
                            ? 'bg-[#0f1724] text-[#34d399] border border-[#34d399]/30 cursor-default'
                            : canAfford
                            ? 'bg-[#e95d28] hover:bg-[#f26b36] text-white cursor-pointer'
                            : 'bg-[#131c2b] text-[#6d829e] border border-white/10 cursor-not-allowed'
                        }`}
                      >
                        {isMax ? (
                          'MAXED'
                        ) : (
                          <>
                            <Star className="w-3 h-3 fill-current" />
                            <span>{cost}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-white/12 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#9ec4ea]">
            <Flame className="w-4 h-4 text-[#fb923c]" />
            <span>Progress, coins, and plow upgrades save automatically.</span>
          </div>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="text-xs font-semibold text-[#8da8c7] hover:text-[#fb7185] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Save
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetSave();
                  setConfirmReset(false);
                }}
                className="px-3 py-1 rounded-lg bg-[#be123c] hover:bg-[#e11d48] text-white text-xs font-bold cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-1 rounded-lg bg-[#1f2d42] text-[#dce9f9] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
