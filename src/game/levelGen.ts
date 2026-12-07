import { MAX_STAGES, STAGE_CATALOG } from './types';

export interface Rect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface BlockRect extends Rect {
  cottages: Array<{
    x: number;
    z: number;
    width: number;
    depth: number;
    height: number;
    rotY: number;
    seed: number;
  }>;
  lamps: Array<{ x: number; z: number }>;
  trees: Array<{ x: number; z: number; scale: number }>;
  landmark?: 'clocktower' | 'gazebo';
}

export interface SnowCell {
  ix: number;
  iz: number;
  worldX: number;
  worldZ: number;
  isRoad: boolean;
  /** 0 = cleared, 1 = normal snow, 2 = deep packed snowbank */
  snowDepth: number;
  initialSnow: number;
  isIce: boolean;
  isGolden: boolean;
}

export interface StageAtmosphere {
  skyColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
}

export interface TownLevel {
  round: number;
  districtName: string;
  isHard: boolean;
  halfExtent: number;
  halfW: number;
  halfD: number;
  roadZones: Rect[];
  cutouts: Rect[];
  cellSize: number;
  gridCount: number;
  cells: SnowCell[];
  roadCellIndices: number[];
  totalSnowWeight: number;
  blocks: BlockRect[];
  spawnX: number;
  spawnZ: number;
  spawnYaw: number;
  timeLimit: number;
  targetPct: number;
  atmosphere: StageAtmosphere;
}

const ATMOSPHERES: StageAtmosphere[] = [
  // 1: Golden Afternoon
  {
    skyColor: 0xb9cfe6,
    fogDensity: 0.008,
    sunColor: 0xffe1b8,
    sunIntensity: 2.05,
    hemiSky: 0xa8c9f0,
    hemiGround: 0x3b485e,
    hemiIntensity: 0.92,
  },
  // 2: Crisp Afternoon
  {
    skyColor: 0xb2cce8,
    fogDensity: 0.0084,
    sunColor: 0xffe8c8,
    sunIntensity: 1.98,
    hemiSky: 0x9ec4f5,
    hemiGround: 0x38465d,
    hemiIntensity: 0.9,
  },
  // 3: Amber Sunset
  {
    skyColor: 0xd9b8b4,
    fogDensity: 0.0088,
    sunColor: 0xffb878,
    sunIntensity: 2.15,
    hemiSky: 0xe2b5b8,
    hemiGround: 0x3b3850,
    hemiIntensity: 0.85,
  },
  // 4: Warm Twilight
  {
    skyColor: 0x6f84a8,
    fogDensity: 0.0095,
    sunColor: 0xffc68f,
    sunIntensity: 1.48,
    hemiSky: 0x7b96c4,
    hemiGround: 0x263147,
    hemiIntensity: 0.82,
  },
  // 5: Blue Hour Dusk
  {
    skyColor: 0x4f648a,
    fogDensity: 0.01,
    sunColor: 0xdce8ff,
    sunIntensity: 1.35,
    hemiSky: 0x6c88bd,
    hemiGround: 0x1e273a,
    hemiIntensity: 0.8,
  },
  // 6: Moonlit Blizzard
  {
    skyColor: 0x3d4e70,
    fogDensity: 0.0108,
    sunColor: 0xcbe2ff,
    sunIntensity: 1.28,
    hemiSky: 0x607db3,
    hemiGround: 0x1a2234,
    hemiIntensity: 0.78,
  },
  // 7: Crisp Starlight
  {
    skyColor: 0x354768,
    fogDensity: 0.0104,
    sunColor: 0xd9ebff,
    sunIntensity: 1.32,
    hemiSky: 0x6988c2,
    hemiGround: 0x182133,
    hemiIntensity: 0.8,
  },
  // 8: Alpine Midnight
  {
    skyColor: 0x2c3b59,
    fogDensity: 0.0112,
    sunColor: 0xbddbff,
    sunIntensity: 1.24,
    hemiSky: 0x5c79b5,
    hemiGround: 0x141b2b,
    hemiIntensity: 0.78,
  },
];

function populateStandardBlock(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  seedCounter: { v: number },
  variant: number
): BlockRect {
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const bw = maxX - minX;
  const bd = maxZ - minZ;

  const cottages: BlockRect['cottages'] = [];
  const lamps: BlockRect['lamps'] = [];
  const trees: BlockRect['trees'] = [];

  if (bw >= 9.0 && bd < 6.8) {
    // Wide horizontal row
    cottages.push({
      x: cx - bw * 0.24,
      z: cz,
      width: Math.min(3.4, bw * 0.34),
      depth: Math.min(2.8, bd * 0.56),
      height: 2.2,
      rotY: 0,
      seed: seedCounter.v++,
    });
    cottages.push({
      x: cx + bw * 0.24,
      z: cz,
      width: Math.min(3.3, bw * 0.34),
      depth: Math.min(2.9, bd * 0.56),
      height: 2.4,
      rotY: Math.PI,
      seed: seedCounter.v++,
    });
    trees.push({ x: cx, z: cz + 0.2, scale: 0.9 });
  } else if (bd >= 9.0 && bw < 6.8) {
    // Tall vertical row
    cottages.push({
      x: cx,
      z: cz - bd * 0.24,
      width: Math.min(2.8, bw * 0.55),
      depth: Math.min(3.4, bd * 0.34),
      height: 2.3,
      rotY: Math.PI / 2,
      seed: seedCounter.v++,
    });
    cottages.push({
      x: cx,
      z: cz + bd * 0.24,
      width: Math.min(2.9, bw * 0.55),
      depth: Math.min(3.3, bd * 0.34),
      height: 2.1,
      rotY: -Math.PI / 2,
      seed: seedCounter.v++,
    });
    trees.push({ x: cx, z: cz, scale: 0.9 });
  } else if (variant % 2 === 0 && bw >= 7.2 && bd >= 7.2) {
    cottages.push({
      x: cx - bw * 0.22,
      z: cz - bd * 0.16,
      width: Math.min(3.1, bw * 0.38),
      depth: Math.min(3.0, bd * 0.38),
      height: 2.1 + (seedCounter.v % 3) * 0.28,
      rotY: 0,
      seed: seedCounter.v++,
    });
    cottages.push({
      x: cx + bw * 0.22,
      z: cz + bd * 0.16,
      width: Math.min(2.9, bw * 0.36),
      depth: Math.min(3.1, bd * 0.38),
      height: 2.0 + (seedCounter.v % 3) * 0.3,
      rotY: Math.PI / 2,
      seed: seedCounter.v++,
    });
    trees.push({ x: cx + bw * 0.25, z: cz - bd * 0.24, scale: 0.92 });
    trees.push({ x: cx - bw * 0.26, z: cz + bd * 0.25, scale: 1.0 });
  } else {
    cottages.push({
      x: cx,
      z: cz - bd * 0.04,
      width: Math.min(4.0, bw * 0.52),
      depth: Math.min(3.4, bd * 0.48),
      height: 2.3 + (seedCounter.v % 2) * 0.35,
      rotY: (variant % 2) * Math.PI,
      seed: seedCounter.v++,
    });
    trees.push({ x: cx - bw * 0.27, z: cz + bd * 0.26, scale: 0.92 });
    trees.push({ x: cx + bw * 0.27, z: cz + bd * 0.25, scale: 0.85 });
  }

  lamps.push({ x: minX + 0.55, z: minZ + 0.55 });
  lamps.push({ x: maxX - 0.55, z: maxZ - 0.55 });

  return { minX, maxX, minZ, maxZ, cottages, lamps, trees };
}

function makePlazaBlock(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  landmark?: 'clocktower' | 'gazebo'
): BlockRect {
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  return {
    minX,
    maxX,
    minZ,
    maxZ,
    cottages: [],
    lamps: [
      { x: minX + 0.65, z: minZ + 0.65 },
      { x: maxX - 0.65, z: minZ + 0.65 },
      { x: minX + 0.65, z: maxZ - 0.65 },
      { x: maxX - 0.65, z: maxZ - 0.65 },
    ],
    trees: [
      { x: cx - (maxX - minX) * 0.3, z: cz, scale: 0.88 },
      { x: cx + (maxX - minX) * 0.3, z: cz, scale: 0.88 },
    ],
    landmark,
  };
}

export function generateTownLevel(round: number): TownLevel {
  const clampedRound = Math.min(MAX_STAGES, Math.max(1, round));
  const spec = STAGE_CATALOG[clampedRound - 1];
  const districtIdx = (clampedRound - 1) % 8;
  const isHard = spec.isHard;
  const districtName = spec.districtName;
  const baseAtm = ATMOSPHERES[districtIdx];
  const atmosphere: StageAtmosphere = isHard
    ? {
        ...baseAtm,
        fogDensity: baseAtm.fogDensity * 1.18,
        sunIntensity: baseAtm.sunIntensity * 0.9,
      }
    : baseAtm;

  const seedCounter = { v: clampedRound * 29 };
  const blocks: BlockRect[] = [];
  let roadZones: Rect[] = [];
  let cutouts: Rect[] = [];

  let halfW = 17.4;
  let halfD = 17.4;
  let spawnX = -14.4;
  let spawnZ = 14.4;
  let spawnYaw = Math.PI / 2;

  const archetype = districtIdx;

  if (archetype === 0) {
    // 1. Maple Square — 2x2 Cozy Square Grid
    const roadWidth = 6.0;
    const bw = 8.4;
    halfW = (2 * bw + 3 * roadWidth) * 0.5;
    halfD = halfW;
    roadZones = [{ minX: -halfW, maxX: halfW, minZ: -halfD, maxZ: halfD }];
    const sx = -halfW + roadWidth;
    const sz = -halfD + roadWidth;
    for (let bx = 0; bx < 2; bx++) {
      for (let bz = 0; bz < 2; bz++) {
        const minX = sx + bx * (bw + roadWidth);
        const minZ = sz + bz * (bw + roadWidth);
        blocks.push(populateStandardBlock(minX, minX + bw, minZ, minZ + bw, seedCounter, bx + bz));
      }
    }
    spawnX = -halfW + 3.0;
    spawnZ = halfD - 3.0;
    spawnYaw = Math.PI / 2;
  } else if (archetype === 1) {
    // 2. Pinecrest Elbow — True L-Shaped Hillside Town
    halfW = 24.0;
    halfD = 24.0;
    cutouts = [{ minX: 4.8, maxX: 24.0, minZ: -24.0, maxZ: -4.8 }];
    roadZones = [
      { minX: -24.0, maxX: 4.8, minZ: -24.0, maxZ: -4.8 },
      { minX: -24.0, maxX: 24.0, minZ: -4.8, maxZ: 24.0 },
    ];
    // Top-left wing blocks
    blocks.push(populateStandardBlock(-18.0, -9.6, -18.0, -9.6, seedCounter, 0));
    blocks.push(populateStandardBlock(-4.8, 0.0, -18.0, -9.6, seedCounter, 1));
    // Bottom-left & center-plaza & right wing
    blocks.push(populateStandardBlock(-18.0, -9.6, 0.0, 7.2, seedCounter, 2));
    blocks.push(populateStandardBlock(-18.0, -9.6, 12.0, 18.0, seedCounter, 3));
    blocks.push(makePlazaBlock(-4.8, 3.6, 2.4, 15.6, 'gazebo'));
    blocks.push(populateStandardBlock(9.6, 18.0, 0.0, 7.2, seedCounter, 4));
    blocks.push(populateStandardBlock(9.6, 18.0, 12.0, 18.0, seedCounter, 5));
    spawnX = -21.0;
    spawnZ = 21.0;
    spawnYaw = Math.PI / 2;
  } else if (archetype === 2) {
    // 3. Harbor Pier — T-Shaped Waterfront Market & Pier
    halfW = 24.0;
    halfD = 22.8;
    cutouts = [
      { minX: -24.0, maxX: -9.6, minZ: -3.6, maxZ: 22.8 },
      { minX: 9.6, maxX: 24.0, minZ: -3.6, maxZ: 22.8 },
    ];
    roadZones = [
      { minX: -24.0, maxX: 24.0, minZ: -22.8, maxZ: -3.6 },
      { minX: -9.6, maxX: 9.6, minZ: -3.6, maxZ: 22.8 },
    ];
    blocks.push(populateStandardBlock(-18.0, -8.4, -16.8, -9.6, seedCounter, 0));
    blocks.push(populateStandardBlock(-3.6, 3.6, -16.8, -9.6, seedCounter, 1));
    blocks.push(populateStandardBlock(8.4, 18.0, -16.8, -9.6, seedCounter, 2));
    blocks.push(populateStandardBlock(-3.6, 3.6, -1.2, 6.0, seedCounter, 3));
    blocks.push(populateStandardBlock(-3.6, 3.6, 10.8, 16.8, seedCounter, 4));
    spawnX = 0.0;
    spawnZ = 19.8;
    spawnYaw = Math.PI;
  } else if (archetype === 3) {
    // 4. Lantern Cross — Plus / Cross-Shaped Twilight Valley
    halfW = 24.0;
    halfD = 24.0;
    cutouts = [
      { minX: -24.0, maxX: -10.8, minZ: -24.0, maxZ: -10.8 },
      { minX: 10.8, maxX: 24.0, minZ: -24.0, maxZ: -10.8 },
      { minX: -24.0, maxX: -10.8, minZ: 10.8, maxZ: 24.0 },
      { minX: 10.8, maxX: 24.0, minZ: 10.8, maxZ: 24.0 },
    ];
    roadZones = [
      { minX: -10.8, maxX: 10.8, minZ: -24.0, maxZ: -10.8 },
      { minX: -24.0, maxX: 24.0, minZ: -10.8, maxZ: 10.8 },
      { minX: -10.8, maxX: 10.8, minZ: 10.8, maxZ: 24.0 },
    ];
    blocks.push(makePlazaBlock(-3.6, 3.6, -3.6, 3.6, 'gazebo'));
    blocks.push(populateStandardBlock(-18.0, -10.8, -3.6, 3.6, seedCounter, 0));
    blocks.push(populateStandardBlock(10.8, 18.0, -3.6, 3.6, seedCounter, 1));
    blocks.push(populateStandardBlock(-3.6, 3.6, -18.0, -10.8, seedCounter, 2));
    blocks.push(populateStandardBlock(-3.6, 3.6, 10.8, 18.0, seedCounter, 3));
    spawnX = -21.0;
    spawnZ = 7.2;
    spawnYaw = Math.PI / 2;
  } else if (archetype === 4) {
    // 5. Clocktower Ring — Sheared Hollow Ring Loop around Central Clocktower
    halfW = 24.0;
    halfD = 24.0;
    cutouts = [
      { minX: -24.0, maxX: -14.4, minZ: -24.0, maxZ: -14.4 },
      { minX: 14.4, maxX: 24.0, minZ: 14.4, maxZ: 24.0 },
    ];
    roadZones = [
      { minX: -14.4, maxX: 24.0, minZ: -24.0, maxZ: -14.4 },
      { minX: -24.0, maxX: 24.0, minZ: -14.4, maxZ: 14.4 },
      { minX: -24.0, maxX: 14.4, minZ: 14.4, maxZ: 24.0 },
    ];
    blocks.push(makePlazaBlock(-6.0, 6.0, -6.0, 6.0, 'clocktower'));
    blocks.push(populateStandardBlock(10.8, 18.0, -18.0, -10.8, seedCounter, 0));
    blocks.push(populateStandardBlock(-18.0, -10.8, 10.8, 18.0, seedCounter, 1));
    blocks.push(populateStandardBlock(-18.0, -11.4, -4.8, 4.8, seedCounter, 2));
    blocks.push(populateStandardBlock(11.4, 18.0, -4.8, 4.8, seedCounter, 3));
    spawnX = 0.0;
    spawnZ = 10.2;
    spawnYaw = Math.PI / 2;
  } else if (archetype === 5) {
    // 6. Timberline Switchback — Z-Shaped Mountain Ridge
    halfW = 26.4;
    halfD = 22.8;
    cutouts = [
      { minX: -26.4, maxX: -7.2, minZ: 4.8, maxZ: 22.8 },
      { minX: 7.2, maxX: 26.4, minZ: -22.8, maxZ: -4.8 },
    ];
    roadZones = [
      { minX: -26.4, maxX: 7.2, minZ: -22.8, maxZ: -4.8 },
      { minX: -26.4, maxX: 26.4, minZ: -4.8, maxZ: 4.8 },
      { minX: -7.2, maxX: 26.4, minZ: 4.8, maxZ: 22.8 },
    ];
    blocks.push(populateStandardBlock(-20.4, -12.0, -16.8, -9.6, seedCounter, 0));
    blocks.push(populateStandardBlock(-6.0, 1.2, -16.8, -9.6, seedCounter, 1));
    blocks.push(populateStandardBlock(-16.8, -9.6, -2.4, 2.4, seedCounter, 2));
    blocks.push(populateStandardBlock(9.6, 16.8, -2.4, 2.4, seedCounter, 3));
    blocks.push(populateStandardBlock(-1.2, 6.0, 9.6, 16.8, seedCounter, 4));
    blocks.push(populateStandardBlock(12.0, 20.4, 9.6, 16.8, seedCounter, 5));
    spawnX = -23.4;
    spawnZ = -19.8;
    spawnYaw = Math.PI / 2;
  } else if (archetype === 6) {
    // 7. Starlight Fork — U-Shaped Twin Peninsula
    halfW = 24.0;
    halfD = 24.0;
    cutouts = [{ minX: -6.0, maxX: 6.0, minZ: -24.0, maxZ: 6.0 }];
    roadZones = [
      { minX: -24.0, maxX: -6.0, minZ: -24.0, maxZ: 6.0 },
      { minX: 6.0, maxX: 24.0, minZ: -24.0, maxZ: 6.0 },
      { minX: -24.0, maxX: 24.0, minZ: 6.0, maxZ: 24.0 },
    ];
    blocks.push(populateStandardBlock(-18.0, -11.4, -18.0, -9.6, seedCounter, 0));
    blocks.push(populateStandardBlock(-18.0, -11.4, -4.2, 2.4, seedCounter, 1));
    blocks.push(populateStandardBlock(11.4, 18.0, -18.0, -9.6, seedCounter, 2));
    blocks.push(populateStandardBlock(11.4, 18.0, -4.2, 2.4, seedCounter, 3));
    blocks.push(populateStandardBlock(-18.0, -9.6, 11.4, 18.0, seedCounter, 4));
    blocks.push(makePlazaBlock(-3.6, 3.6, 11.4, 18.0, 'gazebo'));
    blocks.push(populateStandardBlock(9.6, 18.0, 11.4, 18.0, seedCounter, 5));
    spawnX = -15.0;
    spawnZ = -21.0;
    spawnYaw = 0;
  } else {
    // 8. Frostpeak Gauntlet — Double-S Winding Canyon
    halfW = 26.4;
    halfD = 24.0;
    cutouts = [
      { minX: -26.4, maxX: -12.0, minZ: -6.0, maxZ: 6.0 },
      { minX: 12.0, maxX: 26.4, minZ: -24.0, maxZ: -12.0 },
      { minX: 12.0, maxX: 26.4, minZ: 12.0, maxZ: 24.0 },
    ];
    roadZones = [
      { minX: -26.4, maxX: 12.0, minZ: -24.0, maxZ: -12.0 },
      { minX: -26.4, maxX: 26.4, minZ: -12.0, maxZ: -6.0 },
      { minX: -12.0, maxX: 26.4, minZ: -6.0, maxZ: 6.0 },
      { minX: -26.4, maxX: 26.4, minZ: 6.0, maxZ: 12.0 },
      { minX: -26.4, maxX: 12.0, minZ: 12.0, maxZ: 24.0 },
    ];
    blocks.push(populateStandardBlock(-20.4, -12.0, -18.0, -12.0, seedCounter, 0));
    blocks.push(populateStandardBlock(-6.0, 4.8, -18.0, -12.0, seedCounter, 1));
    blocks.push(makePlazaBlock(-3.6, 4.8, -3.6, 3.6, 'clocktower'));
    blocks.push(populateStandardBlock(12.0, 20.4, -3.6, 3.6, seedCounter, 2));
    blocks.push(populateStandardBlock(-20.4, -12.0, 12.0, 18.0, seedCounter, 3));
    blocks.push(populateStandardBlock(-6.0, 4.8, 12.0, 18.0, seedCounter, 4));
    spawnX = -23.4;
    spawnZ = -21.0;
    spawnYaw = Math.PI / 2;
  }

  const halfExtent = Math.max(halfW, halfD);
  const cellSize = 1.2;
  const gridCount = Math.ceil((halfExtent * 2) / cellSize);
  const startCoord = -(gridCount * cellSize) * 0.5 + cellSize * 0.5;

  const hash = (ix: number, iz: number) => {
    const n = Math.sin(ix * 127.1 + iz * 311.7 + round * 73.1) * 43758.5453;
    return n - Math.floor(n);
  };

  const cells: SnowCell[] = [];
  const roadCellIndices: number[] = [];
  let totalSnowWeight = 0;

  for (let iz = 0; iz < gridCount; iz++) {
    for (let ix = 0; ix < gridCount; ix++) {
      const worldX = startCoord + ix * cellSize;
      const worldZ = startCoord + iz * cellSize;

      let inRoadZone = false;
      for (let z = 0; z < roadZones.length; z++) {
        const rz = roadZones[z];
        if (worldX >= rz.minX && worldX <= rz.maxX && worldZ >= rz.minZ && worldZ <= rz.maxZ) {
          inRoadZone = true;
          break;
        }
      }

      let insideBlock = false;
      if (inRoadZone) {
        for (let b = 0; b < blocks.length; b++) {
          const blk = blocks[b];
          if (worldX >= blk.minX && worldX <= blk.maxX && worldZ >= blk.minZ && worldZ <= blk.maxZ) {
            insideBlock = true;
            break;
          }
        }
      }

      const isRoad = inRoadZone && !insideBlock;
      let snowDepth = 0;
      let isIce = false;
      let isGolden = false;

      if (isRoad) {
        const r = hash(ix, iz);
        const deepChance = isHard
          ? Math.min(0.42, 0.16 + districtIdx * 0.036)
          : Math.min(0.28, 0.06 + districtIdx * 0.03);
        const clusterWave = Math.sin(worldX * 0.3 + clampedRound) * Math.cos(worldZ * 0.3 - clampedRound);
        const isDeep = r < deepChance || (clusterWave > (isHard ? 0.45 : 0.6) && r < (isHard ? 0.68 : 0.52));

        // Cohesive broad ice slick ribbons (Stage 2+ on Normal, all 8 Hard stages)
        if (isHard || clampedRound >= 2) {
          const iceWave =
            Math.sin(worldX * 0.19 + worldZ * 0.14 + clampedRound * 1.1) +
            0.45 * Math.cos(worldX * 0.32 - worldZ * 0.28);
          const iceThreshold = isHard
            ? districtIdx >= 4
              ? 0.46
              : 0.56
            : districtIdx >= 4
              ? 0.64
              : districtIdx === 1
                ? 0.86
                : 0.74;
          if (iceWave > iceThreshold) {
            isIce = true;
          }
        }

        // Ice patches carry thin frost rather than deep snowbanks so slicks stay clearly readable
        snowDepth = isIce ? 1 : isDeep ? 2 : 1;

        if (isDeep && !isIce && r < (isHard ? 0.048 : 0.036)) {
          isGolden = true;
        }
      }

      const idx = cells.length;
      cells.push({
        ix,
        iz,
        worldX,
        worldZ,
        isRoad,
        snowDepth,
        initialSnow: snowDepth,
        isIce,
        isGolden,
      });

      if (isRoad) {
        roadCellIndices.push(idx);
        totalSnowWeight += snowDepth;
      }
    }
  }

  return {
    round: clampedRound,
    districtName,
    isHard,
    halfExtent,
    halfW,
    halfD,
    roadZones,
    cutouts,
    cellSize,
    gridCount,
    cells,
    roadCellIndices,
    totalSnowWeight,
    blocks,
    spawnX,
    spawnZ,
    spawnYaw,
    timeLimit: spec.timeLimit,
    targetPct: spec.targetPct,
    atmosphere,
  };
}
