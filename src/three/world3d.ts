import * as THREE from 'three';
import type { TimeOfDayId } from '../types/character';
import { createLootCrateMesh } from './gear3d';
import { createEnvironmentTexturePack, type EnvironmentTexturePack } from './textures';

export const SEA_LEVEL = -0.78;
export const RIVER_LEVEL = -0.34;
export const ISLAND_RADIUS = 44;

/**
 * Centerline X coordinate of the winding river as a function of Z.
 * Flows from northern mountain waterfall (z = -30) out to southern sea bay (z = +42).
 */
export function riverCenterX(z: number): number {
  return 6.5 + Math.sin(z * 0.085) * 6.8 + Math.cos(z * 0.04) * 2.2;
}

export function riverHalfWidth(z: number): number {
  // Widens gracefully into an estuary as it meets the southern sea
  const estuary = THREE.MathUtils.smoothstep(z, 18, 38) * 3.4;
  return 3.1 + estuary;
}

/**
 * Smooth deterministic heightfield for the entire Battle Royale island.
 * Guarantees every tree, house, bunker, bridge, rock, and character sits flush on ground.
 */
export function groundHeightAt(x: number, z: number): number {
  const distFromCenter = Math.hypot(x * 0.94, z * 0.98);

  // Base island plateau fading smoothly underwater into the seabed
  const islandMask = 1 - THREE.MathUtils.smoothstep(distFromCenter, 28, ISLAND_RADIUS + 4);
  let h = THREE.MathUtils.lerp(-3.4, 0.25, islandMask);

  // Gentle organic meadow undulations across the habitable island
  const meadowNoise =
    Math.sin(x * 0.09) * Math.cos(z * 0.08) * 0.45 +
    Math.sin((x + z) * 0.16) * 0.18;
  h += meadowNoise * islandMask;

  // Flatten central village square (around x = -8..2, z = -4..10) so characters & houses sit cleanly
  const villageFlat = 1 - THREE.MathUtils.smoothstep(Math.hypot(x + 3.5, z - 2.5), 6.5, 13.5);
  h = THREE.MathUtils.lerp(h, 0.35, villageFlat * 0.88);

  // Northern & Northwestern Mountain Ridge (z < -12)
  const peakMain = Math.exp(-((x + 11) ** 2 / 145 + (z + 24) ** 2 / 82)) * 12.8;
  const peakEast = Math.exp(-((x - 10) ** 2 / 120 + (z + 27) ** 2 / 76)) * 11.4;
  const peakWest = Math.exp(-((x + 25) ** 2 / 95 + (z + 16) ** 2 / 95)) * 8.6;
  const peakFar = Math.exp(-((x - 2) ** 2 / 85 + (z + 31) ** 2 / 55)) * 9.8;
  h += (peakMain + peakEast + peakWest + peakFar) * THREE.MathUtils.smoothstep(ISLAND_RADIUS + 2, 22, distFromCenter);

  // Carve flat road corridor through the Tunnel (x ≈ -11, z = -34..-10)
  const tunnelRoadDist = Math.abs(x + 11);
  if (z > -35 && z < -8 && tunnelRoadDist < 3.6) {
    const roadBlend = 1 - THREE.MathUtils.smoothstep(tunnelRoadDist, 1.9, 3.6);
    const zBlend =
      THREE.MathUtils.smoothstep(z, -35, -31) *
      (1 - THREE.MathUtils.smoothstep(z, -13, -8));
    // Keep mountain roof tall over the tunnel itself (z = -28..-16), flatten only approaches & roadbed outside
    const insideTunnelSpan =
      THREE.MathUtils.smoothstep(z, -29, -27) *
      (1 - THREE.MathUtils.smoothstep(z, -17, -15));
    const approachFlatten = roadBlend * zBlend * (1 - insideTunnelSpan);
    h = THREE.MathUtils.lerp(h, 0.42, approachFlatten * 0.92);
  }

  // Eastern Bunker Hillock (around x = 22, z = -3)
  const bunkerHill = Math.exp(-((x - 23) ** 2 / 58 + (z + 3) ** 2 / 48)) * 3.4;
  h += bunkerHill;

  // Flatten bunker courtyard approach in front of the blast door (x ≈ 16.5, z ≈ -3)
  const bunkerYard = 1 - THREE.MathUtils.smoothstep(Math.hypot(x - 16.5, z + 3), 2.4, 5.2);
  h = THREE.MathUtils.lerp(h, 0.4, bunkerYard * 0.85);

  // Carve winding River Valley from z = -26 down to southern sea
  if (z > -27 && z < 44) {
    const rx = riverCenterX(z);
    const hw = riverHalfWidth(z);
    const dRiver = Math.abs(x - rx);
    if (dRiver < hw + 3.5) {
      const bankFactor = 1 - THREE.MathUtils.smoothstep(dRiver, hw * 0.55, hw + 3.5);
      const riverStartFade = THREE.MathUtils.smoothstep(z, -27, -21);
      h = THREE.MathUtils.lerp(h, -1.45, bankFactor * riverStartFade);
    }
  }

  // Southern sandy beach gentle slope (z > 20)
  const southBeach = THREE.MathUtils.smoothstep(z, 19, 32) * islandMask;
  if (southBeach > 0 && h > -0.6) {
    h = THREE.MathUtils.lerp(h, Math.min(h, 0.22), southBeach * 0.65);
  }

  return h;
}

/**
 * Returns the walkable surface Y at (x, z), accounting for bridges over the river
 * and the flat cobblestone floor inside the mountain tunnel.
 */
export function walkableHeightAt(x: number, z: number): number {
  // Inside mountain tunnel roadbed
  if (Math.abs(x + 11) < 2.25 && z >= -29.5 && z <= -14.5) {
    return 0.44;
  }
  // Bridge 1 (central village crossing at z ≈ 3.5)
  const b1x = riverCenterX(3.5);
  if (Math.abs(z - 3.5) < 2.1 && Math.abs(x - b1x) < 5.6) {
    return 0.68;
  }
  // Bridge 2 (northern forest crossing at z ≈ -11.5)
  const b2x = riverCenterX(-11.5);
  if (Math.abs(z + 11.5) < 2.0 && Math.abs(x - b2x) < 5.4) {
    return 0.68;
  }
  // Wooden pier extending over the southern sea (x ≈ -8, z = 28..42)
  if (Math.abs(x + 8) < 1.85 && z >= 27.5 && z <= 42.5) {
    return 0.42;
  }

  return Math.max(SEA_LEVEL + 0.12, groundHeightAt(x, z));
}

export const JUMP_PAD_COORDS: [number, number][] = [
  [-6, -6],
  [14, 4],
  [-14, 10],
  [5, 17],
];

export const HOUSE_COLLIDERS: { x: number; z: number; radius: number }[] = [
  { x: -15, z: 2, radius: 2.8 },
  { x: -10, z: 14, radius: 2.8 },
  { x: -2, z: 16, radius: 2.8 },
  { x: -19, z: -7, radius: 2.8 },
  { x: 17, z: 11, radius: 2.8 },
  { x: 2, z: -9, radius: 2.8 },
  { x: 23.5, z: 22.5, radius: 3.1 }, // Lighthouse rock base
];

export interface WorldController {
  root: THREE.Group;
  stormRing: THREE.Group;
  setStormVisible: (visible: boolean) => void;
  setStormRadius: (radius: number) => void;
  setTimeOfDay: (timeOfDay: TimeOfDayId) => void;
  setQualityTier: (tier: 'low' | 'medium' | 'high' | 'cinematic') => void;
  update: (time: number, dt: number) => void;
  dispose: () => void;
}

function enableShadows(obj: THREE.Object3D, cast = true, receive = true) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

function createTerrainMesh(): THREE.Mesh {
  const size = 112;
  const segments = 128;
  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = groundHeightAt(x, z);
    pos.setY(i, y);

    // Rich biome vertex coloring (seabed -> warm beach sand -> lush meadow -> alpine rock -> snow peaks)
    const distRiver = Math.abs(x - riverCenterX(z));
    const isRiverBank = z > -26 && z < 40 && distRiver < riverHalfWidth(z) + 1.4;

    if (y < SEA_LEVEL - 0.15) {
      // Submerged seabed sand/pebble
      c.setHex(0x8a7d60);
    } else if (y < 0.08 || (isRiverBank && y < 0.35)) {
      // Warm coastal beach sand & riverbank pebbles
      c.setHex(0xe8cfa0);
    } else if (y < 2.9) {
      // Sunlit stylized lush meadow with gentle tonal variation
      const patch = Math.sin(x * 0.22) * Math.cos(z * 0.22) * 0.5 + 0.5;
      c.setHex(patch > 0.5 ? 0x56a64b : 0x4b9444);
    } else if (y < 7.2) {
      // Mountain granite cliff rock
      const rockVar = Math.sin(x * 0.4 + z * 0.3) * 0.5 + 0.5;
      c.setHex(rockVar > 0.5 ? 0x6b7280 : 0x575d68);
    } else {
      // Snow-capped high mountain summit
      c.setHex(0xeef5fc);
    }

    // Subtle cobblestone road tint around village & tunnel approaches
    const onTunnelApproach =
      Math.abs(x + 11) < 2.2 && z > -34 && z < -8 && y < 2.2;
    const onVillageRoad =
      Math.abs(z - 3.5) < 1.8 && x > -14 && x < 18 && y > 0.05;
    if (onTunnelApproach || onVillageRoad) {
      c.lerp(new THREE.Color(0xc5b293), 0.72);
    }

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.02,
    flatShading: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}

function createHouse(
  roofHex: number,
  wallHex: number,
  windowMat: THREE.MeshStandardMaterial,
  lampMat: THREE.MeshStandardMaterial,
  envTex: EnvironmentTexturePack,
): THREE.Group {
  const group = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({
    color: wallHex,
    map: envTex.plasterMap,
    bumpMap: envTex.plasterBump,
    bumpScale: 0.04,
    roughness: 0.84,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: roofHex,
    map: envTex.roofTileMap,
    bumpMap: envTex.roofTileBump,
    bumpScale: 0.09,
    roughness: 0.56,
    metalness: 0.08,
  });
  const ridgeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(roofHex).multiplyScalar(0.84),
    roughness: 0.52,
    metalness: 0.08,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    color: 0x5c3a21,
    map: envTex.woodPlankMap,
    bumpMap: envTex.woodPlankBump,
    bumpScale: 0.05,
    roughness: 0.78,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    map: envTex.cobblePlinthMap,
    bumpMap: envTex.cobblePlinthBump,
    bumpScale: 0.08,
    roughness: 0.86,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.75,
    roughness: 0.35,
  });

  // Beveled stone foundation plinth + stepped stone trim ledge
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(4.48, 0.92, 3.88), stoneMat);
  foundation.position.y = 0.04;
  group.add(foundation);

  const plinthLedge = new THREE.Mesh(new THREE.BoxGeometry(4.62, 0.14, 4.02), stoneMat);
  plinthLedge.position.y = 0.48;
  group.add(plinthLedge);

  // Main cottage walls
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.1, 2.5, 3.5), wallMat);
  body.position.y = 1.72;
  group.add(body);

  // Dark timber corner beams + horizontal belt & fascia beams
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.58, 0.24), timberMat);
      beam.position.set(sx * 2.04, 1.72, sz * 1.74);
      group.add(beam);
    }
  }
  const topTrimFront = new THREE.Mesh(new THREE.BoxGeometry(4.32, 0.16, 3.72), timberMat);
  topTrimFront.position.y = 2.94;
  group.add(topTrimFront);

  // Pitched gable roof using beveled ExtrudeGeometry with generous overhang
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-2.65, -0.06);
  roofShape.lineTo(0, 1.82);
  roofShape.lineTo(2.65, -0.06);
  roofShape.lineTo(2.22, -0.24);
  roofShape.lineTo(0, 1.38);
  roofShape.lineTo(-2.22, -0.24);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 4.32,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -2.16);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 2.95;
  group.add(roof);

  // Ceramic roof ridge cap along peak
  const ridgeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 4.46, 10), ridgeMat);
  ridgeCap.rotation.x = Math.PI / 2;
  ridgeCap.position.set(0, 4.78, 0);
  group.add(ridgeCap);

  // Roof gable triangle fill
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-2.05, 0);
  gableShape.lineTo(0, 1.48);
  gableShape.lineTo(2.05, 0);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 3.48, bevelEnabled: false });
  gableGeo.translate(0, 0, -1.74);
  const gable = new THREE.Mesh(gableGeo, wallMat);
  gable.position.y = 2.94;
  group.add(gable);

  // Brick/stone chimney with stepped cap
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.65, 0.64), stoneMat);
  chimney.position.set(1.18, 4.2, -0.6);
  group.add(chimney);
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.16, 0.82), stoneMat);
  chimneyCap.position.set(1.18, 5.05, -0.6);
  group.add(chimneyCap);

  // Front wooden door with arch frame + stone doorstep + tiled porch awning
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.76, 0.18), timberMat);
  doorFrame.position.set(0, 1.36, 1.74);
  group.add(doorFrame);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.62, 0.2), timberMat);
  door.position.set(0, 1.32, 1.76);
  group.add(door);
  const doorknob = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.75, roughness: 0.25 }),
  );
  doorknob.position.set(0.3, 1.28, 1.88);
  group.add(doorknob);

  const step = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.22, 0.65), stoneMat);
  step.position.set(0, 0.56, 2.02);
  group.add(step);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.14, 0.84), roofMat);
  awning.position.set(0, 2.34, 2.06);
  awning.rotation.x = 0.28;
  group.add(awning);

  // Warm glowing hanging wall lantern beside front door
  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(0.72, 2.04, 1.88);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.34), ironMat);
  arm.position.set(0, 0.12, 0.08);
  lanternGroup.add(arm);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.1, 6), ironMat);
  cap.position.set(0, 0.06, 0.22);
  lanternGroup.add(cap);
  const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.2, 8), lampMat);
  bulb.position.set(0, -0.07, 0.22);
  lanternGroup.add(bulb);
  group.add(lanternGroup);

  // Arched glowing amber windows with wooden muntin cross-frames + colorful flower boxes
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b8c3b, roughness: 0.8 });
  const flowerMats = [
    new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.55 }),
    new THREE.MeshStandardMaterial({ color: 0xc084fc, roughness: 0.55 }),
    new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.55 }),
  ];

  const addWindow = (x: number, y: number, z: number, rotY: number, seed: number) => {
    const winGroup = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.78, 0.14), timberMat);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.64, 0.16), windowMat);
    // Arched top window cap
    const archFrame = new THREE.Mesh(
      new THREE.CylinderGeometry(0.44, 0.44, 0.14, 12, 1, false, 0, Math.PI),
      timberMat,
    );
    archFrame.rotation.z = Math.PI / 2;
    archFrame.rotation.x = Math.PI / 2;
    archFrame.position.y = 0.38;
    const archPane = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, 0.16, 12, 1, false, 0, Math.PI),
      windowMat,
    );
    archPane.rotation.z = Math.PI / 2;
    archPane.rotation.x = Math.PI / 2;
    archPane.position.y = 0.36;

    // Wooden muntin crossbars
    const muntinV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.92, 0.18), timberMat);
    muntinV.position.y = 0.14;
    const muntinH = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.06, 0.18), timberMat);
    muntinH.position.y = 0.06;

    // Colorful flower box mounted below sill
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.24, 0.32), timberMat);
    box.position.set(0, -0.48, 0.14);
    const foliage = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.16, 0.24), leafMat);
    foliage.position.set(0, -0.34, 0.14);
    winGroup.add(frame, pane, archFrame, archPane, muntinV, muntinH, box, foliage);

    for (let f = 0; f < 4; f++) {
      const blossom = new THREE.Mesh(
        new THREE.SphereGeometry(0.095, 7, 6),
        flowerMats[(seed + f) % flowerMats.length],
      );
      blossom.position.set(-0.28 + f * 0.19, -0.24 + (f % 2) * 0.04, 0.16 + ((f + 1) % 2) * 0.04);
      winGroup.add(blossom);
    }

    winGroup.position.set(x, y, z);
    winGroup.rotation.y = rotY;
    group.add(winGroup);
  };

  addWindow(-1.26, 1.82, 1.75, 0, 0);
  addWindow(1.26, 1.82, 1.75, 0, 1);
  addWindow(-2.06, 1.82, 0, -Math.PI / 2, 2);
  addWindow(2.06, 1.82, 0, Math.PI / 2, 0);

  enableShadows(group, true, true);
  return group;
}

function createMountainTunnel(
  lampMat: THREE.MeshStandardMaterial,
  envTex: EnvironmentTexturePack,
): THREE.Group {
  const group = new THREE.Group();
  // Spans x = -11, z = -15.5 (south portal) to z = -28.5 (north portal)
  const tunnelLength = 13.4;

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x7c8794,
    map: envTex.cobblePlinthMap,
    bumpMap: envTex.cobblePlinthBump,
    bumpScale: 0.08,
    roughness: 0.85,
    metalness: 0.06,
  });
  const darkVaultMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.92, side: THREE.DoubleSide });
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });
  const stoneTrimMat = new THREE.MeshStandardMaterial({
    color: 0x9aa5b1,
    map: envTex.cobblePlinthMap,
    bumpMap: envTex.cobblePlinthBump,
    bumpScale: 0.09,
    roughness: 0.82,
  });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x4d9a46, roughness: 0.85 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.32 });

  // Cobblestone / asphalt road deck running completely through the mountain
  const road = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.2, tunnelLength + 5.2), roadMat);
  road.position.set(0, 0.34, 0);
  group.add(road);

  // Dashed yellow center road markings
  for (let z = -8; z <= 8; z += 2.2) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 1.1), stripeMat);
    dash.position.set(0, 0.45, z);
    group.add(dash);
  }

  // Hollow vaulted semicircular tunnel tube (DoubleSide so interior is solid and navigable)
  const vaultGeo = new THREE.CylinderGeometry(2.55, 2.65, tunnelLength, 24, 1, true, 0, Math.PI);
  vaultGeo.rotateZ(Math.PI / 2);
  vaultGeo.rotateY(Math.PI / 2);
  const vault = new THREE.Mesh(vaultGeo, darkVaultMat);
  vault.position.set(0, 0.44, 0);
  group.add(vault);

  // Exterior rock/concrete shell encasing the arch
  const outerShellGeo = new THREE.CylinderGeometry(2.95, 3.1, tunnelLength - 0.2, 20, 1, true, 0, Math.PI);
  outerShellGeo.rotateZ(Math.PI / 2);
  outerShellGeo.rotateY(Math.PI / 2);
  const outerShell = new THREE.Mesh(outerShellGeo, concreteMat);
  outerShell.position.set(0, 0.44, 0);
  group.add(outerShell);

  // Sculpted stone masonry portals at both ends (South & North)
  const portalShape = new THREE.Shape();
  portalShape.moveTo(-3.8, 0);
  portalShape.lineTo(-3.8, 3.8);
  portalShape.lineTo(3.8, 3.8);
  portalShape.lineTo(3.8, 0);
  portalShape.lineTo(2.45, 0);
  portalShape.absarc(0, 0.25, 2.45, 0, Math.PI, false);
  portalShape.lineTo(-3.8, 0);

  const portalGeo = new THREE.ExtrudeGeometry(portalShape, {
    depth: 0.72,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  portalGeo.translate(0, 0, -0.36);

  for (const endZ of [-tunnelLength / 2, tunnelLength / 2]) {
    const portal = new THREE.Mesh(portalGeo, stoneTrimMat);
    portal.position.set(0, 0.32, endZ);
    group.add(portal);

    // Sculpted mossy stone arch voussoirs + lush hanging moss clusters
    const faceZ = endZ + (endZ > 0 ? 0.38 : -0.38);
    for (let k = 0; k <= 8; k++) {
      const a = (k / 8) * Math.PI;
      const voussoir = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.32), stoneTrimMat);
      voussoir.position.set(Math.cos(a) * 2.66, 0.58 + Math.sin(a) * 2.66, faceZ);
      voussoir.rotation.z = a - Math.PI / 2;
      group.add(voussoir);
    }
    for (const mx of [-2.4, -0.85, 0.9, 2.35]) {
      const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), mossMat);
      moss.scale.set(1.3, 0.65, 0.9);
      moss.position.set(mx, 3.85 + Math.abs(mx) * -0.08, faceZ);
      group.add(moss);
    }

    // Side protective stone lanterns / bollards
    for (const side of [-2.55, 2.55]) {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 1.05, 10), stoneTrimMat);
      bollard.position.set(side, 0.85, endZ + (endZ > 0 ? 0.85 : -0.85));
      group.add(bollard);
      const topOrb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), lampMat);
      topOrb.position.set(side, 1.46, endZ + (endZ > 0 ? 0.85 : -0.85));
      group.add(topOrb);
    }
  }

  // Warm glowing golden quest cube on a stone pedestal tucked inside south cave portal alcove
  const cubePedestal = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.52, 0.86), stoneTrimMat);
  cubePedestal.position.set(1.75, 0.68, 5.2);
  group.add(cubePedestal);
  const glowingCubeCore = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.54, 0.54), lampMat);
  glowingCubeCore.position.set(1.75, 1.28, 5.2);
  glowingCubeCore.rotation.set(0.25, 0.55, 0.2);
  group.add(glowingCubeCore);
  const cubeFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.62, 0.62),
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.8,
      roughness: 0.3,
      wireframe: true,
    }),
  );
  cubeFrame.position.copy(glowingCubeCore.position);
  cubeFrame.rotation.copy(glowingCubeCore.rotation);
  group.add(cubeFrame);
  // Subtle dark metal base trim around pedestal
  const pedTrim = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.1, 0.94), darkMetalMat);
  pedTrim.position.set(1.75, 0.95, 5.2);
  group.add(pedTrim);

  // Interior reinforcement ribs + glowing warm overhead tunnel lamps
  for (let z = -5.2; z <= 5.2; z += 2.6) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(2.46, 0.12, 8, 22, Math.PI), concreteMat);
    rib.position.set(0, 0.44, z);
    group.add(rib);

    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.12, 0.24), lampMat);
    lamp.position.set(0, 2.86, z);
    group.add(lamp);
  }

  group.position.set(-11, 0, -22);
  enableShadows(group, true, true);
  return group;
}

function createBunker(lampMat: THREE.MeshStandardMaterial): {
  group: THREE.Group;
  radarDish: THREE.Group;
} {
  const group = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x525d6b, roughness: 0.88, metalness: 0.1 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.36, metalness: 0.78 });
  const darkInteriorMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.95 });
  const hazardMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45, metalness: 0.2 });
  const sandbagMat = new THREE.MeshStandardMaterial({ color: 0xb69b74, roughness: 0.92 });
  const greenBeaconMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x22c55e,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });
  const cyanTechMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });
  const goldEmblemMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.65,
    metalness: 0.45,
    roughness: 0.2,
  });
  const domeGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    roughness: 0.12,
    metalness: 0.1,
    transmission: 0.35,
    transparent: true,
    opacity: 0.78,
  });

  // Main reinforced sloped metallic-concrete bunker hull embedded into the eastern hill
  const hull = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.2, 6.4), concreteMat);
  hull.position.set(0.8, 1.4, 0);
  group.add(hull);

  // Rounded metallic side armored pods + cyan tech accent strips
  for (const sz of [-3.15, 3.15]) {
    const sidePod = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.55, 5.8, 14), steelMat);
    sidePod.rotation.z = Math.PI / 2;
    sidePod.position.set(0.8, 1.45, sz);
    group.add(sidePod);
    const cyanStrip = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.12, 0.12), cyanTechMat);
    cyanStrip.position.set(0.8, 2.35, sz + Math.sign(sz) * 1.12);
    group.add(cyanStrip);
  }

  // Sloped top armored metallic cap
  const roofCap = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.7, 0.9, 8), steelMat);
  roofCap.rotation.y = Math.PI / 8;
  roofCap.scale.set(1.12, 1, 1.0);
  roofCap.position.set(0.8, 3.35, 0);
  group.add(roofCap);

  // Glowing translucent cyan glass roof dome beside the radar dish
  const domeBase = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.48, 0.28, 20), steelMat);
  domeBase.position.set(1.85, 3.85, 0);
  group.add(domeBase);
  const glassDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.22, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
    domeGlassMat,
  );
  glassDome.position.set(1.85, 3.95, 0);
  group.add(glassDome);
  const domeRing = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.06, 8, 24), cyanTechMat);
  domeRing.rotation.x = Math.PI / 2;
  domeRing.position.set(1.85, 3.98, 0);
  group.add(domeRing);

  // Recessed armored entryway frame (facing west toward the village)
  const frameLeft = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.7, 0.8), concreteMat);
  frameLeft.position.set(-3.1, 1.35, -1.6);
  group.add(frameLeft);

  const frameRight = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.7, 0.8), concreteMat);
  frameRight.position.set(-3.1, 1.35, 1.6);
  group.add(frameRight);

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.75, 4.1), concreteMat);
  lintel.position.set(-3.1, 2.85, 0);
  group.add(lintel);

  // Dark underground stairwell chamber visible inside entrance
  const chamber = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.35, 2.45), darkInteriorMat);
  chamber.position.set(-1.7, 1.25, 0);
  group.add(chamber);

  // Concrete steps descending into the shelter
  for (let i = 0; i < 4; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 2.2), concreteMat);
    step.position.set(-2.9 + i * 0.42, 0.25 - i * 0.14, 0);
    group.add(step);
  }

  // Heavy hinged steel blast door swung open to invite exploration
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-3.45, 1.35, 1.22);
  doorPivot.rotation.y = 1.08;
  const doorSlab = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.25, 1.85), steelMat);
  doorSlab.position.set(0, 0, -0.92);
  doorPivot.add(doorSlab);
  // Glowing golden circular portal emblem on the blast door & front lintel
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.075, 10, 22), goldEmblemMat);
  wheel.rotation.y = Math.PI / 2;
  wheel.position.set(-0.18, 0.04, -0.94);
  doorPivot.add(wheel);
  const emblemCore = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 18), goldEmblemMat);
  emblemCore.rotation.z = Math.PI / 2;
  emblemCore.position.set(-0.18, 0.04, -0.94);
  doorPivot.add(emblemCore);
  group.add(doorPivot);

  // Glowing golden circular portal crest + status beacon over doorway
  const crestRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.065, 10, 20), goldEmblemMat);
  crestRing.rotation.y = Math.PI / 2;
  crestRing.position.set(-3.95, 2.86, 0);
  group.add(crestRing);

  const hazardBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 2.8), cyanTechMat);
  hazardBar.position.set(-3.92, 2.48, 0);
  group.add(hazardBar);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), greenBeaconMat);
  beacon.position.set(-3.95, 3.45, 0);
  group.add(beacon);

  // Warm interior ceiling light bar
  const innerLamp = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 1.4), lampMat);
  innerLamp.position.set(-2.3, 2.38, 0);
  group.add(innerLamp);

  // Rooftop tactical ventilation pipes
  for (const dz of [-1.2, 1.2]) {
    const ventStem = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 1.15, 12), steelMat);
    ventStem.position.set(2.1, 4.1, dz);
    group.add(ventStem);
    const ventCap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.28, 12), steelMat);
    ventCap.position.set(2.1, 4.78, dz);
    group.add(ventCap);
  }

  // Rotating rooftop radar dish
  const radarDish = new THREE.Group();
  radarDish.position.set(0.2, 3.85, 0);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.2, 10), steelMat);
  mast.position.y = 0.6;
  radarDish.add(mast);
  const dish = new THREE.Mesh(
    new THREE.SphereGeometry(0.72, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.65, roughness: 0.3, side: THREE.DoubleSide }),
  );
  dish.rotation.x = Math.PI * 0.65;
  dish.position.set(0, 1.32, 0.12);
  radarDish.add(dish);
  const receiver = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 8), hazardMat);
  receiver.rotation.x = Math.PI * 0.32;
  receiver.position.set(0, 1.38, 0.45);
  radarDish.add(receiver);
  group.add(radarDish);

  // Curved sandbag defensive barricade outside bunker courtyard
  for (let i = 0; i < 9; i++) {
    const a = -0.85 + (i / 8) * 1.7;
    const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.45, 6, 8), sandbagMat);
    bag.rotation.z = Math.PI / 2;
    bag.rotation.y = a;
    bag.position.set(-5.6 - Math.cos(a) * 0.7, 0.24, Math.sin(a) * 3.1);
    group.add(bag);
    if (i % 2 === 0) {
      const topBag = bag.clone();
      topBag.position.y = 0.56;
      group.add(topBag);
    }
  }

  const baseY = groundHeightAt(21, -3);
  group.position.set(21, Math.min(baseY, 0.42), -3);
  enableShadows(group, true, true);
  return { group, radarDish };
}

function createBridge(
  z: number,
  length = 11.4,
  lampMat?: THREE.MeshStandardMaterial,
  envTex?: EnvironmentTexturePack,
): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xb88454,
    map: envTex?.woodPlankMap ?? null,
    bumpMap: envTex?.woodPlankBump ?? null,
    bumpScale: 0.06,
    roughness: 0.8,
  });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.78 });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    map: envTex?.cobblePlinthMap ?? null,
    bumpMap: envTex?.cobblePlinthBump ?? null,
    bumpScale: 0.07,
    roughness: 0.85,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.32 });

  const deckY = 0.62;
  // Wooden planks with gentle bridge arch crown
  const plankCount = 15;
  const step = length / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const px = -length / 2 + (i + 0.5) * step;
    const norm = (px / (length * 0.5)) ** 2;
    const archOffset = (1 - norm) * 0.12;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(step - 0.06, 0.16, 3.85), woodMat);
    plank.position.set(px, deckY + archOffset, 0);
    group.add(plank);
  }

  // Side timber railings & support pilings down into riverbed
  for (const side of [-1.78, 1.78]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.14, 0.14), railMat);
    rail.position.set(0, deckY + 0.9, side);
    group.add(rail);
    const midRail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.09, 0.09), railMat);
    midRail.position.set(0, deckY + 0.48, side);
    group.add(midRail);

    for (let i = 0; i <= 4; i++) {
      const px = -length / 2 + (i / 4) * length;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.8, 8), railMat);
      post.position.set(px, deckY - 0.42, side);
      group.add(post);
    }

    // Warm glowing lantern posts at both ends of the wooden bridge
    if (lampMat) {
      for (const endX of [-length / 2, length / 2]) {
        const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.45, 8), railMat);
        lampPost.position.set(endX, deckY + 1.25, side);
        group.add(lampPost);

        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.07, 0.07), ironMat);
        bracket.position.set(endX - Math.sign(endX) * 0.18, deckY + 2.42, side);
        group.add(bracket);

        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.16, 6), ironMat);
        cap.position.set(endX - Math.sign(endX) * 0.34, deckY + 2.34, side);
        group.add(cap);

        const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.32, 8), lampMat);
        lantern.position.set(endX - Math.sign(endX) * 0.34, deckY + 2.12, side);
        group.add(lantern);
      }
    }
  }

  // Stone bridge abutments on both banks
  for (const endX of [-length / 2 - 0.35, length / 2 + 0.35]) {
    const abutment = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 4.2), stoneMat);
    abutment.position.set(endX, deckY - 0.72, 0);
    group.add(abutment);
  }

  group.position.set(riverCenterX(z), 0, z);
  enableShadows(group, true, true);
  return group;
}

function createBeachPierAndLighthouse(lampMat: THREE.MeshStandardMaterial): {
  group: THREE.Group;
  boat: THREE.Group;
  beaconGroup: THREE.Group;
} {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x92623a, roughness: 0.82 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 });

  // Wooden Fishing Pier extending into the southern sea (x = -8, z = 27.5..42.5)
  const pier = new THREE.Group();
  pier.position.set(-8, 0, 35);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 15.2), woodMat);
  deck.position.y = 0.36;
  pier.add(deck);
  for (let dz = -6.5; dz <= 6.5; dz += 3.25) {
    for (const dx of [-1.45, 1.45]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.8, 8), darkWoodMat);
      piling.position.set(dx, -0.55, dz);
      pier.add(piling);
    }
  }
  group.add(pier);

  // Stylized wooden sailboat bobbing beside the pier
  const boat = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.68 });
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75, side: THREE.DoubleSide });

  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.62, 0.65, 10), hullMat);
  hull.scale.set(0.82, 1, 2.15);
  hull.position.y = 0.25;
  boat.add(hull);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.1, 8), darkWoodMat);
  mast.position.set(0, 1.85, 0.1);
  boat.add(mast);
  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 0);
  sailShape.lineTo(1.55, 0.25);
  sailShape.lineTo(0, 2.45);
  sailShape.closePath();
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape), sailMat);
  sail.position.set(0.06, 0.75, 0.1);
  sail.rotation.y = Math.PI * 0.42;
  boat.add(sail);
  boat.position.set(-3.2, SEA_LEVEL + 0.05, 40.5);
  boat.rotation.y = 0.55;
  group.add(boat);

  // Red-and-white striped Coastal Lighthouse on the southeastern headland (x = 24, z = 24)
  const lh = new THREE.Group();
  const lhX = 23.5;
  const lhZ = 22.5;
  const lhY = Math.max(0.1, groundHeightAt(lhX, lhZ));
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.62 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.58 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.3 });

  const rockBase = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.4, 1.5, 10), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 }));
  rockBase.position.y = 0.4;
  lh.add(rockBase);

  for (let i = 0; i < 5; i++) {
    const rBot = 1.45 - i * 0.12;
    const rTop = 1.45 - (i + 1) * 0.12;
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, 1.3, 18),
      i % 2 === 0 ? whiteMat : redMat,
    );
    seg.position.y = 1.65 + i * 1.3;
    lh.add(seg);
  }
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.05, 0.28, 18), ironMat);
  gallery.position.y = 7.65;
  lh.add(gallery);
  const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 1.05, 16), lampMat);
  lanternGlass.position.y = 8.28;
  lh.add(lanternGlass);
  const domeRoof = new THREE.Mesh(new THREE.ConeGeometry(1.02, 0.95, 16), redMat);
  domeRoof.position.y = 9.25;
  lh.add(domeRoof);

  // Rotating volumetric lighthouse beam
  const beaconGroup = new THREE.Group();
  beaconGroup.position.y = 8.28;
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const dir of [-1, 1]) {
    const beam = new THREE.Mesh(new THREE.ConeGeometry(2.1, 14, 14, 1, true), beamMat);
    beam.rotation.z = dir * (Math.PI / 2);
    beam.position.x = dir * 7.2;
    beaconGroup.add(beam);
  }
  lh.add(beaconGroup);
  lh.position.set(lhX, lhY - 0.3, lhZ);
  group.add(lh);

  enableShadows(group, true, true);
  return { group, boat, beaconGroup };
}

function createJumpPad(x: number, z: number): THREE.Group {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.3 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.3,
    roughness: 0.2,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.25, 0.24, 20), baseMat);
  base.position.y = 0.12;
  group.add(base);

  const spring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.08, 8, 20), glowMat);
  spring.rotation.x = Math.PI / 2;
  spring.position.y = 0.3;
  group.add(spring);

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.92, 0.14, 20), glowMat);
  pad.position.y = 0.42;
  group.add(pad);

  group.position.set(x, groundHeightAt(x, z), z);
  enableShadows(group, true, true);
  return group;
}

function createInstancedForestAndRocks(parent: THREE.Group) {
  // Validated positions outside village center, tunnel corridor, river bed, and sea
  const treePositions: { x: number; z: number; y: number; scale: number; pine: boolean }[] = [];
  const rockPositions: { x: number; z: number; y: number; scale: number }[] = [];

  for (let i = 0; i < 95; i++) {
    // Deterministic Fibonacci spiral distribution over island
    const angle = i * 2.39996;
    const radius = 9 + Math.sqrt(i / 95) * 26;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = groundHeightAt(x, z);

    // Skip water, steep snow peaks, village center, tunnel road, bunker courtyard
    if (y < 0.22 || y > 7.4) continue;
    if (Math.hypot(x + 3.5, z - 2.5) < 10.5) continue;
    if (Math.abs(x + 11) < 4.8 && z < -6) continue;
    if (Math.hypot(x - 20.5, z + 3) < 8.0) continue;
    if (Math.abs(x - riverCenterX(z)) < riverHalfWidth(z) + 2.4) continue;
    if (Math.hypot(x - 23.5, z - 22.5) < 5.5) continue;

    // Also skip near house footprints
    const housesCoords: [number, number][] = [
      [-15, 2],
      [-10, 14],
      [-2, 16],
      [-19, -7],
      [17, 11],
      [2, -9],
    ];
    if (housesCoords.some(([hx, hz]) => Math.hypot(x - hx, z - hz) < 5.2)) continue;

    const scale = 0.85 + ((i * 37) % 35) / 100;
    if (i % 4 === 0) {
      rockPositions.push({ x, z, y, scale: 0.7 + ((i * 19) % 70) / 100 });
    } else {
      treePositions.push({ x, z, y, scale, pine: y > 1.8 || i % 2 === 0 });
    }
  }

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.88 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
  const oakMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  // Instanced Trunks
  if (treePositions.length > 0) {
    const trunkInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.18, 0.3, 2.0, 8),
      trunkMat,
      treePositions.length,
    );
    trunkInst.castShadow = true;
    trunkInst.receiveShadow = true;

    const pines = treePositions.filter((t) => t.pine);
    const oaks = treePositions.filter((t) => !t.pine);

    const pineCrown1 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.35, 2.4, 8), pineMat, Math.max(1, pines.length));
    const pineCrown2 = new THREE.InstancedMesh(new THREE.ConeGeometry(0.95, 2.0, 8), pineMat, Math.max(1, pines.length));
    const oakCrown = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.35, 1), oakMat, Math.max(1, oaks.length));

    [pineCrown1, pineCrown2, oakCrown].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });

    let pIdx = 0;
    let oIdx = 0;

    treePositions.forEach((t, idx) => {
      dummy.position.set(t.x, t.y + 0.95 * t.scale, t.z);
      dummy.rotation.set(0, idx * 0.9, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);

      if (t.pine) {
        dummy.position.set(t.x, t.y + 2.35 * t.scale, t.z);
        dummy.updateMatrix();
        pineCrown1.setMatrixAt(pIdx, dummy.matrix);

        dummy.position.set(t.x, t.y + 3.55 * t.scale, t.z);
        dummy.updateMatrix();
        pineCrown2.setMatrixAt(pIdx, dummy.matrix);

        tint.setHSL(0.37 + ((idx % 5) - 2) * 0.015, 0.48, 0.26 + (idx % 3) * 0.03);
        pineCrown1.setColorAt(pIdx, tint);
        pineCrown2.setColorAt(pIdx, tint.clone().offsetHSL(0, 0, 0.05));
        pIdx++;
      } else {
        dummy.position.set(t.x, t.y + 2.55 * t.scale, t.z);
        dummy.scale.set(t.scale * 1.08, t.scale * 0.92, t.scale * 1.05);
        dummy.updateMatrix();
        oakCrown.setMatrixAt(oIdx, dummy.matrix);

        tint.setHSL(0.29 + ((idx % 5) - 2) * 0.02, 0.52, 0.36 + (idx % 4) * 0.025);
        oakCrown.setColorAt(oIdx, tint);
        oIdx++;
      }
    });

    trunkInst.instanceMatrix.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    parent.add(trunkInst);

    if (pines.length > 0) {
      pineCrown1.count = pines.length;
      pineCrown2.count = pines.length;
      pineCrown1.instanceMatrix.needsUpdate = true;
      pineCrown2.instanceMatrix.needsUpdate = true;
      if (pineCrown1.instanceColor) pineCrown1.instanceColor.needsUpdate = true;
      if (pineCrown2.instanceColor) pineCrown2.instanceColor.needsUpdate = true;
      pineCrown1.computeBoundingSphere();
      pineCrown2.computeBoundingSphere();
      parent.add(pineCrown1, pineCrown2);
    }
    if (oaks.length > 0) {
      oakCrown.count = oaks.length;
      oakCrown.instanceMatrix.needsUpdate = true;
      if (oakCrown.instanceColor) oakCrown.instanceColor.needsUpdate = true;
      oakCrown.computeBoundingSphere();
      parent.add(oakCrown);
    }
  }

  // Instanced Boulders
  if (rockPositions.length > 0) {
    const rockInst = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.9, 0),
      rockMat,
      rockPositions.length,
    );
    rockInst.castShadow = true;
    rockInst.receiveShadow = true;

    rockPositions.forEach((r, idx) => {
      dummy.position.set(r.x, r.y + 0.35 * r.scale, r.z);
      dummy.rotation.set(idx * 0.5, idx * 1.1, idx * 0.3);
      dummy.scale.set(r.scale * 1.2, r.scale * 0.78, r.scale);
      dummy.updateMatrix();
      rockInst.setMatrixAt(idx, dummy.matrix);
      tint.setHSL(0.6, 0.07, 0.42 + (idx % 4) * 0.045);
      rockInst.setColorAt(idx, tint);
    });
    rockInst.instanceMatrix.needsUpdate = true;
    if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
    rockInst.computeBoundingSphere();
    parent.add(rockInst);
  }
}

interface MeadowDetailRefs {
  grassInst: THREE.InstancedMesh | null;
  grassMax: number;
  flowerInst: THREE.InstancedMesh | null;
  flowerMax: number;
  flowerCenterInst: THREE.InstancedMesh | null;
  flowerCenterMax: number;
  pebbleInst: THREE.InstancedMesh | null;
  pebbleMax: number;
  meadowGroup: THREE.Group;
}

/**
 * Adds GPU-instanced grass tufts (~280), wildflower clusters (~180 with yellow centers),
 * and riverbank/meadow pebbles (~120) — excluding dirt pathways & central roads cleanly.
 */
function createInstancedMeadowDetails(parent: THREE.Group): MeadowDetailRefs {
  const meadowGroup = new THREE.Group();
  parent.add(meadowGroup);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let grassInst: THREE.InstancedMesh | null = null;
  let flowerInst: THREE.InstancedMesh | null = null;
  let flowerCenterInst: THREE.InstancedMesh | null = null;
  let pebbleInst: THREE.InstancedMesh | null = null;

  const isClearMeadow = (x: number, z: number, y: number, allowRiverbank = false): boolean => {
    if (y < (allowRiverbank ? -0.15 : 0.14) || y > 2.85) return false;
    if (Math.hypot(x, z) > ISLAND_RADIUS - 3.5) return false;
    const dRiver = Math.abs(x - riverCenterX(z));
    const minRiver = allowRiverbank ? riverHalfWidth(z) + 0.35 : riverHalfWidth(z) + 1.5;
    if (z > -25 && z < 40 && dRiver < minRiver) return false;
    // Exclude north-south tunnel road corridor
    if (Math.abs(x + 11) < 3.4 && z > -35 && z < -6) return false;
    // Exclude east-west central village dirt road & bridge approaches
    if (Math.abs(z - 3.5) < 2.65 && x > -16 && x < 20) return false;
    // Exclude central village cobblestone plaza fork
    if (Math.hypot(x + 3.5, z - 2.5) < 4.2) return false;
    // Exclude northern bridge approach road
    if (Math.abs(z + 11.5) < 2.2 && Math.abs(x - riverCenterX(-11.5)) < 7.2) return false;
    if (HOUSE_COLLIDERS.some((h) => Math.hypot(x - h.x, z - h.z) < h.radius + 1.0)) return false;
    return true;
  };

  // 1. ~280 GPU-Instanced Grass Tuft Blades
  const grassSpots: { x: number; y: number; z: number; s: number; ry: number }[] = [];
  for (let i = 0; i < 620 && grassSpots.length < 280; i++) {
    const angle = i * 2.39996323 + 0.4;
    const radius = 3.2 + Math.sqrt((i + 1) / 620) * 34;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = groundHeightAt(x, z);
    if (!isClearMeadow(x, z, y, false)) continue;
    grassSpots.push({
      x,
      y,
      z,
      s: 0.72 + ((i * 29) % 55) / 100,
      ry: (i * 1.37) % (Math.PI * 2),
    });
  }

  if (grassSpots.length > 0) {
    const grassGeo = new THREE.ConeGeometry(0.17, 0.52, 4);
    grassGeo.translate(0, 0.24, 0);
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.02,
      envMapIntensity: 0.85,
    });
    grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassSpots.length);
    grassInst.receiveShadow = true;
    grassInst.castShadow = false;
    grassSpots.forEach((g, idx) => {
      dummy.position.set(g.x, g.y - 0.03, g.z);
      dummy.rotation.set(((idx % 3) - 1) * 0.08, g.ry, (((idx + 1) % 3) - 1) * 0.08);
      dummy.scale.set(g.s * 1.15, g.s, g.s * 1.15);
      dummy.updateMatrix();
      grassInst!.setMatrixAt(idx, dummy.matrix);
      color.setHSL(0.28 + ((idx % 5) - 2) * 0.014, 0.56, 0.37 + (idx % 4) * 0.03);
      grassInst!.setColorAt(idx, color);
    });
    grassInst.instanceMatrix.needsUpdate = true;
    if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
    grassInst.computeBoundingSphere();
    meadowGroup.add(grassInst);
  }

  // 2. ~180 GPU-Instanced Wildflower Clusters (white daisies, pink & purple blossoms)
  const flowerSpots: { x: number; y: number; z: number; s: number; palette: number }[] = [];
  for (let i = 0; i < 460 && flowerSpots.length < 180; i++) {
    const angle = i * 2.39996323 + 1.9;
    const radius = 4.0 + Math.sqrt((i + 1) / 460) * 30;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = groundHeightAt(x, z);
    if (!isClearMeadow(x, z, y, false)) continue;
    flowerSpots.push({
      x,
      y,
      z,
      s: 0.75 + ((i * 41) % 45) / 100,
      palette: i % 4,
    });
  }

  if (flowerSpots.length > 0) {
    const flowerGeo = new THREE.DodecahedronGeometry(0.15, 0);
    const flowerMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.52,
      metalness: 0.04,
      envMapIntensity: 0.95,
    });
    flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerSpots.length);
    flowerInst.receiveShadow = true;

    const centerGeo = new THREE.SphereGeometry(0.065, 6, 5);
    const centerMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.2,
      roughness: 0.45,
    });
    flowerCenterInst = new THREE.InstancedMesh(centerGeo, centerMat, flowerSpots.length);

    // Richer white daisies, soft pink, and lavender blossoms
    const flowerHexes = [0xffffff, 0xf9a8d4, 0xc4b5fd, 0xfffbeb];
    flowerSpots.forEach((f, idx) => {
      dummy.position.set(f.x, f.y + 0.16 * f.s, f.z);
      dummy.rotation.set(idx * 0.3, idx * 0.9, 0);
      dummy.scale.set(f.s * 1.32, f.s * 0.65, f.s * 1.32);
      dummy.updateMatrix();
      flowerInst!.setMatrixAt(idx, dummy.matrix);
      color.setHex(flowerHexes[f.palette]);
      flowerInst!.setColorAt(idx, color);

      dummy.position.set(f.x, f.y + 0.21 * f.s, f.z);
      dummy.scale.setScalar(f.s);
      dummy.updateMatrix();
      flowerCenterInst!.setMatrixAt(idx, dummy.matrix);
    });
    flowerInst.instanceMatrix.needsUpdate = true;
    if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
    flowerInst.computeBoundingSphere();
    flowerCenterInst.instanceMatrix.needsUpdate = true;
    flowerCenterInst.computeBoundingSphere();
    meadowGroup.add(flowerInst, flowerCenterInst);
  }

  // 3. ~120 GPU-Instanced Mossy Meadow & Riverbank Pebbles
  const pebbleSpots: { x: number; y: number; z: number; s: number }[] = [];
  for (let i = 0; i < 360 && pebbleSpots.length < 120; i++) {
    const angle = i * 2.39996323 + 3.1;
    const radius = 4.5 + Math.sqrt((i + 1) / 360) * 33;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = groundHeightAt(x, z);
    if (!isClearMeadow(x, z, y, true)) continue;
    pebbleSpots.push({
      x,
      y,
      z,
      s: 0.6 + ((i * 23) % 70) / 100,
    });
  }

  if (pebbleSpots.length > 0) {
    const pebbleGeo = new THREE.DodecahedronGeometry(0.22, 0);
    const pebbleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.86,
      metalness: 0.05,
      flatShading: true,
      envMapIntensity: 0.8,
    });
    pebbleInst = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleSpots.length);
    pebbleInst.receiveShadow = true;
    pebbleSpots.forEach((p, idx) => {
      dummy.position.set(p.x, p.y + 0.05 * p.s, p.z);
      dummy.rotation.set(idx * 0.4, idx * 1.1, idx * 0.2);
      dummy.scale.set(p.s * 1.3, p.s * 0.55, p.s * 1.05);
      dummy.updateMatrix();
      pebbleInst!.setMatrixAt(idx, dummy.matrix);
      color.setHSL(idx % 3 === 0 ? 0.32 : 0.58, idx % 3 === 0 ? 0.16 : 0.06, 0.44 + (idx % 4) * 0.045);
      pebbleInst!.setColorAt(idx, color);
    });
    pebbleInst.instanceMatrix.needsUpdate = true;
    if (pebbleInst.instanceColor) pebbleInst.instanceColor.needsUpdate = true;
    pebbleInst.computeBoundingSphere();
    parent.add(pebbleInst);
  }

  return {
    grassInst,
    grassMax: grassSpots.length,
    flowerInst,
    flowerMax: flowerSpots.length,
    flowerCenterInst,
    flowerCenterMax: flowerSpots.length,
    pebbleInst,
    pebbleMax: pebbleSpots.length,
    meadowGroup,
  };
}

/**
 * Adds floating green lily pads and pink water lilies along the winding river,
 * avoiding both wooden bridge spans.
 */
function createRiverLilyPads(parent: THREE.Group): THREE.Group {
  const group = new THREE.Group();
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x22a855,
    roughness: 0.62,
    metalness: 0.04,
    envMapIntensity: 0.9,
  });
  const lotusMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    emissive: 0xdb2777,
    emissiveIntensity: 0.18,
    roughness: 0.45,
  });
  const lotusCoreMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.4 });

  const zSpots = [-19, -16.5, -6.5, -3.5, -0.5, 8.2, 11.4, 14.5, 17.8, 21.2, 24.5];
  zSpots.forEach((z, idx) => {
    const cx = riverCenterX(z);
    const hw = riverHalfWidth(z);
    const side = idx % 2 === 0 ? -1 : 1;
    const baseX = cx + side * (hw * 0.42);

    for (let k = 0; k < 2; k++) {
      const r = k === 0 ? 0.42 + (idx % 3) * 0.08 : 0.28 + (idx % 2) * 0.06;
      const lx = baseX + (k === 1 ? -side * 0.62 : 0);
      const lz = z + (k === 1 ? 0.45 : 0);

      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, 0.035, 14, 1, false, 0, Math.PI * 1.82),
        padMat,
      );
      pad.position.set(lx, RIVER_LEVEL + 0.03, lz);
      pad.rotation.y = idx * 1.1 + k * 2.3;
      pad.receiveShadow = true;
      group.add(pad);

      if (k === 0 && idx % 2 === 0) {
        const flower = new THREE.Group();
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          const petal = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.19, 5), lotusMat);
          petal.position.set(Math.cos(a) * 0.09, 0.07, Math.sin(a) * 0.09);
          petal.rotation.z = -Math.cos(a) * 0.45;
          petal.rotation.x = Math.sin(a) * 0.45;
          flower.add(petal);
        }
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.06, 7, 6), lotusCoreMat);
        core.position.y = 0.09;
        flower.add(core);
        flower.position.set(lx, RIVER_LEVEL + 0.04, lz);
        group.add(flower);
      }
    }
  });

  parent.add(group);
  return group;
}

/**
 * Places rustic banded wooden barrels and diagonal-braced crates neatly beside village cottages.
 */
function createCottageProps(parent: THREE.Group, envTex: EnvironmentTexturePack) {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xa66e3c,
    map: envTex.woodPlankMap,
    bumpMap: envTex.woodPlankBump,
    bumpScale: 0.05,
    roughness: 0.8,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.82 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.78, roughness: 0.35 });

  const addBarrel = (x: number, z: number) => {
    const b = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.3, 0.82, 12), woodMat);
    body.position.y = 0.41;
    b.add(body);
    for (const hy of [0.22, 0.62]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.025, 6, 16), ironMat);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.y = hy;
      b.add(hoop);
    }
    b.position.set(x, groundHeightAt(x, z), z);
    group.add(b);
  };

  const addCrate = (x: number, z: number, rotY: number) => {
    const c = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.76), woodMat);
    box.position.y = 0.38;
    c.add(box);
    const topBand = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.1, 0.82), trimMat);
    topBand.position.y = 0.72;
    const botBand = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.1, 0.82), trimMat);
    botBand.position.y = 0.06;
    c.add(topBand, botBand);
    c.position.set(x, groundHeightAt(x, z), z);
    c.rotation.y = rotY;
    group.add(c);
  };

  // Neatly clustered beside cottages (well clear of roads)
  addBarrel(-12.3, 0.4);
  addBarrel(-12.8, 1.0);
  addCrate(-11.9, 1.3, 0.35);

  addBarrel(-7.2, 14.8);
  addCrate(-7.9, 15.6, -0.4);

  addBarrel(0.7, 15.6);
  addCrate(1.3, 16.4, 0.25);

  addBarrel(14.5, 11.4);
  addCrate(14.1, 10.4, 0.6);

  addBarrel(4.5, -8.2);
  addCrate(5.1, -9.1, -0.2);

  enableShadows(group, true, true);
  parent.add(group);
}

/**
 * Adds THREE.LOD decorative hero trees (multi-clustered sunlit deciduous canopies with
 * flared woody trunks + stylized layered pine trees; simplified silhouette beyond 42 units).
 */
function createLodHeroTrees(parent: THREE.Group): THREE.LOD[] {
  const lodTrees: THREE.LOD[] = [];
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x6b4423,
    roughness: 0.86,
    envMapIntensity: 0.75,
  });
  const emeraldMat = new THREE.MeshStandardMaterial({
    color: 0x3f9646,
    roughness: 0.78,
    envMapIntensity: 0.9,
  });
  const sunlitLimeMat = new THREE.MeshStandardMaterial({
    color: 0x68bf54,
    roughness: 0.74,
    envMapIntensity: 0.95,
  });
  const pineDarkMat = new THREE.MeshStandardMaterial({
    color: 0x266b41,
    roughness: 0.8,
    envMapIntensity: 0.85,
  });
  const pineMidMat = new THREE.MeshStandardMaterial({
    color: 0x358250,
    roughness: 0.78,
    envMapIntensity: 0.88,
  });
  const blossomMat = new THREE.MeshStandardMaterial({
    color: 0xf9a8d4,
    roughness: 0.7,
    envMapIntensity: 0.95,
  });
  const blossomLightMat = new THREE.MeshStandardMaterial({
    color: 0xfde2ef,
    roughness: 0.68,
    envMapIntensity: 0.98,
  });
  const lowLeafyMat = new THREE.MeshStandardMaterial({
    color: 0x439343,
    roughness: 0.85,
    envMapIntensity: 0.8,
  });
  const lowPineMat = new THREE.MeshStandardMaterial({
    color: 0x2a6f44,
    roughness: 0.85,
    envMapIntensity: 0.8,
  });
  const lowBlossomMat = new THREE.MeshStandardMaterial({
    color: 0xf48fb1,
    roughness: 0.82,
    envMapIntensity: 0.85,
  });

  const spots: { x: number; z: number; kind: 'oak' | 'blossom' | 'pine'; scale: number }[] = [
    { x: -11.5, z: -2.5, kind: 'blossom', scale: 1.08 },
    { x: -16.8, z: 8.5, kind: 'oak', scale: 1.15 },
    { x: -5.2, z: 12.2, kind: 'blossom', scale: 0.98 },
    { x: 12.8, z: 14.5, kind: 'oak', scale: 1.12 },
    { x: 19.5, z: 4.8, kind: 'blossom', scale: 1.05 },
    { x: 15.8, z: -9.8, kind: 'pine', scale: 1.18 },
    { x: -3.5, z: -13.5, kind: 'blossom', scale: 1.04 },
    { x: -22.5, z: 2.0, kind: 'oak', scale: 1.2 },
    { x: -18.5, z: 18.5, kind: 'blossom', scale: 1.02 },
    { x: 2.5, z: 22.0, kind: 'oak', scale: 1.1 },
    { x: 24.5, z: 10.5, kind: 'pine', scale: 1.08 },
    { x: -25.0, z: -12.0, kind: 'pine', scale: 1.18 },
  ];

  for (const s of spots) {
    const y = groundHeightAt(s.x, s.z);
    if (y < 0.15) continue;

    const lod = new THREE.LOD();

    // Level 0: High-detail multi-cluster canopy with flared woody trunk (0 - 42 units)
    const high = new THREE.Group();
    const rootFlare = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 0.55, 8), trunkMat);
    rootFlare.position.y = 0.25;
    rootFlare.castShadow = true;
    rootFlare.receiveShadow = true;
    high.add(rootFlare);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 2.35, 10), trunkMat);
    trunk.position.y = 1.2;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    high.add(trunk);

    if (s.kind === 'pine') {
      const tiers: [number, number, number, THREE.MeshStandardMaterial][] = [
        [2.1, 1.55, 1.9, pineDarkMat],
        [3.15, 1.22, 1.7, pineMidMat],
        [4.1, 0.86, 1.45, pineMidMat],
      ];
      for (const [ty, tr, th, mat] of tiers) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(tr, th, 9), mat);
        cone.position.y = ty;
        cone.castShadow = true;
        cone.receiveShadow = true;
        high.add(cone);
      }
    } else {
      const baseMat = s.kind === 'blossom' ? blossomMat : emeraldMat;
      const topMat = s.kind === 'blossom' ? blossomLightMat : sunlitLimeMat;
      const puffs: [number, number, number, number, THREE.MeshStandardMaterial][] = [
        [0, 2.75, 0, 1.32, baseMat],
        [-0.84, 2.42, 0.45, 0.94, baseMat],
        [0.86, 2.48, -0.36, 0.96, baseMat],
        [-0.28, 2.46, -0.78, 0.88, baseMat],
        [0.2, 3.52, 0.22, 0.95, topMat],
        [-0.45, 3.18, 0.38, 0.76, topMat],
      ];
      for (const [px, py, pz, r, mat] of puffs) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
        puff.position.set(px, py, pz);
        puff.castShadow = true;
        puff.receiveShadow = true;
        high.add(puff);
      }
    }
    lod.addLevel(high, 0);

    // Level 1: Simplified low-poly silhouette beyond 42 units
    const low = new THREE.Group();
    const lowTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 2.2, 5), trunkMat);
    lowTrunk.position.y = 1.1;
    const lowCrown =
      s.kind === 'pine'
        ? new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.2, 6), lowPineMat)
        : new THREE.Mesh(
            new THREE.OctahedronGeometry(1.55, 0),
            s.kind === 'blossom' ? lowBlossomMat : lowLeafyMat,
          );
    lowCrown.position.y = s.kind === 'pine' ? 3.0 : 2.85;
    low.add(lowTrunk, lowCrown);
    lod.addLevel(low, 42);

    lod.position.set(s.x, y, s.z);
    lod.scale.setScalar(s.scale);
    parent.add(lod);
    lodTrees.push(lod);
  }
  return lodTrees;
}

export function buildBattleRoyaleWorld(): WorldController {
  const root = new THREE.Group();
  const envTex = createEnvironmentTexturePack(4);

  // Shared emissive materials updated cleanly by TimeOfDay
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.35,
    roughness: 0.25,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });

  // 1. Sculpted Continuous Island Terrain (Meadow, Beach, River Valley, Mountains)
  const terrain = createTerrainMesh();
  root.add(terrain);

  // 2. Expansive Sunlit Sea / Ocean extending seamlessly into horizon fog
  const seaGeo = new THREE.PlaneGeometry(460, 460, 48, 48);
  seaGeo.rotateX(-Math.PI / 2);
  const seaMat = new THREE.MeshPhysicalMaterial({
    color: 0x0284c7,
    roughness: 0.16,
    metalness: 0.12,
    clearcoat: 0.9,
    clearcoatRoughness: 0.15,
    transparent: true,
    opacity: 0.88,
  });
  const seaMesh = new THREE.Mesh(seaGeo, seaMat);
  seaMesh.position.y = SEA_LEVEL;
  seaMesh.receiveShadow = true;
  root.add(seaMesh);

  // 3. Winding Turquoise River Ribbon + Northern Mountain Waterfall
  const riverPoints: THREE.Vector3[] = [];
  for (let z = -24; z <= 36; z += 2.5) {
    riverPoints.push(new THREE.Vector3(riverCenterX(z), RIVER_LEVEL, z));
  }
  const riverShapeGeo = new THREE.BufferGeometry();
  const rVerts: number[] = [];
  const rUvs: number[] = [];
  const rIndices: number[] = [];
  for (let i = 0; i < riverPoints.length; i++) {
    const p = riverPoints[i];
    const hw = riverHalfWidth(p.z) + 0.65;
    const vCoord = i / Math.max(1, riverPoints.length - 1);
    rVerts.push(p.x - hw, p.y, p.z);
    rVerts.push(p.x + hw, p.y, p.z);
    rUvs.push(0, vCoord, 1, vCoord);
    if (i < riverPoints.length - 1) {
      const a = i * 2;
      rIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  riverShapeGeo.setAttribute('position', new THREE.Float32BufferAttribute(rVerts, 3));
  riverShapeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUvs, 2));
  riverShapeGeo.setIndex(rIndices);
  riverShapeGeo.computeVertexNormals();

  const riverFlowTex = envTex.riverWaterMap;
  const riverMat = new THREE.MeshPhysicalMaterial({
    color: 0x67e8f9,
    map: riverFlowTex,
    roughness: 0.1,
    metalness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.86,
  });
  const riverMesh = new THREE.Mesh(riverShapeGeo, riverMat);
  riverMesh.receiveShadow = true;
  root.add(riverMesh);

  // Floating green lily pads & pink water lilies along the river
  const lilyPadsGroup = createRiverLilyPads(root);

  // Cascading Mountain Waterfall pouring into the northern river head (x ≈ riverCenterX(-24), z = -25)
  const wfX = riverCenterX(-24);
  const wfMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.86,
    roughness: 0.2,
  });
  const waterfall = new THREE.Mesh(new THREE.BoxGeometry(3.4, 7.6, 0.75), wfMat);
  waterfall.position.set(wfX, 3.2, -25.4);
  waterfall.rotation.x = 0.16;
  root.add(waterfall);

  const waterfallMist = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.45, depthWrite: false }),
  );
  waterfallMist.scale.set(1.3, 0.45, 0.9);
  waterfallMist.position.set(wfX, RIVER_LEVEL + 0.35, -24.1);
  root.add(waterfallMist);

  // 4. Navigable 3D Mountain Tunnel (Northwest Ridge)
  const tunnel = createMountainTunnel(lampMat, envTex);
  root.add(tunnel);

  // 5. Tactical Underground Shelter / Bunker (Eastern Hill)
  const { group: bunker, radarDish } = createBunker(lampMat);
  root.add(bunker);

  // 6. Two Wooden Bridges crossing the River with glowing corner lantern posts
  root.add(createBridge(3.5, 11.4, lampMat, envTex));
  root.add(createBridge(-11.5, 11.0, lampMat, envTex));

  // 7. Stylized Village of 6 Sculpted 3D Houses + Rustic Barrels & Crates
  const houseSpecs: { x: number; z: number; rotY: number; roof: number; wall: number }[] = [
    { x: -15, z: 2, rotY: 0.65, roof: 0xc2410c, wall: 0xfef3c7 },
    { x: -10, z: 14, rotY: 2.55, roof: 0x1d4ed8, wall: 0xf8fafc },
    { x: -2, z: 16, rotY: 3.1, roof: 0xb91c1c, wall: 0xfde68a },
    { x: -19, z: -7, rotY: 0.95, roof: 0x15803d, wall: 0xf5f5f4 },
    { x: 17, z: 11, rotY: -1.9, roof: 0x9a3412, wall: 0xfef9c3 },
    { x: 2, z: -9, rotY: -0.35, roof: 0x4338ca, wall: 0xf1f5f9 },
  ];
  houseSpecs.forEach((h) => {
    const house = createHouse(h.roof, h.wall, windowMat, lampMat, envTex);
    house.position.set(h.x, groundHeightAt(h.x, h.z), h.z);
    house.rotation.y = h.rotY;
    root.add(house);
  });
  createCottageProps(root, envTex);

  // 8. Beach Pier, Bobbing Sailboat & Coastal Lighthouse
  const { group: coastalGroup, boat, beaconGroup } = createBeachPierAndLighthouse(lampMat);
  root.add(coastalGroup);

  // 9. 4 Battle Royale Jump Pads
  const jumpPads: THREE.Group[] = [
    createJumpPad(-6, -6),
    createJumpPad(14, 4),
    createJumpPad(-14, 10),
    createJumpPad(5, 17),
  ];
  jumpPads.forEach((jp) => root.add(jp));

  // 10. Battle Royale Supply Loot Crates at strategic spots
  const cratePositions: [number, number, number][] = [
    [-6.2, 4.2, 0.3],
    [13.5, -2.5, -0.5],
    [-11, -13.2, 0.1],
    [-8, 30.2, 0.8],
    [15.2, 13.8, -0.4],
  ];
  cratePositions.forEach(([cx, cz, ry]) => {
    const crate = createLootCrateMesh();
    crate.position.set(cx, walkableHeightAt(cx, cz), cz);
    crate.rotation.y = ry;
    root.add(crate);
  });

  // 11. Instanced Pine/Oak Forest & Boulders + Lush Meadow Grass/Flowers/Pebbles + LOD Hero Trees
  createInstancedForestAndRocks(root);
  const meadowDetails = createInstancedMeadowDetails(root);
  const lodHeroTrees = createLodHeroTrees(root);

  // Calibrate PBR envMapIntensity across terrain, buildings, water, and props for Golden-Hour HDRI
  seaMat.envMapIntensity = 1.15;
  riverMat.envMapIntensity = 1.15;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (mat instanceof THREE.MeshStandardMaterial && mat !== seaMat && mat !== riverMat) {
        if (mat.envMapIntensity === 1) {
          mat.envMapIntensity = mat.roughness < 0.45 ? 1.05 : 0.82;
        }
      }
    }
  });

  // 12. 9 Fluffy Stylized 3D Clouds drifting across the sky
  const clouds: { group: THREE.Group; speed: number; baseY: number }[] = [];
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
  });
  for (let i = 0; i < 9; i++) {
    const cg = new THREE.Group();
    for (let p = 0; p < 4; p++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(1.7 + (p === 1 ? 0.6 : 0), 12, 10),
        cloudMat,
      );
      puff.scale.set(1.25, 0.72, 1.0);
      puff.position.set((p - 1.5) * 1.45, (p % 2) * 0.45, ((p + i) % 3 - 1) * 0.55);
      cg.add(puff);
    }
    const baseY = 17 + (i % 3) * 2.8;
    cg.position.set(-45 + i * 12, baseY, -34 + ((i * 19) % 68));
    root.add(cg);
    clouds.push({ group: cg, speed: 0.55 + (i % 4) * 0.22, baseY });
  }

  // 13. Toggleable Battle Royale Storm Ring (Translucent Energy Wall)
  const stormRing = new THREE.Group();
  const stormWall = new THREE.Mesh(
    new THREE.CylinderGeometry(33.5, 33.5, 16, 64, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  stormWall.position.y = 7.5;
  stormRing.add(stormWall);

  const stormBaseRim = new THREE.Mesh(
    new THREE.TorusGeometry(33.5, 0.28, 10, 72),
    new THREE.MeshBasicMaterial({
      color: 0xd946ef,
      transparent: true,
      opacity: 0.75,
    }),
  );
  stormBaseRim.rotation.x = Math.PI / 2;
  stormBaseRim.position.y = 0.6;
  stormRing.add(stormBaseRim);
  stormRing.visible = true;
  root.add(stormRing);

  // Subtle animated sea vertex wave base heights
  const seaPos = seaGeo.attributes.position;
  const seaBaseY = new Float32Array(seaPos.count);
  for (let i = 0; i < seaPos.count; i++) {
    seaBaseY[i] = seaPos.getY(i);
  }

  const setStormVisible = (visible: boolean) => {
    stormRing.visible = visible;
  };

  const setStormRadius = (radius: number) => {
    const scale = Math.max(0.15, radius / 33.5);
    stormRing.scale.set(scale, 1, scale);
  };

  const setTimeOfDay = (timeOfDay: TimeOfDayId) => {
    if (timeOfDay === 'night') {
      windowMat.emissiveIntensity = 1.9;
      lampMat.emissiveIntensity = 2.4;
      cloudMat.color.setHex(0x475569);
      seaMat.color.setHex(0x0c345a);
      beaconGroup.visible = true;
    } else if (timeOfDay === 'sunset') {
      windowMat.emissiveIntensity = 1.1;
      lampMat.emissiveIntensity = 1.5;
      cloudMat.color.setHex(0xfed7aa);
      seaMat.color.setHex(0x0369a1);
      beaconGroup.visible = true;
    } else {
      windowMat.emissiveIntensity = 0.35;
      lampMat.emissiveIntensity = 0.9;
      cloudMat.color.setHex(0xffffff);
      seaMat.color.setHex(0x0284c7);
      beaconGroup.visible = false;
    }
  };

  const setQualityTier = (tier: 'low' | 'medium' | 'high' | 'cinematic') => {
    const ratio = tier === 'low' ? 0.3 : tier === 'medium' ? 0.6 : tier === 'high' ? 0.85 : 1.0;
    const lodFar = tier === 'low' ? 24 : tier === 'medium' ? 34 : tier === 'high' ? 42 : 52;

    if (meadowDetails.grassInst) {
      meadowDetails.grassInst.count = Math.max(1, Math.round(meadowDetails.grassMax * ratio));
    }
    if (meadowDetails.flowerInst) {
      meadowDetails.flowerInst.count = Math.max(1, Math.round(meadowDetails.flowerMax * ratio));
    }
    if (meadowDetails.flowerCenterInst) {
      meadowDetails.flowerCenterInst.count = Math.max(1, Math.round(meadowDetails.flowerCenterMax * ratio));
    }
    if (meadowDetails.pebbleInst) {
      meadowDetails.pebbleInst.count = Math.max(1, Math.round(meadowDetails.pebbleMax * ratio));
    }
    for (const lod of lodHeroTrees) {
      if (lod.levels.length > 1) {
        lod.levels[1].distance = lodFar;
      }
    }
  };

  const update = (time: number, dt: number) => {
    // Gentle rolling sea swell (lightweight sinusoidal displacement on 48x48 grid)
    for (let i = 0; i < seaPos.count; i++) {
      const sx = seaPos.getX(i);
      const sz = seaPos.getZ(i);
      const wave = Math.sin(sx * 0.08 + time * 1.4) * 0.12 + Math.cos(sz * 0.09 + time * 1.1) * 0.1;
      seaPos.setY(i, seaBaseY[i] + wave);
    }
    seaPos.needsUpdate = true;

    // Flowing river UV scroll + subtle shimmer wave & waterfall mist pulse
    if (riverFlowTex) {
      riverFlowTex.offset.y -= dt * 0.52;
      riverFlowTex.offset.x = Math.sin(time * 0.9) * 0.04;
    }
    riverMesh.position.y = Math.sin(time * 2.2) * 0.025;
    lilyPadsGroup.position.y = Math.sin(time * 2.2) * 0.028;
    waterfallMist.scale.setScalar(1 + Math.sin(time * 4.5) * 0.08);

    // Gentle wind-swaying foliage on LOD hero trees & meadow grass/flowers
    for (let i = 0; i < lodHeroTrees.length; i++) {
      const lod = lodHeroTrees[i];
      lod.rotation.z = Math.sin(time * 1.7 + i * 0.85) * 0.032;
      lod.rotation.x = Math.cos(time * 1.3 + i * 0.6) * 0.018;
    }
    meadowDetails.meadowGroup.position.x = Math.sin(time * 2.1) * 0.028;

    // Bobbing sailboat
    boat.position.y = SEA_LEVEL + 0.08 + Math.sin(time * 1.8) * 0.09;
    boat.rotation.z = Math.sin(time * 1.4) * 0.06;

    // Rotating bunker radar dish & lighthouse beam
    radarDish.rotation.y += dt * 0.85;
    beaconGroup.rotation.y += dt * 0.7;

    // Drifting sky clouds
    for (const c of clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 55) c.group.position.x = -55;
      c.group.position.y = c.baseY + Math.sin(time * 0.6 + c.group.position.z) * 0.22;
    }

    // Battle Royale storm wall shimmer
    if (stormRing.visible) {
      stormWall.rotation.y += dt * 0.08;
      const mat = stormWall.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.17 + Math.sin(time * 2.4) * 0.045;
    }
  };

  const dispose = () => {
    envTex.dispose();
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
  };

  return {
    root,
    stormRing,
    setStormVisible,
    setStormRadius,
    setTimeOfDay,
    setQualityTier,
    update,
    dispose,
  };
}
