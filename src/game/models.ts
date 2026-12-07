import * as THREE from 'three';
import { UpgradeLevels } from './types';

export interface PlowRig {
  group: THREE.Group;
  bodyTiltGroup: THREE.Group;
  bladeGroup: THREE.Group;
  wheels: { pivot: THREE.Group; spin: THREE.Object3D; isFront: boolean }[];
  beaconDomes: THREE.Mesh[];
  boostGlowMat: THREE.MeshStandardMaterial;
  exhaustTip: THREE.Object3D;
  dispose: () => void;
}

export function buildPlowRig(upgrades: UpgradeLevels, contactShadowMap: THREE.Texture): PlowRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const group = new THREE.Group();
  const bodyTiltGroup = new THREE.Group();
  group.add(bodyTiltGroup);

  // Materials with strong roughness/metalness contrast
  const chassisMat = track(
    new THREE.MeshStandardMaterial({ color: 0x222936, roughness: 0.82, metalness: 0.35 })
  );
  const paintMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe95d28,
      roughness: 0.32,
      metalness: 0.15,
      clearcoat: 0.75,
      clearcoatRoughness: 0.18,
    })
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x3b4557, roughness: 0.4, metalness: 0.78 })
  );
  const chromeMat = track(
    new THREE.MeshStandardMaterial({ color: 0xdce5f2, roughness: 0.16, metalness: 0.94 })
  );
  const glassMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1b2b3c, roughness: 0.08, metalness: 0.85 })
  );
  const tireMat = track(
    new THREE.MeshStandardMaterial({ color: 0x191d24, roughness: 0.92, metalness: 0.05 })
  );
  const hazardYellowMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf6b932, roughness: 0.35, metalness: 0.2 })
  );
  const headlightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff3cc,
      emissive: 0xffd578,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    })
  );
  const tailLightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xff4b4b,
      emissive: 0xe62e2e,
      emissiveIntensity: 1.2,
      roughness: 0.25,
    })
  );
  const beaconMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffaa2b,
      emissive: 0xff8c1a,
      emissiveIntensity: 1.8,
      roughness: 0.18,
    })
  );
  const boostGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.2,
      roughness: 0.3,
    })
  );

  // Contact shadow grounding plane
  const shadowGeo = track(new THREE.PlaneGeometry(3.8, 4.4));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.6,
    })
  );
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  group.add(shadowPlane);

  // 1. Primary chassis frame (bottom-center grounded above wheel radius)
  const frameGeo = track(new THREE.BoxGeometry(1.48, 0.28, 2.75));
  const frameMesh = new THREE.Mesh(frameGeo, chassisMat);
  frameMesh.position.set(0, 0.44, 0);
  frameMesh.castShadow = true;
  frameMesh.receiveShadow = true;
  bodyTiltGroup.add(frameMesh);

  // Front & rear bumpers
  const bumperGeo = track(new THREE.BoxGeometry(1.64, 0.22, 0.24));
  const rearBumper = new THREE.Mesh(bumperGeo, darkMetalMat);
  rearBumper.position.set(0, 0.44, -1.36);
  rearBumper.castShadow = true;
  bodyTiltGroup.add(rearBumper);

  // 2. Beveled Cab Silhouette (ExtrudeGeometry)
  const cabShape = new THREE.Shape();
  cabShape.moveTo(-0.55, 0);
  cabShape.lineTo(0.85, 0);
  cabShape.lineTo(0.85, 0.45);
  cabShape.lineTo(0.45, 0.56);
  cabShape.lineTo(0.24, 1.08);
  cabShape.lineTo(-0.52, 1.08);
  cabShape.lineTo(-0.55, 0.45);
  cabShape.closePath();

  const cabGeo = track(
    new THREE.ExtrudeGeometry(cabShape, {
      depth: 1.36,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.06,
      bevelSegments: 2,
    })
  );
  cabGeo.center();
  // Rotate so X-profile aligns along Z (forward = +Z)
  cabGeo.rotateY(-Math.PI / 2);

  const cabMesh = new THREE.Mesh(cabGeo, paintMat);
  cabMesh.position.set(0, 1.06, 0.32);
  cabMesh.castShadow = true;
  cabMesh.receiveShadow = true;
  bodyTiltGroup.add(cabMesh);

  // Windshield + side cabin windows
  const windshieldGeo = track(new THREE.BoxGeometry(1.22, 0.42, 0.14));
  const windshield = new THREE.Mesh(windshieldGeo, glassMat);
  windshield.position.set(0, 1.24, 0.72);
  windshield.rotation.x = -0.36;
  bodyTiltGroup.add(windshield);

  const sideWinGeo = track(new THREE.BoxGeometry(1.48, 0.36, 0.56));
  const sideWin = new THREE.Mesh(sideWinGeo, glassMat);
  sideWin.position.set(0, 1.24, 0.22);
  bodyTiltGroup.add(sideWin);

  // Front grille & twin warm headlights
  const grilleGeo = track(new THREE.BoxGeometry(0.86, 0.34, 0.08));
  const grille = new THREE.Mesh(grilleGeo, chromeMat);
  grille.position.set(0, 0.78, 1.15);
  bodyTiltGroup.add(grille);

  const headlightGeo = track(new THREE.BoxGeometry(0.22, 0.15, 0.08));
  [-0.54, 0.54].forEach((hx) => {
    const hl = new THREE.Mesh(headlightGeo, headlightMat);
    hl.position.set(hx, 0.82, 1.15);
    bodyTiltGroup.add(hl);
  });

  // Tail lights
  const tailGeo = track(new THREE.BoxGeometry(0.2, 0.12, 0.08));
  [-0.56, 0.56].forEach((tx) => {
    const tl = new THREE.Mesh(tailGeo, tailLightMat);
    tl.position.set(tx, 0.58, -1.44);
    bodyTiltGroup.add(tl);
  });

  // 3. Rear Salt Hopper & Engine Upgrade Visuals
  const hopperGeo = track(new THREE.BoxGeometry(1.36, 0.58, 1.05));
  const hopper = new THREE.Mesh(hopperGeo, darkMetalMat);
  hopper.position.set(0, 0.85, -0.78);
  hopper.castShadow = true;
  hopper.receiveShadow = true;
  bodyTiltGroup.add(hopper);

  // Hopper yellow stripe / cap
  const hopperCapGeo = track(new THREE.BoxGeometry(1.42, 0.1, 1.1));
  const hopperCap = new THREE.Mesh(hopperCapGeo, upgrades.engine >= 2 ? hazardYellowMat : paintMat);
  hopperCap.position.set(0, 1.16, -0.78);
  hopperCap.castShadow = true;
  bodyTiltGroup.add(hopperCap);

  // Nitro / Boost Twin Thruster Canisters at rear (scale up with boost upgrade)
  const canisterRadius = 0.13 + (upgrades.boost - 1) * 0.025;
  const canisterGeo = track(new THREE.CylinderGeometry(canisterRadius, canisterRadius, 0.56, 12));
  [-0.36, 0.36].forEach((cx) => {
    const canister = new THREE.Mesh(canisterGeo, chromeMat);
    canister.rotation.x = Math.PI / 2;
    canister.position.set(cx, 0.68, -1.35);
    canister.castShadow = true;
    bodyTiltGroup.add(canister);

    const nozzleGeo = track(new THREE.CylinderGeometry(canisterRadius * 0.72, canisterRadius * 0.95, 0.14, 12));
    const nozzle = new THREE.Mesh(nozzleGeo, boostGlowMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(cx, 0.68, -1.64);
    bodyTiltGroup.add(nozzle);
  });

  // Vertical Exhaust Stack
  const stackGeo = track(new THREE.CylinderGeometry(0.06, 0.075, 0.92, 10));
  const stack = new THREE.Mesh(stackGeo, chromeMat);
  stack.position.set(-0.62, 1.32, -0.22);
  stack.castShadow = true;
  bodyTiltGroup.add(stack);

  const exhaustTip = new THREE.Object3D();
  exhaustTip.position.set(-0.62, 1.82, -0.22);
  bodyTiltGroup.add(exhaustTip);

  // 4. Roof Beacon Bar
  const barBaseGeo = track(new THREE.BoxGeometry(0.92, 0.07, 0.24));
  const barBase = new THREE.Mesh(barBaseGeo, darkMetalMat);
  barBase.position.set(0, 1.66, 0.18);
  bodyTiltGroup.add(barBase);

  const domeGeo = track(new THREE.CylinderGeometry(0.09, 0.11, 0.14, 12));
  const beaconDomes: THREE.Mesh[] = [];
  [-0.3, 0.3].forEach((bx) => {
    const dome = new THREE.Mesh(domeGeo, beaconMat);
    dome.position.set(bx, 1.74, 0.18);
    bodyTiltGroup.add(dome);
    beaconDomes.push(dome);
  });

  // Drift Dynamo roof coil pod (visible at magnet >= 2)
  if (upgrades.magnet >= 2) {
    const dynamoMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf6b932,
        emissive: 0xd97706,
        emissiveIntensity: 0.45 + (upgrades.magnet - 2) * 0.2,
        roughness: 0.25,
        metalness: 0.75,
      })
    );
    const pod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.22, 0.2, 12)), darkMetalMat);
    pod.position.set(0, 1.72, -0.22);
    bodyTiltGroup.add(pod);
    const coil = new THREE.Mesh(track(new THREE.TorusGeometry(0.18, 0.045, 8, 16)), dynamoMat);
    coil.rotation.x = Math.PI / 2;
    coil.position.set(0, 1.82, -0.22);
    bodyTiltGroup.add(coil);
  }

  // 5. Four Rugged Snow Wheels (with heated chain accents at grip >= 2)
  const wheelPositions: Array<{ x: number; z: number; isFront: boolean }> = [
    { x: -0.82, z: 0.78, isFront: true },
    { x: 0.82, z: 0.78, isFront: true },
    { x: -0.82, z: -0.82, isFront: false },
    { x: 0.82, z: -0.82, isFront: false },
  ];
  const tireGeo = track(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 18));
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = track(new THREE.CylinderGeometry(0.21, 0.21, 0.3, 12));
  rimGeo.rotateZ(Math.PI / 2);
  const chainGeo = track(new THREE.TorusGeometry(0.385, 0.032, 6, 16));
  chainGeo.rotateY(Math.PI / 2);

  const wheels: PlowRig['wheels'] = [];
  wheelPositions.forEach((wp) => {
    const pivot = new THREE.Group();
    pivot.position.set(wp.x, 0.38, wp.z);

    const spin = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    spin.add(tire);

    const rim = new THREE.Mesh(rimGeo, upgrades.grip >= 3 ? hazardYellowMat : chromeMat);
    spin.add(rim);

    if (upgrades.grip >= 2) {
      const chain = new THREE.Mesh(chainGeo, chromeMat);
      spin.add(chain);
    }

    pivot.add(spin);
    group.add(pivot);
    wheels.push({ pivot, spin, isFront: wp.isFront });
  });

  // 6. Articulated Hydraulic Push Arms & Wide Curved Snow Blade
  const bladeGroup = new THREE.Group();
  bladeGroup.position.set(0, 0.0, 1.42);
  bodyTiltGroup.add(bladeGroup);

  const armGeo = track(new THREE.BoxGeometry(0.11, 0.11, 0.56));
  [-0.42, 0.42].forEach((ax) => {
    const arm = new THREE.Mesh(armGeo, darkMetalMat);
    arm.position.set(ax, 0.36, -0.18);
    arm.castShadow = true;
    bladeGroup.add(arm);
  });

  // Curved steel plow blade scaled cleanly by Blade upgrade level (1..6)
  const bladeWidth = 2.04 + (upgrades.blade - 1) * 0.34;
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.lineTo(0.24, 0.05);
  bladeShape.quadraticCurveTo(0.05, 0.42, 0.22, 0.72);
  bladeShape.lineTo(0.06, 0.76);
  bladeShape.quadraticCurveTo(-0.14, 0.4, 0, 0);

  const bladeGeo = track(
    new THREE.ExtrudeGeometry(bladeShape, {
      depth: bladeWidth,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    })
  );
  bladeGeo.center();
  bladeGeo.rotateY(-Math.PI / 2);

  const bladeMesh = new THREE.Mesh(bladeGeo, hazardYellowMat);
  bladeMesh.position.set(0, 0.42, 0.16);
  bladeMesh.castShadow = true;
  bladeMesh.receiveShadow = true;
  bladeGroup.add(bladeMesh);

  // Thermal Heating Coil bar along blade front (visible at thermal >= 2)
  if (upgrades.thermal >= 2) {
    const thermalMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xff8a3d,
        emissive: 0xff5a1f,
        emissiveIntensity: 0.9 + (upgrades.thermal - 2) * 0.25,
        roughness: 0.25,
      })
    );
    const coilBar = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.045, 0.045, bladeWidth * 0.94, 10)),
      thermalMat
    );
    coilBar.rotation.z = Math.PI / 2;
    coilBar.position.set(0, 0.74, 0.26);
    bladeGroup.add(coilBar);
  }

  // Steel cutting edge & side snow-wing plates
  const edgeGeo = track(new THREE.BoxGeometry(bladeWidth + 0.08, 0.1, 0.12));
  const cuttingEdge = new THREE.Mesh(edgeGeo, chromeMat);
  cuttingEdge.position.set(0, 0.12, 0.24);
  bladeGroup.add(cuttingEdge);

  const wingGeo = track(new THREE.BoxGeometry(0.08, 0.74, 0.36));
  [-bladeWidth * 0.5, bladeWidth * 0.5].forEach((wx) => {
    const wing = new THREE.Mesh(wingGeo, paintMat);
    wing.position.set(wx, 0.42, 0.22);
    wing.castShadow = true;
    bladeGroup.add(wing);
  });

  return {
    group,
    bodyTiltGroup,
    bladeGroup,
    wheels,
    beaconDomes,
    boostGlowMat,
    exhaustTip,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

// Cozy Town Cottage Builder (6-10 distinct parts, grounded at y=0)
const COTTAGE_WALL_COLORS = [0xf2e4cf, 0xd8c3a5, 0xd99b78, 0xa8c3bc, 0xe8d09a];
const COTTAGE_ROOF_COLORS = [0x8b3a3a, 0x3b536b, 0x4b6352, 0x734b38];

export function buildCottage(
  seed: number,
  width: number,
  depth: number,
  height: number
): { group: THREE.Group; dispose: () => void } {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const group = new THREE.Group();
  const wallColor = COTTAGE_WALL_COLORS[seed % COTTAGE_WALL_COLORS.length];
  const roofColor = COTTAGE_ROOF_COLORS[(seed + 1) % COTTAGE_ROOF_COLORS.length];

  const stoneMat = track(new THREE.MeshStandardMaterial({ color: 0x626b7a, roughness: 0.9, metalness: 0.05 }));
  const wallMat = track(new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.85, metalness: 0.04 }));
  const timberMat = track(new THREE.MeshStandardMaterial({ color: 0x5c3e2e, roughness: 0.8, metalness: 0.05 }));
  const roofMat = track(new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.65, metalness: 0.1 }));
  const snowRoofMat = track(new THREE.MeshStandardMaterial({ color: 0xf1f7ff, roughness: 0.92, metalness: 0.02 }));
  const windowGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffdf9e,
      emissive: 0xffad42,
      emissiveIntensity: 1.35,
      roughness: 0.25,
    })
  );
  const brickMat = track(new THREE.MeshStandardMaterial({ color: 0x994b42, roughness: 0.88, metalness: 0.05 }));

  // 1. Stone foundation plinth
  const plinthH = 0.34;
  const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(width + 0.18, plinthH, depth + 0.18)), stoneMat);
  plinth.position.y = plinthH / 2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // 2. Main Cottage Body
  const body = new THREE.Mesh(track(new THREE.BoxGeometry(width, height, depth)), wallMat);
  body.position.y = plinthH + height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // 3. Timber corner beams
  const beamGeo = track(new THREE.BoxGeometry(0.16, height + 0.04, 0.16));
  const hw = width / 2;
  const hd = depth / 2;
  [
    [-hw, -hd],
    [hw, -hd],
    [-hw, hd],
    [hw, hd],
  ].forEach(([bx, bz]) => {
    const beam = new THREE.Mesh(beamGeo, timberMat);
    beam.position.set(bx, plinthH + height / 2, bz);
    group.add(beam);
  });

  // 4. Pitched Roof + Thick Snow Cap (ExtrudeGeometry)
  const roofH = 1.45;
  const overhang = 0.28;
  const rShape = new THREE.Shape();
  rShape.moveTo(-hw - overhang, 0);
  rShape.lineTo(0, roofH);
  rShape.lineTo(hw + overhang, 0);
  rShape.closePath();

  const roofGeo = track(
    new THREE.ExtrudeGeometry(rShape, {
      depth: depth + overhang * 2,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.05,
      bevelSegments: 1,
    })
  );
  roofGeo.translate(0, 0, -(depth + overhang * 2) / 2);

  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.position.y = plinthH + height - 0.04;
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Snow blanket cap sitting atop the pitched roof
  const snowShape = new THREE.Shape();
  snowShape.moveTo(-hw - overhang - 0.05, 0.08);
  snowShape.lineTo(0, roofH + 0.14);
  snowShape.lineTo(hw + overhang + 0.05, 0.08);
  snowShape.lineTo(hw + overhang - 0.12, -0.02);
  snowShape.lineTo(0, roofH - 0.06);
  snowShape.lineTo(-hw - overhang + 0.12, -0.02);
  snowShape.closePath();

  const snowRoofGeo = track(
    new THREE.ExtrudeGeometry(snowShape, {
      depth: depth + overhang * 2 + 0.08,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2,
    })
  );
  snowRoofGeo.translate(0, 0, -(depth + overhang * 2 + 0.08) / 2);

  const snowRoofMesh = new THREE.Mesh(snowRoofGeo, snowRoofMat);
  snowRoofMesh.position.y = plinthH + height + 0.06;
  snowRoofMesh.castShadow = true;
  snowRoofMesh.receiveShadow = true;
  group.add(snowRoofMesh);

  // 5. Brick Chimney + Chimney Snow Rim
  const chimney = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 1.35, 0.46)), brickMat);
  chimney.position.set(hw * 0.45, plinthH + height + 0.88, -hd * 0.35);
  chimney.castShadow = true;
  group.add(chimney);

  const chimneyRim = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.14, 0.56)), snowRoofMat);
  chimneyRim.position.set(hw * 0.45, plinthH + height + 1.56, -hd * 0.35);
  group.add(chimneyRim);

  // 6. Warm Glowing Multi-Pane Windows on all 4 sides
  const winW = 0.54;
  const winH = 0.62;
  const winGeo = track(new THREE.BoxGeometry(winW, winH, 0.08));
  const frameGeo = track(new THREE.BoxGeometry(winW + 0.12, winH + 0.12, 0.05));

  const addWindow = (x: number, y: number, z: number, rotY: number) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    wg.rotation.y = rotY;
    const frame = new THREE.Mesh(frameGeo, timberMat);
    const pane = new THREE.Mesh(winGeo, windowGlowMat);
    pane.position.z = 0.02;
    wg.add(frame, pane);
    group.add(wg);
  };

  const wy = plinthH + height * 0.54;
  addWindow(-width * 0.25, wy, hd + 0.01, 0);
  addWindow(width * 0.25, wy, hd + 0.01, 0);
  addWindow(-width * 0.25, wy, -hd - 0.01, Math.PI);
  addWindow(width * 0.25, wy, -hd - 0.01, Math.PI);
  addWindow(hw + 0.01, wy, 0, Math.PI / 2);
  addWindow(-hw - 0.01, wy, 0, -Math.PI / 2);

  // 7. Cozy Front Door & Awning
  const door = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 1.05, 0.1)), timberMat);
  door.position.set(0, plinthH + 0.52, hd + 0.02);
  group.add(door);

  const awning = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, 0.12, 0.42)), snowRoofMat);
  awning.position.set(0, plinthH + 1.15, hd + 0.18);
  awning.rotation.x = 0.22;
  group.add(awning);

  return {
    group,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

export function buildStreetLamp(): { group: THREE.Group; dispose: () => void } {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const group = new THREE.Group();
  const ironMat = track(new THREE.MeshStandardMaterial({ color: 0x222a36, roughness: 0.45, metalness: 0.78 }));
  const glowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffe4a8,
      emissive: 0xffb84d,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    })
  );

  // 1. Flared cast-iron base
  const base = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.24, 0.38, 10)), ironMat);
  base.position.y = 0.19;
  base.castShadow = true;
  group.add(base);

  // 2. Post
  const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.09, 2.35, 8)), ironMat);
  post.position.y = 1.52;
  post.castShadow = true;
  group.add(post);

  // 3. Lantern Housing + Glowing Globe
  const lantern = new THREE.Mesh(track(new THREE.CylinderGeometry(0.2, 0.14, 0.34, 6)), glowMat);
  lantern.position.y = 2.82;
  group.add(lantern);

  // 4. Snow-topped Cap
  const cap = new THREE.Mesh(track(new THREE.ConeGeometry(0.28, 0.24, 6)), ironMat);
  cap.position.y = 3.08;
  group.add(cap);

  return {
    group,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

export function buildPineTree(): { group: THREE.Group; dispose: () => void } {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const group = new THREE.Group();
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x4f3526, roughness: 0.9, metalness: 0.02 }));
  const foliageMat = track(new THREE.MeshStandardMaterial({ color: 0x265246, roughness: 0.85, metalness: 0.04 }));
  const snowMat = track(new THREE.MeshStandardMaterial({ color: 0xeef6ff, roughness: 0.9, metalness: 0.02 }));

  const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.2, 0.72, 8)), trunkMat);
  trunk.position.y = 0.36;
  trunk.castShadow = true;
  group.add(trunk);

  const tiers = [
    { r: 1.05, h: 1.15, y: 1.05 },
    { r: 0.82, h: 1.0, y: 1.72 },
    { r: 0.56, h: 0.88, y: 2.32 },
  ];
  tiers.forEach((t) => {
    const cone = new THREE.Mesh(track(new THREE.ConeGeometry(t.r, t.h, 8)), foliageMat);
    cone.position.y = t.y;
    cone.castShadow = true;
    cone.receiveShadow = true;
    group.add(cone);

    const snowCap = new THREE.Mesh(track(new THREE.ConeGeometry(t.r * 0.72, t.h * 0.55, 8)), snowMat);
    snowCap.position.y = t.y + t.h * 0.25;
    snowCap.receiveShadow = true;
    group.add(snowCap);
  });

  return {
    group,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

export function buildClocktower(): { group: THREE.Group; dispose: () => void } {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const group = new THREE.Group();
  const stoneMat = track(new THREE.MeshStandardMaterial({ color: 0x677285, roughness: 0.88, metalness: 0.05 }));
  const brickMat = track(new THREE.MeshStandardMaterial({ color: 0xa45448, roughness: 0.84, metalness: 0.05 }));
  const spireMat = track(new THREE.MeshStandardMaterial({ color: 0x2d4356, roughness: 0.45, metalness: 0.35 }));
  const snowMat = track(new THREE.MeshStandardMaterial({ color: 0xf1f7ff, roughness: 0.92, metalness: 0.02 }));
  const clockGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff5d6,
      emissive: 0xffc66e,
      emissiveIntensity: 1.6,
      roughness: 0.25,
    })
  );
  const darkMetalMat = track(new THREE.MeshStandardMaterial({ color: 0x222936, roughness: 0.4, metalness: 0.8 }));

  // 1. Stepped stone pedestal
  const base = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.7, 3.2)), stoneMat);
  base.position.y = 0.35;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // 2. Brick tower shaft
  const shaft = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 4.6, 2.2)), brickMat);
  shaft.position.y = 3.0;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  group.add(shaft);

  // 3. Stone cornice collar
  const collar = new THREE.Mesh(track(new THREE.BoxGeometry(2.55, 0.32, 2.55)), stoneMat);
  collar.position.y = 5.42;
  collar.castShadow = true;
  group.add(collar);

  // 4. Clock faces on all 4 sides
  const faceGeo = track(new THREE.CylinderGeometry(0.68, 0.68, 0.14, 18));
  faceGeo.rotateX(Math.PI / 2);
  const rimGeo = track(new THREE.TorusGeometry(0.7, 0.08, 8, 18));
  const offsets: Array<[number, number, number]> = [
    [0, 1.12, 0],
    [0, -1.12, Math.PI],
    [1.12, 0, Math.PI / 2],
    [-1.12, 0, -Math.PI / 2],
  ];
  offsets.forEach(([ox, oz, ry]) => {
    const face = new THREE.Mesh(faceGeo, clockGlowMat);
    face.position.set(ox, 4.55, oz);
    face.rotation.y = ry;
    group.add(face);

    const rim = new THREE.Mesh(rimGeo, darkMetalMat);
    rim.position.set(ox * 1.03, 4.55, oz * 1.03);
    rim.rotation.y = ry;
    group.add(rim);
  });

  // 5. Steep spire & snow cap
  const spire = new THREE.Mesh(track(new THREE.ConeGeometry(1.75, 2.7, 4)), spireMat);
  spire.position.y = 6.92;
  spire.rotation.y = Math.PI / 4;
  spire.castShadow = true;
  group.add(spire);

  const spireSnow = new THREE.Mesh(track(new THREE.ConeGeometry(1.22, 1.85, 4)), snowMat);
  spireSnow.position.y = 7.4;
  spireSnow.rotation.y = Math.PI / 4;
  group.add(spireSnow);

  return {
    group,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

export function buildPlazaGazebo(): { group: THREE.Group; dispose: () => void } {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const group = new THREE.Group();
  const stoneMat = track(new THREE.MeshStandardMaterial({ color: 0x768294, roughness: 0.88, metalness: 0.04 }));
  const timberMat = track(new THREE.MeshStandardMaterial({ color: 0x624331, roughness: 0.8, metalness: 0.05 }));
  const roofMat = track(new THREE.MeshStandardMaterial({ color: 0x3b536b, roughness: 0.6, metalness: 0.12 }));
  const snowMat = track(new THREE.MeshStandardMaterial({ color: 0xf1f7ff, roughness: 0.92, metalness: 0.02 }));
  const lanternMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffe4a8,
      emissive: 0xffb347,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    })
  );

  // 1. Octagonal stone platform
  const deck = new THREE.Mesh(track(new THREE.CylinderGeometry(2.15, 2.35, 0.42, 8)), stoneMat);
  deck.position.y = 0.21;
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  // 2. Six timber pillars
  const postGeo = track(new THREE.CylinderGeometry(0.11, 0.13, 2.1, 8));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const post = new THREE.Mesh(postGeo, timberMat);
    post.position.set(Math.cos(a) * 1.65, 1.45, Math.sin(a) * 1.65);
    post.castShadow = true;
    group.add(post);
  }

  // 3. Hanging center warm lantern
  const lantern = new THREE.Mesh(track(new THREE.SphereGeometry(0.32, 12, 10)), lanternMat);
  lantern.position.y = 2.15;
  group.add(lantern);

  // 4. Conical gazebo roof + snow dome
  const roof = new THREE.Mesh(track(new THREE.ConeGeometry(2.35, 1.45, 8)), roofMat);
  roof.position.y = 3.15;
  roof.castShadow = true;
  group.add(roof);

  const roofSnow = new THREE.Mesh(track(new THREE.ConeGeometry(2.05, 1.15, 8)), snowMat);
  roofSnow.position.y = 3.38;
  group.add(roofSnow);

  return {
    group,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

