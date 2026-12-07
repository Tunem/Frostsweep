export type GamePhase = 'title' | 'stage_select' | 'playing' | 'paused' | 'round_clear' | 'game_over';

export type UpgradeKey = 'blade' | 'engine' | 'boost' | 'grip' | 'thermal' | 'magnet';

export interface UpgradeLevels {
  blade: number;   // 1..6: widens plow blade & clearing swath
  engine: number;  // 1..6: increases top speed & deep-snow pushing power
  boost: number;   // 1..6: increases boost speed & recharge rate
  grip: number;    // 1..6: sharper steering, ice traction & combo window
  thermal: number; // 1..6: radiant heat aura widens clear & melts deep drifts
  magnet: number;  // 1..6: faster combo charge, higher max combo & golden drift coins
}

export interface UpgradeSpec {
  key: UpgradeKey;
  name: string;
  tagline: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  statLabel: (level: number) => string;
}

export const UPGRADE_SPECS: UpgradeSpec[] = [
  {
    key: 'blade',
    name: 'Wide V-Blade',
    tagline: 'Broadens steel plow wings to sweep wider lanes in each pass.',
    maxLevel: 6,
    baseCost: 90,
    costStep: 85,
    statLabel: (lvl) => `${(1.8 + (lvl - 1) * 0.36).toFixed(1)}m Swath`,
  },
  {
    key: 'engine',
    name: 'Alpine Torque',
    tagline: 'Boosts cruising speed and powers straight through packed drifts.',
    maxLevel: 6,
    baseCost: 85,
    costStep: 80,
    statLabel: (lvl) => `${Math.round(100 + (lvl - 1) * 15)}% Drive`,
  },
  {
    key: 'boost',
    name: 'Nitro Salt Jet',
    tagline: 'Stronger turbo surges with faster thermal tank recharge.',
    maxLevel: 6,
    baseCost: 80,
    costStep: 75,
    statLabel: (lvl) => `${Math.round(100 + (lvl - 1) * 20)}% Surge`,
  },
  {
    key: 'grip',
    name: 'Heated Chains',
    tagline: 'Bites into black ice for tighter slides and longer combo chains.',
    maxLevel: 6,
    baseCost: 75,
    costStep: 75,
    statLabel: (lvl) => `${Math.round(35 + (lvl - 1) * 12)}% Ice Bite`,
  },
  {
    key: 'thermal',
    name: 'Thermal Coil',
    tagline: 'Radiates heat around the blade to melt extra snow edges cleanly.',
    maxLevel: 6,
    baseCost: 100,
    costStep: 90,
    statLabel: (lvl) => (lvl === 1 ? 'Base Heat' : `+${((lvl - 1) * 0.25).toFixed(2)}m Melt`),
  },
  {
    key: 'magnet',
    name: 'Drift Dynamo',
    tagline: 'Raises max combo cap and boosts golden drift coin payouts.',
    maxLevel: 6,
    baseCost: 95,
    costStep: 85,
    statLabel: (lvl) => `Max x${10 + (lvl - 1)}`,
  },
];

export function getUpgradeCost(spec: UpgradeSpec, currentLevel: number): number {
  const n = Math.max(0, currentLevel - 1);
  return spec.baseCost + n * spec.costStep + n * (n - 1) * 35;
}

export interface StageRecord {
  bestPct: number;
  bestScore: number;
  stars: number; // 1..3
}

export interface SaveData {
  highestUnlockedStage: number;
  coins: number;
  bestTotalScore: number;
  upgrades: UpgradeLevels;
  stageRecords: Record<number, StageRecord>;
  muted: boolean;
}

export const MAX_STAGES = 16;

export interface StageCatalogEntry {
  round: number;
  districtName: string;
  layoutTag: string;
  atmosphereTag: string;
  description: string;
  isHard: boolean;
  targetPct: number;
  timeLimit: number;
}

interface BaseDistrict {
  districtName: string;
  layoutTag: string;
  atmosphereTag: string;
  description: string;
  hardDescription: string;
  normalTarget: number;
  normalTime: number;
  hardTarget: number;
  hardTime: number;
}

const BASE_DISTRICTS: BaseDistrict[] = [
  {
    districtName: 'Maple Square',
    layoutTag: '2×2 Cozy Grid',
    atmosphereTag: 'Golden Afternoon',
    description: 'Wide welcoming avenues around warm neighborhood cottages.',
    hardDescription: 'Frozen crossroads and deep drifts blanket the classic square.',
    normalTarget: 75,
    normalTime: 65,
    hardTarget: 86,
    hardTime: 58,
  },
  {
    districtName: 'Pinecrest Elbow',
    layoutTag: 'L-Shaped Ridge',
    atmosphereTag: 'Crisp Afternoon',
    description: 'An L-shaped hillside town wrapping an evergreen pine grove and icy bends.',
    hardDescription: 'Slick sheet ice coats the elbow turn under heavy snowbanks.',
    normalTarget: 78,
    normalTime: 75,
    hardTarget: 87,
    hardTime: 66,
  },
  {
    districtName: 'Harbor Pier',
    layoutTag: 'T-Shaped Waterfront',
    atmosphereTag: 'Amber Sunset',
    description: 'A bustling market strip feeding out along a narrow snow-swept pier.',
    hardDescription: 'Gale-packed pier drifts and glazed boardwalk approaches.',
    normalTarget: 80,
    normalTime: 82,
    hardTarget: 88,
    hardTime: 72,
  },
  {
    districtName: 'Lantern Cross',
    layoutTag: 'Crossroads Valley',
    atmosphereTag: 'Warm Twilight',
    description: 'Four cardinal twilight avenues meeting around a central gazebo square.',
    hardDescription: 'Glacial intersections force tight drifts around the gazebo.',
    normalTarget: 82,
    normalTime: 86,
    hardTarget: 89,
    hardTime: 76,
  },
  {
    districtName: 'Clocktower Ring',
    layoutTag: 'Hollow Ring Loop',
    atmosphereTag: 'Blue Hour Dusk',
    description: 'Continuous ring-loop streets circling the historic clocktower plaza.',
    hardDescription: 'Relentless black ice rings the clocktower under tight time.',
    normalTarget: 83,
    normalTime: 90,
    hardTarget: 90,
    hardTime: 80,
  },
  {
    districtName: 'Timberline Switchback',
    layoutTag: 'Z-Shaped Pass',
    atmosphereTag: 'Moonlit Blizzard',
    description: 'Offset upper and lower plateaus linked by an iced zig-zag chute.',
    hardDescription: 'Treacherous zig-zag ice chutes demand sharp braking and chains.',
    normalTarget: 84,
    normalTime: 94,
    hardTarget: 91,
    hardTime: 84,
  },
  {
    districtName: 'Starlight Fork',
    layoutTag: 'U-Shaped Peninsula',
    atmosphereTag: 'Crisp Starlight',
    description: 'Twin snowy piers bridged by a wide southern promenade and deep drifts.',
    hardDescription: 'Deep alpine drifts bury both peninsulas beneath sheet ice.',
    normalTarget: 85,
    normalTime: 96,
    hardTarget: 91,
    hardTime: 86,
  },
  {
    districtName: 'Frostpeak Gauntlet',
    layoutTag: 'Double-S Canyon',
    atmosphereTag: 'Alpine Midnight',
    description: 'Winding S-curve mountain lanes packed with ice slicks and golden banks.',
    hardDescription: 'The ultimate blizzard gauntlet across glazed canyon switchbacks.',
    normalTarget: 86,
    normalTime: 100,
    hardTarget: 92,
    hardTime: 90,
  },
];

export const STAGE_CATALOG: StageCatalogEntry[] = [
  ...BASE_DISTRICTS.map((d, idx) => ({
    round: idx + 1,
    districtName: d.districtName,
    layoutTag: d.layoutTag,
    atmosphereTag: d.atmosphereTag,
    description: d.description,
    isHard: false,
    targetPct: d.normalTarget,
    timeLimit: d.normalTime,
  })),
  ...BASE_DISTRICTS.map((d, idx) => ({
    round: idx + 9,
    districtName: `${d.districtName} (Hard)`,
    layoutTag: d.layoutTag,
    atmosphereTag: `Blizzard · ${d.atmosphereTag}`,
    description: d.hardDescription,
    isHard: true,
    targetPct: d.hardTarget,
    timeLimit: d.hardTime,
  })),
];

export interface HudSnapshot {
  round: number;
  districtName: string;
  isHard: boolean;
  timeRemaining: number;
  totalTime: number;
  clearedPct: number;
  targetPct: number;
  quotaMet: boolean;
  score: number;
  coins: number;
  combo: number;
  comboTimerRatio: number; // 0..1
  boostRatio: number; // 0..1
  isDrifting: boolean;
  isOnIce: boolean;
  isBoosting: boolean;
  speedKmh: number;
}

export interface RoundSummary {
  round: number;
  districtName: string;
  isHard: boolean;
  clearedEarly: boolean;
  clearedPct: number;
  targetPct: number;
  timeBonus: number;
  fullClearBonus: number;
  roundScore: number;
  coinsEarned: number;
  maxCombo: number;
  stars: number;
  success: boolean;
}
