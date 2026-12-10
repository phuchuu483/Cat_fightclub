import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  CharacterActionId,
  CharacterStudioState,
  MapLandmarkId,
  TimeOfDayId,
} from '../types/character';
import {
  applyCatAppearance,
  applyDogAppearance,
  buildCatCharacter,
  buildDogCharacter,
  updateCharacterAnimation,
  type CharacterRig,
} from './characters3d';
import { createProceduralTexturePack, type ProceduralTexturePack } from './textures';
import {
  buildBattleRoyaleWorld,
  walkableHeightAt,
  type WorldController,
} from './world3d';

const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _moveVec = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class CharacterStudioEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private textures: ProceduralTexturePack;
  private envRenderTarget: THREE.WebGLRenderTarget;

  private world: WorldController;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;

  private catRig: CharacterRig;
  private dogRig: CharacterRig;
  private catShadow: THREE.Mesh;
  private dogShadow: THREE.Mesh;

  // Live character position on the 3D island for WASD exploration
  private heroPos = new THREE.Vector3(-4.2, 0.35, 3.2);
  private heroYaw = 0.4;
  private companionPos = new THREE.Vector3(-1.4, 0.35, 3.2);
  private companionYaw = -0.4;
  private keys = new Set<string>();

  private isSoftwareGl: boolean;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private frameId = 0;
  private disposed = false;

  private state: CharacterStudioState;
  private cameraTransitionActive = false;

  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;
  private onContextLostCallback?: (lost: boolean) => void;

  constructor(
    container: HTMLElement,
    initialState: CharacterStudioState,
    onContextLost?: (lost: boolean) => void,
  ) {
    this.container = container;
    this.state = initialState;
    this.onContextLostCallback = onContextLost;
    this.isSoftwareGl = detectSoftwareGl();

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height);
    container.appendChild(this.renderer.domElement);

    // Scene & Outdoor Sky Fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8fd3f4);
    this.scene.fog = new THREE.FogExp2(0x8fd3f4, 0.0068);

    // Studio IBL Environment for crisp PBR metals, eyes & water reflections
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    pmremGenerator.dispose();

    // Camera & Orbit Controls
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.15, 280);
    this.camera.position.set(-24, 24, 42);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = false;
    this.controls.minDistance = 2.6;
    this.controls.maxDistance = 88;
    this.controls.minPolarAngle = Math.PI * 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.475;
    this.controls.target.set(1, 1.4, -1);
    this.controls.addEventListener('start', () => {
      this.cameraTransitionActive = false;
    });

    // Procedural Textures
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTexturePack(Math.min(8, maxAniso));

    // Lighting Rig
    this.setupLighting();

    // Build Full 3D Island Map (Mountains, Tunnel, River, Sea, Bunker, Houses, Trees)
    this.world = buildBattleRoyaleWorld();
    this.scene.add(this.world.root);

    // Build Sculpted 3D Cat & Dog Characters positioned on the village plaza
    this.catRig = buildCatCharacter(this.textures);
    this.dogRig = buildDogCharacter(this.textures);
    this.scene.add(this.catRig.root, this.dogRig.root);

    this.heroPos.y = walkableHeightAt(this.heroPos.x, this.heroPos.z);
    this.companionPos.y = walkableHeightAt(this.companionPos.x, this.companionPos.z);
    this.catRig.root.position.copy(this.heroPos);
    this.catRig.root.rotation.y = this.heroYaw;
    this.dogRig.root.position.copy(this.companionPos);
    this.dogRig.root.rotation.y = this.companionYaw;

    // Ground Contact Shadows following each character on the terrain
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const shadowGeo = new THREE.PlaneGeometry(1.5, 1.5);
    this.catShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.catShadow.rotation.x = -Math.PI / 2;
    this.dogShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.dogShadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.catShadow, this.dogShadow);

    // Apply initial visual & lighting state
    this.applyState(initialState, true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Listeners
    this.onResizeBound = this.handleResize.bind(this);
    window.addEventListener('resize', this.onResizeBound);

    this.onKeyDownBound = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        this.keys.add(k);
        this.cameraTransitionActive = false;
      }
    };
    this.onKeyUpBound = (e: KeyboardEvent) => {
      this.keys.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);

    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.onContextLostCallback?.(true);
    };
    this.onContextRestoredBound = () => {
      this.onContextLostCallback?.(false);
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound, false);

    this.clock.start();
    this.tick();
  }

  private setupLighting() {
    this.hemiLight = new THREE.HemisphereLight(0xbbe6ff, 0x3b4d2f, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4df, 2.2);
    this.sunLight.position.set(28, 42, 26);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 125;
    this.sunLight.shadow.camera.left = -45;
    this.sunLight.shadow.camera.right = 45;
    this.sunLight.shadow.camera.top = 45;
    this.sunLight.shadow.camera.bottom = -45;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.55);
    this.rimLight.position.set(-32, 18, -28);
    this.scene.add(this.rimLight);
  }

  private applyTimeOfDay(timeOfDay: TimeOfDayId) {
    this.world.setTimeOfDay(timeOfDay);
    const fog = this.scene.fog as THREE.FogExp2;

    if (timeOfDay === 'day') {
      (this.scene.background as THREE.Color).setHex(0x8fd3f4);
      fog.color.setHex(0x8fd3f4);
      fog.density = 0.0062;
      this.sunLight.color.setHex(0xfff4df);
      this.sunLight.intensity = 2.2;
      this.sunLight.position.set(28, 42, 26);
      this.hemiLight.color.setHex(0xcbe8ff);
      this.hemiLight.groundColor.setHex(0x3f5432);
      this.hemiLight.intensity = 0.95;
      this.rimLight.color.setHex(0x93c5fd);
      this.rimLight.intensity = 0.55;
      this.renderer.toneMappingExposure = 1.06;
    } else if (timeOfDay === 'sunset') {
      (this.scene.background as THREE.Color).setHex(0xe8956b);
      fog.color.setHex(0xe8956b);
      fog.density = 0.0074;
      this.sunLight.color.setHex(0xffb46b);
      this.sunLight.intensity = 2.45;
      this.sunLight.position.set(-38, 16, 24);
      this.hemiLight.color.setHex(0xfed7aa);
      this.hemiLight.groundColor.setHex(0x3b2c35);
      this.hemiLight.intensity = 0.78;
      this.rimLight.color.setHex(0xf97316);
      this.rimLight.intensity = 0.95;
      this.renderer.toneMappingExposure = 1.04;
    } else {
      (this.scene.background as THREE.Color).setHex(0x111829);
      fog.color.setHex(0x111829);
      fog.density = 0.0085;
      this.sunLight.color.setHex(0x93c5fd);
      this.sunLight.intensity = 0.95;
      this.sunLight.position.set(-22, 36, -24);
      this.hemiLight.color.setHex(0x3b4d78);
      this.hemiLight.groundColor.setHex(0x121824);
      this.hemiLight.intensity = 0.62;
      this.rimLight.color.setHex(0x38bdf8);
      this.rimLight.intensity = 0.75;
      this.renderer.toneMappingExposure = 1.12;
    }
  }

  public applyState(next: CharacterStudioState, immediateCamera = false) {
    const prevLandmark = this.state.landmark;
    const prevTimeOfDay = this.state.timeOfDay;
    this.state = next;

    applyCatAppearance(this.catRig, next.catSkin, next.catBreed, next.catGear, this.textures);
    applyDogAppearance(this.dogRig, next.dogSkin, next.dogGear, this.textures);

    this.catRig.root.visible = next.viewMode !== 'dog';
    this.catShadow.visible = next.viewMode !== 'dog';
    this.dogRig.root.visible = next.viewMode !== 'cat';
    this.dogShadow.visible = next.viewMode !== 'cat';

    this.world.setStormVisible(next.stormRing);

    if (immediateCamera || prevTimeOfDay !== next.timeOfDay) {
      this.applyTimeOfDay(next.timeOfDay);
    }

    if (immediateCamera || prevLandmark !== next.landmark) {
      this.flyToLandmark(next.landmark, immediateCamera);
    }
  }

  public flyToLandmark(landmark: MapLandmarkId, immediate = false) {
    const focusX = this.state.viewMode === 'dog' ? this.companionPos.x : this.heroPos.x;
    const focusY = this.state.viewMode === 'dog' ? this.companionPos.y : this.heroPos.y;
    const focusZ = this.state.viewMode === 'dog' ? this.companionPos.z : this.heroPos.z;

    switch (landmark) {
      case 'overview':
        _targetCamPos.set(-24, 24, 42);
        _targetLookAt.set(2, 1.5, -1);
        break;
      case 'village':
        _targetCamPos.set(-14, 9.5, 19);
        _targetLookAt.set(-4, 1.2, 3.5);
        break;
      case 'tunnel':
        _targetCamPos.set(-11.5, 3.8, -5.8);
        _targetLookAt.set(-11, 1.8, -22);
        break;
      case 'bunker':
        _targetCamPos.set(8.8, 5.2, 4.5);
        _targetLookAt.set(19.5, 1.8, -3);
        break;
      case 'mountain':
        _targetCamPos.set(-2, 14.5, -5.5);
        _targetLookAt.set(2, 4.8, -25);
        break;
      case 'river':
        _targetCamPos.set(14.5, 8.2, 16.5);
        _targetLookAt.set(7.5, 0.5, 1.5);
        break;
      case 'beach':
        _targetCamPos.set(-18, 9.5, 48);
        _targetLookAt.set(4, 1.2, 30);
        break;
      case 'closeup': {
        const midX =
          this.state.viewMode === 'versus'
            ? (this.heroPos.x + this.companionPos.x) * 0.5
            : focusX;
        const midZ =
          this.state.viewMode === 'versus'
            ? (this.heroPos.z + this.companionPos.z) * 0.5
            : focusZ;
        const midY = walkableHeightAt(midX, midZ);
        _targetCamPos.set(midX + 1.2, midY + 2.4, midZ + 5.6);
        _targetLookAt.set(midX, midY + 1.0, midZ);
        break;
      }
    }

    if (immediate) {
      this.camera.position.copy(_targetCamPos);
      this.controls.target.copy(_targetLookAt);
      this.controls.update();
      this.cameraTransitionActive = false;
    } else {
      this.cameraTransitionActive = true;
    }
  }

  private updateCharacterMovement(dt: number): boolean {
    const forward = (this.keys.has('w') || this.keys.has('arrowup') ? 1 : 0) -
      (this.keys.has('s') || this.keys.has('arrowdown') ? 1 : 0);
    const right = (this.keys.has('d') || this.keys.has('arrowright') ? 1 : 0) -
      (this.keys.has('a') || this.keys.has('arrowleft') ? 1 : 0);

    if (forward === 0 && right === 0) return false;

    this.camera.getWorldDirection(_camForward);
    _camForward.y = 0;
    if (_camForward.lengthSq() < 1e-4) _camForward.set(0, 0, -1);
    _camForward.normalize();

    _camRight.crossVectors(_camForward, _up).normalize();
    _moveVec
      .set(0, 0, 0)
      .addScaledVector(_camForward, forward)
      .addScaledVector(_camRight, right)
      .normalize();

    const speed = this.state.action === 'dash' ? 12.5 : 8.2;
    const isDogSolo = this.state.viewMode === 'dog';
    const leaderPos = isDogSolo ? this.companionPos : this.heroPos;

    const nextX = THREE.MathUtils.clamp(leaderPos.x + _moveVec.x * speed * dt, -36, 36);
    const nextZ = THREE.MathUtils.clamp(leaderPos.z + _moveVec.z * speed * dt, -36, 41.5);
    const nextY = walkableHeightAt(nextX, nextZ);

    // Avoid walking straight up sheer snow cliffs (> 6.5m)
    if (nextY < 6.5) {
      leaderPos.set(nextX, nextY, nextZ);
    }

    const targetYaw = Math.atan2(_moveVec.x, _moveVec.z);
    if (isDogSolo) {
      this.companionYaw = targetYaw;
    } else {
      this.heroYaw = targetYaw;
      // Companion Dog trots smoothly behind the Cat in Versus mode
      const dx = this.heroPos.x - this.companionPos.x;
      const dz = this.heroPos.z - this.companionPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 2.4) {
        this.companionPos.x += (dx / dist) * speed * 0.9 * dt;
        this.companionPos.z += (dz / dist) * speed * 0.9 * dt;
        this.companionPos.y = walkableHeightAt(this.companionPos.x, this.companionPos.z);
        this.companionYaw = Math.atan2(dx, dz);
      }
    }

    // Gently shift camera target with leader when followHero is active
    if (this.state.followHero) {
      const shiftX = leaderPos.x - this.controls.target.x;
      const shiftZ = leaderPos.z - this.controls.target.z;
      this.controls.target.x += shiftX * Math.min(1, dt * 4.5);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, leaderPos.y + 1.0, 5, dt);
      this.controls.target.z += shiftZ * Math.min(1, dt * 4.5);
      this.camera.position.x += shiftX * Math.min(1, dt * 4.5);
      this.camera.position.z += shiftZ * Math.min(1, dt * 4.5);
    }

    return true;
  }

  private handleResize() {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;

    // Live WASD walking across the 3D island
    const isMoving = this.updateCharacterMovement(dt);
    const liveAction: CharacterActionId = isMoving ? 'run' : this.state.action;

    // Update character world placement & ground shadows
    this.catRig.root.position.copy(this.heroPos);
    this.catRig.root.rotation.y = this.heroYaw;
    this.catShadow.position.set(this.heroPos.x, this.heroPos.y + 0.04, this.heroPos.z);

    this.dogRig.root.position.copy(this.companionPos);
    this.dogRig.root.rotation.y = this.companionYaw;
    this.dogShadow.position.set(this.companionPos.x, this.companionPos.y + 0.04, this.companionPos.z);

    // Animate sculpted Cat & Dog characters
    if (this.catRig.root.visible) {
      updateCharacterAnimation(this.catRig, this.elapsed, dt, {
        bipedal: this.state.bipedal,
        transformed: this.state.transformed,
        action: liveAction,
        weapon: this.state.catGear.weapon,
      });
    }
    if (this.dogRig.root.visible) {
      updateCharacterAnimation(this.dogRig, this.elapsed + 0.35, dt, {
        bipedal: this.state.bipedal,
        transformed: this.state.transformed,
        action: liveAction,
        weapon: this.state.dogGear.weapon,
      });
    }

    // Animate 3D World (sea waves, river shimmer, sailboat, bunker radar, lighthouse beam, clouds, storm ring)
    this.world.update(this.elapsed, dt);

    // Optional gentle auto-orbit around current target
    this.controls.autoRotate = this.state.autoRotate && !this.isSoftwareGl && !isMoving;
    this.controls.autoRotateSpeed = 0.65;

    // Smooth camera landmark fly-to damping
    if (this.cameraTransitionActive) {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetCamPos.x, 5.2, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetCamPos.y, 5.2, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetCamPos.z, 5.2, dt);

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _targetLookAt.x, 5.2, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _targetLookAt.y, 5.2, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _targetLookAt.z, 5.2, dt);

      if (this.camera.position.distanceTo(_targetCamPos) < 0.08) {
        this.cameraTransitionActive = false;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.controls.dispose();
    this.textures.dispose();
    this.envRenderTarget.dispose();
    this.world.dispose();

    this.scene.traverse((obj) => {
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

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
