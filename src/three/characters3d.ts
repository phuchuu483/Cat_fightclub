import * as THREE from 'three';
import type {
  CatBreedId,
  CatSkinId,
  CharacterActionId,
  DogSkinId,
  GearLoadout,
} from '../types/character';
import {
  createCharacterTexturePack,
  type CharacterTexturePack,
  type ProceduralTexturePack,
} from './textures';
import {
  createArmorGroup,
  createHelmetGroup,
  createSpeedBoot,
  createWeaponRig,
  syncGearVisuals,
  type GearSlots,
} from './gear3d';

let sharedCharTex: CharacterTexturePack | null = null;
function getCharTex(): CharacterTexturePack {
  if (!sharedCharTex) {
    sharedCharTex = createCharacterTexturePack(4);
  }
  return sharedCharTex;
}

function createPawEmblem(goldMat: THREE.Material, scale = 1): THREE.Group {
  const paw = new THREE.Group();
  const pad = new THREE.Mesh(new THREE.SphereGeometry(0.022 * scale, 10, 8), goldMat);
  pad.scale.set(1.15, 0.9, 0.5);
  pad.position.set(0, -0.008 * scale, 0);
  paw.add(pad);
  const toes: [number, number][] = [
    [-0.022, 0.018],
    [0, 0.026],
    [0.022, 0.018],
  ];
  for (const [tx, ty] of toes) {
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.011 * scale, 8, 6), goldMat);
    toe.scale.set(1, 1, 0.55);
    toe.position.set(tx * scale, ty * scale, 0);
    paw.add(toe);
  }
  return paw;
}

export interface CharacterRig {
  kind: 'cat' | 'dog';
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  earLeft: THREE.Group;
  earRight: THREE.Group;
  tailPivot: THREE.Group;
  armLeft: THREE.Group;
  armRight: THREE.Group;
  legLeft: THREE.Group;
  legRight: THREE.Group;
  gearSlots: GearSlots;
  auraRing: THREE.Mesh;
  superSpines: THREE.Group;
  dashRing: THREE.Mesh;
  // Cartoon pain/hurt reaction groups
  normalEyesGroup: THREE.Group;
  painEyesGroup: THREE.Group;
  painBumpGroup: THREE.Group;
  dizzyStarsGroup: THREE.Group;
  // Mutable runtime kinematic states
  bipedalBlend: number;
  transformBlend: number;
  attackPhase: number;
  // Shared materials updated by skins
  coatMat: THREE.MeshStandardMaterial;
  bellyMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  irisMat: THREE.MeshPhysicalMaterial;
  noseMat: THREE.MeshStandardMaterial;
  collarMat: THREE.MeshStandardMaterial;
  // Skin/Breed specific accessory hooks
  accessories: Record<string, THREE.Object3D>;
}

function enableShadows(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

function createPainFaceAndBump(
  eyeX: number,
  eyeY: number,
  eyeZ: number,
  headTopY: number,
): {
  painEyesGroup: THREE.Group;
  painBumpGroup: THREE.Group;
  dizzyStarsGroup: THREE.Group;
} {
  const painEyesGroup = new THREE.Group();
  const squintMat = new THREE.MeshStandardMaterial({
    color: 0x161214,
    roughness: 0.35,
    metalness: 0.08,
  });
  const tearMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.35,
    roughness: 0.1,
    clearcoat: 1.0,
  });

  // Crisp cartoon "> <" wincing pain eyes
  for (const side of [-1, 1]) {
    const eyePivot = new THREE.Group();
    eyePivot.position.set(side * eyeX, eyeY, eyeZ + 0.055);
    eyePivot.rotation.y = side * 0.2;

    const topBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.019, 0.095, 6, 8), squintMat);
    topBar.position.set(0, 0.03, 0);
    topBar.rotation.z = side === -1 ? Math.PI * 0.34 : -Math.PI * 0.34;
    eyePivot.add(topBar);

    const botBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.019, 0.095, 6, 8), squintMat);
    botBar.position.set(0, -0.03, 0);
    botBar.rotation.z = side === -1 ? -Math.PI * 0.34 : Math.PI * 0.34;
    eyePivot.add(botBar);

    // Tiny comic tear bead at outer corner
    const tear = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), tearMat);
    tear.scale.set(0.85, 1.25, 0.85);
    tear.position.set(side * 0.08, -0.035, 0.01);
    eyePivot.add(tear);

    painEyesGroup.add(eyePivot);
  }
  painEyesGroup.visible = false;

  // Cartoon pink-red head bump + 3 orbiting golden 3D dizzy stars
  const painBumpGroup = new THREE.Group();
  painBumpGroup.position.set(0, headTopY, 0.02);

  const bumpMat = new THREE.MeshPhysicalMaterial({
    color: 0xf43f5e,
    emissive: 0xbe123c,
    emissiveIntensity: 0.28,
    roughness: 0.28,
    clearcoat: 0.8,
  });
  const bump = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 14), bumpMat);
  bump.scale.set(1.06, 1.18, 1.06);
  bump.position.y = 0.05;
  painBumpGroup.add(bump);

  const bumpHighlight = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xfda4af }),
  );
  bumpHighlight.position.set(0.04, 0.13, 0.07);
  painBumpGroup.add(bumpHighlight);

  const dizzyStarsGroup = new THREE.Group();
  dizzyStarsGroup.position.y = 0.26;

  const orbitRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.35, 0.009, 6, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.65,
    }),
  );
  orbitRing.rotation.x = Math.PI / 2;
  dizzyStarsGroup.add(orbitRing);

  const starMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    metalness: 0.4,
  });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const star = new THREE.Group();
    star.position.set(Math.cos(a) * 0.35, Math.sin(i * 2.1) * 0.03, Math.sin(a) * 0.35);

    const s1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), starMat);
    s1.scale.set(1.1, 1.1, 0.45);
    const s2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), starMat);
    s2.scale.set(1.1, 1.1, 0.45);
    s2.rotation.z = Math.PI / 4;
    star.add(s1, s2);
    dizzyStarsGroup.add(star);
  }

  painBumpGroup.add(dizzyStarsGroup);
  painBumpGroup.visible = false;

  return { painEyesGroup, painBumpGroup, dizzyStarsGroup };
}

function createExpressiveEye(irisMat: THREE.MeshPhysicalMaterial): THREE.Group {
  const eye = new THREE.Group();

  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.12,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.1,
  });
  const corneaMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.04,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    envMapIntensity: 1.4,
  });
  const lashMat = new THREE.MeshStandardMaterial({ color: 0x161214, roughness: 0.5 });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.112, 18, 16), scleraMat);
  globe.scale.set(0.96, 1.08, 0.72);
  eye.add(globe);

  // Textured radial iris disc (amberIris / iceIris)
  const iris = new THREE.Mesh(new THREE.CircleGeometry(0.088, 28), irisMat);
  iris.position.set(0, 0, 0.082);
  eye.add(iris);

  // Glossy clearcoat corneal dome for Pixar-like sparkle
  const cornea = new THREE.Mesh(new THREE.SphereGeometry(0.098, 16, 14), corneaMat);
  cornea.scale.set(0.96, 1.04, 0.56);
  cornea.position.set(0, 0, 0.046);
  eye.add(cornea);

  // Curved dark upper eyelash rim
  const lash = new THREE.Mesh(
    new THREE.TorusGeometry(0.104, 0.015, 8, 22, Math.PI * 0.74),
    lashMat,
  );
  lash.rotation.z = Math.PI * 0.13;
  lash.position.set(0, 0.014, 0.056);
  eye.add(lash);

  // Dual white specular catchlights
  const glintBig = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 8), catchlightMat);
  glintBig.position.set(0.032, 0.034, 0.096);
  eye.add(glintBig);

  const glintSmall = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), catchlightMat);
  glintSmall.position.set(-0.026, -0.024, 0.094);
  eye.add(glintSmall);

  return eye;
}

function createLimb(
  coatMat: THREE.MeshStandardMaterial,
  pawMat: THREE.MeshStandardMaterial,
  length: number,
  radius: number,
  withClaws: boolean,
): THREE.Group {
  const limb = new THREE.Group();

  const upper = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length * 0.52, 8, 14), coatMat);
  upper.position.y = -length * 0.36;
  limb.add(upper);

  const paw = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.15, 14, 12), pawMat);
  paw.scale.set(1.06, 0.72, 1.16);
  paw.position.set(0, -length * 0.78, 0.025);
  limb.add(paw);

  // 3 sculpted rounded cream toes at the front of each paw
  const toeOffsets: [number, number][] = [
    [-radius * 0.55, radius * 0.76],
    [0, radius * 0.92],
    [radius * 0.55, radius * 0.76],
  ];
  for (const [tx, tz] of toeOffsets) {
    const toe = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.42, 10, 8), pawMat);
    toe.scale.set(0.95, 0.78, 1.12);
    toe.position.set(tx, -length * 0.81, tz);
    limb.add(toe);
  }

  if (withClaws) {
    const clawMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.22,
      metalness: 0.15,
    });
    for (const dx of [-0.046, 0, 0.046]) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.055, 6), clawMat);
      claw.rotation.x = Math.PI * 0.55;
      claw.position.set(dx, -length * 0.81, 0.155);
      limb.add(claw);
    }
  }

  return limb;
}

function createAuraRing(colorHex: number): THREE.Mesh {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 1.02, 36),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    }),
  );
  // Subtle inner glowing torus accent attached to the aura ring
  const innerRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.76, 0.026, 8, 32),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    }),
  );
  ring.add(innerRim);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  ring.visible = false;
  return ring;
}

function createDashRing(colorHex: number): THREE.Mesh {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.028, 10, 28),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  ring.position.set(0, 0.75, -0.35);
  ring.visible = false;
  return ring;
}

export function buildCatCharacter(textures: ProceduralTexturePack): CharacterRig {
  const root = new THREE.Group();
  const charTex = getCharTex();

  const coatMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.catTabby,
    bumpMap: charTex.furBump,
    bumpScale: 0.018,
    roughness: 0.72,
    metalness: 0.04,
    sheen: 0.65,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xfff1d6),
    envMapIntensity: 0.95,
  });
  const bellyMat = new THREE.MeshPhysicalMaterial({
    color: 0xfef3dc,
    bumpMap: charTex.furBump,
    bumpScale: 0.014,
    roughness: 0.76,
    metalness: 0.02,
    sheen: 0.6,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color(0xffffff),
    envMapIntensity: 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x9c3e0b,
    roughness: 0.58,
    metalness: 0.08,
    envMapIntensity: 0.95,
  });
  const irisMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: charTex.amberIris,
    emissive: 0x92400e,
    emissiveIntensity: 0.18,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.25,
  });
  const noseMat = new THREE.MeshPhysicalMaterial({
    color: 0xf472b6,
    roughness: 0.12,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.2,
  });
  const collarMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d4ed8,
    roughness: 0.68,
    metalness: 0.05,
    sheen: 0.55,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(0x93c5fd),
    envMapIntensity: 0.95,
  });
  const innerEarMat = new THREE.MeshStandardMaterial({
    color: 0xf9a8d4,
    roughness: 0.68,
    envMapIntensity: 0.85,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.92,
    roughness: 0.18,
    envMapIntensity: 1.35,
  });

  // Main body pivot grounded at y = 0
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.76;
  root.add(bodyPivot);

  const torsoGroup = new THREE.Group();
  bodyPivot.add(torsoGroup);

  // Soft pear-shaped plush feline torso (rounded chest + plump lower belly)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.34, 14, 20), coatMat);
  torso.scale.set(0.98, 1.05, 0.96);
  torsoGroup.add(torso);

  const lowerPear = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 14), coatMat);
  lowerPear.scale.set(1.04, 0.88, 1.0);
  lowerPear.position.set(0, -0.11, 0);
  torsoGroup.add(lowerPear);

  // Large plush cream belly oval
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.29, 18, 16), bellyMat);
  belly.scale.set(0.88, 1.12, 0.68);
  belly.position.set(0, -0.04, 0.16);
  torsoGroup.add(belly);

  // Royal-blue draped adventurer scarf with subtle gold trim + sculpted golden paw-print clasp medallion
  const scarfWrap = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.068, 12, 28), collarMat);
  scarfWrap.rotation.x = Math.PI / 2;
  scarfWrap.position.set(0, 0.285, 0.02);
  torsoGroup.add(scarfWrap);

  const scarfTrim = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.014, 8, 28), goldMat);
  scarfTrim.rotation.x = Math.PI / 2;
  scarfTrim.position.set(0, 0.24, 0.03);
  torsoGroup.add(scarfTrim);

  const scarfDrape = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.06), collarMat);
  scarfDrape.position.set(0.11, 0.15, 0.26);
  scarfDrape.rotation.z = -0.22;
  scarfDrape.rotation.x = -0.14;
  torsoGroup.add(scarfDrape);

  const claspDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.024, 18), goldMat);
  claspDisc.rotation.x = Math.PI / 2;
  claspDisc.position.set(0, 0.25, 0.325);
  torsoGroup.add(claspDisc);
  const claspPaw = createPawEmblem(accentMat, 1.05);
  claspPaw.position.set(0, 0.25, 0.342);
  torsoGroup.add(claspPaw);

  // Brown leather adventurer satchel (with leatherBump) on crossbody strap + raised 3D golden paw emblem
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x7c3f1d,
    bumpMap: charTex.leatherBump,
    bumpScale: 0.016,
    roughness: 0.56,
    metalness: 0.12,
    envMapIntensity: 1.0,
  });
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.024, 8, 26), leatherMat);
  strap.rotation.set(0.35, 0.55, 0.65);
  strap.position.set(0, 0.01, 0.01);
  torsoGroup.add(strap);

  const satchel = new THREE.Group();
  satchel.position.set(-0.31, -0.13, 0.11);
  satchel.rotation.y = -0.45;
  const pouchBody = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.15, 0.1), leatherMat);
  satchel.add(pouchBody);
  const pouchFlap = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.08, 0.108), leatherMat);
  pouchFlap.position.set(0, 0.045, 0.006);
  satchel.add(pouchFlap);
  const satchelPaw = createPawEmblem(goldMat, 1.15);
  satchelPaw.position.set(0, 0.035, 0.066);
  satchel.add(satchelPaw);
  torsoGroup.add(satchel);

  // Super Tiger Energy Spines (shown when transformed)
  const superSpines = new THREE.Group();
  const spineMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf97316,
    emissiveIntensity: 1.15,
    roughness: 0.25,
  });
  for (let i = 0; i < 4; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22 - i * 0.02, 6), spineMat);
    spike.position.set(0, 0.22 - i * 0.13, -0.32);
    spike.rotation.x = -Math.PI * 0.42;
    superSpines.add(spike);
  }
  superSpines.visible = false;
  torsoGroup.add(superSpines);

  // Sculpted Cat Head (Pixar-chibi proportions)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.58, 0.06);
  torsoGroup.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.42, 26, 22), coatMat);
  cranium.scale.set(1.07, 0.95, 0.97);
  headGroup.add(cranium);

  // 3-spike forehead hair tuft
  for (let i = -1; i <= 1; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055 - Math.abs(i) * 0.01, 0.16 - Math.abs(i) * 0.03, 7), coatMat);
    spike.position.set(i * 0.065, 0.37, 0.21 - Math.abs(i) * 0.02);
    spike.rotation.x = 0.42;
    spike.rotation.z = -i * 0.28;
    headGroup.add(spike);
  }

  // Forehead tabby stripe arcs + 2 soft cream eyebrow dots
  for (let i = -1; i <= 1; i++) {
    const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.07, 4, 8), accentMat);
    stripe.position.set(i * 0.065, 0.24, 0.35 - Math.abs(i) * 0.02);
    stripe.rotation.x = -0.35;
    stripe.rotation.z = i * 0.14;
    headGroup.add(stripe);
  }
  for (const side of [-1, 1]) {
    const browDot = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), bellyMat);
    browDot.scale.set(1.25, 0.8, 0.6);
    browDot.position.set(side * 0.145, 0.19, 0.355);
    browDot.rotation.z = -side * 0.18;
    headGroup.add(browDot);
  }

  // 3 sculpted layered cheek fur tufts + soft warm rose cheek blush on each side
  const blushMat = new THREE.MeshStandardMaterial({
    color: 0xfda4af,
    roughness: 0.72,
    transparent: true,
    opacity: 0.62,
  });
  for (const side of [-1, 1]) {
    const cheekOffsets: [number, number, number][] = [
      [0.39, -0.02, 0.42],
      [0.40, -0.10, 0.52],
      [0.36, -0.18, 0.64],
    ];
    for (const [cx, cy, rz] of cheekOffsets) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.18, 8), coatMat);
      tuft.position.set(side * cx, cy, 0.08);
      tuft.rotation.z = -side * Math.PI * rz;
      headGroup.add(tuft);
    }

    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), blushMat);
    blush.scale.set(1.2, 0.65, 0.35);
    blush.position.set(side * 0.255, -0.065, 0.33);
    blush.rotation.y = side * 0.38;
    headGroup.add(blush);
  }

  // Adorable muzzle: 2 plump cream whisker-pad spheres + smiling open mouth with peeking pink tongue
  for (const side of [-1, 1]) {
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 12), bellyMat);
    pad.scale.set(1.06, 0.84, 0.86);
    pad.position.set(side * 0.09, -0.1, 0.345);
    headGroup.add(pad);
  }
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), bellyMat);
  chin.position.set(0, -0.18, 0.325);
  headGroup.add(chin);

  const mouthCavity = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0x3f0e1c }),
  );
  mouthCavity.scale.set(1.15, 0.8, 0.5);
  mouthCavity.position.set(0, -0.155, 0.375);
  headGroup.add(mouthCavity);

  const tongue = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 10, 8),
    new THREE.MeshPhysicalMaterial({ color: 0xfb7185, roughness: 0.22, clearcoat: 0.8 }),
  );
  tongue.scale.set(1.1, 0.55, 0.9);
  tongue.position.set(0, -0.168, 0.395);
  headGroup.add(tongue);

  // Glossy sculpted triangular pink cat nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.054, 0.058, 3), noseMat);
  nose.rotation.x = Math.PI * 0.52;
  nose.rotation.z = Math.PI;
  nose.position.set(0, -0.045, 0.42);
  headGroup.add(nose);

  // 6 fine curving whiskers (3 per side)
  const whiskerMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  for (const side of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      const wCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.13, -0.085 + i * 0.025, 0.36),
        new THREE.Vector3(side * 0.25, -0.08 + i * 0.038, 0.34),
        new THREE.Vector3(side * 0.36, -0.095 + i * 0.055, 0.29),
      ]);
      const whisker = new THREE.Mesh(new THREE.TubeGeometry(wCurve, 8, 0.0045, 5, false), whiskerMat);
      headGroup.add(whisker);
    }
  }

  // Big glossy expressive amber eyes (grouped so pain "> <" eyes can swap cleanly)
  const normalEyesGroup = new THREE.Group();
  for (const side of [-1, 1]) {
    const eye = createExpressiveEye(irisMat);
    eye.position.set(side * 0.168, 0.04, 0.335);
    eye.rotation.y = side * 0.18;
    normalEyesGroup.add(eye);
  }
  headGroup.add(normalEyesGroup);

  const { painEyesGroup, painBumpGroup, dizzyStarsGroup } = createPainFaceAndBump(
    0.168,
    0.04,
    0.335,
    0.38,
  );
  headGroup.add(painEyesGroup, painBumpGroup);

  // Sculpted Cat Ears (pointed with curved pink inner shell + white inner ear-fluff tufts)
  const makeCatEar = (side: number) => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.255, 0.33, 0.02);
    ear.rotation.z = -side * 0.25;
    ear.rotation.x = 0.08;

    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.165, 0.35, 5), coatMat);
    outer.rotation.y = Math.PI / 5;
    outer.scale.set(0.95, 1.0, 0.65);
    outer.position.y = 0.12;
    ear.add(outer);

    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.24, 5), innerEarMat);
    inner.rotation.y = Math.PI / 5;
    inner.scale.set(0.9, 1.0, 0.52);
    inner.position.set(0, 0.1, 0.042);
    ear.add(inner);

    // Soft white inner ear-fluff tufts
    for (const fi of [-1, 1]) {
      const fluff = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.1, 6), bellyMat);
      fluff.position.set(fi * 0.035, 0.03, 0.068);
      fluff.rotation.z = -fi * 0.35;
      fluff.rotation.x = 0.25;
      ear.add(fluff);
    }

    return ear;
  };
  const earLeft = makeCatEar(-1);
  const earRight = makeCatEar(1);
  headGroup.add(earLeft, earRight);

  // Thick multi-segment curled fluffy feline tail with cream-white tip
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, -0.22, -0.28);
  torsoGroup.add(tailPivot);

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.05, -0.28),
    new THREE.Vector3(0, 0.3, -0.5),
    new THREE.Vector3(0, 0.6, -0.38),
    new THREE.Vector3(0, 0.72, -0.54),
  ]);
  const tailTube = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 24, 0.086, 12, false), coatMat);
  tailPivot.add(tailTube);

  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.104, 14, 12), bellyMat);
  tailTip.scale.set(0.95, 1.1, 1.15);
  tailTip.position.set(0, 0.72, -0.54);
  tailPivot.add(tailTip);

  // 4 Articulated Limbs
  const armLeft = createLimb(coatMat, bellyMat, 0.44, 0.095, true);
  armLeft.position.set(-0.32, 0.16, 0.06);
  torsoGroup.add(armLeft);

  const armRight = createLimb(coatMat, bellyMat, 0.44, 0.095, true);
  armRight.position.set(0.32, 0.16, 0.06);
  torsoGroup.add(armRight);

  const legLeft = createLimb(coatMat, bellyMat, 0.46, 0.105, false);
  legLeft.position.set(-0.18, -0.24, 0.02);
  bodyPivot.add(legLeft);

  const legRight = createLimb(coatMat, bellyMat, 0.46, 0.105, false);
  legRight.position.set(0.18, -0.24, 0.02);
  bodyPivot.add(legRight);

  // --- Breed & Skin-Specific 3D Accessories ---
  const accessories: Record<string, THREE.Object3D> = {};

  // Ninja headband + twin red trailing ribbons
  const ninjaGroup = new THREE.Group();
  const headbandMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65 });
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.55 });
  const headband = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.045, 8, 28), headbandMat);
  headband.rotation.x = Math.PI / 2;
  headband.position.set(0, 0.17, 0);
  ninjaGroup.add(headband);
  const metalPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.095, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.2 }),
  );
  metalPlate.position.set(0, 0.17, 0.39);
  ninjaGroup.add(metalPlate);
  for (const side of [-1, 1]) {
    const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.34, 0.02), ribbonMat);
    ribbon.position.set(side * 0.08, 0.06, -0.44);
    ribbon.rotation.x = 0.45;
    ribbon.rotation.z = side * 0.25;
    ninjaGroup.add(ribbon);
  }
  ninjaGroup.visible = false;
  headGroup.add(ninjaGroup);
  accessories.breedNinja = ninjaGroup;

  // Mage pointed wizard hat + floating arcane yarn orb
  const mageGroup = new THREE.Group();
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.68 });
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.52, 0.045, 24), hatMat);
  brim.position.set(0, 0.37, 0);
  mageGroup.add(brim);
  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.075, 20), goldMat);
  hatBand.position.set(0, 0.42, 0);
  mageGroup.add(hatBand);
  const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.56, 20), hatMat);
  hatCone.position.set(0, 0.71, -0.05);
  hatCone.rotation.x = -0.18;
  mageGroup.add(hatCone);
  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 14, 12),
    new THREE.MeshStandardMaterial({
      color: 0xe9d5ff,
      emissive: 0xa855f7,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    }),
  );
  orb.position.set(-0.56, 0.2, 0.16);
  mageGroup.add(orb);
  mageGroup.visible = false;
  headGroup.add(mageGroup);
  accessories.breedMage = mageGroup;

  // Cyber glowing visor
  const cyberVisor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.415, 0.415, 0.14, 24, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
    new THREE.MeshPhysicalMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.25,
      roughness: 0.12,
      metalness: 0.2,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    }),
  );
  cyberVisor.position.set(0, 0.04, 0.02);
  cyberVisor.visible = false;
  headGroup.add(cyberVisor);
  accessories.skinCyber = cyberVisor;

  // Sakura 3D flower accent behind ear
  const sakuraGroup = new THREE.Group();
  const petalMat = new THREE.MeshStandardMaterial({
    color: 0xf9a8d4,
    emissive: 0xec4899,
    emissiveIntensity: 0.18,
    roughness: 0.45,
  });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), petalMat);
    petal.scale.set(1.0, 1.4, 0.4);
    petal.position.set(Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0);
    petal.rotation.z = a + Math.PI / 2;
    sakuraGroup.add(petal);
  }
  const flowerCore = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), goldMat);
  flowerCore.position.z = 0.02;
  sakuraGroup.add(flowerCore);
  sakuraGroup.position.set(-0.34, 0.28, 0.22);
  sakuraGroup.rotation.y = -0.5;
  sakuraGroup.visible = false;
  headGroup.add(sakuraGroup);
  accessories.skinSakura = sakuraGroup;

  // Tuxedo crimson bow tie
  const bowGroup = new THREE.Group();
  const bowMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.48 });
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.13, 4), bowMat);
    wing.rotation.z = side * Math.PI / 2;
    wing.scale.set(0.9, 1.0, 0.45);
    wing.position.set(side * 0.065, 0, 0);
    bowGroup.add(wing);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), bowMat);
  bowGroup.add(knot);
  bowGroup.position.set(0, 0.24, 0.3);
  bowGroup.visible = false;
  torsoGroup.add(bowGroup);
  accessories.skinTuxedo = bowGroup;

  // Frost crystalline ice spikes on shoulders
  const frostGroup = new THREE.Group();
  const iceMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.4,
    roughness: 0.12,
    metalness: 0.15,
    clearcoat: 1.0,
  });
  for (const side of [-1, 1]) {
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), iceMat);
    crystal.scale.set(0.65, 1.6, 0.65);
    crystal.position.set(side * 0.34, 0.28, -0.05);
    crystal.rotation.z = -side * 0.5;
    frostGroup.add(crystal);
  }
  frostGroup.visible = false;
  torsoGroup.add(frostGroup);
  accessories.skinFrost = frostGroup;

  // Attach Gear Slots (Weapons, Armor, Helmet, Boots)
  const weaponRig = createWeaponRig();
  weaponRig.root.position.set(0.02, -0.34, 0.14);
  armRight.add(weaponRig.root);

  const armorGroup = createArmorGroup(false);
  torsoGroup.add(armorGroup);

  const helmetGroup = createHelmetGroup(false);
  headGroup.add(helmetGroup);

  const bootLeft = createSpeedBoot();
  bootLeft.position.set(0, -0.34, 0.01);
  legLeft.add(bootLeft);

  const bootRight = createSpeedBoot();
  bootRight.position.set(0, -0.34, 0.01);
  legRight.add(bootRight);

  const auraRing = createAuraRing(0xf59e0b);
  root.add(auraRing);

  const dashRing = createDashRing(0x38bdf8);
  root.add(dashRing);

  enableShadows(root);

  return {
    kind: 'cat',
    root,
    bodyPivot,
    torsoGroup,
    headGroup,
    earLeft,
    earRight,
    tailPivot,
    armLeft,
    armRight,
    legLeft,
    legRight,
    gearSlots: { weaponRig, armorGroup, helmetGroup, bootLeft, bootRight },
    auraRing,
    superSpines,
    dashRing,
    normalEyesGroup,
    painEyesGroup,
    painBumpGroup,
    dizzyStarsGroup,
    bipedalBlend: 1,
    transformBlend: 0,
    attackPhase: 0,
    coatMat,
    bellyMat,
    accentMat,
    irisMat,
    noseMat,
    collarMat,
    accessories,
  };
}

export function buildDogCharacter(textures: ProceduralTexturePack): CharacterRig {
  const root = new THREE.Group();
  const charTex = getCharTex();

  const coatMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.dogClassic,
    bumpMap: charTex.furBump,
    bumpScale: 0.018,
    roughness: 0.72,
    metalness: 0.04,
    sheen: 0.65,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xfff1d6),
    envMapIntensity: 0.95,
  });
  const bellyMat = new THREE.MeshPhysicalMaterial({
    color: 0xebd0ad,
    bumpMap: charTex.furBump,
    bumpScale: 0.014,
    roughness: 0.76,
    metalness: 0.02,
    sheen: 0.55,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color(0xffffff),
    envMapIntensity: 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x5c3018,
    roughness: 0.6,
    metalness: 0.08,
    envMapIntensity: 0.95,
  });
  const irisMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: charTex.amberIris,
    emissive: 0x78350f,
    emissiveIntensity: 0.16,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.25,
  });
  const noseMat = new THREE.MeshPhysicalMaterial({
    color: 0x18181b,
    roughness: 0.1,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.35,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    bumpMap: charTex.leatherBump,
    bumpScale: 0.018,
    roughness: 0.44,
    metalness: 0.18,
    envMapIntensity: 1.1,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.92,
    roughness: 0.18,
    envMapIntensity: 1.35,
  });

  // Main body pivot grounded at y = 0
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.82;
  root.add(bodyPivot);

  const torsoGroup = new THREE.Group();
  bodyPivot.add(torsoGroup);

  // Soft pear-shaped plush athletic canine torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.4, 14, 20), coatMat);
  torso.scale.set(1.06, 1.05, 1.0);
  torsoGroup.add(torso);

  const lowerDogPear = new THREE.Mesh(new THREE.SphereGeometry(0.37, 16, 14), coatMat);
  lowerDogPear.scale.set(1.05, 0.88, 1.0);
  lowerDogPear.position.set(0, -0.12, 0);
  torsoGroup.add(lowerDogPear);

  // Fluffy cream chest ruff
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), bellyMat);
  chest.scale.set(0.9, 1.14, 0.74);
  chest.position.set(0, 0.02, 0.18);
  torsoGroup.add(chest);

  // Stitched leather collar + brass studs + hanging golden paw medal
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.048, 12, 26), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.34, 0.02);
  torsoGroup.add(collar);

  const tag = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.024, 18), goldMat);
  tag.rotation.x = Math.PI / 2;
  tag.position.set(0, 0.255, 0.325);
  torsoGroup.add(tag);
  const tagPaw = createPawEmblem(accentMat, 1.05);
  tagPaw.position.set(0, 0.255, 0.342);
  torsoGroup.add(tagPaw);

  // Brass studs around the dog's stitched leather collar
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const stud = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), goldMat);
    stud.position.set(Math.sin(a) * 0.32, 0.34, 0.02 + Math.cos(a) * 0.32);
    torsoGroup.add(stud);
  }

  // Super Werewolf Alpha Spines (shown when transformed)
  const superSpines = new THREE.Group();
  const wolfSpikeMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xbe123c,
    emissiveIntensity: 1.25,
    roughness: 0.25,
  });
  for (let i = 0; i < 5; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.26 - i * 0.02, 6), wolfSpikeMat);
    spike.position.set(0, 0.28 - i * 0.13, -0.36);
    spike.rotation.x = -Math.PI * 0.44;
    superSpines.add(spike);
  }
  superSpines.visible = false;
  torsoGroup.add(superSpines);

  // Sculpted Dog Head (Pixar-chibi style)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.62, 0.08);
  torsoGroup.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.43, 26, 22), coatMat);
  cranium.scale.set(1.04, 0.96, 1.02);
  headGroup.add(cranium);

  // Fluffy canine cheek fur tufts on both sides
  for (const side of [-1, 1]) {
    for (const [cy, rz] of [[-0.04, 0.44], [-0.12, 0.56]] as [number, number][]) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.18, 8), coatMat);
      tuft.position.set(side * 0.41, cy, 0.08);
      tuft.rotation.z = -side * Math.PI * rz;
      headGroup.add(tuft);
    }
  }

  // Smooth sculpted cream canine muzzle/snout
  const snoutRound = new THREE.Mesh(new THREE.SphereGeometry(0.185, 18, 14), bellyMat);
  snoutRound.scale.set(1.08, 0.76, 1.18);
  snoutRound.position.set(0, -0.065, 0.37);
  headGroup.add(snoutRound);

  for (const side of [-1, 1]) {
    const jowl = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), bellyMat);
    jowl.position.set(side * 0.09, -0.115, 0.41);
    headGroup.add(jowl);
  }

  // Smiling lower jaw + peeking pink tongue + cute fangs
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), bellyMat);
  jaw.scale.set(1.0, 0.56, 1.15);
  jaw.position.set(0, -0.19, 0.36);
  headGroup.add(jaw);

  const dogMouth = new THREE.Mesh(
    new THREE.SphereGeometry(0.072, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0x3b0a18 }),
  );
  dogMouth.scale.set(1.2, 0.72, 0.6);
  dogMouth.position.set(0, -0.155, 0.45);
  headGroup.add(dogMouth);

  const dogTongue = new THREE.Mesh(
    new THREE.SphereGeometry(0.048, 10, 8),
    new THREE.MeshPhysicalMaterial({ color: 0xfb7185, roughness: 0.2, clearcoat: 0.85 }),
  );
  dogTongue.scale.set(1.0, 0.48, 1.25);
  dogTongue.position.set(0, -0.185, 0.485);
  dogTongue.rotation.x = 0.28;
  headGroup.add(dogTongue);

  const fangMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  for (const side of [-1, 1]) {
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.065, 6), fangMat);
    fang.rotation.x = Math.PI;
    fang.position.set(side * 0.088, -0.145, 0.48);
    headGroup.add(fang);
  }

  // Shiny wet clearcoat black canine nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.082, 16, 14), noseMat);
  nose.scale.set(1.2, 0.84, 0.94);
  nose.position.set(0, -0.01, 0.545);
  headGroup.add(nose);

  // Large glossy eyes + sculpted rounded expressive eyebrows
  const normalEyesGroup = new THREE.Group();
  for (const side of [-1, 1]) {
    const eye = createExpressiveEye(irisMat);
    eye.position.set(side * 0.172, 0.068, 0.348);
    eye.rotation.y = side * 0.18;
    normalEyesGroup.add(eye);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.11, 6, 10), bellyMat);
    brow.position.set(side * 0.17, 0.205, 0.375);
    brow.rotation.z = Math.PI / 2 - side * 0.24;
    brow.rotation.y = side * 0.14;
    headGroup.add(brow);
  }
  headGroup.add(normalEyesGroup);

  const { painEyesGroup, painBumpGroup, dizzyStarsGroup } = createPainFaceAndBump(
    0.172,
    0.068,
    0.348,
    0.39,
  );
  headGroup.add(painEyesGroup, painBumpGroup);

  // Dual Ear Sets (Floppy vs Perky) inside earLeft/earRight pivots
  const earLeft = new THREE.Group();
  earLeft.position.set(-0.34, 0.25, 0.02);
  const earRight = new THREE.Group();
  earRight.position.set(0.34, 0.25, 0.02);
  headGroup.add(earLeft, earRight);

  const floppyEars: THREE.Object3D[] = [];
  const perkyEars: THREE.Object3D[] = [];

  for (const [side, pivot] of [
    [-1, earLeft],
    [1, earRight],
  ] as const) {
    // Floppy sculpted ear
    const floppy = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.24, 8, 12), accentMat);
    floppy.scale.set(0.68, 1.0, 0.95);
    floppy.position.set(side * 0.06, -0.16, 0.02);
    floppy.rotation.z = side * 0.22;
    pivot.add(floppy);
    floppyEars.push(floppy);

    // Perky Shiba/Husky/Mecha ear
    const perky = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 4), coatMat);
    outer.rotation.y = Math.PI / 4;
    outer.scale.set(0.95, 1.0, 0.65);
    outer.position.set(-side * 0.06, 0.16, 0);
    outer.rotation.z = -side * 0.2;
    perky.add(outer);

    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 4), bellyMat);
    inner.rotation.y = Math.PI / 4;
    inner.scale.set(0.9, 1.0, 0.5);
    inner.position.set(-side * 0.06, 0.14, 0.036);
    inner.rotation.z = -side * 0.2;
    perky.add(inner);

    perky.visible = false;
    pivot.add(perky);
    perkyEars.push(perky);
  }

  // Dual Tail Styles (Wolf Plume vs Curled Shiba Donut)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, -0.24, -0.34);
  torsoGroup.add(tailPivot);

  const wolfCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.14, -0.24),
    new THREE.Vector3(0, 0.38, -0.36),
    new THREE.Vector3(0, 0.54, -0.22),
  ]);
  const wolfTail = new THREE.Mesh(new THREE.TubeGeometry(wolfCurve, 20, 0.095, 12, false), coatMat);
  const wolfTailTip = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), bellyMat);
  wolfTailTip.position.set(0, 0.54, -0.22);
  wolfTail.add(wolfTailTip);
  tailPivot.add(wolfTail);

  const shibaTail = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.075, 10, 20, Math.PI * 1.45),
    coatMat,
  );
  shibaTail.rotation.y = Math.PI / 2;
  shibaTail.position.set(0, 0.16, -0.14);
  shibaTail.visible = false;
  tailPivot.add(shibaTail);

  // 4 Articulated Sturdy Limbs
  const armLeft = createLimb(coatMat, bellyMat, 0.48, 0.11, false);
  armLeft.position.set(-0.37, 0.18, 0.06);
  torsoGroup.add(armLeft);

  const armRight = createLimb(coatMat, bellyMat, 0.48, 0.11, false);
  armRight.position.set(0.37, 0.18, 0.06);
  torsoGroup.add(armRight);

  const legLeft = createLimb(coatMat, bellyMat, 0.5, 0.12, false);
  legLeft.position.set(-0.2, -0.26, 0.02);
  bodyPivot.add(legLeft);

  const legRight = createLimb(coatMat, bellyMat, 0.5, 0.12, false);
  legRight.position.set(0.2, -0.26, 0.02);
  bodyPivot.add(legRight);

  // --- Dog Skin-Specific 3D Accessories ---
  const accessories: Record<string, THREE.Object3D> = {
    floppyEarL: floppyEars[0],
    floppyEarR: floppyEars[1],
    perkyEarL: perkyEars[0],
    perkyEarR: perkyEars[1],
    wolfTail,
    shibaTail,
  };

  // Shiba red bandana scarf
  const shibaBandana = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.28, 3),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 }),
  );
  shibaBandana.rotation.x = Math.PI;
  shibaBandana.position.set(0, 0.2, 0.34);
  shibaBandana.visible = false;
  torsoGroup.add(shibaBandana);
  accessories.skinShiba = shibaBandana;

  // Mecha glowing optic visor + dorsal thruster pack
  const mechaGroup = new THREE.Group();
  const mechaVisor = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.13, 0.14),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.4,
      roughness: 0.12,
      transparent: true,
      opacity: 0.82,
    }),
  );
  mechaVisor.position.set(0, 0.07, 0.38);
  mechaGroup.add(mechaVisor);
  mechaGroup.visible = false;
  headGroup.add(mechaGroup);
  accessories.skinMecha = mechaGroup;

  // Lava glowing volcanic dorsal ridge
  const lavaCrest = new THREE.Group();
  const magmaMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 1.5,
    roughness: 0.35,
  });
  for (let i = 0; i < 4; i++) {
    const rock = new THREE.Mesh(new THREE.OctahedronGeometry(0.1 - i * 0.012, 0), magmaMat);
    rock.scale.set(0.65, 1.4, 0.9);
    rock.position.set(0, 0.34 - i * 0.16, -0.34);
    lavaCrest.add(rock);
  }
  lavaCrest.visible = false;
  torsoGroup.add(lavaCrest);
  accessories.skinLava = lavaCrest;

  // Royal monocle + velvet crimson capelet
  const royalHeadAcc = new THREE.Group();
  const monocleRim = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.014, 10, 24), goldMat);
  monocleRim.position.set(0.165, 0.065, 0.42);
  royalHeadAcc.add(monocleRim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.16, 6), goldMat);
  crown.position.set(0, 0.44, 0);
  royalHeadAcc.add(crown);
  royalHeadAcc.visible = false;
  headGroup.add(royalHeadAcc);
  accessories.skinRoyalHead = royalHeadAcc;

  const royalCape = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.56, 0.62, 16, 1, true, Math.PI * 0.62, Math.PI * 0.76),
    new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      roughness: 0.72,
      side: THREE.DoubleSide,
    }),
  );
  royalCape.position.set(0, 0.02, -0.14);
  royalCape.visible = false;
  torsoGroup.add(royalCape);
  accessories.skinRoyalCape = royalCape;

  // Attach Gear Slots
  const weaponRig = createWeaponRig();
  weaponRig.root.position.set(0.02, -0.36, 0.15);
  armRight.add(weaponRig.root);

  const armorGroup = createArmorGroup(true);
  torsoGroup.add(armorGroup);

  const helmetGroup = createHelmetGroup(true);
  headGroup.add(helmetGroup);

  const bootLeft = createSpeedBoot();
  bootLeft.position.set(0, -0.38, 0.01);
  legLeft.add(bootLeft);

  const bootRight = createSpeedBoot();
  bootRight.position.set(0, -0.38, 0.01);
  legRight.add(bootRight);

  const auraRing = createAuraRing(0xf43f5e);
  root.add(auraRing);

  const dashRing = createDashRing(0xf97316);
  root.add(dashRing);

  enableShadows(root);

  return {
    kind: 'dog',
    root,
    bodyPivot,
    torsoGroup,
    headGroup,
    earLeft,
    earRight,
    tailPivot,
    armLeft,
    armRight,
    legLeft,
    legRight,
    gearSlots: { weaponRig, armorGroup, helmetGroup, bootLeft, bootRight },
    auraRing,
    superSpines,
    dashRing,
    normalEyesGroup,
    painEyesGroup,
    painBumpGroup,
    dizzyStarsGroup,
    bipedalBlend: 1,
    transformBlend: 0,
    attackPhase: 0,
    coatMat,
    bellyMat,
    accentMat,
    irisMat,
    noseMat,
    collarMat,
    accessories,
  };
}

export function applyCatAppearance(
  rig: CharacterRig,
  skin: CatSkinId,
  breed: CatBreedId,
  gear: GearLoadout,
  textures: ProceduralTexturePack,
) {
  const charTex = getCharTex();
  // Reset default coat properties
  rig.coatMat.emissive.setHex(0x000000);
  rig.coatMat.emissiveIntensity = 0;
  rig.coatMat.metalness = 0.04;
  rig.coatMat.roughness = 0.72;
  rig.irisMat.map = charTex.amberIris;

  switch (skin) {
    case 'classic':
      rig.coatMat.map = textures.catTabby;
      rig.coatMat.color.setHex(breed === 'ninja' ? 0x52525b : breed === 'mage' ? 0xf1f5f9 : 0xffffff);
      rig.bellyMat.color.setHex(breed === 'ninja' ? 0xd4d4d8 : 0xfef3dc);
      rig.accentMat.color.setHex(breed === 'ninja' ? 0xef4444 : 0x9c3e0b);
      rig.irisMat.color.setHex(breed === 'mage' ? 0xe9d5ff : 0xffffff);
      rig.irisMat.emissive.setHex(breed === 'mage' ? 0x7e22ce : 0x92400e);
      rig.noseMat.color.setHex(0xf472b6);
      rig.collarMat.color.setHex(0x1d4ed8);
      break;
    case 'sakura':
      rig.coatMat.map = textures.catSakura;
      rig.coatMat.color.setHex(0xffffff);
      rig.bellyMat.color.setHex(0xfff1f5);
      rig.accentMat.color.setHex(0xbe185d);
      rig.irisMat.color.setHex(0xfbcfe8);
      rig.irisMat.emissive.setHex(0xbe185d);
      rig.noseMat.color.setHex(0xfb7185);
      rig.collarMat.color.setHex(0xf472b6);
      break;
    case 'cyber':
      rig.coatMat.map = textures.catCyber;
      rig.coatMat.color.setHex(0xffffff);
      rig.coatMat.metalness = 0.78;
      rig.coatMat.roughness = 0.28;
      rig.bellyMat.color.setHex(0x94a3b8);
      rig.accentMat.color.setHex(0x22d3ee);
      rig.irisMat.map = charTex.iceIris;
      rig.irisMat.color.setHex(0xffffff);
      rig.irisMat.emissive.setHex(0x06b6d4);
      rig.noseMat.color.setHex(0x38bdf8);
      rig.collarMat.color.setHex(0x0f172a);
      break;
    case 'golden':
      rig.coatMat.map = textures.catGolden;
      rig.coatMat.color.setHex(0xffffff);
      rig.coatMat.metalness = 0.85;
      rig.coatMat.roughness = 0.22;
      rig.bellyMat.color.setHex(0xfef9c3);
      rig.accentMat.color.setHex(0xb45309);
      rig.irisMat.color.setHex(0xffffff);
      rig.irisMat.emissive.setHex(0xb45309);
      rig.noseMat.color.setHex(0xf59e0b);
      rig.collarMat.color.setHex(0x991b1b);
      break;
    case 'tuxedo':
      rig.coatMat.map = textures.catTuxedo;
      rig.coatMat.color.setHex(0xffffff);
      rig.coatMat.roughness = 0.62;
      rig.bellyMat.color.setHex(0xf8fafc);
      rig.accentMat.color.setHex(0x18181b);
      rig.irisMat.color.setHex(0xffffff);
      rig.irisMat.emissive.setHex(0xb45309);
      rig.noseMat.color.setHex(0x27272a);
      rig.collarMat.color.setHex(0x18181b);
      break;
    case 'frost':
      rig.coatMat.map = textures.catFrost;
      rig.coatMat.color.setHex(0xffffff);
      rig.coatMat.metalness = 0.24;
      rig.coatMat.roughness = 0.34;
      rig.bellyMat.color.setHex(0xf0f9ff);
      rig.accentMat.color.setHex(0x0284c7);
      rig.irisMat.map = charTex.iceIris;
      rig.irisMat.color.setHex(0xffffff);
      rig.irisMat.emissive.setHex(0x0284c7);
      rig.noseMat.color.setHex(0x0ea5e9);
      rig.collarMat.color.setHex(0x0369a1);
      break;
  }
  rig.coatMat.needsUpdate = true;
  rig.irisMat.needsUpdate = true;

  // Toggle skin & breed accessories (hide mage hat if warrior helmet is equipped so they never clip)
  rig.accessories.breedNinja.visible = breed === 'ninja';
  rig.accessories.breedMage.visible = breed === 'mage' && !gear.helmet;
  rig.accessories.skinCyber.visible = skin === 'cyber';
  rig.accessories.skinSakura.visible = skin === 'sakura';
  rig.accessories.skinTuxedo.visible = skin === 'tuxedo';
  rig.accessories.skinFrost.visible = skin === 'frost';

  syncGearVisuals(rig.gearSlots, gear);
}

export function applyDogAppearance(
  rig: CharacterRig,
  skin: DogSkinId,
  gear: GearLoadout,
  textures: ProceduralTexturePack,
) {
  const charTex = getCharTex();
  rig.coatMat.emissive.setHex(0x000000);
  rig.coatMat.emissiveMap = null;
  rig.coatMat.emissiveIntensity = 0;
  rig.coatMat.metalness = 0.04;
  rig.coatMat.roughness = 0.72;
  rig.irisMat.map = charTex.amberIris;

  const usePerkyEars = skin === 'shiba' || skin === 'husky' || skin === 'mecha' || skin === 'lava';
  rig.accessories.floppyEarL.visible = !usePerkyEars;
  rig.accessories.floppyEarR.visible = !usePerkyEars;
  rig.accessories.perkyEarL.visible = usePerkyEars;
  rig.accessories.perkyEarR.visible = usePerkyEars;

  rig.accessories.shibaTail.visible = skin === 'shiba';
  rig.accessories.wolfTail.visible = skin !== 'shiba';

  switch (skin) {
    case 'classic':
      rig.coatMat.map = textures.dogClassic;
      rig.coatMat.color.setHex(0xffffff);
      rig.bellyMat.color.setHex(0xebd0ad);
      rig.accentMat.color.setHex(0x5c3018);
      rig.irisMat.color.setHex(0xffffff);
      rig.irisMat.emissive.setHex(0x78350f);
      rig.noseMat.color.setHex(0x18181b);
      rig.collarMat.color.setHex(0xb91c1c);
      break;
    case 'shiba':
      rig.coatMat.map = textures.dogShiba;
      rig.coatMat.color.setHex(0xffffff);
      rig.bellyMat.color.setHex(0xfff7e6);
      rig.accentMat.color.setHex(0xb45309);
      rig.irisMat.color.setHex(0xffffff);
      rig.irisMat.emissive.setHex(0x451a03);
      rig.noseMat.color.setHex(0x18181b);
      rig.collarMat.color.setHex(0xdc2626);
      break;
    case 'husky':
      rig.coatMat.map = textures.dogHusky;
      rig.coatMat.color.setHex(0xffffff);
      rig.bellyMat.color.setHex(0xf8fafc);
      rig.accentMat.color.setHex(0x334155);
      rig.irisMat.map = charTex.iceIris;
      rig.irisMat.color.setHex(0xffffff);
      rig.irisMat.emissive.setHex(0x0284c7);
      rig.noseMat.color.setHex(0x0f172a);
      rig.collarMat.color.setHex(0x2563eb);
      break;
    case 'mecha':
      rig.coatMat.map = textures.dogMecha;
      rig.coatMat.color.setHex(0xffffff);
      rig.coatMat.metalness = 0.85;
      rig.coatMat.roughness = 0.24;
      rig.bellyMat.color.setHex(0xcbd5e1);
      rig.accentMat.color.setHex(0x1e293b);
      rig.irisMat.map = charTex.iceIris;
      rig.irisMat.color.setHex(0xffffff);
      rig.irisMat.emissive.setHex(0x0284c7);
      rig.noseMat.color.setHex(0x334155);
      rig.collarMat.color.setHex(0x0ea5e9);
      break;
    case 'lava':
      rig.coatMat.map = textures.dogLava;
      rig.coatMat.emissiveMap = textures.dogLavaEmissive;
      rig.coatMat.emissive.setHex(0xff5500);
      rig.coatMat.emissiveIntensity = 1.4;
      rig.coatMat.roughness = 0.65;
      rig.coatMat.color.setHex(0xffffff);
      rig.bellyMat.color.setHex(0x431407);
      rig.accentMat.color.setHex(0x1c1917);
      rig.irisMat.color.setHex(0xfef08a);
      rig.irisMat.emissive.setHex(0xea580c);
      rig.noseMat.color.setHex(0x292524);
      rig.collarMat.color.setHex(0x9a3412);
      break;
    case 'royal':
      rig.coatMat.map = textures.dogRoyal;
      rig.coatMat.color.setHex(0xffffff);
      rig.coatMat.roughness = 0.55;
      rig.bellyMat.color.setHex(0xfef3c7);
      rig.accentMat.color.setHex(0x1e1b4b);
      rig.irisMat.color.setHex(0xffffff);
      rig.irisMat.emissive.setHex(0xb45309);
      rig.noseMat.color.setHex(0x18181b);
      rig.collarMat.color.setHex(0xfbbf24);
      break;
  }
  rig.coatMat.needsUpdate = true;
  rig.irisMat.needsUpdate = true;

  rig.accessories.skinShiba.visible = skin === 'shiba';
  rig.accessories.skinMecha.visible = skin === 'mecha';
  rig.accessories.skinLava.visible = skin === 'lava';
  rig.accessories.skinRoyalHead.visible = skin === 'royal' && !gear.helmet;
  rig.accessories.skinRoyalCape.visible = skin === 'royal';

  syncGearVisuals(rig.gearSlots, gear);
}

export function updateCharacterAnimation(
  rig: CharacterRig,
  time: number,
  dt: number,
  options: {
    bipedal: boolean;
    transformed: boolean;
    action: CharacterActionId | 'hurt';
    weapon: GearLoadout['weapon'];
    hurtIntensity?: number;
  },
) {
  const { bipedal, transformed, action, weapon } = options;
  const isHurt = action === 'hurt';
  const hurtAmt = isHurt ? THREE.MathUtils.clamp(options.hurtIntensity ?? 1, 0.25, 1.2) : 0;

  // Smooth stance & transformation interpolation
  const targetBipedal = bipedal || weapon !== 'none' ? 1 : 0;
  rig.bipedalBlend = THREE.MathUtils.damp(rig.bipedalBlend, targetBipedal, 8, dt);
  rig.transformBlend = THREE.MathUtils.damp(rig.transformBlend, transformed ? 1 : 0, 7, dt);

  const b = rig.bipedalBlend;
  const tr = rig.transformBlend;

  // Scale up heroically in Super Tiger / Werewolf form
  const baseScale = 1 + tr * 0.22;
  rig.root.scale.setScalar(baseScale);

  // Aura ring & dorsal energy spines
  rig.auraRing.visible = tr > 0.05;
  if (rig.auraRing.visible) {
    rig.auraRing.rotation.z = time * 1.4;
    const pulse = 1 + Math.sin(time * 5.2) * 0.08;
    rig.auraRing.scale.setScalar(pulse * tr);
  }
  rig.superSpines.visible = tr > 0.35;

  // Dash visual ring
  rig.dashRing.visible = action === 'dash';
  if (rig.dashRing.visible) {
    const s = 0.85 + ((time * 3.5) % 0.55);
    rig.dashRing.scale.setScalar(s);
    rig.dashRing.position.z = -0.3 - ((time * 1.4) % 0.6);
  }

  // Grounding height adjustments between quadruped (4 legs on floor) and bipedal (standing upright)
  const standY = rig.kind === 'dog' ? 0.74 : 0.68;
  const quadY = rig.kind === 'dog' ? 0.54 : 0.48;
  let bobY = THREE.MathUtils.lerp(quadY, standY, b);

  // Base posture from bipedalBlend
  let torsoPitch = THREE.MathUtils.lerp(0.92, 0.04, b);
  let headPitch = THREE.MathUtils.lerp(-0.78, 0.0, b);
  let headYaw = 0;

  let armLPitch = THREE.MathUtils.lerp(-0.85, 0.14, b);
  let armRPitch = THREE.MathUtils.lerp(-0.85, weapon !== 'none' ? -0.82 : 0.14, b);
  let armLRoll = THREE.MathUtils.lerp(0.05, 0.16, b);
  let armRRoll = THREE.MathUtils.lerp(-0.05, weapon !== 'none' ? -0.1 : -0.16, b);

  let legLPitch = 0;
  let legRPitch = 0;

  // Limb socket repositioning for quadruped vs bipedal grounding
  const legZ = THREE.MathUtils.lerp(-0.26, 0.02, b);
  rig.legLeft.position.z = legZ;
  rig.legRight.position.z = legZ;
  const armZ = THREE.MathUtils.lerp(0.16, 0.06, b);
  rig.armLeft.position.z = armZ;
  rig.armRight.position.z = armZ;

  // Weapon effects default hidden
  rig.gearSlots.weaponRig.muzzleFlash.visible = false;
  rig.gearSlots.weaponRig.slashArc.visible = false;
  rig.gearSlots.weaponRig.root.position.z = 0.14;

  // --- Action Kinematics ---
  if (action === 'idle') {
    const breathe = Math.sin(time * 2.6);
    bobY += breathe * 0.022;
    headYaw = Math.sin(time * 0.9) * 0.08;
    headPitch += breathe * 0.03;
    armLPitch += Math.sin(time * 2.6 + 0.5) * 0.05;
    if (weapon === 'none') {
      armRPitch -= Math.sin(time * 2.6 + 0.5) * 0.05;
    } else {
      armRPitch += breathe * 0.04;
    }
  } else if (action === 'run') {
    const freq = 9.5;
    const stride = Math.sin(time * freq);
    bobY += Math.abs(Math.cos(time * freq)) * 0.09;
    torsoPitch += 0.18;
    headPitch -= 0.12;
    legLPitch = stride * 0.72;
    legRPitch = -stride * 0.72;
    armLPitch += -stride * 0.65;
    if (weapon === 'none') {
      armRPitch += stride * 0.65;
    } else {
      armRPitch += stride * 0.18;
    }
  } else if (action === 'dash') {
    const pulse = Math.sin(time * 14);
    bobY += 0.08 + pulse * 0.025;
    torsoPitch += 0.42;
    headPitch -= 0.34;
    legLPitch = 0.55;
    legRPitch = -0.35;
    armLPitch = 0.65;
    armRPitch = weapon === 'none' ? 0.65 : -0.65;
  } else if (action === 'attack') {
    const cycle = (time * 3.4) % 1;
    if (weapon === 'none' || weapon === 'sword') {
      // Dramatic claw swipe or luminous sword slash
      const swing = Math.sin(cycle * Math.PI * 2);
      torsoPitch += 0.14 + Math.max(0, swing) * 0.12;
      armRPitch = -1.25 + swing * 1.15;
      armRRoll = -0.25 - swing * 0.45;
      armLPitch = -0.4 - swing * 0.35;
      bobY += Math.abs(swing) * 0.05;

      if (cycle > 0.25 && cycle < 0.68) {
        rig.gearSlots.weaponRig.slashArc.visible = true;
        rig.gearSlots.weaponRig.slashArc.rotation.z = (cycle - 0.25) * 4.5 - 1.1;
      }
    } else {
      // Ranged firearm recoil + muzzle flash burst
      const recoil = cycle < 0.22 ? Math.sin((cycle / 0.22) * Math.PI) : 0;
      armRPitch = -1.18 - recoil * 0.28;
      torsoPitch -= recoil * 0.08;
      rig.gearSlots.weaponRig.root.position.z = 0.14 - recoil * 0.12;
      if (cycle < 0.16) {
        rig.gearSlots.weaponRig.muzzleFlash.visible = true;
        rig.gearSlots.weaponRig.muzzleFlash.rotation.z = time * 18;
        const muzzleZ = weapon === 'bazooka' ? 0.82 : weapon === 'shotgun' ? 0.76 : 0.64;
        rig.gearSlots.weaponRig.muzzleFlash.position.z = muzzleZ;
      }
    }
  }

  // Apply computed transforms cleanly
  if (isHurt) {
    // Expressive cartoon pain reaction: "> <" eyes, head bump + spinning stars, clutching paws, shudder & hop!
    rig.normalEyesGroup.visible = false;
    rig.painEyesGroup.visible = true;
    rig.painBumpGroup.visible = true;

    const bumpPulse = 0.92 + Math.abs(Math.sin(time * 14)) * 0.24;
    rig.painBumpGroup.scale.setScalar(bumpPulse * (0.75 + 0.25 * hurtAmt));
    rig.dizzyStarsGroup.rotation.y = time * 6.8;
    rig.dizzyStarsGroup.rotation.z = Math.sin(time * 7.2) * 0.14;

    const hop = Math.abs(Math.sin(time * 13.5)) * 0.16 * hurtAmt;
    bobY += hop;
    const squash = 0.08 * hurtAmt;
    rig.root.scale.set(
      baseScale * (1 + squash),
      baseScale * (1 - squash * 0.85),
      baseScale * (1 + squash),
    );

    torsoPitch -= 0.44 * hurtAmt;
    headPitch -= 0.36 * hurtAmt;
    headYaw = Math.sin(time * 46) * 0.24 * hurtAmt;

    // Both front paws fly up to clutch the bumped head!
    armLPitch = -2.15 + Math.sin(time * 32) * 0.14;
    armRPitch = -2.15 - Math.sin(time * 32) * 0.14;
    armLRoll = -0.48;
    armRRoll = 0.48;

    legLPitch = -0.22 * hurtAmt;
    legRPitch = 0.22 * hurtAmt;
  } else {
    rig.normalEyesGroup.visible = true;
    rig.painEyesGroup.visible = false;
    rig.painBumpGroup.visible = false;
  }

  rig.bodyPivot.position.y = bobY;
  rig.torsoGroup.rotation.x = torsoPitch;
  rig.headGroup.rotation.x = headPitch;
  rig.headGroup.rotation.y = headYaw;

  rig.armLeft.rotation.x = armLPitch;
  rig.armLeft.rotation.z = armLRoll;
  rig.armRight.rotation.x = armRPitch;
  rig.armRight.rotation.z = armRRoll;

  rig.legLeft.rotation.x = legLPitch;
  rig.legRight.rotation.x = legRPitch;

  // Expressive lively tail wag & subtle ear twitch (or drooped ears & curled tail when hurt)
  if (isHurt) {
    rig.tailPivot.rotation.y = Math.sin(time * 28) * 0.12;
    rig.tailPivot.rotation.x = -0.85;
    rig.earLeft.rotation.z = 0.95;
    rig.earRight.rotation.z = -0.95;
    rig.earLeft.rotation.x = -0.55;
    rig.earRight.rotation.x = -0.55;
  } else {
    const tailSpeed = action === 'run' || action === 'dash' ? 11 : rig.kind === 'dog' ? 5.2 : 2.6;
    const tailAmp = rig.kind === 'dog' ? 0.38 : 0.24;
    rig.tailPivot.rotation.y = Math.sin(time * tailSpeed) * tailAmp;
    rig.tailPivot.rotation.x = THREE.MathUtils.lerp(-0.55, 0.12, b) + Math.cos(time * tailSpeed * 0.5) * 0.08;

    const earTwitch = Math.pow(Math.max(0, Math.sin(time * 1.9 + (rig.kind === 'dog' ? 1.4 : 0))), 16) * 0.22;
    rig.earLeft.rotation.z = (rig.kind === 'cat' ? 0.24 : 0) + earTwitch;
    rig.earRight.rotation.z = (rig.kind === 'cat' ? -0.24 : 0) - earTwitch * 0.6;
    rig.earLeft.rotation.x = rig.kind === 'cat' ? 0.08 : 0;
    rig.earRight.rotation.x = rig.kind === 'cat' ? 0.08 : 0;
  }
}
