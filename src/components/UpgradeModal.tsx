import React from 'react';
import { ArrowRight, Flame, Gauge, Magnet, Map, ShieldCheck, Star, Thermometer, Wrench, Zap } from 'lucide-react';
import { getUpgradeCost, MAX_STAGES, RoundSummary, UPGRADE_SPECS, UpgradeKey, UpgradeLevels } from '../game/types';

interface UpgradeModalProps {
  summary: RoundSummary;
  coins: number;
  upgrades: UpgradeLevels;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onNextRound: () => void;
  onOpenStageSelect: () => void;
}

const ICONS: Record<UpgradeKey, React.ReactNode> = {
  blade: <Wrench className="w-4 h-4 text-[#ffcf5c]" />,
  engine: <Gauge className="w-4 h-4 text-[#fb923c]" />,
  boost: <Zap className="w-4 h-4 text-[#38bdf8]" />,
  grip: <ShieldCheck className="w-4 h-4 text-[#34d399]" />,
  thermal: <Thermometer className="w-4 h-4 text-[#fb7185]" />,
  magnet: <Magnet className="w-4 h-4 text-[#c084fc]" />,
};

export const UpgradeModal: React.FC<UpgradeModalProps> = ({
  summary,
  coins,
  upgrades,
  onBuyUpgrade,
  onNextRound,
  onOpenStageSelect,
}) => {
  return (
    <div className="absolute inset-0 bg-[#0d1522]/68 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#162030] border border-white/16 shadow-2xl p-5 sm:p-7 text-[#f1f6fc]">
        {/* Header Summary */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/12">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold uppercase tracking-widest text-[#34d399]">
                Block {summary.round} {summary.clearedEarly ? '· 100% Early Clear' : '· Quota Complete'} · {summary.districtName}
              </span>
              <div className="flex items-center gap-0.5">
                {[1, 2, 3].map((sIdx) => (
                  <Star
                    key={sIdx}
                    className={`w-3.5 h-3.5 ${
                      summary.stars >= sIdx ? 'fill-[#f6b932] text-[#f6b932]' : 'text-[#33445e]'
                    }`}
                  />
                ))}
              </div>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              {summary.round >= MAX_STAGES ? 'All 16 Districts Cleared!' : 'Town Garage Pit-Stop'}
            </h2>
          </div>

          <div className="flex items-center gap-2.5 rounded-xl bg-[#0e1622] border border-[#f6b932]/35 px-4 py-2.5">
            <Star className="w-5 h-5 fill-[#f6b932] text-[#f6b932]" />
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#9ec4ea]">Available Coins</div>
              <div className="font-mono-num text-xl font-bold text-[#ffd670]">{coins}</div>
            </div>
          </div>
        </div>

        {/* Round Breakdown Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 my-4">
          <div className="rounded-xl bg-[#101825] border border-white/10 px-3 py-2">
            <div className="text-[10px] font-bold uppercase text-[#8da8c7]">Snow Cleared</div>
            <div className="font-mono-num text-base font-bold text-white">{summary.clearedPct}%</div>
          </div>
          <div className="rounded-xl bg-[#101825] border border-white/10 px-3 py-2">
            <div className="text-[10px] font-bold uppercase text-[#8da8c7]">Time Bonus</div>
            <div className="font-mono-num text-base font-bold text-[#7dd3fc]">+{summary.timeBonus}</div>
          </div>
          <div className="rounded-xl bg-[#101825] border border-white/10 px-3 py-2">
            <div className="text-[10px] font-bold uppercase text-[#8da8c7]">Peak Combo</div>
            <div className="font-mono-num text-base font-bold text-[#fb923c] flex items-center gap-1">
              <Flame className="w-4 h-4" /> x{summary.maxCombo}
            </div>
          </div>
          <div className="rounded-xl bg-[#101825] border border-white/10 px-3 py-2">
            <div className="text-[10px] font-bold uppercase text-[#8da8c7]">Coins Earned</div>
            <div className="font-mono-num text-base font-bold text-[#ffd670]">+{summary.coinsEarned}</div>
          </div>
        </div>

        {/* Upgrade Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 my-4">
          {UPGRADE_SPECS.map((spec) => {
            const level = upgrades[spec.key];
            const isMax = level >= spec.maxLevel;
            const cost = getUpgradeCost(spec, level);
            const canAfford = !isMax && coins >= cost;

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
                  {/* Level Pips */}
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

        {/* Next Round & District Select Actions */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onOpenStageSelect}
            className="sm:w-auto py-3.5 px-5 rounded-xl bg-[#1e2c40] hover:bg-[#273952] text-[#dce9f9] font-semibold text-sm flex items-center justify-center gap-2 border border-white/14 transition-colors cursor-pointer"
          >
            <Map className="w-4 h-4 text-[#7dd3fc]" />
            <span>Districts</span>
          </button>
          <button
            type="button"
            onClick={onNextRound}
            className="flex-1 py-3.5 px-6 rounded-xl bg-[#22c55e] hover:bg-[#2dd46b] text-[#09150e] font-display font-bold text-lg flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-lg"
          >
            <span>
              {summary.round >= MAX_STAGES
                ? 'Campaign Complete · Browse Districts'
                : `Roll Out to Block ${summary.round + 1}`}
            </span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
