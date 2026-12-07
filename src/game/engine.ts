import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SynthAudio } from './audio';
import { generateTownLevel, Rect, SnowCell, TownLevel } from './levelGen';
import {
  buildClocktower,
  buildCottage,
  buildPineTree,
  buildPlazaGazebo,
  buildPlowRig,
  buildStreetLamp,
  PlowRig,
} from './models';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import { GamePhase, HudSnapshot, RoundSummary, UpgradeLevels } from './types';

// Pre-allocated math helpers (zero GC inside animation loop)
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _color = new THREE.Color();
const _camOffset = new THREE.Vector3(24, 27, 26);

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  colorHex: number;
}

interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRoundEnd: (summary: RoundSummary) => void;
  onPhaseChange?: (phase: GamePhase) => void;
}

export class FrostsweepEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  public readonly audio = new SynthAudio();

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.OrthographicCamera;
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private envMap: THREE.Texture | null = null;
  private textures!: ProceduralTextureSet;
  private isSoftwareGl = false;

  // Dynamic level group
  private worldGroup = new THREE.Group();
  private levelDisposables: Array<{ dispose: () => void }> = [];
  private level!: TownLevel;

  // Snow instanced rendering
  private snowInstanced: THREE.InstancedMesh | null = null;
  private snowAnimScale!: Float32Array;
  private snowCellMap: number[] = []; // instanceIdx -> cellIdx
  private snowIndexByCell: Int32Array = new Int32Array(0);
  private animatingSnowIndices: number[] = [];
  private clearedSnowWeight = 0;

  // Player plow
  private plowRig: PlowRig | null = null;
  private plowX = 0;
  private plowZ = 0;
  private plowYaw = 0;
  private velX = 0;
  private velZ = 0;
  private steerAngle = 0;
  private wheelSpinAngle = 0;
  private pitchTilt = 0;
  private rollTilt = 0;

  // Game state
  private phase: GamePhase = 'title';
  private upgrades: UpgradeLevels = { blade: 1, engine: 1, boost: 1, grip: 1, thermal: 1, magnet: 1 };
  private round = 1;
  private score = 0;
  private roundStartScore = 0;
  private coins = 0;
  private goldenCoinsEarned = 0;
  private roundStartCoins = 0;
  private timeRemaining = 75;
  private combo = 1;
  private maxCombo = 1;
  private comboTimer = 0;
  private comboProgress = 0;
  private boostEnergy = 1.0;
  private boostCooldown = 0;
  private wasBoosting = false;
  private quotaChimePlayed = false;

  // Game feel: hitstop & camera shake & smooth camera target
  private hitstopTimer = 0;
  private shakeTrauma = 0;
  private camTargetX = 0;
  private camTargetZ = 0;
  private titleOrbitAngle = 0.65;
  private frustumSize = 23;

  // Particles (snow spray, exhaust, boost sparks)
  private readonly maxParticles = 320;
  private particles: Particle[] = [];
  private particleMesh!: THREE.InstancedMesh;
  private particleCursor = 0;

  // Ambient falling snow
  private snowfallPoints!: THREE.Points;
  private snowfallPositions!: Float32Array;

  // Input state
  private heldKeys = new Set<string>();
  private lastHudPush = 0;
  private frameId = 0;
  private lastTime = performance.now();
  private disposed = false;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.initRendererAndScene();
    this.initParticleSystems();
    this.loadRound(1, this.upgrades);
    this.bindEvents();

    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private detectSoftwareGl(): boolean {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }

  private initRendererAndScene(): void {
    this.isSoftwareGl = this.detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColor = 0xb9cfe6;
    this.scene.background = new THREE.Color(skyColor);
    this.scene.fog = new THREE.FogExp2(skyColor, 0.0082);

    // Mandatory studio environment reflection
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envMap = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMap;
    pmremGenerator.dispose();

    // Orthographic Isometric Camera
    const aspect = w / h;
    this.camera = new THREE.OrthographicCamera(
      (-this.frustumSize * aspect) / 2,
      (this.frustumSize * aspect) / 2,
      this.frustumSize / 2,
      -this.frustumSize / 2,
      0.5,
      180
    );
    this.camera.position.copy(_camOffset);
    this.camera.lookAt(0, 0, 0);

    // Balanced 3-point warm/cool winter lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xa8c9f0, 0x3b485e, 0.92);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffe1b8, 2.05);
    this.keyLight.position.set(24, 34, 18);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    const d = 30;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 90;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    const rimLight = new THREE.DirectionalLight(0x9bc7ff, 0.65);
    rimLight.position.set(-22, 16, -24);
    this.scene.add(rimLight);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Continuous outer winter snowfield terrain extending to horizon fog
    const outerGroundGeo = new THREE.PlaneGeometry(240, 240);
    const outerGroundMat = new THREE.MeshStandardMaterial({
      map: this.textures.snowMap,
      color: 0xe6f0fc,
      roughness: 0.92,
      metalness: 0.02,
    });
    const outerGround = new THREE.Mesh(outerGroundGeo, outerGroundMat);
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.04;
    outerGround.receiveShadow = true;
    this.scene.add(outerGround);

    this.scene.add(this.worldGroup);
  }

  private initParticleSystems(): void {
    // 1. Pooled snow spray & boost particles (single InstancedMesh)
    const pGeo = new THREE.IcosahedronGeometry(0.16, 0);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.05,
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.maxParticles);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 1,
        colorHex: 0xffffff,
      });
      _scale.setScalar(0);
      _mat4.compose(_pos.set(0, -10, 0), _quat.identity(), _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // 2. Cozy falling ambient snowflakes
    const flakeCount = 220;
    const positions = new Float32Array(flakeCount * 3);
    for (let i = 0; i < flakeCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 64;
      positions[i * 3 + 1] = Math.random() * 18;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 64;
    }
    this.snowfallPositions = positions;
    const flakeGeo = new THREE.BufferGeometry();
    flakeGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const flakeMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 4.5,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.72,
    });
    this.snowfallPoints = new THREE.Points(flakeGeo, flakeMat);
    this.snowfallPoints.frustumCulled = false;
    this.scene.add(this.snowfallPoints);
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    maxLife: number,
    size: number,
    colorHex: number
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.maxParticles;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.size = size;
    p.colorHex = colorHex;
  }

  public setPhase(nextPhase: GamePhase): void {
    this.phase = nextPhase;
    if (nextPhase !== 'playing') {
      this.heldKeys.clear();
      this.audio.updateContinuous(false, 0, 0, false);
    }
  }

  public startNewGame(): void {
    this.audio.unlock();
    this.round = 1;
    this.score = 0;
    this.coins = 0;
    this.upgrades = { blade: 1, engine: 1, boost: 1, grip: 1, thermal: 1, magnet: 1 };
    this.loadRound(1, this.upgrades);
    this.snapCameraToPlow();
    this.setPhase('playing');
    this.pushHud(true);
  }

  public startRound(
    roundNum: number,
    upgrades: UpgradeLevels,
    currentCoins: number,
    scoreOverride?: number
  ): void {
    this.audio.unlock();
    this.round = roundNum;
    this.upgrades = { ...upgrades };
    this.coins = currentCoins;
    if (typeof scoreOverride === 'number') {
      this.score = scoreOverride;
    }
    this.loadRound(roundNum, this.upgrades);
    this.snapCameraToPlow();
    this.setPhase('playing');
    this.pushHud(true);
  }

  public restartCurrentRound(): void {
    this.audio.unlock();
    this.score = this.roundStartScore;
    this.coins = this.roundStartCoins;
    this.loadRound(this.round, this.upgrades);
    this.snapCameraToPlow();
    this.setPhase('playing');
    this.pushHud(true);
  }

  private snapCameraToPlow(): void {
    this.camTargetX = this.plowX;
    this.camTargetZ = this.plowZ;
    this.camera.position.set(
      this.camTargetX + _camOffset.x,
      _camOffset.y,
      this.camTargetZ + _camOffset.z
    );
    this.camera.lookAt(this.camTargetX, 0.4, this.camTargetZ);
  }

  public updateUpgradesPreview(upgrades: UpgradeLevels): void {
    this.upgrades = { ...upgrades };
    this.rebuildPlowMesh();
  }

  private rebuildPlowMesh(): void {
    if (this.plowRig) {
      this.worldGroup.remove(this.plowRig.group);
      this.plowRig.dispose();
      this.plowRig = null;
    }
    this.plowRig = buildPlowRig(this.upgrades, this.textures.contactShadowMap);
    this.plowRig.group.position.set(this.plowX, 0, this.plowZ);
    this.plowRig.group.rotation.y = this.plowYaw;
    this.worldGroup.add(this.plowRig.group);
  }

  private clearWorld(): void {
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.levelDisposables.forEach((d) => d.dispose());
    this.levelDisposables = [];
    this.plowRig = null;
    this.snowInstanced = null;
  }

  public loadRound(roundNum: number, upgrades: UpgradeLevels): void {
    this.clearWorld();
    const track = <T extends { dispose: () => void }>(d: T): T => {
      this.levelDisposables.push(d);
      return d;
    };

    this.level = generateTownLevel(roundNum);
    this.roundStartScore = this.score;
    this.roundStartCoins = this.coins;
    this.goldenCoinsEarned = 0;
    this.timeRemaining = this.level.timeLimit;
    this.clearedSnowWeight = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.comboProgress = 0;
    this.boostEnergy = 1.0;
    this.boostCooldown = 0;
    this.quotaChimePlayed = false;
    this.shakeTrauma = 0;
    this.hitstopTimer = 0;
    this.animatingSnowIndices = [];

    // Apply stage-specific winter atmosphere
    const atm = this.level.atmosphere;
    (this.scene.background as THREE.Color).setHex(atm.skyColor);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(atm.skyColor);
      this.scene.fog.density = atm.fogDensity;
    }
    this.hemiLight.color.setHex(atm.hemiSky);
    this.hemiLight.groundColor.setHex(atm.hemiGround);
    this.hemiLight.intensity = atm.hemiIntensity;
    this.keyLight.color.setHex(atm.sunColor);
    this.keyLight.intensity = atm.sunIntensity;

    this.plowX = this.level.spawnX;
    this.plowZ = this.level.spawnZ;
    this.plowYaw = this.level.spawnYaw;
    this.velX = 0;
    this.velZ = 0;
    this.steerAngle = 0;
    this.camTargetX = this.plowX;
    this.camTargetZ = this.plowZ;

    // 1. Dark asphalt town road decks strictly along each RoadZone (zero stray strips in cutouts)
    const asphaltMat = track(
      new THREE.MeshStandardMaterial({
        map: this.textures.asphaltMap,
        roughness: 0.78,
        metalness: 0.08,
      })
    );
    for (const rz of this.level.roadZones) {
      const rw = rz.maxX - rz.minX + 0.3;
      const rd = rz.maxZ - rz.minZ + 0.3;
      const rx = (rz.minX + rz.maxX) * 0.5;
      const rzCenter = (rz.minZ + rz.maxZ) * 0.5;
      const asphaltGeo = track(new THREE.PlaneGeometry(rw, rd));
      const asphaltMesh = new THREE.Mesh(asphaltGeo, asphaltMat);
      asphaltMesh.rotation.x = -Math.PI / 2;
      asphaltMesh.position.set(rx, 0.0, rzCenter);
      asphaltMesh.receiveShadow = true;
      this.worldGroup.add(asphaltMesh);
    }

    // Road perimeter timber/snow curb border
    const curbMat = track(new THREE.MeshStandardMaterial({ color: 0x6c7a8e, roughness: 0.85, metalness: 0.05 }));
    const blockCapMat = track(
      new THREE.MeshStandardMaterial({
        map: this.textures.cobbleMap,
        color: 0xb9c5d6,
        roughness: 0.85,
        metalness: 0.04,
      })
    );
    const snowCapMat = track(new THREE.MeshStandardMaterial({ color: 0xedf5ff, roughness: 0.92, metalness: 0.02 }));

    // 2. Town Block Islands (Raised cobblestone curbs + cottages + lamps + pines)
    const lampBase = buildStreetLamp();
    track(lampBase);
    const pineBase = buildPineTree();
    track(pineBase);

    for (const blk of this.level.blocks) {
      const bw = blk.maxX - blk.minX;
      const bd = blk.maxZ - blk.minZ;
      const cx = (blk.minX + blk.maxX) * 0.5;
      const cz = (blk.minZ + blk.maxZ) * 0.5;

      // Raised curb island
      const curbGeo = track(new THREE.BoxGeometry(bw, 0.24, bd));
      const curbMesh = new THREE.Mesh(curbGeo, curbMat);
      curbMesh.position.set(cx, 0.12, cz);
      curbMesh.castShadow = true;
      curbMesh.receiveShadow = true;
      this.worldGroup.add(curbMesh);

      const topDeckGeo = track(new THREE.BoxGeometry(bw - 0.36, 0.04, bd - 0.36));
      const topDeck = new THREE.Mesh(topDeckGeo, blockCapMat);
      topDeck.position.set(cx, 0.265, cz);
      topDeck.receiveShadow = true;
      this.worldGroup.add(topDeck);

      // Snow blanket inside block garden
      const yardGeo = track(new THREE.BoxGeometry(bw - 1.2, 0.04, bd - 1.2));
      const yardSnow = new THREE.Mesh(yardGeo, snowCapMat);
      yardSnow.position.set(cx, 0.305, cz);
      yardSnow.receiveShadow = true;
      this.worldGroup.add(yardSnow);

      // Landmark Centerpieces (Clocktower / Gazebo)
      if (blk.landmark === 'clocktower') {
        const tower = buildClocktower();
        track(tower);
        tower.group.position.set(cx, 0.325, cz);
        this.worldGroup.add(tower.group);
      } else if (blk.landmark === 'gazebo') {
        const gazebo = buildPlazaGazebo();
        track(gazebo);
        gazebo.group.position.set(cx, 0.325, cz);
        this.worldGroup.add(gazebo.group);
      }

      // Cottages
      for (const cot of blk.cottages) {
        const built = buildCottage(cot.seed, cot.width, cot.depth, cot.height);
        track(built);
        built.group.position.set(cot.x, 0.325, cot.z);
        built.group.rotation.y = cot.rotY;
        this.worldGroup.add(built.group);
      }

      // Corner streetlamps
      for (const lmp of blk.lamps) {
        const lampClone = lampBase.group.clone();
        lampClone.position.set(lmp.x, 0.285, lmp.z);
        this.worldGroup.add(lampClone);
      }

      // Pine trees on block
      for (const tr of blk.trees) {
        const treeClone = pineBase.group.clone();
        treeClone.position.set(tr.x, 0.325, tr.z);
        treeClone.scale.setScalar(tr.scale);
        this.worldGroup.add(treeClone);
      }
    }

    // 3. Natural Perimeter Pine Grove, Cutout Forest Pockets & Snowbanks
    const perimeterPines = 60;
    for (let i = 0; i < perimeterPines; i++) {
      const angle = (i / perimeterPines) * Math.PI * 2;
      const jitter = 4.2 + (Math.sin(i * 7.3) * 0.5 + 0.5) * 9.5;
      const px = Math.cos(angle) * (this.level.halfW + jitter);
      const pz = Math.sin(angle) * (this.level.halfD + jitter);
      if (Math.abs(px) < this.level.halfW + 2.4 && Math.abs(pz) < this.level.halfD + 2.4) {
        continue;
      }
      const tree = pineBase.group.clone();
      const s = 0.85 + ((i * 19) % 10) * 0.045;
      tree.position.set(px, -0.04, pz);
      tree.scale.setScalar(s);
      tree.rotation.y = i * 1.1;
      this.worldGroup.add(tree);
    }

    // Gentle snow-berm mounds framing the town perimeter & forest cutouts
    const bermMat = track(new THREE.MeshStandardMaterial({ color: 0xe9f3ff, roughness: 0.94, metalness: 0.01 }));
    const bermGeo = track(new THREE.SphereGeometry(2.6, 12, 8));
    bermGeo.scale(1.6, 0.42, 1.1);

    for (const cut of this.level.cutouts) {
      const cw = cut.maxX - cut.minX;
      const cd = cut.maxZ - cut.minZ;
      const cols = Math.max(1, Math.floor(cw / 5.2));
      const rows = Math.max(1, Math.floor(cd / 5.2));
      for (let ix = 0; ix < cols; ix++) {
        for (let iz = 0; iz < rows; iz++) {
          const tx = cut.minX + ((ix + 0.5) / cols) * cw + Math.sin(ix * 3.1 + iz) * 0.55;
          const tz = cut.minZ + ((iz + 0.5) / rows) * cd + Math.cos(iz * 2.7 + ix) * 0.55;
          const tree = pineBase.group.clone();
          tree.position.set(tx, -0.04, tz);
          tree.scale.setScalar(0.9 + ((ix + iz) % 3) * 0.14);
          this.worldGroup.add(tree);

          if ((ix + iz) % 2 === 0) {
            const berm = new THREE.Mesh(bermGeo, bermMat);
            berm.position.set(tx + 0.8, -0.18, tz - 0.6);
            berm.receiveShadow = true;
            this.worldGroup.add(berm);
          }
        }
      }
    }

    const bermOffsetX = this.level.halfW + 2.0;
    const bermOffsetZ = this.level.halfD + 2.0;
    for (let i = -3; i <= 3; i++) {
      const stepX = (i / 3) * (this.level.halfW - 1.5);
      const stepZ = (i / 3) * (this.level.halfD - 1.5);
      const spots = [
        [stepX, -bermOffsetZ, 0],
        [stepX, bermOffsetZ, 0],
        [-bermOffsetX, stepZ, Math.PI / 2],
        [bermOffsetX, stepZ, Math.PI / 2],
      ];
      for (const [bx, bz, ry] of spots) {
        const berm = new THREE.Mesh(bermGeo, bermMat);
        berm.position.set(bx, -0.1, bz);
        berm.rotation.y = ry;
        berm.receiveShadow = true;
        this.worldGroup.add(berm);
      }
    }

    // 4. Glossy Ice Slicks on road surface (clearly visible underneath thin frost)
    const iceCells = this.level.roadCellIndices.filter((ci) => this.level.cells[ci].isIce);
    if (iceCells.length > 0) {
      const iceGeo = track(new THREE.PlaneGeometry(this.level.cellSize * 1.05, this.level.cellSize * 1.05));
      const iceMat = track(
        new THREE.MeshPhysicalMaterial({
          color: 0x67c8ff,
          emissive: 0x1e6091,
          emissiveIntensity: 0.25,
          roughness: 0.08,
          metalness: 0.1,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.84,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      const iceMesh = new THREE.InstancedMesh(iceGeo, iceMat, iceCells.length);
      iceMesh.receiveShadow = true;
      iceCells.forEach((cellIdx, i) => {
        const cell = this.level.cells[cellIdx];
        _euler.set(-Math.PI / 2, 0, 0);
        _quat.setFromEuler(_euler);
        _scale.set(1, 1, 1);
        _mat4.compose(_pos.set(cell.worldX, 0.015, cell.worldZ), _quat, _scale);
        iceMesh.setMatrixAt(i, _mat4);
      });
      iceMesh.instanceMatrix.needsUpdate = true;
      iceMesh.computeBoundingSphere();
      this.worldGroup.add(iceMesh);
    }

    // 5. Instanced Snow Grid (1 draw call for all road snow!)
    const roadCount = this.level.roadCellIndices.length;
    const snowGeo = track(new THREE.BoxGeometry(this.level.cellSize * 0.98, 0.28, this.level.cellSize * 0.98));
    snowGeo.translate(0, 0.14, 0);
    const snowMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf4f9ff,
        roughness: 0.88,
        metalness: 0.02,
      })
    );
    const snowInstanced = new THREE.InstancedMesh(snowGeo, snowMat, roadCount);
    snowInstanced.receiveShadow = true;
    snowInstanced.castShadow = false;
    snowInstanced.frustumCulled = false;

    this.snowAnimScale = new Float32Array(roadCount);
    this.snowCellMap = new Array(roadCount);
    this.snowIndexByCell = new Int32Array(this.level.cells.length).fill(-1);

    for (let i = 0; i < roadCount; i++) {
      const cellIdx = this.level.roadCellIndices[i];
      const cell = this.level.cells[cellIdx];
      this.snowCellMap[i] = cellIdx;
      this.snowIndexByCell[cellIdx] = i;
      this.snowAnimScale[i] = 1.0;

      const isDeep = cell.snowDepth >= 2;
      const heightScale = cell.isIce ? 0.34 : isDeep ? (cell.isGolden ? 2.25 : 1.95) : 0.78;
      _pos.set(cell.worldX, 0.025, cell.worldZ);
      _quat.identity();
      _scale.set(cell.isIce ? 0.88 : 1.02, heightScale, cell.isIce ? 0.88 : 1.02);
      _mat4.compose(_pos, _quat, _scale);
      snowInstanced.setMatrixAt(i, _mat4);
      const tint = cell.isGolden ? 0xffe28a : cell.isIce ? 0xbbe4ff : isDeep ? 0xddeeff : 0xf4f9ff;
      snowInstanced.setColorAt(i, _color.setHex(tint));
    }
    snowInstanced.instanceMatrix.needsUpdate = true;
    if (snowInstanced.instanceColor) snowInstanced.instanceColor.needsUpdate = true;
    this.snowInstanced = snowInstanced;
    this.worldGroup.add(snowInstanced);

    // 6. Player Snowplow Rig
    this.rebuildPlowMesh();

    // Warm up shaders once on hardware GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / h;
    this.camera.left = (-this.frustumSize * aspect) / 2;
    this.camera.right = (this.frustumSize * aspect) / 2;
    this.camera.top = this.frustumSize / 2;
    this.camera.bottom = -this.frustumSize / 2;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.phase === 'playing') {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      this.heldKeys.add(e.code);
      this.audio.unlock();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.heldKeys.clear();
  };

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (this.phase === 'title') {
      this.updateTitleCamera(dt);
      this.updateSnowfall(dt);
      this.updateBeaconLights(now * 0.001);
    } else if (this.phase === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      } else {
        this.updateGameplay(dt, now * 0.001);
      }
      this.updateSnowfall(dt);
      this.updateParticles(dt);
      this.updateSnowAnimations(dt);
      this.updateBeaconLights(now * 0.001);
      this.updateFollowCamera(dt);
    } else {
      // Paused or modal
      this.updateSnowfall(dt * 0.35);
      this.updateBeaconLights(now * 0.001);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  }

  private updateTitleCamera(dt: number): void {
    this.titleOrbitAngle += dt * 0.14;
    const radius = 34;
    const cx = Math.cos(this.titleOrbitAngle) * radius;
    const cz = Math.sin(this.titleOrbitAngle) * radius;
    this.camera.position.set(cx, 25, cz);
    this.camera.lookAt(-2, 0.5, 0);
  }

  private updateBeaconLights(timeSec: number): void {
    if (!this.plowRig) return;
    const flash = Math.sin(timeSec * 9.0) * 0.5 + 0.5;
    this.plowRig.beaconDomes.forEach((dome, idx) => {
      const mat = dome.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = idx === 0 ? 0.6 + flash * 2.2 : 0.6 + (1 - flash) * 2.2;
    });
  }

  private updateSnowfall(dt: number): void {
    const pos = this.snowfallPositions;
    const count = pos.length / 3;
    const stormMult = this.level?.isHard ? 1.5 : 1.0;
    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      pos[idx + 1] -= (2.2 + (i % 4) * 0.4) * stormMult * dt;
      pos[idx] += Math.sin(pos[idx + 1] * 0.6 + i) * 0.55 * stormMult * dt;
      if (pos[idx + 1] < 0) {
        pos[idx + 1] = 17.5;
        pos[idx] = this.camTargetX + (Math.random() - 0.5) * 56;
        pos[idx + 2] = this.camTargetZ + (Math.random() - 0.5) * 56;
      }
    }
    this.snowfallPoints.geometry.attributes.position.needsUpdate = true;
  }

  private updateParticles(dt: number): void {
    let anyUpdated = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyUpdated = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _scale.setScalar(0);
        _mat4.compose(_pos.set(0, -10, 0), _quat.identity(), _scale);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }

      p.vy -= 14.5 * dt; // Gravity
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.06) {
        p.y = 0.06;
        p.vy *= -0.25;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }

      const t = p.life / p.maxLife;
      const s = p.size * (0.4 + 0.75 * t);
      _pos.set(p.x, p.y, p.z);
      _quat.identity();
      _scale.setScalar(s);
      _mat4.compose(_pos, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.setHex(p.colorHex));
    }

    if (anyUpdated) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateSnowAnimations(dt: number): void {
    if (!this.snowInstanced || this.animatingSnowIndices.length === 0) return;

    let writeIdx = 0;
    for (let k = 0; k < this.animatingSnowIndices.length; k++) {
      const i = this.animatingSnowIndices[k];
      const cell = this.level.cells[this.snowCellMap[i]];
      const nextScale = Math.max(0, this.snowAnimScale[i] - dt * 8.0);
      this.snowAnimScale[i] = nextScale;

      if (nextScale <= 0.001) {
        this.snowAnimScale[i] = 0;
        _pos.set(cell.worldX, -20, cell.worldZ);
        _quat.identity();
        _scale.set(0, 0, 0);
      } else {
        _pos.set(cell.worldX, 0.025, cell.worldZ);
        _quat.identity();
        const baseY = cell.initialSnow >= 2 ? (cell.isGolden ? 2.25 : 1.95) : 0.78;
        _scale.set(
          1.02 * (0.6 + 0.4 * nextScale),
          nextScale * baseY,
          1.02 * (0.6 + 0.4 * nextScale)
        );
        this.animatingSnowIndices[writeIdx++] = i;
      }

      _mat4.compose(_pos, _quat, _scale);
      this.snowInstanced.setMatrixAt(i, _mat4);
    }

    this.animatingSnowIndices.length = writeIdx;
    this.snowInstanced.instanceMatrix.needsUpdate = true;
  }

  private updateFollowCamera(dt: number): void {
    const fwdX = Math.sin(this.plowYaw);
    const fwdZ = Math.cos(this.plowYaw);
    const speed = Math.hypot(this.velX, this.velZ);
    const lead = Math.min(2.4, speed * 0.14);

    this.camTargetX = THREE.MathUtils.damp(this.camTargetX, this.plowX + fwdX * lead, 9.0, dt);
    this.camTargetZ = THREE.MathUtils.damp(this.camTargetZ, this.plowZ + fwdZ * lead, 9.0, dt);

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTrauma > 0.001) {
      const mag = this.shakeTrauma * this.shakeTrauma * 0.22;
      shakeX = (Math.random() * 2 - 1) * mag;
      shakeY = (Math.random() * 2 - 1) * mag;
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.8);
    }

    this.camera.position.set(
      this.camTargetX + _camOffset.x + shakeX,
      _camOffset.y + shakeY,
      this.camTargetZ + _camOffset.z
    );
    this.camera.lookAt(this.camTargetX + shakeX * 0.3, 0.4, this.camTargetZ + shakeY * 0.3);
  }

  private updateGameplay(dt: number, _timeSec: number): void {
    // 1. Timer countdown — when time expires, stage clears if clearedPct >= targetPct
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 0) {
      const currentPct = (this.clearedSnowWeight / Math.max(1, this.level.totalSnowWeight)) * 100;
      const passedQuota = Math.floor(currentPct + 0.0001) >= this.level.targetPct;
      this.finishRound(passedQuota, false);
      return;
    }

    // 2. Read held inputs
    const throttle =
      (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') ? 1 : 0) -
      (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') ? 1 : 0);
    const steerInput =
      (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') ? 1 : 0) -
      (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') ? 1 : 0);
    const wantBoost = this.heldKeys.has('Space');

    // 3. Boost & upgrade stats (Level 1..6 scaling)
    const maxSpeed = 12.2 + (this.upgrades.engine - 1) * 1.65;
    const boostMult = 1.42 + (this.upgrades.boost - 1) * 0.11;
    const boostDrain = Math.max(0.24, 0.58 - (this.upgrades.boost - 1) * 0.06);
    const boostRegen = 0.24 + (this.upgrades.boost - 1) * 0.065;

    let isBoosting = false;
    if (wantBoost && this.boostEnergy > 0.05 && this.boostCooldown <= 0 && throttle >= 0) {
      isBoosting = true;
      this.boostEnergy = Math.max(0, this.boostEnergy - boostDrain * dt);
      if (this.boostEnergy <= 0.01) {
        this.boostCooldown = 0.65;
      }
      if (!this.wasBoosting) {
        this.audio.playBoostIgnite();
        this.shakeTrauma = Math.min(0.4, this.shakeTrauma + 0.18);
      }
    } else {
      this.boostCooldown = Math.max(0, this.boostCooldown - dt);
      this.boostEnergy = Math.min(1, this.boostEnergy + boostRegen * dt);
    }
    this.wasBoosting = isBoosting;

    // 4. Vehicle kinematics (forward + lateral velocity with real ice slide physics!)
    const fwdX = Math.sin(this.plowYaw);
    const fwdZ = Math.cos(this.plowYaw);
    const rightX = Math.cos(this.plowYaw);
    const rightZ = -Math.sin(this.plowYaw);

    let forwardSpeed = this.velX * fwdX + this.velZ * fwdZ;
    let lateralSpeed = this.velX * rightX + this.velZ * rightZ;

    // Check surface under plow (check both plow center and front axle for responsive ice entry)
    const underCenter = this.getCellAt(this.plowX, this.plowZ);
    const underFront = this.getCellAt(this.plowX + fwdX * 0.85, this.plowZ + fwdZ * 0.85);
    const onIce = Boolean(underCenter?.isIce || underFront?.isIce);

    const gripRatio = (this.upgrades.grip - 1) / 5; // 0..1
    const baseAccel = (26 + (this.upgrades.engine - 1) * 3.4) * (isBoosting ? boostMult : 1);
    const effectiveMaxSpeed = maxSpeed * (isBoosting ? boostMult : 1) * (onIce ? 1.12 : 1.0);

    if (throttle !== 0) {
      // Forward acceleration suffers tire spin on ice; braking/reversing retains clear bite so backing up never feels dead
      const iceDriveFactor =
        throttle < 0 ? 0.78 + gripRatio * 0.2 : 0.6 + gripRatio * 0.3;
      const accelRate = onIce ? baseAccel * iceDriveFactor : baseAccel;
      forwardSpeed += throttle * accelRate * dt;
    } else if (isBoosting) {
      const boostAccel = onIce ? baseAccel * (0.72 + gripRatio * 0.24) : baseAccel;
      forwardSpeed += boostAccel * 0.85 * dt;
    } else {
      // On ice, the plow coasts far before slowing down
      const coastDamp = onIce ? 0.65 + gripRatio * 1.1 : 4.6;
      forwardSpeed = THREE.MathUtils.damp(forwardSpeed, 0, coastDamp, dt);
    }

    forwardSpeed = THREE.MathUtils.clamp(forwardSpeed, -maxSpeed * 0.55, effectiveMaxSpeed);

    // Steering response: ice reduces high-speed front bite unless Heated Chains are upgraded, while keeping low-speed maneuvering smooth
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, steerInput * 0.52, 14, dt);
    const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 3.2);
    const turnDir = forwardSpeed >= -0.25 ? 1 : -1;
    const iceTurnFactor = onIce ? (Math.abs(forwardSpeed) < 4.0 ? 0.78 + gripRatio * 0.2 : 0.58 + gripRatio * 0.36) : 1.0;
    const turnRate = (2.75 + (this.upgrades.grip - 1) * 0.25) * iceTurnFactor * speedFactor;
    this.plowYaw += steerInput * turnDir * turnRate * dt;

    // Recompute basis after yaw update & damp lateral velocity (real low-friction ice slide!)
    const newFwdX = Math.sin(this.plowYaw);
    const newFwdZ = Math.cos(this.plowYaw);
    const newRightX = Math.cos(this.plowYaw);
    const newRightZ = -Math.sin(this.plowYaw);

    const lateralGrip = onIce ? 0.72 + gripRatio * 1.65 : 7.2 + (this.upgrades.grip - 1) * 0.85;
    lateralSpeed = THREE.MathUtils.damp(lateralSpeed, 0, lateralGrip, dt);

    // Turning on ice kicks the tail out into a sweeping powerslide
    if (Math.abs(steerInput) > 0 && Math.abs(forwardSpeed) > 4.5) {
      const slipStrength = onIce ? 0.58 - gripRatio * 0.22 : 0.16;
      lateralSpeed += -steerInput * Math.abs(forwardSpeed) * slipStrength * dt * 5.0;
    }

    this.velX = newFwdX * forwardSpeed + newRightX * lateralSpeed;
    this.velZ = newFwdZ * forwardSpeed + newRightZ * lateralSpeed;

    // Integrate position
    this.plowX += this.velX * dt;
    this.plowZ += this.velZ * dt;

    // 5. Curb, Cutout & Town Boundary Collisions
    this.resolveCollisions();

    // 6. Snow Clearing at Blade Position (Blade Width + Thermal Coil melt aura)
    const bladeDist = 1.68;
    const bladeX = this.plowX + newFwdX * bladeDist;
    const bladeZ = this.plowZ + newFwdZ * bladeDist;
    const thermalAura = (this.upgrades.thermal - 1) * 0.24;
    const bladeHalfWidth = 1.16 + (this.upgrades.blade - 1) * 0.22 + thermalAura;
    const isDrifting = (Math.abs(lateralSpeed) > 1.65 || onIce) && Math.abs(forwardSpeed) > 3.8;

    const clearedResult = this.clearSnowUnderBlade(bladeX, bladeZ, bladeHalfWidth, newFwdX, newFwdZ, isDrifting);

    if (clearedResult.deepCount > 0 && !isBoosting) {
      // Smooth dt-scaled resistance in deep snowbanks (reduced by Alpine Torque & Thermal Coil)
      const engineRelief = (this.upgrades.engine - 1) * 0.78 + (this.upgrades.thermal - 1) * 0.45;
      const slowLambda = Math.max(0.8, 6.0 - engineRelief);
      this.velX = THREE.MathUtils.damp(this.velX, this.velX * 0.62, slowLambda, dt);
      this.velZ = THREE.MathUtils.damp(this.velZ, this.velZ * 0.62, slowLambda, dt);
    }

    // Spawn crisp cyan ice shavings under tires when sliding on ice!
    if (onIce && Math.hypot(this.velX, this.velZ) > 3.5 && Math.random() < 0.72) {
      const side = Math.random() > 0.5 ? 0.78 : -0.78;
      this.spawnParticle(
        this.plowX + newRightX * side,
        0.12,
        this.plowZ + newRightZ * side,
        -this.velX * 0.22 + (Math.random() - 0.5) * 2.2,
        1.6 + Math.random() * 1.4,
        -this.velZ * 0.22 + (Math.random() - 0.5) * 2.2,
        0.32,
        0.75,
        0x7dd3fc
      );
    }

    // 7. Combo Timer Decay
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer <= 0 && this.combo > 1) {
        this.combo = 1;
        this.comboProgress = 0;
      }
    }

    // 8. Visual Rig Kinematics (wheels, steering, tilt squash-and-stretch, boost glow)
    if (this.plowRig) {
      this.plowRig.group.position.set(this.plowX, 0, this.plowZ);
      this.plowRig.group.rotation.y = this.plowYaw;

      this.wheelSpinAngle += forwardSpeed * dt * 2.5;
      for (const w of this.plowRig.wheels) {
        if (w.isFront) {
          w.pivot.rotation.y = this.steerAngle * 0.75;
        }
        w.spin.rotation.x = this.wheelSpinAngle;
      }

      const targetPitch = -throttle * 0.055 - (isBoosting ? 0.05 : 0);
      const targetRoll = steerInput * Math.min(1, Math.abs(forwardSpeed) / 10) * 0.09;
      this.pitchTilt = THREE.MathUtils.damp(this.pitchTilt, targetPitch, 10, dt);
      this.rollTilt = THREE.MathUtils.damp(this.rollTilt, targetRoll, 10, dt);
      this.plowRig.bodyTiltGroup.rotation.x = this.pitchTilt;
      this.plowRig.bodyTiltGroup.rotation.z = this.rollTilt;

      this.plowRig.boostGlowMat.emissiveIntensity = isBoosting ? 2.8 : 0.25;
    }

    // Exhaust / Boost Sparks
    if (isBoosting && Math.random() < 0.85) {
      const rx = this.plowX - newFwdX * 1.6 + (Math.random() - 0.5) * 0.5;
      const rz = this.plowZ - newFwdZ * 1.6 + (Math.random() - 0.5) * 0.5;
      this.spawnParticle(rx, 0.68, rz, -newFwdX * 4.5, 1.4 + Math.random() * 1.5, -newFwdZ * 4.5, 0.34, 0.95, 0x38bdf8);
    } else if (Math.abs(forwardSpeed) > 2.5 && Math.random() < 0.32) {
      this.spawnParticle(
        this.plowX - newFwdX * 0.3 - newRightX * 0.6,
        1.82,
        this.plowZ - newFwdZ * 0.3 - newRightZ * 0.6,
        (Math.random() - 0.5) * 0.6,
        2.1 + Math.random() * 0.8,
        (Math.random() - 0.5) * 0.6,
        0.55,
        0.75,
        0xdbeafe
      );
    }

    // Update continuous synth audio
    const totalSpeed = Math.hypot(this.velX, this.velZ);
    this.audio.updateContinuous(
      true,
      totalSpeed / 14,
      clearedResult.totalWeight > 0 ? 1 : 0,
      isBoosting
    );

    // Check quota chime & instant 100% clear condition
    const clearedPct = Math.min(100, (this.clearedSnowWeight / Math.max(1, this.level.totalSnowWeight)) * 100);
    if (!this.quotaChimePlayed && Math.floor(clearedPct + 0.0001) >= this.level.targetPct) {
      this.quotaChimePlayed = true;
      this.audio.playComboChime(7);
    }

    if (this.clearedSnowWeight >= this.level.totalSnowWeight) {
      this.finishRound(true, true);
      return;
    }

    // Throttled HUD snapshot push (~20Hz)
    const now = performance.now();
    if (now - this.lastHudPush > 50) {
      this.pushHud(false, isDrifting, onIce, isBoosting, totalSpeed);
      this.lastHudPush = now;
    }
  }

  private getCellAt(wx: number, wz: number): SnowCell | null {
    const startCoord = -(this.level.gridCount * this.level.cellSize) * 0.5;
    const ix = Math.floor((wx - startCoord) / this.level.cellSize);
    const iz = Math.floor((wz - startCoord) / this.level.cellSize);
    if (ix < 0 || ix >= this.level.gridCount || iz < 0 || iz >= this.level.gridCount) {
      return null;
    }
    return this.level.cells[iz * this.level.gridCount + ix];
  }

  private clearSnowUnderBlade(
    bladeX: number,
    bladeZ: number,
    radius: number,
    fwdX: number,
    fwdZ: number,
    isDrifting: boolean
  ): { totalWeight: number; deepCount: number } {
    const startCoord = -(this.level.gridCount * this.level.cellSize) * 0.5;
    const minIx = Math.max(0, Math.floor((bladeX - radius - startCoord) / this.level.cellSize));
    const maxIx = Math.min(this.level.gridCount - 1, Math.floor((bladeX + radius - startCoord) / this.level.cellSize));
    const minIz = Math.max(0, Math.floor((bladeZ - radius - startCoord) / this.level.cellSize));
    const maxIz = Math.min(this.level.gridCount - 1, Math.floor((bladeZ + radius - startCoord) / this.level.cellSize));

    const rSq = radius * radius;
    const bodyRadius = Math.max(radius, 1.24);
    const bodyRSq = bodyRadius * bodyRadius;
    let totalWeight = 0;
    let deepCount = 0;

    // Also include chassis footprint slightly behind blade so tight turns & curb corners sweep 100% cleanly
    const bodyX = bladeX - fwdX * 1.1;
    const bodyZ = bladeZ - fwdZ * 1.1;

    for (let iz = minIz; iz <= maxIz; iz++) {
      for (let ix = minIx; ix <= maxIx; ix++) {
        const cellIdx = iz * this.level.gridCount + ix;
        const cell = this.level.cells[cellIdx];
        if (!cell.isRoad || cell.snowDepth <= 0) continue;

        const d1 = (cell.worldX - bladeX) ** 2 + (cell.worldZ - bladeZ) ** 2;
        const d2 = (cell.worldX - bodyX) ** 2 + (cell.worldZ - bodyZ) ** 2;
        if (d1 > rSq && d2 > bodyRSq) continue;

        const w = cell.snowDepth;
        cell.snowDepth = 0;
        this.clearedSnowWeight += w;
        totalWeight += w;
        if (w >= 2) deepCount++;

        const instIdx = this.snowIndexByCell[cellIdx];
        if (instIdx >= 0) {
          this.animatingSnowIndices.push(instIdx);
        }

        // Score, Coins (for golden drifts), & Combo progression
        const basePts = cell.isGolden ? 85 : w >= 2 ? 28 + (this.upgrades.thermal - 1) * 4 : 12;
        const driftBonus = isDrifting ? 1.5 : 1.0;
        this.score += Math.round(basePts * this.combo * driftBonus);
        if (cell.isGolden) {
          const goldenPayout = 12 + (this.upgrades.magnet - 1) * 3;
          this.coins += goldenPayout;
          this.goldenCoinsEarned += goldenPayout;
        }

        const maxComboCap = 10 + (this.upgrades.magnet - 1);
        const maxComboWindow = 2.4 + (this.upgrades.grip - 1) * 0.35;
        this.comboTimer = maxComboWindow;
        const magnetBoost = 1 + (this.upgrades.magnet - 1) * 0.14;
        this.comboProgress += (w * (isDrifting ? 1.85 : 1.0) + (cell.isGolden ? 2.5 : 0)) * magnetBoost;

        if (this.comboProgress >= 7.5 && this.combo < maxComboCap) {
          this.comboProgress = 0;
          this.combo++;
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          this.audio.playComboChime(this.combo);
        }

        // Spawn crisp flying snow spray off blade edges
        const sideSign = Math.random() > 0.5 ? 1 : -1;
        const sideX = -fwdZ * sideSign;
        const sideZ = fwdX * sideSign;
        const burstCount = cell.isGolden ? 4 : w >= 2 ? 2 : 1;
        for (let b = 0; b < burstCount; b++) {
          this.spawnParticle(
            cell.worldX + (Math.random() - 0.5) * 0.4,
            0.35,
            cell.worldZ + (Math.random() - 0.5) * 0.4,
            sideX * (3.2 + Math.random() * 3.5) + fwdX * 1.5,
            3.2 + Math.random() * (w >= 2 ? 3.8 : 2.2),
            sideZ * (3.2 + Math.random() * 3.5) + fwdZ * 1.5,
            0.42 + Math.random() * 0.25,
            cell.isGolden ? 1.35 : w >= 2 ? 1.25 : 0.9,
            cell.isGolden ? 0xffd15c : w >= 2 ? 0xdbeafe : 0xffffff
          );
        }
      }
    }

    if (totalWeight > 0) {
      const speedRatio = Math.hypot(this.velX, this.velZ) / 14;
      this.audio.playSnowCrunch(deepCount > 0, speedRatio);
      if (deepCount > 0) {
        // Gentle capped rumble so deep snow never causes violent camera stutter
        this.shakeTrauma = Math.max(this.shakeTrauma, 0.16);
      }
    }

    return { totalWeight, deepCount };
  }

  private resolveCollisions(): void {
    const plowRadius = 1.08;
    const limitX = this.level.halfW - plowRadius;
    const limitZ = this.level.halfD - plowRadius;
    let bumped = false;
    let impactSpeed = 0;

    // Outer perimeter snowbank bounds
    if (this.plowX < -limitX) {
      impactSpeed = Math.max(impactSpeed, Math.abs(this.velX));
      this.plowX = -limitX;
      this.velX = Math.max(0, -this.velX * 0.25);
      bumped = true;
    } else if (this.plowX > limitX) {
      impactSpeed = Math.max(impactSpeed, Math.abs(this.velX));
      this.plowX = limitX;
      this.velX = Math.min(0, -this.velX * 0.25);
      bumped = true;
    }

    if (this.plowZ < -limitZ) {
      impactSpeed = Math.max(impactSpeed, Math.abs(this.velZ));
      this.plowZ = -limitZ;
      this.velZ = Math.max(0, -this.velZ * 0.25);
      bumped = true;
    } else if (this.plowZ > limitZ) {
      impactSpeed = Math.max(impactSpeed, Math.abs(this.velZ));
      this.plowZ = limitZ;
      this.velZ = Math.min(0, -this.velZ * 0.25);
      bumped = true;
    }

    const resolveBox = (rect: Rect) => {
      const closestX = THREE.MathUtils.clamp(this.plowX, rect.minX, rect.maxX);
      const closestZ = THREE.MathUtils.clamp(this.plowZ, rect.minZ, rect.maxZ);
      const dx = this.plowX - closestX;
      const dz = this.plowZ - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < plowRadius * plowRadius) {
        const dist = Math.sqrt(distSq);
        let nx = 0;
        let nz = 0;
        let overlap = 0;
        if (dist > 0.0001) {
          nx = dx / dist;
          nz = dz / dist;
          overlap = plowRadius - dist;
        } else {
          const dLeft = Math.abs(this.plowX - rect.minX);
          const dRight = Math.abs(rect.maxX - this.plowX);
          const dTop = Math.abs(this.plowZ - rect.minZ);
          const dBot = Math.abs(rect.maxZ - this.plowZ);
          const minD = Math.min(dLeft, dRight, dTop, dBot);
          if (minD === dLeft) nx = -1;
          else if (minD === dRight) nx = 1;
          else if (minD === dTop) nz = -1;
          else nz = 1;
          overlap = plowRadius;
        }

        this.plowX += nx * overlap;
        this.plowZ += nz * overlap;

        const vn = this.velX * nx + this.velZ * nz;
        if (vn < 0) {
          impactSpeed = Math.max(impactSpeed, -vn);
          this.velX -= 1.25 * vn * nx;
          this.velZ -= 1.25 * vn * nz;
          bumped = true;
        }
      }
    };

    // Forest cutouts & town block curb AABB vs Circle resolution
    for (const cut of this.level.cutouts) {
      resolveBox(cut);
    }
    for (const blk of this.level.blocks) {
      resolveBox(blk);
    }

    if (bumped && impactSpeed > 6.8) {
      this.audio.playCurbBump();
      this.shakeTrauma = Math.min(0.45, this.shakeTrauma + 0.22);
    }
  }

  private finishRound(success: boolean, clearedEarly: boolean): void {
    this.setPhase(success ? 'round_clear' : 'game_over');
    this.audio.playRoundClear(success);

    const isFullClear = clearedEarly || this.clearedSnowWeight >= this.level.totalSnowWeight;
    const rawClearedPct = Math.min(100, (this.clearedSnowWeight / Math.max(1, this.level.totalSnowWeight)) * 100);
    const displayClearedPct = isFullClear ? 100 : Math.floor(rawClearedPct + 0.0001);
    const timeBonus = success ? Math.round(this.timeRemaining * 22) : 0;
    const fullClearBonus = isFullClear ? 350 : 0;
    this.score += timeBonus + fullClearBonus;

    const roundScore = this.score - this.roundStartScore;
    const hardCoinBonus = this.level.isHard ? 45 : 0;
    const endBonusCoins = success
      ? Math.round(85 + hardCoinBonus + this.timeRemaining * 2.8 + this.maxCombo * 8 + (isFullClear ? 65 : 0))
      : Math.round(displayClearedPct * 0.45);
    this.coins += endBonusCoins;
    const coinsEarned = this.goldenCoinsEarned + endBonusCoins;

    let stars = 0;
    if (success) {
      stars = 1;
      if (isFullClear || displayClearedPct >= Math.min(98, this.level.targetPct + 6)) stars = 2;
      if (isFullClear || (displayClearedPct >= 95 && this.maxCombo >= 4)) stars = 3;
    }

    this.pushHud(true);
    this.callbacks.onRoundEnd({
      round: this.round,
      districtName: this.level.districtName,
      isHard: this.level.isHard,
      clearedEarly: isFullClear,
      clearedPct: displayClearedPct,
      targetPct: this.level.targetPct,
      timeBonus,
      fullClearBonus,
      roundScore,
      coinsEarned,
      maxCombo: this.maxCombo,
      stars,
      success,
    });
  }

  private pushHud(
    force: boolean,
    isDrifting = false,
    isOnIce = false,
    isBoosting = false,
    speed = 0
  ): void {
    const rawClearedPct = Math.min(100, (this.clearedSnowWeight / Math.max(1, this.level.totalSnowWeight)) * 100);
    const clearedPct =
      this.clearedSnowWeight >= this.level.totalSnowWeight ? 100 : Math.floor(rawClearedPct + 0.0001);
    const maxComboWindow = 2.4 + (this.upgrades.grip - 1) * 0.35;
    if (!force && this.disposed) return;

    this.callbacks.onHudUpdate({
      round: this.round,
      districtName: this.level.districtName,
      isHard: this.level.isHard,
      timeRemaining: this.timeRemaining,
      totalTime: this.level.timeLimit,
      clearedPct,
      targetPct: this.level.targetPct,
      quotaMet: clearedPct >= this.level.targetPct,
      score: this.score,
      coins: this.coins,
      combo: this.combo,
      comboTimerRatio: this.combo > 1 ? Math.min(1, this.comboTimer / maxComboWindow) : 0,
      boostRatio: this.boostEnergy,
      isDrifting,
      isOnIce,
      isBoosting,
      speedKmh: Math.round(speed * 3.4),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);

    this.clearWorld();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.snowfallPoints.geometry.dispose();
    (this.snowfallPoints.material as THREE.Material).dispose();

    this.textures.dispose();
    this.envMap?.dispose();
    this.audio.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
