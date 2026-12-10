import * as THREE from 'three';
import type { TimeOfDayId } from '../types/character';
import { createLootCrateMesh } from './gear3d';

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

function createHouse(roofHex: number, wallHex: number, windowMat: THREE.MeshStandardMaterial): THREE.Group {
  const group = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.82 });
  const roofMat = new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.65 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.78 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });

  // Stone foundation plinth so house sits firmly even on gentle slopes
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.9, 3.8), stoneMat);
  foundation.position.y = 0.05;
  group.add(foundation);

  // Main cottage walls
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.1, 2.5, 3.5), wallMat);
  body.position.y = 1.7;
  group.add(body);

  // Corner timber beams
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.55, 0.22), timberMat);
      beam.position.set(sx * 2.04, 1.7, sz * 1.74);
      group.add(beam);
    }
  }

  // Pitched gable roof using beveled ExtrudeGeometry
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-2.55, 0);
  roofShape.lineTo(0, 1.75);
  roofShape.lineTo(2.55, 0);
  roofShape.lineTo(2.15, -0.18);
  roofShape.lineTo(0, 1.32);
  roofShape.lineTo(-2.15, -0.18);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 4.15,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -2.075);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 2.95;
  group.add(roof);

  // Roof gable triangle fill
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-2.05, 0);
  gableShape.lineTo(0, 1.45);
  gableShape.lineTo(2.05, 0);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 3.48, bevelEnabled: false });
  gableGeo.translate(0, 0, -1.74);
  const gable = new THREE.Mesh(gableGeo, wallMat);
  gable.position.y = 2.94;
  group.add(gable);

  // Stone chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.6, 0.62), stoneMat);
  chimney.position.set(1.15, 4.15, -0.6);
  group.add(chimney);
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.76), stoneMat);
  chimneyCap.position.set(1.15, 4.98, -0.6);
  group.add(chimneyCap);

  // Front wooden door + porch awning
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.65, 0.14), timberMat);
  door.position.set(0, 1.3, 1.76);
  group.add(door);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.12, 0.72), roofMat);
  awning.position.set(0, 2.25, 2.02);
  awning.rotation.x = 0.25;
  group.add(awning);

  // Glowing framed windows (front + sides)
  const addWindow = (x: number, y: number, z: number, rotY: number) => {
    const winGroup = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.82, 0.14), timberMat);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.66, 0.16), windowMat);
    winGroup.add(frame, pane);
    winGroup.position.set(x, y, z);
    winGroup.rotation.y = rotY;
    group.add(winGroup);
  };

  addWindow(-1.25, 1.85, 1.75, 0);
  addWindow(1.25, 1.85, 1.75, 0);
  addWindow(-2.06, 1.85, 0, Math.PI / 2);
  addWindow(2.06, 1.85, 0, Math.PI / 2);

  enableShadows(group, true, true);
  return group;
}

function createMountainTunnel(lampMat: THREE.MeshStandardMaterial): THREE.Group {
  const group = new THREE.Group();
  // Spans x = -11, z = -15.5 (south portal) to z = -28.5 (north portal)
  const tunnelLength = 13.4;

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85, metalness: 0.08 });
  const darkVaultMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.92, side: THREE.DoubleSide });
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });
  const stoneTrimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 });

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

    // Yellow-black hazard height clearance bar over tunnel arch
    const signBar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.32, 0.14), stripeMat);
    signBar.position.set(0, 3.35, endZ + (endZ > 0 ? 0.42 : -0.42));
    group.add(signBar);

    // Side protective concrete bollards
    for (const side of [-2.55, 2.55]) {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.95, 10), stripeMat);
      bollard.position.set(side, 0.85, endZ + (endZ > 0 ? 0.85 : -0.85));
      group.add(bollard);
    }
  }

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

  // Main reinforced sloped concrete bunker hull embedded into the eastern hill
  const hull = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.2, 6.4), concreteMat);
  hull.position.set(0.8, 1.4, 0);
  group.add(hull);

  // Sloped top armored concrete cap
  const roofCap = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.7, 0.9, 4), concreteMat);
  roofCap.rotation.y = Math.PI / 4;
  roofCap.scale.set(1.12, 1, 1.0);
  roofCap.position.set(0.8, 3.35, 0);
  group.add(roofCap);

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
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.055, 8, 16), hazardMat);
  wheel.rotation.y = Math.PI / 2;
  wheel.position.set(-0.18, 0, -1.25);
  doorPivot.add(wheel);
  group.add(doorPivot);

  // Hazard stripe bar + glowing status beacon over doorway
  const hazardBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 2.8), hazardMat);
  hazardBar.position.set(-3.92, 2.72, 0);
  group.add(hazardBar);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), greenBeaconMat);
  beacon.position.set(-3.95, 3.12, 0);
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

function createBridge(z: number, length = 11.4): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.82 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.8 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });

  const deckY = 0.62;
  // Wooden planks
  const plankCount = 15;
  const step = length / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const px = -length / 2 + (i + 0.5) * step;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(step - 0.08, 0.16, 3.8), woodMat);
    plank.position.set(px, deckY, 0);
    group.add(plank);
  }

  // Side timber railings & support pilings down into riverbed
  for (const side of [-1.78, 1.78]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.14, 0.14), railMat);
    rail.position.set(0, deckY + 0.85, side);
    group.add(rail);

    for (let i = 0; i <= 4; i++) {
      const px = -length / 2 + (i / 4) * length;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.8, 8), railMat);
      post.position.set(px, deckY - 0.42, side);
      group.add(post);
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

export function buildBattleRoyaleWorld(): WorldController {
  const root = new THREE.Group();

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
  const rIndices: number[] = [];
  for (let i = 0; i < riverPoints.length; i++) {
    const p = riverPoints[i];
    const hw = riverHalfWidth(p.z) + 0.65;
    rVerts.push(p.x - hw, p.y, p.z);
    rVerts.push(p.x + hw, p.y, p.z);
    if (i < riverPoints.length - 1) {
      const a = i * 2;
      rIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  riverShapeGeo.setAttribute('position', new THREE.Float32BufferAttribute(rVerts, 3));
  riverShapeGeo.setIndex(rIndices);
  riverShapeGeo.computeVertexNormals();

  const riverMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.12,
    metalness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.84,
  });
  const riverMesh = new THREE.Mesh(riverShapeGeo, riverMat);
  riverMesh.receiveShadow = true;
  root.add(riverMesh);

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
  const tunnel = createMountainTunnel(lampMat);
  root.add(tunnel);

  // 5. Tactical Underground Shelter / Bunker (Eastern Hill)
  const { group: bunker, radarDish } = createBunker(lampMat);
  root.add(bunker);

  // 6. Two Wooden Bridges crossing the River
  root.add(createBridge(3.5, 11.4));
  root.add(createBridge(-11.5, 11.0));

  // 7. Stylized Village of 6 Sculpted 3D Houses
  const houseSpecs: { x: number; z: number; rotY: number; roof: number; wall: number }[] = [
    { x: -15, z: 2, rotY: 0.65, roof: 0xc2410c, wall: 0xfef3c7 },
    { x: -10, z: 14, rotY: 2.55, roof: 0x1d4ed8, wall: 0xf8fafc },
    { x: -2, z: 16, rotY: 3.1, roof: 0xb91c1c, wall: 0xfde68a },
    { x: -19, z: -7, rotY: 0.95, roof: 0x15803d, wall: 0xf5f5f4 },
    { x: 17, z: 11, rotY: -1.9, roof: 0x9a3412, wall: 0xfef9c3 },
    { x: 2, z: -9, rotY: -0.35, roof: 0x4338ca, wall: 0xf1f5f9 },
  ];
  houseSpecs.forEach((h) => {
    const house = createHouse(h.roof, h.wall, windowMat);
    house.position.set(h.x, groundHeightAt(h.x, h.z), h.z);
    house.rotation.y = h.rotY;
    root.add(house);
  });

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

  // 11. Instanced Pine/Oak Forest & Boulders
  createInstancedForestAndRocks(root);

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

  const update = (time: number, dt: number) => {
    // Gentle rolling sea swell (lightweight sinusoidal displacement on 48x48 grid)
    for (let i = 0; i < seaPos.count; i++) {
      const sx = seaPos.getX(i);
      const sz = seaPos.getZ(i);
      const wave = Math.sin(sx * 0.08 + time * 1.4) * 0.12 + Math.cos(sz * 0.09 + time * 1.1) * 0.1;
      seaPos.setY(i, seaBaseY[i] + wave);
    }
    seaPos.needsUpdate = true;

    // River subtle shimmer & waterfall mist pulse
    riverMesh.position.y = Math.sin(time * 2.2) * 0.025;
    waterfallMist.scale.setScalar(1 + Math.sin(time * 4.5) * 0.08);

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
    update,
    dispose,
  };
}
