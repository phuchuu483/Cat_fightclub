import * as THREE from 'three';
import { createEnvironmentTexturePack } from './textures';

export const THROW_STAGE = {
  catX: -8.2,
  catY: 1.35,
  dogX: 8.2,
  dogY: 0.0,
  wallX: 0,
  wallTopY: 4.5,
  wallHalfW: 0.65,
  groundY: 0,
} as const;

export interface ThrowArenaController {
  group: THREE.Group;
  update(dt: number, elapsed: number): void;
  dispose(): void;
}

function enableShadows(obj: THREE.Object3D, cast = true, receive = true) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

function createMiniBoneMesh(mat: THREE.Material, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.56, 8), mat);
  shaft.rotation.z = Math.PI / 2;
  g.add(shaft);

  const knobGeo = new THREE.SphereGeometry(0.115, 8, 8);
  for (const sx of [-0.28, 0.28]) {
    for (const sy of [-0.075, 0.075]) {
      const knob = new THREE.Mesh(knobGeo, mat);
      knob.position.set(sx, sy, 0);
      g.add(knob);
    }
  }
  g.scale.setScalar(scale);
  return g;
}

/**
 * Builds the classic Fleabag vs Mutt 3D side-view stage:
 * Left cobblestone alley + lavender house + crate pedestal + overflowing trash can,
 * Center cream-yellow stucco wall (height 4.5m),
 * Right lush backyard lawn + yellow cottage corner + orange dog bowl piled with bones,
 * plus rolling green hills & drifting fluffy clouds in the background.
 */
export function buildThrowArena3d(): ThrowArenaController {
  const group = new THREE.Group();
  group.visible = false;

  const envTex = createEnvironmentTexturePack(4);

  // --- Shared Stylized PBR Materials ---
  const alleyGroundMat = new THREE.MeshStandardMaterial({
    color: 0xa8a29e,
    map: envTex.cobblePlinthMap,
    bumpMap: envTex.cobblePlinthBump,
    bumpScale: 0.07,
    roughness: 0.86,
  });
  const lawnMat = new THREE.MeshStandardMaterial({
    color: 0x58b947,
    roughness: 0.84,
    metalness: 0.02,
  });
  const wallStuccoMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    map: envTex.plasterMap,
    bumpMap: envTex.plasterBump,
    bumpScale: 0.05,
    roughness: 0.82,
  });
  const wallCapMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    map: envTex.roofTileMap,
    bumpMap: envTex.roofTileBump,
    bumpScale: 0.06,
    roughness: 0.62,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x8b95a3,
    map: envTex.cobblePlinthMap,
    bumpMap: envTex.cobblePlinthBump,
    bumpScale: 0.08,
    roughness: 0.86,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xb47843,
    map: envTex.woodPlankMap,
    bumpMap: envTex.woodPlankBump,
    bumpScale: 0.06,
    roughness: 0.78,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x5c3a21,
    roughness: 0.8,
  });
  const lavenderHouseMat = new THREE.MeshStandardMaterial({
    color: 0xd8b4fe,
    map: envTex.plasterMap,
    bumpMap: envTex.plasterBump,
    bumpScale: 0.04,
    roughness: 0.82,
  });
  const yellowHouseMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    map: envTex.plasterMap,
    bumpMap: envTex.plasterBump,
    bumpScale: 0.04,
    roughness: 0.82,
  });
  const orangeRoofMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    map: envTex.roofTileMap,
    bumpMap: envTex.roofTileBump,
    bumpScale: 0.08,
    roughness: 0.56,
  });
  const darkWindowMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.25,
    metalness: 0.25,
  });
  const warmWindowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });
  const metalCanMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.72,
    roughness: 0.34,
  });
  const boneWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xfefce8,
    roughness: 0.52,
    metalness: 0.04,
  });

  // =========================================================================
  // 1. GROUND DECKS (Left Cobblestone Alley + Right Green Backyard Lawn)
  // =========================================================================
  const alleyGround = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.8, 11), alleyGroundMat);
  alleyGround.position.set(-7.75, -0.4, 0);
  group.add(alleyGround);

  const backyardLawn = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.8, 11), lawnMat);
  backyardLawn.position.set(7.75, -0.4, 0);
  group.add(backyardLawn);

  // Subtle dirt base slab beneath stage so camera angles never see floating edges
  const underBase = new THREE.Mesh(
    new THREE.BoxGeometry(31.6, 2.0, 11.4),
    new THREE.MeshStandardMaterial({ color: 0x78502b, roughness: 0.92 }),
  );
  underBase.position.set(0, -1.8, 0);
  group.add(underBase);

  // =========================================================================
  // 2. LEFT ALLEY SIDE (x < 0): Lavender House, Cat Crate Pedestal, Trash Can
  // =========================================================================
  const leftHouse = new THREE.Group();
  leftHouse.position.set(-12.2, 0, -0.4);
  const lhPlinth = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.7, 7.6), plinthMat);
  lhPlinth.position.y = 0.35;
  leftHouse.add(lhPlinth);
  const lhBody = new THREE.Mesh(new THREE.BoxGeometry(3.4, 6.2, 7.2), lavenderHouseMat);
  lhBody.position.y = 3.8;
  leftHouse.add(lhBody);
  const lhRoof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.55, 7.8), darkWoodMat);
  lhRoof.position.set(0.35, 7.05, 0);
  lhRoof.rotation.z = -0.18;
  leftHouse.add(lhRoof);
  // Dark alley window facing right (+X) toward the Cat
  const lhWinFrame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.8, 1.55), darkWoodMat);
  lhWinFrame.position.set(1.74, 4.1, 0.4);
  const lhWinPane = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 1.25), darkWindowMat);
  lhWinPane.position.set(1.74, 4.1, 0.4);
  const lhWinSill = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 1.8), plinthMat);
  lhWinSill.position.set(1.85, 3.16, 0.4);
  leftHouse.add(lhWinFrame, lhWinPane, lhWinSill);
  group.add(leftHouse);

  // Wooden/cardboard pedestal crate at (catX, 0..catY, 0) so Cat stands flush at y = 1.35
  const pedestal = new THREE.Group();
  pedestal.position.set(THROW_STAGE.catX, 0, 0);
  const crateBox = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, THROW_STAGE.catY, 2.1),
    woodMat,
  );
  crateBox.position.y = THROW_STAGE.catY * 0.5;
  pedestal.add(crateBox);
  for (const ty of [0.1, THROW_STAGE.catY - 0.08]) {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.16, 2.22), darkWoodMat);
    rim.position.y = ty;
    pedestal.add(rim);
  }
  for (const sx of [-0.98, 0.98]) {
    for (const sz of [-0.98, 0.98]) {
      const corner = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, THROW_STAGE.catY + 0.02, 0.18),
        darkWoodMat,
      );
      corner.position.set(sx, THROW_STAGE.catY * 0.5, sz);
      pedestal.add(corner);
    }
  }
  group.add(pedestal);

  // 3D Corrugated Metal Trash Can beside the Cat (x = -6.7) overflowing with cans & fishbones
  const trashCan = new THREE.Group();
  trashCan.position.set(-6.7, 0, 0.25);
  const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.56, 1.48, 16), metalCanMat);
  canBody.position.y = 0.74;
  trashCan.add(canBody);
  // Corrugated horizontal ribs
  for (const ry of [0.32, 0.62, 0.92, 1.22]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.6 + ry * 0.07, 0.032, 6, 18), metalCanMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = ry;
    trashCan.add(rib);
  }
  // Overflowing trash mound + colorful crumpled cans + fishbone
  const trashMound = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 }),
  );
  trashMound.scale.set(1.05, 0.65, 1.05);
  trashMound.position.y = 1.48;
  trashCan.add(trashMound);

  const canColors = [0xef4444, 0x38bdf8, 0xfacc15, 0x22c55e];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const miniCan = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.34, 10),
      new THREE.MeshStandardMaterial({ color: canColors[i], metalness: 0.5, roughness: 0.35 }),
    );
    miniCan.position.set(Math.cos(a) * 0.28, 1.66 + (i % 2) * 0.08, Math.sin(a) * 0.24);
    miniCan.rotation.set(0.45 * i, a, 0.6);
    trashCan.add(miniCan);
  }
  // Tilted metal lid resting against the side of the trash can
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.08, 16), metalCanMat);
  lid.position.set(0.72, 0.54, 0.25);
  lid.rotation.z = -1.25;
  trashCan.add(lid);
  group.add(trashCan);

  // =========================================================================
  // 3. CENTER DIVIDING WALL (x = 0, height = 4.5, width = 1.2, depth = 8)
  // =========================================================================
  const wallGroup = new THREE.Group();
  const wallPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.62, 8.2), plinthMat);
  wallPlinth.position.y = 0.31;
  wallGroup.add(wallPlinth);

  const wallCore = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, THROW_STAGE.wallTopY - 0.26, 8.0),
    wallStuccoMat,
  );
  wallCore.position.y = (THROW_STAGE.wallTopY - 0.26) * 0.5;
  wallGroup.add(wallCore);

  const wallCap = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.28, 8.32), wallCapMat);
  wallCap.position.y = THROW_STAGE.wallTopY - 0.14;
  wallGroup.add(wallCap);

  // Subtle decorative wall pilasters at front & back edges
  for (const pz of [-3.85, 3.85]) {
    const pilaster = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, THROW_STAGE.wallTopY, 0.55),
      wallStuccoMat,
    );
    pilaster.position.set(0, THROW_STAGE.wallTopY * 0.5, pz);
    wallGroup.add(pilaster);
  }
  group.add(wallGroup);

  // =========================================================================
  // 4. RIGHT BACKYARD SIDE (x > 0): Yellow Cottage Corner + Orange Dog Bowl
  // =========================================================================
  const rightCottage = new THREE.Group();
  rightCottage.position.set(12.2, 0, -0.4);
  const rcPlinth = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.72, 7.6), plinthMat);
  rcPlinth.position.y = 0.36;
  rightCottage.add(rcPlinth);
  const rcBody = new THREE.Mesh(new THREE.BoxGeometry(3.4, 5.4, 7.2), yellowHouseMat);
  rcBody.position.y = 3.4;
  rightCottage.add(rcBody);
  const rcRoof = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.62, 7.9), orangeRoofMat);
  rcRoof.position.set(-0.35, 6.25, 0);
  rcRoof.rotation.z = 0.24;
  rightCottage.add(rcRoof);
  // Warm glowing cottage window facing left (-X) toward the Dog
  const rcWinFrame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.65, 1.55), darkWoodMat);
  rcWinFrame.position.set(-1.74, 3.6, 0.45);
  const rcWinPane = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.38, 1.25), warmWindowMat);
  rcWinPane.position.set(-1.74, 3.6, 0.45);
  rightCottage.add(rcWinFrame, rcWinPane);
  group.add(rightCottage);

  // Bright orange 3D Dog Bowl at (6.6, 0, 0.3) piled high with white cartoon bones
  const dogBowl = new THREE.Group();
  dogBowl.position.set(6.6, 0, 0.3);
  const bowlMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.36,
    metalness: 0.12,
  });
  const bowlOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.92, 0.56, 20), bowlMat);
  bowlOuter.position.y = 0.28;
  dogBowl.add(bowlOuter);
  const bowlRim = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 8, 22), bowlMat);
  bowlRim.rotation.x = Math.PI / 2;
  bowlRim.position.y = 0.56;
  dogBowl.add(bowlRim);
  const bowlInner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.68, 0.08, 16),
    new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.85 }),
  );
  bowlInner.position.y = 0.48;
  dogBowl.add(bowlInner);

  // Pile of white cartoon bones overflowing from the orange dog bowl
  const boneOffsets: [number, number, number, number, number][] = [
    [-0.22, 0.62, 0.12, 0.35, 0.4],
    [0.24, 0.64, -0.1, -0.42, -0.6],
    [0.02, 0.78, 0.05, 0.2, 1.1],
    [-0.12, 0.72, -0.22, -0.25, 2.2],
    [0.16, 0.86, 0.02, 0.45, -1.2],
  ];
  for (const [bx, by, bz, rx, ry] of boneOffsets) {
    const bone = createMiniBoneMesh(boneWhiteMat, 0.82);
    bone.position.set(bx, by, bz);
    bone.rotation.set(rx, ry, rx * 0.6);
    dogBowl.add(bone);
  }
  group.add(dogBowl);

  // Subtle decorative tufts & daisies on the right backyard lawn
  const daisyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  const tuftMat = new THREE.MeshStandardMaterial({ color: 0x3f9646, roughness: 0.8 });
  for (const [gx, gz] of [
    [2.6, 2.4],
    [4.4, -2.2],
    [9.4, 2.8],
    [5.2, 3.1],
    [8.8, -2.6],
  ]) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 5), tuftMat);
    tuft.position.set(gx, 0.2, gz);
    const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 6), daisyMat);
    bloom.position.set(gx + 0.18, 0.26, gz + 0.1);
    group.add(tuft, bloom);
  }

  // =========================================================================
  // 5. SCENIC BACKDROP (z = -10..-26): Rolling Green Hills + Drifting Clouds
  // =========================================================================
  const hillSpecs: [number, number, number, number, number][] = [
    [-14, -15, 11.5, 4.4, 0x65c156],
    [12, -16, 12.5, 4.8, 0x56b34c],
    [0, -23, 18.0, 6.8, 0x4ca34a],
  ];
  for (const [hx, hz, hr, hh, colorHex] of hillSpecs) {
    const hill = new THREE.Mesh(
      new THREE.SphereGeometry(hr, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.88 }),
    );
    hill.scale.set(1.25, hh / hr, 0.72);
    hill.position.set(hx, -1.2, hz);
    hill.receiveShadow = true;
    group.add(hill);
  }

  // Drifting fluffy white 3D clouds
  const clouds: { group: THREE.Group; speed: number; baseY: number }[] = [];
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  for (let i = 0; i < 6; i++) {
    const cg = new THREE.Group();
    for (let p = 0; p < 3; p++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(p === 1 ? 1.55 : 1.15, 12, 10),
        cloudMat,
      );
      puff.scale.set(1.3, 0.75, 0.95);
      puff.position.set((p - 1) * 1.25, p === 1 ? 0.28 : 0, 0);
      cg.add(puff);
    }
    const baseY = 9.5 + (i % 3) * 1.6;
    cg.position.set(-22 + i * 9.2, baseY, -14 - (i % 3) * 4.5);
    group.add(cg);
    clouds.push({ group: cg, speed: 0.6 + (i % 3) * 0.28, baseY });
  }

  enableShadows(group, true, true);

  const update = (dt: number, elapsed: number) => {
    for (const c of clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 26) c.group.position.x = -26;
      c.group.position.y = c.baseY + Math.sin(elapsed * 0.8 + c.group.position.z) * 0.18;
    }
  };

  const dispose = () => {
    envTex.dispose();
    group.traverse((obj) => {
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

  return { group, update, dispose };
}

/**
 * Creates a stylized 3D throwable projectile mesh for Fleabag vs Mutt mode:
 * - 'can': crumpled metallic tin can / fish-tin
 * - 'bone': classic white cartoon dog bone
 * - 'stink': glowing toxic-green stink bomb with vapor rings
 * Scaled 1.55x with a golden spark ring when isPower is true.
 */
export function createThrowProjectileMesh(
  kind: 'can' | 'bone' | 'stink',
  isPower: boolean,
): THREE.Group {
  const group = new THREE.Group();

  if (kind === 'can') {
    const tinMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.78,
      roughness: 0.28,
    });
    const labelMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      roughness: 0.55,
      metalness: 0.1,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.52, 12), tinMat);
    body.scale.set(1.08, 1.0, 0.86); // subtle crumpled dent
    group.add(body);

    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.248, 0.225, 0.28, 12), labelMat);
    label.scale.set(1.08, 1.0, 0.86);
    group.add(label);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.03, 6, 14), tinMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.26;
    group.add(rim);
  } else if (kind === 'bone') {
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xfefce8,
      roughness: 0.45,
      metalness: 0.05,
    });
    group.add(createMiniBoneMesh(boneMat, 1.25));
  } else {
    // Glowing toxic-green stink bomb orb + pulsing green vapor rings
    const orbMat = new THREE.MeshStandardMaterial({
      color: 0x84cc16,
      emissive: 0x65a30d,
      emissiveIntensity: 1.15,
      roughness: 0.3,
    });
    const vaporMat = new THREE.MeshBasicMaterial({
      color: 0xa3e635,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), orbMat);
    group.add(orb);

    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 6, 20), vaporMat);
    ring1.rotation.x = Math.PI * 0.35;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.038, 6, 20), vaporMat);
    ring2.rotation.y = Math.PI * 0.42;
    ring2.rotation.x = -Math.PI * 0.25;
    group.add(ring1, ring2);
  }

  if (isPower) {
    const powerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.48, 0.055, 8, 20),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.4,
        roughness: 0.2,
      }),
    );
    powerRing.rotation.x = Math.PI / 2;
    group.add(powerRing);
    group.scale.setScalar(1.55);
  }

  enableShadows(group, true, false);
  return group;
}
