import * as THREE from 'three';
import type { GearLoadout, WeaponId } from '../types/character';

export interface WeaponRig {
  root: THREE.Group;
  weapons: Record<Exclude<WeaponId, 'none'>, THREE.Group>;
  muzzleFlash: THREE.Group;
  slashArc: THREE.Mesh;
}

export interface GearSlots {
  weaponRig: WeaponRig;
  armorGroup: THREE.Group;
  helmetGroup: THREE.Group;
  bootLeft: THREE.Group;
  bootRight: THREE.Group;
}

function enableShadows(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

function buildFishGun(): THREE.Group {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    metalness: 0.45,
    roughness: 0.32,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    metalness: 0.2,
    roughness: 0.45,
  });
  const finMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    metalness: 0.25,
    roughness: 0.35,
  });
  const gunMetal = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.85,
    roughness: 0.24,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  // Main fish-shaped chassis
  const hull = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), bodyMat);
  hull.scale.set(0.72, 0.85, 1.9);
  hull.position.set(0, 0.04, 0.14);
  group.add(hull);

  // Lower silver belly plate
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), bellyMat);
  belly.scale.set(0.66, 0.52, 1.55);
  belly.position.set(0, -0.01, 0.14);
  group.add(belly);

  // Dorsal fin iron sight
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(0.22, 0.02);
  finShape.lineTo(0.08, 0.14);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  finGeo.center();
  const dorsal = new THREE.Mesh(finGeo, finMat);
  dorsal.rotation.y = Math.PI / 2;
  dorsal.position.set(0, 0.18, 0.12);
  group.add(dorsal);

  // Tail stock
  const tailGeo = new THREE.ConeGeometry(0.11, 0.16, 4);
  const tail = new THREE.Mesh(tailGeo, finMat);
  tail.rotation.x = Math.PI / 2;
  tail.rotation.z = Math.PI / 4;
  tail.scale.set(0.35, 1, 1.15);
  tail.position.set(0, 0.04, -0.18);
  group.add(tail);

  // Barrel & muzzle ring
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.28, 14), gunMetal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.045, 0.44);
  group.add(barrel);

  const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 16), glowMat);
  muzzleRing.position.set(0, 0.045, 0.56);
  group.add(muzzleRing);

  // Side glowing gills
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), glowMat);
    eye.position.set(side * 0.1, 0.08, 0.29);
    group.add(eye);
  }

  // Grip & magazine
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.17, 0.085), gunMetal);
  grip.position.set(0, -0.1, 0.02);
  grip.rotation.x = -0.22;
  group.add(grip);

  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.18, 0.075), finMat);
  mag.position.set(0, -0.11, 0.21);
  mag.rotation.x = 0.16;
  group.add(mag);

  enableShadows(group);
  return group;
}

function buildShotgun(): THREE.Group {
  const group = new THREE.Group();

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.88,
    roughness: 0.24,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.8,
    roughness: 0.34,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x854d27,
    metalness: 0.05,
    roughness: 0.68,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.9,
    roughness: 0.22,
  });

  // Receiver block
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.28), darkMetal);
  receiver.position.set(0, 0.03, 0.08);
  group.add(receiver);

  // Twin side-by-side heavy barrels
  for (const side of [-0.032, 0.032]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.56, 14), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(side, 0.065, 0.44);
    group.add(barrel);
  }

  // Under-barrel pump grip
  const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.22, 12), woodMat);
  pump.rotation.x = Math.PI / 2;
  pump.position.set(0, -0.005, 0.42);
  group.add(pump);

  // Wooden stock
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.13, 0.28), woodMat);
  stock.position.set(0, -0.02, -0.16);
  stock.rotation.x = 0.14;
  group.add(stock);

  // Brass shells band on side
  for (let i = 0; i < 3; i++) {
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 8), brassMat);
    shell.position.set(0.062, 0.035, 0.02 + i * 0.04);
    group.add(shell);
  }

  // Front bead sight
  const sight = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), brassMat);
  sight.position.set(0, 0.105, 0.69);
  group.add(sight);

  enableShadows(group);
  return group;
}

function buildLightSword(): THREE.Group {
  const group = new THREE.Group();

  const hiltMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.85,
    roughness: 0.25,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.92,
    roughness: 0.18,
  });
  const bladeCoreMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.2,
    roughness: 0.1,
    metalness: 0.2,
  });
  const bladeAuraMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  // Hilt handle
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.24, 12), hiltMat);
  handle.position.set(0, 0, 0);
  group.add(handle);

  // Pommel jewel
  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.046, 0), goldMat);
  pommel.position.set(0, -0.14, 0);
  group.add(pommel);

  // Winged crossguard
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.07), goldMat);
  guard.position.set(0, 0.13, 0);
  group.add(guard);

  const guardGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), bladeCoreMat);
  guardGem.position.set(0, 0.13, 0.038);
  group.add(guardGem);

  // Sculpted glowing blade core
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.042, 0);
  bladeShape.lineTo(0.042, 0);
  bladeShape.lineTo(0.032, 0.72);
  bladeShape.lineTo(0, 0.88);
  bladeShape.lineTo(-0.032, 0.72);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  bladeGeo.translate(0, 0, -0.009);
  const blade = new THREE.Mesh(bladeGeo, bladeCoreMat);
  blade.position.set(0, 0.15, 0);
  group.add(blade);

  const aura = new THREE.Mesh(bladeGeo, bladeAuraMat);
  aura.position.set(0, 0.15, 0);
  aura.scale.set(1.5, 1.03, 2.2);
  group.add(aura);

  // Tilt forward slightly as held in hand
  group.rotation.x = Math.PI * 0.36;
  enableShadows(group);
  return group;
}

function buildBazooka(): THREE.Group {
  const group = new THREE.Group();

  const oliveMat = new THREE.MeshStandardMaterial({
    color: 0x3f6212,
    metalness: 0.42,
    roughness: 0.45,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.84,
    roughness: 0.28,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.35,
    roughness: 0.35,
  });
  const warheadMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    metalness: 0.45,
    roughness: 0.28,
  });

  // Main launch tube
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.92, 18), oliveMat);
  tube.rotation.x = Math.PI / 2;
  tube.position.set(0, 0.12, 0.16);
  group.add(tube);

  // Flared exhaust bell (rear)
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.145, 0.18, 18), darkMetal);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0, 0.12, -0.35);
  group.add(exhaust);

  // Front reinforced collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.022, 10, 20), hazardMat);
  collar.position.set(0, 0.12, 0.56);
  group.add(collar);

  // Protruding red rocket warhead
  const rocket = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.22, 16), warheadMat);
  rocket.rotation.x = Math.PI / 2;
  rocket.position.set(0, 0.12, 0.69);
  group.add(rocket);

  // Side optical targeting scope
  const scopeMount = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.08), darkMetal);
  scopeMount.position.set(0.1, 0.2, 0.24);
  group.add(scopeMount);

  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.22, 12), darkMetal);
  scope.rotation.x = Math.PI / 2;
  scope.position.set(0.14, 0.22, 0.24);
  group.add(scope);

  // Grip
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.17, 0.08), darkMetal);
  grip.position.set(0, -0.02, 0.14);
  grip.rotation.x = -0.18;
  group.add(grip);

  enableShadows(group);
  return group;
}

export function createWeaponRig(): WeaponRig {
  const root = new THREE.Group();

  const weapons: Record<Exclude<WeaponId, 'none'>, THREE.Group> = {
    fishgun: buildFishGun(),
    shotgun: buildShotgun(),
    sword: buildLightSword(),
    bazooka: buildBazooka(),
  };

  Object.values(weapons).forEach((w) => {
    w.visible = false;
    root.add(w);
  });

  // Muzzle flash burst (animated during attack)
  const muzzleFlash = new THREE.Group();
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.9,
  });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), flashMat);
  core.scale.set(1, 1, 1.8);
  muzzleFlash.add(core);
  const flare = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.34, 6),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.78 }),
  );
  flare.rotation.x = Math.PI / 2;
  flare.position.z = 0.14;
  muzzleFlash.add(flare);
  muzzleFlash.position.set(0, 0.06, 0.74);
  muzzleFlash.visible = false;
  root.add(muzzleFlash);

  // Glowing slash arc for sword & claw attacks
  const slashGeo = new THREE.RingGeometry(0.55, 0.92, 24, 1, -Math.PI * 0.4, Math.PI * 0.8);
  const slashMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
  });
  const slashArc = new THREE.Mesh(slashGeo, slashMat);
  slashArc.rotation.x = Math.PI / 2;
  slashArc.position.set(0, 0.25, 0.2);
  slashArc.visible = false;
  root.add(slashArc);

  return { root, weapons, muzzleFlash, slashArc };
}

export function createArmorGroup(isDog: boolean): THREE.Group {
  const group = new THREE.Group();
  const plateMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    metalness: 0.72,
    roughness: 0.26,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.92,
    roughness: 0.2,
  });
  const darkStrapMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.3,
    roughness: 0.65,
  });

  const s = isDog ? 1.12 : 1.0;

  // Sculpted front chest cuirass
  const chestPlate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.37 * s, 0.33 * s, 0.44 * s, 18, 1, false, -Math.PI * 0.42, Math.PI * 0.84),
    plateMat,
  );
  chestPlate.position.set(0, 0.06, 0.03);
  group.add(chestPlate);

  // Back plate
  const backPlate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36 * s, 0.32 * s, 0.42 * s, 16, 1, false, Math.PI * 0.58, Math.PI * 0.84),
    plateMat,
  );
  backPlate.position.set(0, 0.06, -0.02);
  group.add(backPlate);

  // Gold tactical shield crest on front chest
  const crestShape = new THREE.Shape();
  crestShape.moveTo(0, 0.11);
  crestShape.lineTo(0.09, 0.07);
  crestShape.lineTo(0.075, -0.04);
  crestShape.lineTo(0, -0.12);
  crestShape.lineTo(-0.075, -0.04);
  crestShape.lineTo(-0.09, 0.07);
  crestShape.closePath();
  const crestGeo = new THREE.ExtrudeGeometry(crestShape, {
    depth: 0.025,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  const crest = new THREE.Mesh(crestGeo, trimMat);
  crest.position.set(0, 0.07, 0.38 * s);
  group.add(crest);

  // Twin armored shoulder pauldrons
  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(
      new THREE.SphereGeometry(0.16 * s, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      plateMat,
    );
    pauldron.position.set(side * 0.36 * s, 0.22 * s, 0.02);
    pauldron.rotation.z = -side * 0.55;
    group.add(pauldron);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.145 * s, 0.018, 8, 18), trimMat);
    rim.position.set(side * 0.38 * s, 0.19 * s, 0.02);
    rim.rotation.x = Math.PI / 2;
    rim.rotation.y = side * 0.55;
    group.add(rim);
  }

  // Waist belt
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.33 * s, 0.032, 10, 24), darkStrapMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.set(0, -0.14 * s, 0);
  group.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.05), trimMat);
  buckle.position.set(0, -0.14 * s, 0.34 * s);
  group.add(buckle);

  group.visible = false;
  enableShadows(group);
  return group;
}

export function createHelmetGroup(isDog: boolean): THREE.Group {
  const group = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.85,
    roughness: 0.22,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.92,
    roughness: 0.18,
  });
  const plumeMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    metalness: 0.1,
    roughness: 0.62,
  });

  const s = isDog ? 1.08 : 1.0;

  // Dome crown sitting cleanly between ears
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.41 * s, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.46),
    metalMat,
  );
  dome.position.set(0, 0.06 * s, -0.02);
  group.add(dome);

  // Golden forehead brow band
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(0.405 * s, 0.028, 10, 28, Math.PI * 1.15),
    goldMat,
  );
  band.rotation.x = Math.PI / 2;
  band.rotation.z = -Math.PI * 0.075;
  band.position.set(0, 0.13 * s, 0.0);
  group.add(band);

  // Center V-fin battle crest
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18 * s, 0.032, 0.025), goldMat);
    fin.position.set(side * 0.08 * s, 0.26 * s, 0.37 * s);
    fin.rotation.z = side * 0.48;
    group.add(fin);
  }

  // Crimson warrior crest plume along crown center
  const plumeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.45 * s, 0.16 * s),
    new THREE.Vector3(0, 0.56 * s, -0.02),
    new THREE.Vector3(0, 0.44 * s, -0.28 * s),
    new THREE.Vector3(0, 0.24 * s, -0.42 * s),
  ]);
  const plume = new THREE.Mesh(new THREE.TubeGeometry(plumeCurve, 18, 0.055 * s, 8, false), plumeMat);
  group.add(plume);

  group.visible = false;
  enableShadows(group);
  return group;
}

export function createSpeedBoot(): THREE.Group {
  const group = new THREE.Group();
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    metalness: 0.45,
    roughness: 0.3,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.2,
    roughness: 0.72,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.35,
    metalness: 0.82,
    roughness: 0.2,
  });

  // Boot cuff
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.105, 0.15, 14), bootMat);
  cuff.position.set(0, 0.07, 0);
  group.add(cuff);

  // Boot toe cap
  const toe = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 10), bootMat);
  toe.scale.set(1.0, 0.72, 1.38);
  toe.position.set(0, 0.02, 0.06);
  group.add(toe);

  // Sole
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.036, 0.28), soleMat);
  sole.position.set(0, -0.025, 0.045);
  group.add(sole);

  // Golden aerodynamic speed wings on outer ankle
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.lineTo(0.16, 0.09);
  wingShape.lineTo(0.11, 0.02);
  wingShape.lineTo(0.15, -0.02);
  wingShape.lineTo(0, -0.04);
  wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 1,
  });

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, wingMat);
    wing.position.set(side * 0.1, 0.09, -0.02);
    wing.rotation.y = side > 0 ? Math.PI * 0.65 : -Math.PI * 0.65 + Math.PI;
    group.add(wing);
  }

  group.visible = false;
  enableShadows(group);
  return group;
}

export function syncGearVisuals(slots: GearSlots, loadout: GearLoadout) {
  (Object.keys(slots.weaponRig.weapons) as Exclude<WeaponId, 'none'>[]).forEach((key) => {
    slots.weaponRig.weapons[key].visible = loadout.weapon === key;
  });
  slots.armorGroup.visible = loadout.armor;
  slots.helmetGroup.visible = loadout.helmet;
  slots.bootLeft.visible = loadout.boots;
  slots.bootRight.visible = loadout.boots;
}

export function createLootCrateMesh(): THREE.Group {
  const group = new THREE.Group();

  const crateWood = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.72,
    metalness: 0.08,
  });
  const frameMetal = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.8,
    roughness: 0.28,
  });
  const glowBand = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    metalness: 0.6,
    roughness: 0.22,
  });

  // Main cube (bottom-center grounded at y = 0)
  const size = 0.56;
  const body = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), crateWood);
  body.position.y = size / 2;
  group.add(body);

  // Corner metal reinforcements
  const postGeo = new THREE.BoxGeometry(0.08, size + 0.02, 0.08);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, frameMetal);
      post.position.set(sx * (size / 2 - 0.02), size / 2, sz * (size / 2 - 0.02));
      group.add(post);
    }
  }

  // Top & bottom frames
  const lid = new THREE.Mesh(new THREE.BoxGeometry(size + 0.04, 0.07, size + 0.04), frameMetal);
  lid.position.y = size - 0.02;
  group.add(lid);

  const base = new THREE.Mesh(new THREE.BoxGeometry(size + 0.04, 0.06, size + 0.04), frameMetal);
  base.position.y = 0.03;
  group.add(base);

  // Luminous golden supply band
  const band = new THREE.Mesh(new THREE.BoxGeometry(size + 0.03, 0.08, size + 0.03), glowBand);
  band.position.y = size * 0.52;
  group.add(band);

  // Front latch
  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.06), glowBand);
  latch.position.set(0, size * 0.52, size / 2 + 0.015);
  group.add(latch);

  enableShadows(group);
  return group;
}
