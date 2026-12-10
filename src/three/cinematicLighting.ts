import * as THREE from 'three';
import type { TimeOfDayId } from '../types/character';

export interface CinematicLightPreset {
  sunColor: number;
  sunIntensity: number;
  sunPosition: [number, number, number];
  fillColor: number;
  fillIntensity: number;
  fillPosition: [number, number, number];
  hemiSkyColor: number;
  hemiGroundColor: number;
  hemiIntensity: number;
  skyTopColor: number;
  skyHorizonColor: number;
  skyGroundColor: number;
  sunDiscColor: number;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  toneMappingExposure: number;
  envMapIntensity: number;
}

/**
 * Tuned golden-hour / sunset / twilight-moonlit lighting & atmosphere presets
 * inspired by reference/cinematic_target.png for ACESFilmic PBR rendering.
 */
export const CINEMATIC_LIGHT_PRESETS: Record<TimeOfDayId, CinematicLightPreset> = {
  day: {
    sunColor: 0xffe4b8,
    sunIntensity: 2.35,
    sunPosition: [34, 42, 26],
    fillColor: 0xc7d8ff,
    fillIntensity: 0.72,
    fillPosition: [-28, 18, -24],
    hemiSkyColor: 0x9ec8ff,
    hemiGroundColor: 0x5c8f4a,
    hemiIntensity: 0.85,
    skyTopColor: 0x4f92e8,
    skyHorizonColor: 0xf7d7c4,
    skyGroundColor: 0x4d7f41,
    sunDiscColor: 0xfff0c2,
    fogColor: 0xe6d4cc,
    fogNear: 56,
    fogFar: 175,
    toneMappingExposure: 1.06,
    envMapIntensity: 1.0,
  },
  sunset: {
    sunColor: 0xff9b5e,
    sunIntensity: 2.55,
    sunPosition: [44, 20, -18],
    fillColor: 0xa689d9,
    fillIntensity: 0.78,
    fillPosition: [-30, 16, 26],
    hemiSkyColor: 0xf29f85,
    hemiGroundColor: 0x4f4338,
    hemiIntensity: 0.78,
    skyTopColor: 0x3f4382,
    skyHorizonColor: 0xffa06b,
    skyGroundColor: 0x4a3b34,
    sunDiscColor: 0xffcfa0,
    fogColor: 0xe09b7c,
    fogNear: 48,
    fogFar: 160,
    toneMappingExposure: 1.04,
    envMapIntensity: 0.96,
  },
  night: {
    sunColor: 0xa9c8ff,
    sunIntensity: 1.15,
    sunPosition: [-26, 38, -22],
    fillColor: 0xffb35c,
    fillIntensity: 0.55,
    fillPosition: [18, 10, 16],
    hemiSkyColor: 0x3b4d8a,
    hemiGroundColor: 0x26293d,
    hemiIntensity: 0.65,
    skyTopColor: 0x0b122b,
    skyHorizonColor: 0x27345e,
    skyGroundColor: 0x1e2233,
    sunDiscColor: 0xdbeafe,
    fogColor: 0x1c2544,
    fogNear: 42,
    fogFar: 145,
    toneMappingExposure: 1.0,
    envMapIntensity: 0.82,
  },
};

export interface CinematicEnvMapResult {
  envMap: THREE.Texture;
  renderTarget: THREE.WebGLRenderTarget;
  dispose: () => void;
}

/**
 * Generates a procedural HDRI-like PMREM environment map for PBR reflections
 * matching the selected time of day (day / sunset / night).
 * Caller should invoke result.dispose() when switching time of day or disposing the renderer.
 */
export function createCinematicEnvMap(
  renderer: THREE.WebGLRenderer,
  timeOfDay: TimeOfDayId
): CinematicEnvMapResult {
  const preset = CINEMATIC_LIGHT_PRESETS[timeOfDay] ?? CINEMATIC_LIGHT_PRESETS.day;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  const sunDir = new THREE.Vector3(...preset.sunPosition).normalize();

  // Procedural sky dome with zenith -> warm/twilight horizon -> meadow/ground bounce + HDR sun disc
  const skyGeo = new THREE.SphereGeometry(40, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(preset.skyTopColor) },
      uHorizonColor: { value: new THREE.Color(preset.skyHorizonColor) },
      uGroundColor: { value: new THREE.Color(preset.skyGroundColor) },
      uSunColor: { value: new THREE.Color(preset.sunDiscColor) },
      uSunDir: { value: sunDir },
      uSunBoost: { value: timeOfDay === 'night' ? 1.8 : 4.2 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uSunBoost;
      varying vec3 vWorldDir;

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = d.y;
        vec3 col;
        if (h >= 0.0) {
          float t = pow(clamp(h, 0.0, 1.0), 0.52);
          col = mix(uHorizonColor, uTopColor, t);
        } else {
          float t = pow(clamp(-h, 0.0, 1.0), 0.45);
          col = mix(uHorizonColor * 0.72, uGroundColor, t);
        }

        // Soft atmospheric sun halo + bright specular disc
        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
        float halo = pow(sunDot, 10.0) * 0.42;
        float disc = pow(sunDot, 140.0) * uSunBoost;
        col += uSunColor * (halo + disc);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  envScene.add(skyDome);

  // Warm village bounce accent panel for night lanterns / golden-hour warmth
  const bounceGeo = new THREE.PlaneGeometry(18, 18);
  const bounceMat = new THREE.MeshBasicMaterial({
    color: timeOfDay === 'night' ? 0xffb35c : preset.sunDiscColor,
    side: THREE.DoubleSide,
  });
  const bouncePanel = new THREE.Mesh(bounceGeo, bounceMat);
  bouncePanel.position.copy(sunDir).multiplyScalar(22);
  bouncePanel.lookAt(0, 0, 0);
  envScene.add(bouncePanel);

  const renderTarget = pmrem.fromScene(envScene, 0.04);

  // Clean up temporary geometry/materials & generator immediately
  skyGeo.dispose();
  skyMat.dispose();
  bounceGeo.dispose();
  bounceMat.dispose();
  pmrem.dispose();

  return {
    envMap: renderTarget.texture,
    renderTarget,
    dispose: () => {
      renderTarget.dispose();
    },
  };
}
