import { MAX_STAGES, SaveData, UpgradeLevels } from './types';

const STORAGE_KEY = 'frostsweep_save_v1';

export const DEFAULT_UPGRADES: UpgradeLevels = {
  blade: 1,
  engine: 1,
  boost: 1,
  grip: 1,
  thermal: 1,
  magnet: 1,
};

export function createDefaultSave(): SaveData {
  return {
    highestUnlockedStage: 1,
    coins: 0,
    bestTotalScore: 0,
    upgrades: { ...DEFAULT_UPGRADES },
    stageRecords: {},
    muted: false,
  };
}

const clampLevel = (val: unknown): number => Math.min(6, Math.max(1, Number(val) || 1));

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const u = (parsed.upgrades ?? DEFAULT_UPGRADES) as Partial<UpgradeLevels>;
    return {
      highestUnlockedStage: Math.min(MAX_STAGES, Math.max(1, Number(parsed.highestUnlockedStage) || 1)),
      coins: Math.max(0, Number(parsed.coins) || 0),
      bestTotalScore: Math.max(0, Number(parsed.bestTotalScore) || 0),
      upgrades: {
        blade: clampLevel(u.blade),
        engine: clampLevel(u.engine),
        boost: clampLevel(u.boost),
        grip: clampLevel(u.grip),
        thermal: clampLevel(u.thermal),
        magnet: clampLevel(u.magnet),
      },
      stageRecords: parsed.stageRecords && typeof parsed.stageRecords === 'object' ? parsed.stageRecords : {},
      muted: Boolean(parsed.muted),
    };
  } catch {
    return createDefaultSave();
  }
}

export function writeSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private-mode failures cleanly
  }
}
