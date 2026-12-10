import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type AssetCategory =
  | 'buildings'
  | 'nature'
  | 'terrain'
  | 'props'
  | 'interactive'
  | 'characters';

export type ReferenceImageType =
  | 'catalog_thumbnail'
  | 'scene_crop'
  | 'individual_character';

export interface AssetGlbSpec {
  id: string;
  category: AssetCategory;
  targetGlb: string;
  expectedHeight: number;
  expectedFootprint: [number, number];
  maxTriangles: number;
  requiresRig: boolean;
  imageType: ReferenceImageType;
}

export interface GlbValidationReport {
  valid: boolean;
  triangleCount: number;
  meshCount: number;
  dimensions: { width: number; height: number; depth: number };
  minY: number;
  pivotGrounded: boolean;
  pbrReady: boolean;
  warnings: string[];
}

export interface ValidatedGlbResult {
  id: string;
  spec: AssetGlbSpec;
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  report: GlbValidationReport;
}

/**
 * Full 33-asset GLB manifest matching Cinematic_Concept_Asset_Pack_V2/asset_manifest.csv.
 * Real production .glb files belong in public/models/<id>.glb.
 */
export const ASSET_GLB_MANIFEST: Record<string, AssetGlbSpec> = {
  // Buildings (6)
  cottage_blue: {
    id: 'cottage_blue',
    category: 'buildings',
    targetGlb: '/models/cottage_blue.glb',
    expectedHeight: 6.0,
    expectedFootprint: [7.2, 6.4],
    maxTriangles: 15000,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },
  cottage_red: {
    id: 'cottage_red',
    category: 'buildings',
    targetGlb: '/models/cottage_red.glb',
    expectedHeight: 6.0,
    expectedFootprint: [7.2, 6.4],
    maxTriangles: 15000,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },
  cottage_orange: {
    id: 'cottage_orange',
    category: 'buildings',
    targetGlb: '/models/cottage_orange.glb',
    expectedHeight: 6.0,
    expectedFootprint: [7.2, 6.4],
    maxTriangles: 15000,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },
  cottage_green: {
    id: 'cottage_green',
    category: 'buildings',
    targetGlb: '/models/cottage_green.glb',
    expectedHeight: 6.0,
    expectedFootprint: [7.2, 6.4],
    maxTriangles: 15000,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },
  cottage_purple: {
    id: 'cottage_purple',
    category: 'buildings',
    targetGlb: '/models/cottage_purple.glb',
    expectedHeight: 6.0,
    expectedFootprint: [7.2, 6.4],
    maxTriangles: 15000,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },
  wood_bridge: {
    id: 'wood_bridge',
    category: 'buildings',
    targetGlb: '/models/wood_bridge.glb',
    expectedHeight: 2.2,
    expectedFootprint: [4.2, 8.0],
    maxTriangles: 8000,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },

  // Nature (9)
  round_tree1: {
    id: 'round_tree1',
    category: 'nature',
    targetGlb: '/models/round_tree1.glb',
    expectedHeight: 6.8,
    expectedFootprint: [4.8, 4.8],
    maxTriangles: 6000,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },
  round_tree2: {
    id: 'round_tree2',
    category: 'nature',
    targetGlb: '/models/round_tree2.glb',
    expectedHeight: 5.4,
    expectedFootprint: [3.8, 3.8],
    maxTriangles: 5500,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },
  pine_tree: {
    id: 'pine_tree',
    category: 'nature',
    targetGlb: '/models/pine_tree.glb',
    expectedHeight: 7.4,
    expectedFootprint: [3.6, 3.6],
    maxTriangles: 6000,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },
  bush: {
    id: 'bush',
    category: 'nature',
    targetGlb: '/models/bush.glb',
    expectedHeight: 1.4,
    expectedFootprint: [1.8, 1.8],
    maxTriangles: 2500,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },
  wildflower_cluster: {
    id: 'wildflower_cluster',
    category: 'nature',
    targetGlb: '/models/wildflower_cluster.glb',
    expectedHeight: 0.45,
    expectedFootprint: [0.8, 0.8],
    maxTriangles: 1200,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },
  grass_tuft: {
    id: 'grass_tuft',
    category: 'nature',
    targetGlb: '/models/grass_tuft.glb',
    expectedHeight: 0.4,
    expectedFootprint: [0.6, 0.6],
    maxTriangles: 800,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },
  rock_cluster: {
    id: 'rock_cluster',
    category: 'nature',
    targetGlb: '/models/rock_cluster.glb',
    expectedHeight: 1.8,
    expectedFootprint: [2.8, 2.6],
    maxTriangles: 3500,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },
  stepping_stones: {
    id: 'stepping_stones',
    category: 'nature',
    targetGlb: '/models/stepping_stones.glb',
    expectedHeight: 0.25,
    expectedFootprint: [1.6, 3.6],
    maxTriangles: 1500,
    requiresRig: false,
    imageType: 'scene_crop',
  },
  lily_pads: {
    id: 'lily_pads',
    category: 'nature',
    targetGlb: '/models/lily_pads.glb',
    expectedHeight: 0.2,
    expectedFootprint: [1.8, 1.8],
    maxTriangles: 1500,
    requiresRig: false,
    imageType: 'scene_crop',
  },

  // Terrain (5)
  grass_tile_8m: {
    id: 'grass_tile_8m',
    category: 'terrain',
    targetGlb: '/models/grass_tile_8m.glb',
    expectedHeight: 0.5,
    expectedFootprint: [8.0, 8.0],
    maxTriangles: 3000,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },
  path_straight_8m: {
    id: 'path_straight_8m',
    category: 'terrain',
    targetGlb: '/models/path_straight_8m.glb',
    expectedHeight: 0.35,
    expectedFootprint: [4.0, 8.0],
    maxTriangles: 3000,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },
  path_junction: {
    id: 'path_junction',
    category: 'terrain',
    targetGlb: '/models/path_junction.glb',
    expectedHeight: 0.35,
    expectedFootprint: [8.0, 8.0],
    maxTriangles: 3500,
    requiresRig: false,
    imageType: 'scene_crop',
  },
  river_tile_8m: {
    id: 'river_tile_8m',
    category: 'terrain',
    targetGlb: '/models/river_tile_8m.glb',
    expectedHeight: 0.6,
    expectedFootprint: [3.8, 8.0],
    maxTriangles: 4000,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },
  mountain_ridge: {
    id: 'mountain_ridge',
    category: 'terrain',
    targetGlb: '/models/mountain_ridge.glb',
    expectedHeight: 24.0,
    expectedFootprint: [48.0, 22.0],
    maxTriangles: 8000,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },

  // Props (5)
  fence_segment: {
    id: 'fence_segment',
    category: 'props',
    targetGlb: '/models/fence_segment.glb',
    expectedHeight: 1.1,
    expectedFootprint: [2.0, 0.3],
    maxTriangles: 1500,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },
  barrel: {
    id: 'barrel',
    category: 'props',
    targetGlb: '/models/barrel.glb',
    expectedHeight: 1.05,
    expectedFootprint: [0.85, 0.85],
    maxTriangles: 2000,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },
  crate: {
    id: 'crate',
    category: 'props',
    targetGlb: '/models/crate.glb',
    expectedHeight: 1.1,
    expectedFootprint: [1.1, 1.1],
    maxTriangles: 2000,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },
  glowing_cube: {
    id: 'glowing_cube',
    category: 'props',
    targetGlb: '/models/glowing_cube.glb',
    expectedHeight: 0.8,
    expectedFootprint: [0.8, 0.8],
    maxTriangles: 2000,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },
  lantern_post: {
    id: 'lantern_post',
    category: 'props',
    targetGlb: '/models/lantern_post.glb',
    expectedHeight: 3.4,
    expectedFootprint: [0.9, 0.9],
    maxTriangles: 3500,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },

  // Interactive (3)
  teleport_pad: {
    id: 'teleport_pad',
    category: 'interactive',
    targetGlb: '/models/teleport_pad.glb',
    expectedHeight: 0.4,
    expectedFootprint: [2.8, 2.8],
    maxTriangles: 4500,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },
  cave_portal: {
    id: 'cave_portal',
    category: 'interactive',
    targetGlb: '/models/cave_portal.glb',
    expectedHeight: 5.5,
    expectedFootprint: [6.4, 4.2],
    maxTriangles: 12000,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },
  tech_portal: {
    id: 'tech_portal',
    category: 'interactive',
    targetGlb: '/models/tech_portal.glb',
    expectedHeight: 5.2,
    expectedFootprint: [6.0, 5.4],
    maxTriangles: 14000,
    requiresRig: false,
    imageType: 'catalog_thumbnail',
  },

  // Characters (5)
  character_cat: {
    id: 'character_cat',
    category: 'characters',
    targetGlb: '/models/character_cat.glb',
    expectedHeight: 1.85,
    expectedFootprint: [1.1, 1.1],
    maxTriangles: 15000,
    requiresRig: true,
    imageType: 'individual_character',
  },
  character_knight_blue: {
    id: 'character_knight_blue',
    category: 'characters',
    targetGlb: '/models/character_knight_blue.glb',
    expectedHeight: 1.95,
    expectedFootprint: [1.2, 1.2],
    maxTriangles: 15000,
    requiresRig: true,
    imageType: 'individual_character',
  },
  character_knight_purple: {
    id: 'character_knight_purple',
    category: 'characters',
    targetGlb: '/models/character_knight_purple.glb',
    expectedHeight: 1.95,
    expectedFootprint: [1.2, 1.2],
    maxTriangles: 15000,
    requiresRig: true,
    imageType: 'individual_character',
  },
  character_mage_red: {
    id: 'character_mage_red',
    category: 'characters',
    targetGlb: '/models/character_mage_red.glb',
    expectedHeight: 1.9,
    expectedFootprint: [1.15, 1.15],
    maxTriangles: 15000,
    requiresRig: true,
    imageType: 'individual_character',
  },
  character_mage_blue: {
    id: 'character_mage_blue',
    category: 'characters',
    targetGlb: '/models/character_mage_blue.glb',
    expectedHeight: 1.9,
    expectedFootprint: [1.15, 1.15],
    maxTriangles: 15000,
    requiresRig: true,
    imageType: 'individual_character',
  },
};

const sharedLoader = new GLTFLoader();

/**
 * Validates a loaded GLB scene against production QA rules:
 * bounding box scale, pivot grounded at y=0, PBR materials, shadow flags, and triangle budget.
 */
export function validateGlbModel(
  scene: THREE.Object3D,
  expectedHeight?: number,
  maxTriangles = 15000,
  envMapIntensity = 1.0
): GlbValidationReport {
  const warnings: string[] = [];
  let triangleCount = 0;
  let meshCount = 0;
  let pbrReady = true;

  scene.updateMatrixWorld(true);
  scene.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    meshCount += 1;
    obj.castShadow = true;
    obj.receiveShadow = true;

    const geom = obj.geometry;
    if (geom) {
      if (geom.index) {
        triangleCount += Math.floor(geom.index.count / 3);
      } else if (geom.attributes.position) {
        triangleCount += Math.floor(geom.attributes.position.count / 3);
      }
    }

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (
        mat instanceof THREE.MeshStandardMaterial ||
        mat instanceof THREE.MeshPhysicalMaterial
      ) {
        mat.envMapIntensity = envMapIntensity;
        mat.needsUpdate = true;
      } else {
        pbrReady = false;
      }
    }
  });

  const box = new THREE.Box3().setFromObject(scene);
  const size = new THREE.Vector3();
  box.getSize(size);
  const minY = Number.isFinite(box.min.y) ? box.min.y : 0;
  const pivotGrounded = Math.abs(minY) <= 0.08;

  if (meshCount === 0) {
    warnings.push('GLB contains zero meshes.');
  }
  if (!pivotGrounded) {
    warnings.push(`Pivot not grounded at y=0 (minY=${minY.toFixed(3)}m).`);
  }
  if (!pbrReady) {
    warnings.push('Contains non-PBR material (expected MeshStandardMaterial/MeshPhysicalMaterial).');
  }
  if (triangleCount > maxTriangles) {
    warnings.push(`Triangle count ${triangleCount} exceeds budget ${maxTriangles}.`);
  }
  if (expectedHeight && expectedHeight > 0 && size.y > 0) {
    const ratio = size.y / expectedHeight;
    if (ratio < 0.65 || ratio > 1.45) {
      warnings.push(
        `Height ${size.y.toFixed(2)}m deviates from expected ${expectedHeight.toFixed(2)}m.`
      );
    }
  }

  return {
    valid: meshCount > 0 && warnings.length === 0,
    triangleCount,
    meshCount,
    dimensions: { width: size.x, height: size.y, depth: size.z },
    minY,
    pivotGrounded,
    pbrReady,
    warnings,
  };
}

/**
 * Loads and validates a real production GLB from public/models/<id>.glb.
 * Returns null gracefully when the real .glb file is not present yet —
 * NEVER fakes a GLB using procedural primitives.
 */
export async function loadValidatedGlb(
  id: string,
  envMapIntensity = 1.0
): Promise<ValidatedGlbResult | null> {
  const spec = ASSET_GLB_MANIFEST[id];
  if (!spec) return null;

  try {
    const headRes = await fetch(spec.targetGlb, { method: 'HEAD' });
    if (!headRes.ok) return null;
    const contentType = (headRes.headers.get('content-type') || '').toLowerCase();
    // Guard against Vite SPA fallback returning text/html for missing static files
    if (contentType.includes('text/html')) return null;

    const gltf = await sharedLoader.loadAsync(spec.targetGlb);
    const report = validateGlbModel(
      gltf.scene,
      spec.expectedHeight,
      spec.maxTriangles,
      envMapIntensity
    );

    return {
      id,
      spec,
      scene: gltf.scene,
      animations: gltf.animations || [],
      report,
    };
  } catch {
    return null;
  }
}

/**
 * Wraps a high-detail mesh/group and a simplified distant proxy into a Three.js LOD node.
 */
export function createLodObject(
  highObj: THREE.Object3D,
  lowObj: THREE.Object3D,
  farDist = 42
): THREE.LOD {
  const lod = new THREE.LOD();
  lod.addLevel(highObj, 0);
  lod.addLevel(lowObj, farDist);
  return lod;
}
