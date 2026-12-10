import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type {
  CharacterActionId,
  DogSkinId,
  GearLoadout,
  TimeOfDayId,
  WeaponId,
} from '../types/character';
import {
  WEAPON_META,
  type CameraViewMode,
  type GameConfig,
  type GamePhase,
  type GraphicsQualityId,
  type HudSnapshot,
  type KillFeedItem,
  type ThrowModeSnapshot,
  type ThrowSideSkills,
  type ThrowSkillId,
} from '../types/game';
import { gameAudio } from './audio3d';
import {
  applyCatAppearance,
  applyDogAppearance,
  buildCatCharacter,
  buildDogCharacter,
  updateCharacterAnimation,
  type CharacterRig,
} from './characters3d';
import {
  CINEMATIC_LIGHT_PRESETS,
  createCinematicEnvMap,
} from './cinematicLighting';
import { createLootCrateMesh, createWeaponRig, type WeaponRig } from './gear3d';
import { createProceduralTexturePack, type ProceduralTexturePack } from './textures';
import {
  buildThrowArena3d,
  createThrowProjectileMesh,
  THROW_STAGE,
  type ThrowArenaController,
} from './throwArena3d';
import {
  buildBattleRoyaleWorld,
  HOUSE_COLLIDERS,
  JUMP_PAD_COORDS,
  riverCenterX,
  walkableHeightAt,
  type WorldController,
} from './world3d';

const HIGH_SCORE_KEY = 'meo_vs_cho_3d_highscore_v2';
const ALL_DOG_SKINS: DogSkinId[] = ['shiba', 'husky', 'mecha', 'lava', 'royal', 'classic'];
const DOG_TITLES: Record<DogSkinId, string> = {
  classic: 'Chó Nâu',
  shiba: 'Chó Shiba',
  husky: 'Chó Husky',
  mecha: 'Chó Mecha',
  lava: 'Chó Dung Nham',
  royal: 'Chó Quý Tộc',
};

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();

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

interface EnemyDog {
  id: number;
  name: string;
  skin: DogSkinId;
  rig: CharacterRig;
  shadow: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  isBoss: boolean;
  transformed: boolean;
  gear: GearLoadout;
  stunTimer: number;
  attackCd: number;
  attackAnimTimer: number;
  strafeDir: number;
  stateLabel: string;
  hitFlash: number;
  hurtTimer: number;
  alive: boolean;
}

interface AllyCat {
  id: number;
  rig: CharacterRig;
  shadow: THREE.Mesh;
  pos: THREE.Vector3;
  yaw: number;
  life: number;
  attackCd: number;
  attackAnimTimer: number;
}

interface Projectile {
  mesh: THREE.Object3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  owner: 'player' | 'enemy';
  ownerId: number;
  ownerName: string;
  damage: number;
  radius: number;
  life: number;
  kind: 'fish' | 'pellet' | 'rocket' | 'yarn' | 'dogshot';
}

interface LootDrop {
  id: number;
  mesh: THREE.Group;
  ring: THREE.Mesh;
  pos: THREE.Vector3;
  kind: 'fishgun' | 'shotgun' | 'sword' | 'bazooka' | 'armor' | 'boots' | 'helmet' | 'medkit';
  label: string;
}

interface FishCollectible {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  golden: boolean;
  bobPhase: number;
}

interface RainHazard {
  drop: THREE.Mesh;
  warning: THREE.Mesh;
  x: number;
  z: number;
  y: number;
  groundY: number;
  speed: number;
}

interface BurstEffect {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  maxScale: number;
}

interface ThrowProjectileState {
  mesh: THREE.Group;
  x: number;
  y: number;
  vx: number;
  vy: number;
  owner: 'cat' | 'dog';
  kind: 'can' | 'bone' | 'stink';
  isPower: boolean;
  isAutoAim: boolean;
  trailTimer: number;
}

interface ThrowFloatingText {
  sprite: THREE.Sprite;
  age: number;
  maxAge: number;
  vy: number;
}

export class MeoVsChoGameEngine {
  private container: HTMLElement;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTexturePack;
  private envHandle: ReturnType<typeof createCinematicEnvMap> | null = null;
  private currentEnvTime: TimeOfDayId | null = null;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private useComposer = false;
  private graphicsQuality: GraphicsQualityId = 'high';
  private world: WorldController;
  private throwArena: ThrowArenaController;

  // Throw Mode ("Chọi nhau" — Fleabag vs Mutt 3D) state
  private throwDogRig: CharacterRig | null = null;
  private throwDogShadow: THREE.Mesh | null = null;
  private throwDogHitFlash = 0;
  private throwCatHitFlash = 0;
  private throwDogHurtTimer = 0;
  private throwCatHurtTimer = 0;
  private throwDogRecoil = 0;
  private throwCatRecoil = 0;
  private throwDogHopY = 0;
  private throwDogHopVel = 0;
  private throwCatHopY = 0;
  private throwCatHopVel = 0;
  private throwDogAnimTimer = 0;
  private throwCatAnimTimer = 0;
  private throwCatHp = 100;
  private throwDogHp = 100;
  private readonly throwMaxHp = 100;
  private throwTurn: 'cat' | 'dog' = 'cat';
  private throwWind = 0;
  private throwCharging = false;
  private throwChargePower = 0;
  private throwChargeDir = 1;
  private throwChargeSource: 'mouse' | 'space' | null = null;
  private throwCatSkills: ThrowSideSkills = { x2: true, power: true, stink: true, heal: true };
  private throwDogSkills: ThrowSideSkills = { x2: true, power: true, stink: true, heal: true };
  private throwActiveSkill: 'x2' | 'power' | 'stink' | null = null;
  private throwShotsLeft = 1;
  private throwStatusText = '';
  private throwProjectile: ThrowProjectileState | null = null;
  private throwFloatingTexts: ThrowFloatingText[] = [];
  private throwTurnDelay = 0;
  private throwPendingAutoPower: number | null = null;
  private throwAutoSecondDelay = 0;
  private throwAiPhase: 'idle' | 'thinking' | 'charging' = 'idle';
  private throwAiTimer = 0;
  private throwAiTargetPower = 0.55;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private dynamicGroup = new THREE.Group();

  // Player Cat state
  private playerRig: CharacterRig;
  private playerShadow: THREE.Mesh;
  private playerPos = new THREE.Vector3(-4, 0.4, 4);
  private playerVel = new THREE.Vector3();
  private playerYaw = 0;
  private playerGrounded = true;
  private playerJumpsLeft = 2;
  private playerHp = 100;
  private playerMaxHp = 100;
  private playerShield = 0;
  private playerGear: GearLoadout = { weapon: 'none', armor: false, boots: false, helmet: false };
  private weaponAmmo = 0;
  private dashTimer = 0;
  private invulnTimer = 0;
  private playerHurtTimer = 0;
  private attackAnimTimer = 0;
  private fireCd = 0;
  private clawCd = 0;
  private yarnCd = 0;
  private dashCd = 0;
  private summonCd = 0;
  private transformCharge = 0;
  private transformActive = false;
  private transformTimer = 0;

  // Game progression & scoring
  private config: GameConfig;
  private phase: GamePhase = 'menu';
  private score = 0;
  private highScore = 0;
  private koCount = 0;
  private combo = 1;
  private comboTimer = 0;
  private wave = 1;
  private totalFighters = 8;
  private placement = 1;
  private stormRadius = 35;
  private stormTargetRadius = 35;
  private stormTimer = 15;
  private stormDamageAccum = 0;
  private lootSpawnTimer = 4;
  private fishSpawnTimer = 1;
  private rainSpawnTimer = 1.5;

  // Dynamic entities
  private enemies: EnemyDog[] = [];
  private allies: AllyCat[] = [];
  private projectiles: Projectile[] = [];
  private lootDrops: LootDrop[] = [];
  private fishes: FishCollectible[] = [];
  private rains: RainHazard[] = [];
  private bursts: BurstEffect[] = [];
  private nextEntityId = 1;

  // UI feed & toast
  private killFeed: KillFeedItem[] = [];
  private toastText: string | null = null;
  private toastTimer = 0;
  private hudEmitAccum = 0;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onContextLostCb?: (lost: boolean) => void;

  // Camera orbit & First-Person View controls
  private cameraView: CameraViewMode = 'third';
  private camYaw = 0;
  private camPitch = 0.46;
  private fpPitch = 0.04;
  private camDist = 11.5;
  private camShake = 0;
  private isDraggingOrbit = false;
  private pointerLocked = false;
  private hasLastPointer = false;
  private edgeTurnDir = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private lastTransformToastAt = -10;

  // First-person 3D cat paws & weapon viewmodel
  private fpRig!: THREE.Group;
  private fpLeftArm!: THREE.Group;
  private fpRightArm!: THREE.Group;
  private fpWeaponRig!: WeaponRig;
  private fpPawMat!: THREE.MeshStandardMaterial;
  private fpWalkBob = 0;
  private fpRecoil = 0;
  private fpLeftSwipe = 0;

  // Input state (keyboard + touch virtual controls)
  private keys = new Set<string>();
  private virtualInput = { up: false, down: false, left: false, right: false };

  // Loop & lifecycle
  private isSoftwareGl: boolean;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private frameId = 0;
  private disposed = false;

  // Shared shadow geo/mat for dynamic actors
  private shadowGeo = new THREE.PlaneGeometry(1.45, 1.45);
  private shadowMat: THREE.MeshBasicMaterial;

  // Bound event listeners
  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: () => void;
  private onPointerLeaveBound: () => void;
  private onWindowBlurBound: () => void;
  private onVisibilityChangeBound: () => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onPointerLockChangeBound: () => void;
  private onContextMenuBound: (e: MouseEvent) => void;
  private onAuxClickBound: (e: MouseEvent) => void;
  private onMouseDownMiddleGuardBound: (e: MouseEvent) => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(
    container: HTMLElement,
    initialConfig: GameConfig,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onContextLost?: (lost: boolean) => void,
  ) {
    this.container = container;
    this.config = initialConfig;
    this.onHudUpdate = onHudUpdate;
    this.onContextLostCb = onContextLost;
    this.isSoftwareGl = detectSoftwareGl();

    try {
      const saved = localStorage.getItem(HIGH_SCORE_KEY);
      if (saved) this.highScore = Math.max(0, parseInt(saved, 10) || 0);
    } catch {
      // ignore storage failure
    }

    // Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height);
    container.appendChild(this.renderer.domElement);

    // Scene & Cinematic Golden-Hour HDRI IBL
    this.scene = new THREE.Scene();
    const initPreset = CINEMATIC_LIGHT_PRESETS[initialConfig.timeOfDay ?? 'day'];
    this.scene.background = new THREE.Color(initPreset.skyHorizonColor);
    this.scene.fog = new THREE.Fog(initPreset.fogColor, initPreset.fogNear, initPreset.fogFar);

    this.rebuildEnvMap(initialConfig.timeOfDay ?? 'day');

    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.08, 260);
    this.camera.position.set(-22, 22, 36);
    this.scene.add(this.camera);

    // Procedural Textures & World
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTexturePack(Math.min(8, maxAniso));
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    this.setupLighting();
    this.world = buildBattleRoyaleWorld();
    this.scene.add(this.world.root);
    this.throwArena = buildThrowArena3d();
    this.scene.add(this.throwArena.group);
    this.scene.add(this.dynamicGroup);

    // Build Player Cat & First-Person Viewmodel
    this.playerRig = buildCatCharacter(this.textures);
    this.playerShadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    this.playerShadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.playerRig.root, this.playerShadow);
    this.buildFirstPersonRig();

    this.applyConfig(initialConfig);
    this.setupMenuShowcase();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind listeners
    this.onResizeBound = this.handleResize.bind(this);
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onPointerDownBound = this.handlePointerDown.bind(this);
    this.onPointerMoveBound = this.handlePointerMove.bind(this);
    this.onPointerUpBound = this.handlePointerUp.bind(this);
    this.onPointerLeaveBound = this.handlePointerLeave.bind(this);
    this.onWindowBlurBound = this.clearInputs.bind(this);
    this.onVisibilityChangeBound = () => {
      if (document.hidden) this.clearInputs();
    };
    this.onWheelBound = this.handleWheel.bind(this);
    this.onPointerLockChangeBound = this.handlePointerLockChange.bind(this);
    this.onContextMenuBound = (e: MouseEvent) => e.preventDefault();
    this.onAuxClickBound = (e: MouseEvent) => {
      if (e.button === 1) e.preventDefault();
    };
    this.onMouseDownMiddleGuardBound = (e: MouseEvent) => {
      if (e.button === 1) e.preventDefault();
    };
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.onContextLostCb?.(true);
    };
    this.onContextRestoredBound = () => this.onContextLostCb?.(false);

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onWindowBlurBound);
    document.addEventListener('visibilitychange', this.onVisibilityChangeBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
    document.addEventListener('pointerleave', this.onPointerLeaveBound);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDownBound);
    dom.addEventListener('mousedown', this.onMouseDownMiddleGuardBound);
    dom.addEventListener('auxclick', this.onAuxClickBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    window.addEventListener('pointercancel', this.onPointerUpBound);
    dom.addEventListener('wheel', this.onWheelBound, { passive: true });
    dom.addEventListener('contextmenu', this.onContextMenuBound);
    dom.addEventListener('webglcontextlost', this.onContextLostBound, false);
    dom.addEventListener('webglcontextrestored', this.onContextRestoredBound, false);

    this.emitHud();
    this.clock.start();
    this.tick();
  }

  private buildFirstPersonRig() {
    this.fpRig = new THREE.Group();
    this.fpRig.visible = false;

    this.fpPawMat = new THREE.MeshStandardMaterial({
      color: 0xf4a030,
      roughness: 0.72,
      metalness: 0.04,
    });
    const padMat = new THREE.MeshStandardMaterial({
      color: 0xf9a8b8,
      roughness: 0.62,
      metalness: 0.02,
    });
    const clawMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.22,
      metalness: 0.12,
    });

    const makeCatForearm = (withClaws: boolean): THREE.Group => {
      const arm = new THREE.Group();
      const forearm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.068, 0.24, 8, 12),
        this.fpPawMat,
      );
      forearm.rotation.x = Math.PI / 2 - 0.18;
      forearm.position.set(0, -0.04, 0.12);
      arm.add(forearm);

      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 12), this.fpPawMat);
      paw.scale.set(1.05, 0.85, 1.18);
      paw.position.set(0, 0.01, -0.04);
      arm.add(paw);

      // Toe puffs
      for (const tx of [-0.04, 0, 0.04]) {
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), padMat);
        toe.position.set(tx, -0.015, -0.115);
        arm.add(toe);
      }

      if (withClaws) {
        for (const cx of [-0.042, 0, 0.042]) {
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.065, 8), clawMat);
          claw.rotation.x = -Math.PI / 2 + 0.2;
          claw.position.set(cx, 0.006, -0.145);
          arm.add(claw);
        }
      }
      return arm;
    };

    // Left cat paw (claw & yarn hand)
    this.fpLeftArm = makeCatForearm(true);
    this.fpLeftArm.position.set(-0.32, -0.31, -0.48);
    this.fpLeftArm.rotation.set(0.12, -0.22, 0.14);
    this.fpRig.add(this.fpLeftArm);

    // Right cat paw holding active 3D weapon
    this.fpRightArm = makeCatForearm(false);
    this.fpRightArm.position.set(0.32, -0.29, -0.5);
    this.fpRightArm.rotation.set(0.05, 0.1, -0.06);

    this.fpWeaponRig = createWeaponRig();
    this.fpWeaponRig.root.scale.setScalar(0.72);
    this.fpWeaponRig.root.position.set(0, 0.08, -0.06);
    this.fpWeaponRig.root.rotation.set(0.03, Math.PI + 0.06, 0);
    this.fpRightArm.add(this.fpWeaponRig.root);
    this.fpRig.add(this.fpRightArm);

    // Prevent close-up viewmodel from casting distracting shadows onto ground
    this.fpRig.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = false;
        obj.receiveShadow = false;
      }
    });

    this.camera.add(this.fpRig);
  }

  private syncFpAppearance() {
    if (!this.fpPawMat || !this.fpWeaponRig) return;
    this.fpPawMat.color.copy(this.playerRig.coatMat.color);
    this.fpPawMat.map = this.playerRig.coatMat.map;
    this.fpPawMat.roughness = this.playerRig.coatMat.roughness;
    this.fpPawMat.metalness = this.playerRig.coatMat.metalness;
    this.fpPawMat.needsUpdate = true;

    const w = this.playerGear.weapon;
    this.fpWeaponRig.weapons.fishgun.visible = w === 'fishgun';
    this.fpWeaponRig.weapons.shotgun.visible = w === 'shotgun';
    this.fpWeaponRig.weapons.sword.visible = w === 'sword';
    this.fpWeaponRig.weapons.bazooka.visible = w === 'bazooka';
    this.fpWeaponRig.muzzleFlash.visible = false;
    this.fpWeaponRig.slashArc.visible = false;
  }

  public setCameraView(view: CameraViewMode, showNotice = false) {
    this.cameraView = view;
    this.config = { ...this.config, cameraView: view };

    if (view === 'first' && this.phase === 'playing') {
      this.camera.fov = 66;
      this.playerRig.root.visible = false;
      this.fpRig.visible = true;
      this.playerYaw = this.camYaw + Math.PI;
    } else {
      this.camera.fov = 48;
      this.playerRig.root.visible = true;
      this.fpRig.visible = false;
      this.releasePointerLock();
    }
    this.camera.updateProjectionMatrix();

    if (showNotice) {
      this.showToast(
        view === 'first'
          ? '👁️ Góc nhìn thứ nhất (FPS) — Di chuột qua lại để xoay & ngắm bắn, V để đổi lại'
          : '🎥 Góc nhìn thứ ba (TPS) — Di chuột qua lại để xoay camera',
      );
    }
    this.emitHud();
  }

  public toggleCameraView() {
    this.setCameraView(this.cameraView === 'third' ? 'first' : 'third', true);
  }

  public requestPointerLock(): void {
    this.renderer.domElement.style.cursor = 'none';
    if (document.pointerLockElement === this.renderer.domElement) return;
    try {
      const res = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      // Ignore pointer lock rejection in headless/restricted browsers
    }
  }

  public exitPointerLock(): void {
    this.renderer.domElement.style.cursor = 'default';
    if (document.pointerLockElement === this.renderer.domElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
    }
    this.pointerLocked = false;
  }

  public togglePointerLock() {
    if (this.phase !== 'playing') return;
    if (document.pointerLockElement === this.renderer.domElement) {
      this.exitPointerLock();
    } else {
      this.requestPointerLock();
    }
  }

  private releasePointerLock() {
    this.exitPointerLock();
  }

  private clearInputs() {
    this.keys.clear();
    this.virtualInput.up = false;
    this.virtualInput.down = false;
    this.virtualInput.left = false;
    this.virtualInput.right = false;
    this.isDraggingOrbit = false;
    this.hasLastPointer = false;
    this.edgeTurnDir = 0;
    if (this.throwChargeSource) {
      this.throwCharging = false;
      this.throwChargeSource = null;
    }
  }

  private handlePointerLockChange() {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked && this.phase !== 'playing') {
      this.renderer.domElement.style.cursor = 'default';
    }
    this.clearInputs();
    this.emitHud();
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null) {
    this.minimapCanvas = canvas;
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

  private rebuildEnvMap(timeOfDay: TimeOfDayId) {
    if (this.currentEnvTime === timeOfDay && this.envHandle) return;
    this.envHandle?.dispose();
    this.envHandle = createCinematicEnvMap(this.renderer, timeOfDay);
    this.scene.environment = this.envHandle.envMap;
    this.currentEnvTime = timeOfDay;
  }

  private ensureComposer() {
    if (this.composer) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const composer = new EffectComposer(this.renderer);
    composer.addPass(new RenderPass(this.scene, this.camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.22, 0.45, 0.86);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    composer.setSize(width, height);
    composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer = composer;
    this.bloomPass = bloom;
  }

  public setGraphicsQuality(tier: GraphicsQualityId) {
    this.graphicsQuality = tier;
    this.config = { ...this.config, graphicsQuality: tier };
    this.world.setQualityTier(tier);

    const maxDpr = window.devicePixelRatio || 1;
    const dpr = this.isSoftwareGl
      ? 1
      : tier === 'low'
        ? 1
        : tier === 'medium'
          ? Math.min(maxDpr, 1.25)
          : tier === 'high'
            ? Math.min(maxDpr, 1.5)
            : Math.min(maxDpr, 2.0);
    this.renderer.setPixelRatio(dpr);

    const enableShadows = !this.isSoftwareGl && tier !== 'low';
    this.renderer.shadowMap.enabled = enableShadows;
    this.sunLight.castShadow = enableShadows;
    if (enableShadows) {
      const shadowSize = tier === 'medium' ? 1024 : 2048;
      if (this.sunLight.shadow.mapSize.x !== shadowSize) {
        this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
    }
    this.renderer.shadowMap.needsUpdate = true;

    // Auto-downgrade Bloom on software GL so software renderers never freeze
    const wantsBloom = !this.isSoftwareGl && (tier === 'high' || tier === 'cinematic');
    if (wantsBloom) {
      this.ensureComposer();
      if (this.bloomPass) {
        if (tier === 'cinematic') {
          this.bloomPass.strength = 0.34;
          this.bloomPass.threshold = 0.78;
          this.bloomPass.radius = 0.58;
        } else {
          this.bloomPass.strength = 0.22;
          this.bloomPass.threshold = 0.86;
          this.bloomPass.radius = 0.45;
        }
      }
      this.useComposer = true;
    } else {
      this.useComposer = false;
    }

    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(width, height);
    }
  }

  public setTimeOfDay(timeOfDay: TimeOfDayId) {
    this.config = { ...this.config, timeOfDay };
    this.world.setTimeOfDay(timeOfDay);
    const preset = CINEMATIC_LIGHT_PRESETS[timeOfDay];

    (this.scene.background as THREE.Color).setHex(preset.skyHorizonColor);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.setHex(preset.fogColor);
      this.scene.fog.near = preset.fogNear;
      this.scene.fog.far = preset.fogFar;
    } else {
      this.scene.fog = new THREE.Fog(preset.fogColor, preset.fogNear, preset.fogFar);
    }

    this.sunLight.color.setHex(preset.sunColor);
    this.sunLight.intensity = preset.sunIntensity;
    this.sunLight.position.set(preset.sunPosition[0], preset.sunPosition[1], preset.sunPosition[2]);

    this.hemiLight.color.setHex(preset.hemiSkyColor);
    this.hemiLight.groundColor.setHex(preset.hemiGroundColor);
    this.hemiLight.intensity = preset.hemiIntensity;

    this.rimLight.color.setHex(preset.fillColor);
    this.rimLight.intensity = preset.fillIntensity;
    this.rimLight.position.set(preset.fillPosition[0], preset.fillPosition[1], preset.fillPosition[2]);

    this.renderer.toneMappingExposure = preset.toneMappingExposure;
    this.rebuildEnvMap(timeOfDay);
  }

  public applyConfig(cfg: GameConfig) {
    this.config = cfg;
    this.cameraView = cfg.cameraView;
    applyCatAppearance(
      this.playerRig,
      cfg.catSkin,
      cfg.catBreed,
      this.playerGear,
      this.textures,
    );
    this.syncFpAppearance();
    this.setTimeOfDay(cfg.timeOfDay);
    this.setGraphicsQuality(cfg.graphicsQuality ?? 'high');
    if (this.phase === 'menu' && this.enemies.length > 0) {
      const previewSkin: DogSkinId = cfg.dogSkin === 'random' ? 'shiba' : cfg.dogSkin;
      applyDogAppearance(this.enemies[0].rig, previewSkin, this.enemies[0].gear, this.textures);
    }
  }

  private clearDynamicEntities() {
    for (const e of this.enemies) {
      this.dynamicGroup.remove(e.rig.root, e.shadow);
    }
    for (const a of this.allies) {
      this.dynamicGroup.remove(a.rig.root, a.shadow);
    }
    for (const p of this.projectiles) {
      this.dynamicGroup.remove(p.mesh);
    }
    for (const l of this.lootDrops) {
      this.dynamicGroup.remove(l.mesh, l.ring);
    }
    for (const f of this.fishes) {
      this.dynamicGroup.remove(f.mesh);
    }
    for (const r of this.rains) {
      this.dynamicGroup.remove(r.drop, r.warning);
    }
    for (const b of this.bursts) {
      this.dynamicGroup.remove(b.mesh);
    }
    this.clearThrowEntities();
    this.enemies = [];
    this.allies = [];
    this.projectiles = [];
    this.lootDrops = [];
    this.fishes = [];
    this.rains = [];
    this.bursts = [];
  }

  private setupMenuShowcase() {
    this.clearDynamicEntities();
    this.phase = 'menu';
    this.releasePointerLock();
    this.world.root.visible = true;
    this.throwArena.group.visible = false;
    this.playerRig.root.visible = true;
    this.playerShadow.visible = true;
    this.fpRig.visible = false;
    this.camera.fov = 48;
    this.camera.updateProjectionMatrix();
    this.playerGear = { weapon: 'fishgun', armor: true, boots: false, helmet: false };
    applyCatAppearance(
      this.playerRig,
      this.config.catSkin,
      this.config.catBreed,
      this.playerGear,
      this.textures,
    );
    this.syncFpAppearance();
    this.playerPos.set(-4.6, walkableHeightAt(-4.6, 3.6), 3.6);
    this.playerYaw = 0.55;
    this.world.setStormVisible(true);
    this.world.setStormRadius(34);

    // One preview rival dog facing the Cat in village plaza
    const previewSkin: DogSkinId =
      this.config.dogSkin === 'random' ? 'shiba' : this.config.dogSkin;
    this.spawnEnemyDog(-1.2, 3.6, previewSkin, false, {
      weapon: 'bazooka',
      armor: true,
      boots: false,
      helmet: true,
    });
    if (this.enemies[0]) {
      this.enemies[0].yaw = -0.55;
    }
  }

  public startGame(cfg: GameConfig) {
    gameAudio.unlock();
    gameAudio.startBgm();
    gameAudio.catMeow('happy');
    this.config = cfg;
    this.clearInputs();
    this.clearDynamicEntities();

    this.phase = 'playing';
    this.score = 0;
    this.koCount = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.wave = 1;
    this.killFeed = [];
    this.toastText = null;
    this.toastTimer = 0;

    // Reset player Cat in central village
    this.playerPos.set(-4.0, walkableHeightAt(-4.0, 3.2), 3.2);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = 0;
    this.playerGrounded = true;
    this.playerJumpsLeft = 2;
    this.playerMaxHp = 100;
    this.playerHp = 100;
    this.playerShield = 0;
    this.playerGear = { weapon: 'none', armor: false, boots: false, helmet: false };
    this.weaponAmmo = 0;
    this.dashTimer = 0;
    this.invulnTimer = 1.2;
    this.playerHurtTimer = 0;
    this.attackAnimTimer = 0;
    this.fireCd = 0;
    this.clawCd = 0;
    this.yarnCd = 0;
    this.dashCd = 0;
    this.summonCd = 0;
    this.transformCharge = 20;
    this.transformActive = false;
    this.transformTimer = 0;
    this.camYaw = 0;
    this.camPitch = 0.44;
    this.fpPitch = 0.04;
    this.camDist = 11.2;
    this.hasLastPointer = false;
    this.edgeTurnDir = 0;
    this.fpWalkBob = 0;
    this.fpRecoil = 0;
    this.fpLeftSwipe = 0;

    applyCatAppearance(
      this.playerRig,
      cfg.catSkin,
      cfg.catBreed,
      this.playerGear,
      this.textures,
    );
    this.syncFpAppearance();
    this.setTimeOfDay(cfg.timeOfDay);

    if (cfg.mode === 'throw') {
      this.world.root.visible = false;
      this.world.setStormVisible(false);
      this.throwArena.group.visible = true;
      this.totalFighters = 0;
      this.exitPointerLock();
      this.initThrowMode(cfg);
      this.emitHud();
      return;
    }

    this.world.root.visible = true;
    this.throwArena.group.visible = false;
    this.setCameraView(cfg.cameraView, false);
    this.requestPointerLock();

    if (cfg.mode === 'royale') {
      this.totalFighters = 8;
      this.stormRadius = 36;
      this.stormTargetRadius = 36;
      this.stormTimer = 14;
      this.world.setStormVisible(true);
      this.world.setStormRadius(this.stormRadius);

      // Spawn 7 rival AI Dogs around the island landmarks (village, bunker, tunnel, beach, river)
      const spawnPoints: [number, number][] = [
        [15, -3], // Bunker courtyard
        [-11, -13], // South tunnel portal
        [-11, -29], // North tunnel exit
        [16, 13], // Eastern house
        [-17, 13], // Western cottages
        [3, 23], // Southern sandy beach
        [9, -15], // Northern riverbank
      ];
      spawnPoints.forEach(([sx, sz], idx) => {
        const skin =
          cfg.dogSkin === 'random'
            ? ALL_DOG_SKINS[idx % ALL_DOG_SKINS.length]
            : cfg.dogSkin;
        const startWeapon: WeaponId = idx % 3 === 0 ? 'fishgun' : idx % 4 === 0 ? 'shotgun' : 'none';
        this.spawnEnemyDog(sx, sz, skin, false, {
          weapon: startWeapon,
          armor: idx % 3 === 1,
          boots: false,
          helmet: idx % 2 === 0,
        });
      });

      // Drop starter Supply Crates nearby so player can immediately loot a 3D weapon!
      this.spawnLootCrate(-1.5, 6.2, 'fishgun');
      this.spawnLootCrate(-8.2, 1.5, 'sword');
      this.spawnLootCrate(2.4, 3.5, 'armor');
      this.spawnLootCrate(-10.5, -9.5, 'shotgun');
      this.spawnLootCrate(14.0, -2.2, 'bazooka');
      this.spawnLootCrate(-6.5, 19.5, 'boots');
      this.showToast('🏆 Battle Royale 3D! Nhặt hòm trang bị & sinh tồn Top 1!');
    } else if (cfg.mode === 'combat') {
      this.totalFighters = 0;
      this.world.setStormVisible(false);
      this.spawnCombatWave(1);
      this.spawnLootCrate(-1.0, 6.5, 'fishgun');
      this.spawnLootCrate(-8.0, 2.0, 'armor');
      this.showToast('⚔️ Đấu Đợt 1 — Bảo vệ làng trước bầy Chó!');
    } else {
      // Classic Fish Catch 3D
      this.totalFighters = 0;
      this.world.setStormVisible(false);
      for (let i = 0; i < 10; i++) {
        this.spawnFish();
      }
      // 2 playful patrolling dogs to dodge or stun with yarn!
      const s1 = cfg.dogSkin === 'random' ? 'shiba' : cfg.dogSkin;
      const s2 = cfg.dogSkin === 'random' ? 'husky' : cfg.dogSkin;
      this.spawnEnemyDog(11, 5, s1, false, { weapon: 'none', armor: false, boots: false, helmet: false });
      this.spawnEnemyDog(-13, 12, s2, false, { weapon: 'none', armor: false, boots: false, helmet: false });
      this.showToast('🐟 Bắt thật nhiều cá vàng 3D và né giọt nước rơi!');
    }

    this.emitHud();
  }

  public togglePause() {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.clearInputs();
      this.exitPointerLock();
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.clearInputs();
      if (this.config.mode === 'throw') {
        this.exitPointerLock();
      } else {
        this.requestPointerLock();
      }
      this.clock.getDelta();
      this.emitHud();
    }
  }

  public returnToMenu() {
    this.clearInputs();
    this.releasePointerLock();
    this.setupMenuShowcase();
    this.emitHud();
  }

  public setVirtualInput(dir: 'up' | 'down' | 'left' | 'right', active: boolean) {
    this.virtualInput[dir] = active;
  }

  private pickRandomDogSkin(): DogSkinId {
    if (this.config.dogSkin !== 'random') return this.config.dogSkin;
    return ALL_DOG_SKINS[Math.floor(Math.random() * ALL_DOG_SKINS.length)];
  }

  private spawnEnemyDog(
    x: number,
    z: number,
    skin: DogSkinId,
    isBoss: boolean,
    gear: GearLoadout,
  ) {
    const rig = buildDogCharacter(this.textures);
    applyDogAppearance(rig, skin, gear, this.textures);
    const y = walkableHeightAt(x, z);
    rig.root.position.set(x, y, z);

    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(x, y + 0.04, z);

    this.dynamicGroup.add(rig.root, shadow);

    const maxHp = isBoss ? 220 + this.wave * 35 : this.config.mode === 'royale' ? 110 : 85 + this.wave * 15;
    const id = this.nextEntityId++;
    const name = isBoss ? `👑 Boss ${DOG_TITLES[skin]} (Đợt ${this.wave})` : `${DOG_TITLES[skin]} #${id}`;

    this.enemies.push({
      id,
      name,
      skin,
      rig,
      shadow,
      pos: new THREE.Vector3(x, y, z),
      vel: new THREE.Vector3(),
      yaw: Math.random() * Math.PI * 2,
      hp: maxHp,
      maxHp,
      isBoss,
      transformed: isBoss,
      gear: { ...gear },
      stunTimer: 0,
      attackCd: 0.9 + Math.random() * 0.6,
      attackAnimTimer: 0,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      stateLabel: 'Đang tuần tra',
      hitFlash: 0,
      hurtTimer: 0,
      alive: true,
    });
  }

  private spawnCombatWave(waveNum: number) {
    this.wave = waveNum;
    const isBossWave = waveNum % 2 === 0;
    const count = isBossWave ? 1 + Math.min(3, Math.floor(waveNum / 2)) : 2 + Math.min(4, waveNum);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const dist = 14 + Math.random() * 8;
      const sx = THREE.MathUtils.clamp(this.playerPos.x + Math.cos(angle) * dist, -28, 28);
      const sz = THREE.MathUtils.clamp(this.playerPos.z + Math.sin(angle) * dist, -26, 26);
      const boss = isBossWave && i === 0;
      const skin = boss ? 'lava' : this.pickRandomDogSkin();
      const weapon: WeaponId = boss
        ? 'bazooka'
        : waveNum >= 2 && i % 2 === 0
          ? 'fishgun'
          : 'none';
      this.spawnEnemyDog(sx, sz, skin, boss, {
        weapon,
        armor: boss || waveNum >= 3,
        boots: false,
        helmet: boss,
      });
    }
    if (isBossWave) {
      gameAudio.dogHowl(true);
    }
    this.showToast(
      isBossWave
        ? `🐺 CẢNH BÁO BOSS ĐỢT ${waveNum}! Sói Dung Nham xuất hiện!`
        : `⚔️ Đợt ${waveNum} — ${count} Chó chiến binh đang kéo tới!`,
    );
  }

  private spawnLootCrate(
    x?: number,
    z?: number,
    forcedKind?: LootDrop['kind'],
  ) {
    if (this.lootDrops.length >= 10) return;
    let lx = x;
    let lz = z;
    if (lx === undefined || lz === undefined) {
      const r = Math.random() * Math.min(24, this.stormRadius - 4);
      const a = Math.random() * Math.PI * 2;
      lx = Math.cos(a) * r;
      lz = Math.sin(a) * r;
    }
    const ly = walkableHeightAt(lx, lz);

    const kinds: LootDrop['kind'][] = [
      'fishgun',
      'shotgun',
      'sword',
      'bazooka',
      'armor',
      'boots',
      'helmet',
      'medkit',
    ];
    const kind = forcedKind ?? kinds[Math.floor(Math.random() * kinds.length)];
    const labels: Record<LootDrop['kind'], string> = {
      fishgun: '🔫 Súng Cá SMG',
      shotgun: '💥 Shotgun',
      sword: '⚔️ Kiếm Ánh Sáng',
      bazooka: '🚀 Bazooka',
      armor: '🛡️ Giáp Khiên (+60)',
      boots: '👢 Giày Thần Tốc',
      helmet: '👑 Mũ Chiến Binh',
      medkit: '🐟 Cá Hồi Máu (+35 HP)',
    };

    const mesh = createLootCrateMesh();
    mesh.scale.setScalar(1.15);
    mesh.position.set(lx, ly, lz);

    const ringColor =
      kind === 'bazooka' || kind === 'sword'
        ? 0xf59e0b
        : kind === 'medkit'
          ? 0x22c55e
          : 0x38bdf8;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 0.85, 24),
      new THREE.MeshBasicMaterial({
        color: ringColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(lx, ly + 0.06, lz);

    this.dynamicGroup.add(mesh, ring);
    this.lootDrops.push({
      id: this.nextEntityId++,
      mesh,
      ring,
      pos: new THREE.Vector3(lx, ly, lz),
      kind,
      label: labels[kind],
    });
  }

  private spawnFish() {
    if (this.fishes.length >= 14) return;
    const a = Math.random() * Math.PI * 2;
    const r = 4 + Math.random() * 24;
    const fx = Math.cos(a) * r;
    const fz = Math.sin(a) * r;
    const fy = walkableHeightAt(fx, fz) + 0.65;
    const golden = Math.random() < 0.25;

    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: golden ? 0xfacc15 : 0x38bdf8,
      emissive: golden ? 0xd97706 : 0x0284c7,
      emissiveIntensity: 0.75,
      metalness: 0.5,
      roughness: 0.25,
    });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), mat);
    body.scale.set(0.55, 0.75, 1.55);
    group.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.35, 4), mat);
    tail.rotation.x = Math.PI / 2;
    tail.position.z = -0.45;
    group.add(tail);
    group.position.set(fx, fy, fz);

    this.dynamicGroup.add(group);
    this.fishes.push({
      mesh: group,
      pos: new THREE.Vector3(fx, fy, fz),
      golden,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private spawnRainHazard() {
    if (this.rains.length >= 6) return;
    const rx = this.playerPos.x + (Math.random() - 0.5) * 14;
    const rz = this.playerPos.z + (Math.random() - 0.5) * 14;
    const groundY = walkableHeightAt(rx, rz);

    const drop = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.85, 10),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.8,
        roughness: 0.15,
      }),
    );
    drop.position.set(rx, groundY + 14, rz);

    const warning = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.78, 20),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    );
    warning.rotation.x = -Math.PI / 2;
    warning.position.set(rx, groundY + 0.06, rz);

    this.dynamicGroup.add(drop, warning);
    this.rains.push({ drop, warning, x: rx, z: rz, y: groundY + 14, groundY, speed: 12.5 });
  }

  private spawnBurst(pos: THREE.Vector3, colorHex: number, maxScale: number, maxAge = 0.34) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 12, 10),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      }),
    );
    mesh.position.copy(pos);
    this.dynamicGroup.add(mesh);
    this.bursts.push({ mesh, age: 0, maxAge, maxScale });
  }

  private pushKillFeed(text: string, tone: KillFeedItem['tone']) {
    this.killFeed = [{ id: this.nextEntityId++, text, tone }, ...this.killFeed].slice(0, 4);
  }

  private showToast(text: string, duration = 2.6) {
    this.toastText = text;
    this.toastTimer = duration;
  }

  private addScore(points: number) {
    this.score += Math.round(points * this.combo);
    if (this.score > this.highScore) {
      this.highScore = this.score;
      try {
        localStorage.setItem(HIGH_SCORE_KEY, String(this.highScore));
      } catch {
        // ignore
      }
    }
  }

  private bumpCombo() {
    this.combo = Math.min(8, this.combo + 1);
    this.comboTimer = 5.5;
  }

  private addTransformCharge(amount: number) {
    if (this.transformActive) return;
    this.transformCharge = Math.min(100, this.transformCharge + amount);
  }

  // --- Player Combat Actions (Keyboard + HUD Clickable) ---

  public triggerJump() {
    if (this.phase !== 'playing') return;
    if (this.playerJumpsLeft > 0) {
      const isDouble = this.playerJumpsLeft === 1;
      this.playerVel.y = isDouble ? 10.6 : 11.4;
      this.playerGrounded = false;
      this.playerJumpsLeft--;
      gameAudio.jump(isDouble);
      if (isDouble) {
        this.spawnBurst(this.playerPos, 0x38bdf8, 1.4, 0.22);
      }
    }
  }

  private findAimDirection(maxRange = 28): THREE.Vector3 {
    if (this.cameraView === 'first') {
      const cosP = Math.cos(this.fpPitch);
      const lookX = -Math.sin(this.camYaw) * cosP;
      const lookY = -Math.sin(this.fpPitch);
      const lookZ = -Math.cos(this.camYaw) * cosP;
      const eyeY = this.playerPos.y + (this.transformActive ? 1.85 : 1.52);

      // Subtle crosshair aim-assist toward an enemy centered near the reticle
      let bestDir: THREE.Vector3 | null = null;
      let bestScore = 0.945;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const dx = e.pos.x - this.playerPos.x;
        const dy = e.pos.y + 0.95 - eyeY;
        const dz = e.pos.z - this.playerPos.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < maxRange && dist > 0.2) {
          const nx = dx / dist;
          const ny = dy / dist;
          const nz = dz / dist;
          const dot = nx * lookX + ny * lookY + nz * lookZ;
          if (dot > bestScore) {
            bestScore = dot;
            bestDir = new THREE.Vector3(nx, ny, nz);
          }
        }
      }
      this.playerYaw = this.camYaw + Math.PI;
      return bestDir ?? new THREE.Vector3(lookX, lookY, lookZ).normalize();
    }

    // Third-person: auto-aim gently toward closest visible alive enemy in front cone, else use player facing
    let bestDir: THREE.Vector3 | null = null;
    let bestDist = maxRange;
    const forwardX = Math.sin(this.playerYaw);
    const forwardZ = Math.cos(this.playerYaw);

    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dx = e.pos.x - this.playerPos.x;
      const dz = e.pos.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < bestDist && dist > 0.1) {
        const dot = (dx * forwardX + dz * forwardZ) / dist;
        if (dot > 0.25 || dist < 6.5) {
          bestDist = dist;
          bestDir = new THREE.Vector3(dx / dist, 0, dz / dist);
        }
      }
    }
    if (bestDir) {
      this.playerYaw = Math.atan2(bestDir.x, bestDir.z);
      return bestDir;
    }
    return new THREE.Vector3(forwardX, 0, forwardZ).normalize();
  }

  public triggerFire() {
    if (this.phase !== 'playing') return;
    const weapon = this.playerGear.weapon;
    if (weapon === 'none') {
      this.triggerClaw();
      return;
    }
    if (this.fireCd > 0) return;

    const meta = WEAPON_META[weapon];
    const dmgMult = this.transformActive ? 1.5 : 1.0;
    const dir = this.findAimDirection(meta.range);
    this.fireCd = meta.cooldown;
    this.attackAnimTimer = 0.28;
    this.fpRecoil = 1.0;

    const originY =
      this.cameraView === 'first'
        ? this.playerPos.y + (this.transformActive ? 1.65 : 1.34)
        : this.playerPos.y + 0.95;
    const origin = new THREE.Vector3(
      this.playerPos.x + dir.x * 0.75,
      originY + dir.y * 0.45,
      this.playerPos.z + dir.z * 0.75,
    );

    if (weapon === 'sword') {
      gameAudio.sword();
      this.spawnBurst(origin, 0x38bdf8, 2.8, 0.22);
      this.damageEnemiesInArc(meta.range, meta.damage * dmgMult, 0.1, 'Kiếm Ánh Sáng');
    } else if (weapon === 'fishgun') {
      gameAudio.fishgun();
      this.spawnProjectile(origin, dir, 30, meta.damage * dmgMult, 'fish', 'player', 0, 'Mèo');
    } else if (weapon === 'shotgun') {
      gameAudio.shotgun();
      this.camShake = Math.max(this.camShake, 0.18);
      for (let i = -2; i <= 2; i++) {
        const spread = i * 0.11;
        const c = Math.cos(spread);
        const s = Math.sin(spread);
        const sDir = new THREE.Vector3(dir.x * c - dir.z * s, dir.y, dir.x * s + dir.z * c).normalize();
        this.spawnProjectile(origin, sDir, 26, meta.damage * dmgMult, 'pellet', 'player', 0, 'Mèo');
      }
    } else if (weapon === 'bazooka') {
      gameAudio.bazooka();
      this.camShake = Math.max(this.camShake, 0.28);
      this.spawnProjectile(origin, dir, 22, meta.damage * dmgMult, 'rocket', 'player', 0, 'Mèo');
    }
    gameAudio.catMeow('attack');

    this.weaponAmmo--;
    if (this.weaponAmmo <= 0) {
      this.playerGear.weapon = 'none';
      applyCatAppearance(this.playerRig, this.config.catSkin, this.config.catBreed, this.playerGear, this.textures);
      this.syncFpAppearance();
      this.showToast('Hết đạn! Hãy nhặt hòm trang bị mới.');
    }
    this.emitHud();
  }

  public triggerClaw() {
    if (this.phase !== 'playing' || this.clawCd > 0) return;
    const isNinja = this.config.catBreed === 'ninja';
    this.clawCd = isNinja ? 0.34 : 0.48;
    this.attackAnimTimer = 0.26;
    this.fpLeftSwipe = 1.0;
    gameAudio.claw();
    gameAudio.catMeow('attack');

    const dir = this.findAimDirection(4.2);
    const dmg = (isNinja ? 28 : 24) * (this.transformActive ? 1.5 : 1.0);
    const fxPos = this.playerPos.clone().add(new THREE.Vector3(dir.x * 1.1, 0.95, dir.z * 1.1));
    this.spawnBurst(fxPos, 0xfbbf24, 1.85, 0.18);
    this.damageEnemiesInArc(3.4, dmg, 0.0, 'Cào móng');
    this.emitHud();
  }

  public triggerYarn() {
    if (this.phase !== 'playing' || this.yarnCd > 0) return;
    const isMage = this.config.catBreed === 'mage';
    this.yarnCd = isMage ? 1.6 : 2.4;
    this.attackAnimTimer = 0.25;
    this.fpLeftSwipe = 0.9;
    gameAudio.yarn();
    gameAudio.catMeow('attack');

    const dir = this.findAimDirection(22);
    const originY =
      this.cameraView === 'first'
        ? this.playerPos.y + (this.transformActive ? 1.62 : 1.32)
        : this.playerPos.y + 0.95;
    const origin = new THREE.Vector3(
      this.playerPos.x + dir.x * 0.7,
      originY + dir.y * 0.4,
      this.playerPos.z + dir.z * 0.7,
    );
    const dmg = (isMage ? 36 : 26) * (this.transformActive ? 1.4 : 1.0);
    this.spawnProjectile(origin, dir, 21, dmg, 'yarn', 'player', 0, 'Mèo');
    this.emitHud();
  }

  public triggerDash() {
    if (this.phase !== 'playing' || this.dashCd > 0) return;
    this.dashCd = this.config.catBreed === 'ninja' ? 2.2 : 3.0;
    this.dashTimer = 0.26;
    this.invulnTimer = Math.max(this.invulnTimer, 0.42);
    gameAudio.dash();
    gameAudio.catMeow('attack');
    this.spawnBurst(this.playerPos, 0x38bdf8, 2.0, 0.26);
    this.emitHud();
  }

  public triggerSummon() {
    if (this.phase !== 'playing' || this.summonCd > 0) return;
    if (this.allies.length >= 2) {
      this.showToast('Đã gọi tối đa 2 Mèo đồng đội!');
      return;
    }
    this.summonCd = 12;
    gameAudio.summon();
    gameAudio.catMeow('summon');
    window.setTimeout(() => gameAudio.catMeow('happy', 1.32), 230);

    const rig = buildCatCharacter(this.textures);
    applyCatAppearance(
      rig,
      this.config.catSkin === 'classic' ? 'sakura' : 'classic',
      'ninja',
      { weapon: 'sword', armor: true, boots: false, helmet: false },
      this.textures,
    );
    const ax = this.playerPos.x + Math.cos(this.playerYaw) * 1.8;
    const az = this.playerPos.z - Math.sin(this.playerYaw) * 1.8;
    const ay = walkableHeightAt(ax, az);
    rig.root.position.set(ax, ay, az);
    rig.root.scale.setScalar(0.86);

    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(ax, ay + 0.04, az);

    this.dynamicGroup.add(rig.root, shadow);
    this.allies.push({
      id: this.nextEntityId++,
      rig,
      shadow,
      pos: new THREE.Vector3(ax, ay, az),
      yaw: this.playerYaw,
      life: 18,
      attackCd: 0.4,
      attackAnimTimer: 0,
    });
    this.spawnBurst(new THREE.Vector3(ax, ay + 0.8, az), 0x38bdf8, 2.2, 0.35);
    this.showToast('🐱 Đã gọi Mèo Đồng Đội hỗ trợ!');
    this.emitHud();
  }

  public triggerTransform() {
    if (this.phase !== 'playing') return;
    if (this.transformActive) return;
    if (this.transformCharge < 100) {
      if (this.elapsed - this.lastTransformToastAt >= 0.75) {
        this.lastTransformToastAt = this.elapsed;
        this.showToast(`⚡ Chưa đủ 100% nộ biến hình! (${Math.floor(this.transformCharge)}%)`);
        this.emitHud();
      }
      return;
    }
    this.transformCharge = 0;
    this.transformActive = true;
    this.transformTimer = 12.0;
    this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 25);
    this.camShake = Math.max(this.camShake, 0.35);
    gameAudio.transform();
    gameAudio.catRoar();
    this.spawnBurst(this.playerPos, 0xf59e0b, 4.0, 0.45);
    this.showToast('🐯 BIẾN HÌNH HỔ VƯƠNG SIÊU CẤP! (+50% Sát thương, +25 HP)');
    this.emitHud();
  }

  private damageEnemiesInArc(range: number, damage: number, minDot: number, weaponLabel: string) {
    const fx = Math.sin(this.playerYaw);
    const fz = Math.cos(this.playerYaw);
    let hitAny = false;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dx = e.pos.x - this.playerPos.x;
      const dz = e.pos.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= range) {
        const dot = dist < 0.01 ? 1 : (dx * fx + dz * fz) / dist;
        if (dot >= minDot || dist < 1.8) {
          this.damageEnemy(e, damage, 'Mèo', weaponLabel, true);
          // Knockback push
          if (dist > 0.01) {
            e.vel.x += (dx / dist) * 7.5;
            e.vel.z += (dz / dist) * 7.5;
          }
          hitAny = true;
        }
      }
    }
    if (hitAny) {
      this.camShake = Math.max(this.camShake, 0.14);
    }
  }

  private spawnProjectile(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    speed: number,
    damage: number,
    kind: Projectile['kind'],
    owner: 'player' | 'enemy',
    ownerId: number,
    ownerName: string,
  ) {
    let mesh: THREE.Object3D;
    if (kind === 'rocket') {
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.55, 10),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 }),
      );
      body.rotation.x = Math.PI / 2;
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.12, 0.25, 10),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.8 }),
      );
      tip.rotation.x = Math.PI / 2;
      tip.position.z = 0.36;
      g.add(body, tip);
      g.rotation.y = Math.atan2(dir.x, dir.z);
      mesh = g;
    } else if (kind === 'yarn') {
      mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 12, 10),
        new THREE.MeshStandardMaterial({
          color: this.config.catBreed === 'mage' ? 0xa855f7 : 0xf43f5e,
          emissive: this.config.catBreed === 'mage' ? 0x7e22ce : 0xbe123c,
          emissiveIntensity: 0.5,
          roughness: 0.65,
        }),
      );
    } else {
      const color =
        kind === 'fish'
          ? 0x38bdf8
          : kind === 'pellet'
            ? 0xfacc15
            : 0xf97316;
      mesh = new THREE.Mesh(
        new THREE.SphereGeometry(kind === 'pellet' ? 0.1 : 0.15, 10, 8),
        new THREE.MeshBasicMaterial({ color }),
      );
    }

    mesh.position.copy(origin);
    this.dynamicGroup.add(mesh);

    this.projectiles.push({
      mesh,
      pos: origin.clone(),
      vel: dir.clone().multiplyScalar(speed),
      owner,
      ownerId,
      ownerName,
      damage,
      radius: kind === 'rocket' ? 0.45 : kind === 'yarn' ? 0.38 : 0.26,
      life: kind === 'pellet' ? 0.65 : 1.8,
      kind,
    });
  }

  private damageEnemy(
    enemy: EnemyDog,
    rawDamage: number,
    attackerName: string,
    weaponLabel: string,
    isPlayerAttacker: boolean,
  ) {
    if (!enemy.alive) return;
    const dmg = enemy.gear.helmet ? rawDamage * 0.78 : rawDamage;
    enemy.hp = Math.max(0, enemy.hp - dmg);
    enemy.hitFlash = 0.16;
    enemy.hurtTimer = 0.45;
    gameAudio.hit();

    if (isPlayerAttacker) {
      this.addScore(15);
      this.addTransformCharge(12);
    }

    if (enemy.hp <= 0) {
      enemy.alive = false;
      this.dynamicGroup.remove(enemy.rig.root, enemy.shadow);
      this.spawnBurst(enemy.pos.clone().add(new THREE.Vector3(0, 0.9, 0)), 0xf97316, 3.0, 0.38);
      gameAudio.ko();
      gameAudio.dogWhimper(enemy.isBoss);

      // Drop loot crate when enemy is eliminated
      if (Math.random() < 0.7) {
        this.spawnLootCrate(enemy.pos.x, enemy.pos.z);
      }

      if (isPlayerAttacker) {
        this.koCount++;
        this.bumpCombo();
        this.addScore(enemy.isBoss ? 350 : 120);
        this.addTransformCharge(26);
        this.pushKillFeed(`🐱 Bạn hạ ${enemy.name} (${weaponLabel})`, 'player');
      } else {
        this.pushKillFeed(`⚔️ ${attackerName} hạ ${enemy.name}`, attackerName === 'Vòng Bo' ? 'storm' : 'enemy');
      }

      this.checkWinOrNextWave();
    } else if (!enemy.transformed && enemy.hp <= enemy.maxHp * 0.35) {
      enemy.transformed = true;
      gameAudio.dogHowl(enemy.isBoss);
    } else if (dmg >= 28 || this.transformActive) {
      gameAudio.dogWhimper(enemy.isBoss);
    }
  }

  private damagePlayer(rawDamage: number, sourceLabel: string) {
    if (this.phase !== 'playing' || this.invulnTimer > 0) return;

    let dmg = this.playerGear.helmet ? rawDamage * 0.75 : rawDamage;
    if (this.playerShield > 0) {
      const absorbed = Math.min(this.playerShield, dmg);
      this.playerShield -= absorbed;
      dmg -= absorbed;
    }

    if (dmg > 0) {
      this.playerHp = Math.max(0, this.playerHp - dmg);
      this.invulnTimer = sourceLabel === 'Vòng Bo' ? 0.55 : 0.7;
      this.playerHurtTimer = 0.45;
      this.camShake = Math.max(this.camShake, 0.26);
      gameAudio.hurt();
      gameAudio.catMeow('hurt');
    }

    if (this.playerHp <= 0) {
      const aliveEnemies = this.enemies.filter((e) => e.alive).length;
      this.placement = aliveEnemies + 1;
      this.phase = 'gameover';
      this.releasePointerLock();
      this.fpRig.visible = false;
      this.playerRig.root.visible = true;
      gameAudio.gameOver();
      this.pushKillFeed(`💥 Bạn bị hạ bởi ${sourceLabel}`, 'enemy');
      this.emitHud();
    }
  }

  private checkWinOrNextWave() {
    const aliveEnemies = this.enemies.filter((e) => e.alive);
    if (this.config.mode === 'royale' && aliveEnemies.length === 0) {
      this.placement = 1;
      this.addScore(500);
      this.phase = 'victory';
      this.releasePointerLock();
      this.fpRig.visible = false;
      this.playerRig.root.visible = true;
      gameAudio.victory();
      gameAudio.catMeow('victory');
      this.showToast('🏆 TOP 1 VICTORY ROYALE! Mèo thống trị hòn đảo 3D!', 5);
      this.emitHud();
    } else if (this.config.mode === 'combat' && aliveEnemies.length === 0) {
      this.addScore(200);
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 20);
      this.spawnLootCrate(this.playerPos.x + 2.2, this.playerPos.z + 2.2);
      this.spawnCombatWave(this.wave + 1);
      this.emitHud();
    }
  }

  private resolveObstacles(pos: THREE.Vector3, radius = 0.65) {
    for (const h of HOUSE_COLLIDERS) {
      const dx = pos.x - h.x;
      const dz = pos.z - h.z;
      const dist = Math.hypot(dx, dz);
      const minD = h.radius + radius;
      if (dist < minD && dist > 0.001) {
        const push = minD - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      }
    }
    pos.x = THREE.MathUtils.clamp(pos.x, -36, 36);
    pos.z = THREE.MathUtils.clamp(pos.z, -35, 41);
  }

  private updatePlayer(dt: number) {
    // Cooldowns
    this.fireCd = Math.max(0, this.fireCd - dt);
    this.clawCd = Math.max(0, this.clawCd - dt);
    this.yarnCd = Math.max(0, this.yarnCd - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.summonCd = Math.max(0, this.summonCd - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.attackAnimTimer = Math.max(0, this.attackAnimTimer - dt);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    if (this.transformActive) {
      this.transformTimer -= dt;
      if (this.transformTimer <= 0) {
        this.transformActive = false;
        this.showToast('Hết thời gian Biến hình Siêu Cấp');
      }
    }

    // Input direction relative to camera yaw (tracked by layout/IME-independent e.code)
    const fInput =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.virtualInput.up ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.virtualInput.down ? 1 : 0);
    const rInput =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.virtualInput.right ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.virtualInput.left ? 1 : 0);

    const baseSpeed =
      (this.config.catBreed === 'ninja' ? 10.6 : 9.2) *
      (this.playerGear.boots ? 1.28 : 1.0) *
      (this.transformActive ? 1.22 : 1.0);

    let moving = false;
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      const dashSpeed = baseSpeed * 2.35;
      this.playerPos.x += Math.sin(this.playerYaw) * dashSpeed * dt;
      this.playerPos.z += Math.cos(this.playerYaw) * dashSpeed * dt;
      moving = true;
    } else if (fInput !== 0 || rInput !== 0) {
      moving = true;
      // Camera forward on XZ plane
      const camForwardX = -Math.sin(this.camYaw);
      const camForwardZ = -Math.cos(this.camYaw);
      const camRightX = Math.cos(this.camYaw);
      const camRightZ = -Math.sin(this.camYaw);

      let mx = camForwardX * fInput + camRightX * rInput;
      let mz = camForwardZ * fInput + camRightZ * rInput;
      const len = Math.hypot(mx, mz) || 1;
      mx /= len;
      mz /= len;

      const nextX = this.playerPos.x + mx * baseSpeed * dt;
      const nextZ = this.playerPos.z + mz * baseSpeed * dt;
      if (walkableHeightAt(nextX, nextZ) < 6.8) {
        this.playerPos.x = nextX;
        this.playerPos.z = nextZ;
      }

      if (this.cameraView === 'third') {
        const targetYaw = Math.atan2(mx, mz);
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * Math.min(1, dt * 14);
      }
    }

    if (this.cameraView === 'first') {
      // Align cat facing, dash, and minimap arrow with FPS camera look direction
      this.playerYaw = this.camYaw + Math.PI;
    }

    this.resolveObstacles(this.playerPos, 0.72);

    // Gravity & Jump Physics
    const groundY = walkableHeightAt(this.playerPos.x, this.playerPos.z);
    this.playerVel.y -= 28 * dt;
    this.playerPos.y += this.playerVel.y * dt;

    if (this.playerPos.y <= groundY) {
      this.playerPos.y = groundY;
      this.playerVel.y = 0;
      this.playerGrounded = true;
      this.playerJumpsLeft = 2;
    } else {
      this.playerGrounded = false;
    }

    // Advance FPS walk head-bob and decay hand animations
    if (moving && this.playerGrounded) {
      this.fpWalkBob += dt * (this.playerGear.boots ? 13.5 : 10.8);
    }
    this.fpRecoil = Math.max(0, this.fpRecoil - dt * 5.2);
    this.fpLeftSwipe = Math.max(0, this.fpLeftSwipe - dt * 4.8);

    // Check 4 Jump Pads
    for (const [jpx, jpz] of JUMP_PAD_COORDS) {
      if (Math.hypot(this.playerPos.x - jpx, this.playerPos.z - jpz) < 1.35 && this.playerPos.y - groundY < 0.7) {
        this.playerVel.y = 17.5;
        this.playerGrounded = false;
        this.playerJumpsLeft = 1;
        gameAudio.jumpPad();
        this.spawnBurst(new THREE.Vector3(jpx, groundY + 0.5, jpz), 0x22d3ee, 2.2, 0.3);
      }
    }

    // Update 3D Player Rig (hidden in FPS so cat head never clips camera)
    this.playerRig.root.visible = this.cameraView === 'third';
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerShadow.position.set(this.playerPos.x, groundY + 0.05, this.playerPos.z);

    this.playerHurtTimer = Math.max(0, this.playerHurtTimer - dt);
    if (this.cameraView === 'third') {
      const animAction: CharacterActionId | 'hurt' =
        this.playerHurtTimer > 0
          ? 'hurt'
          : this.dashTimer > 0
            ? 'dash'
            : this.attackAnimTimer > 0
              ? 'attack'
              : moving
                ? 'run'
                : 'idle';

      updateCharacterAnimation(this.playerRig, this.elapsed, dt, {
        bipedal: true,
        transformed: this.transformActive,
        action: animAction,
        weapon: this.playerGear.weapon,
        hurtIntensity: Math.min(1, this.playerHurtTimer / 0.35),
      });
    }
  }

  private updateEnemies(dt: number) {
    for (const e of this.enemies) {
      if (!e.alive) continue;

      e.attackCd = Math.max(0, e.attackCd - dt);
      e.attackAnimTimer = Math.max(0, e.attackAnimTimer - dt);
      e.hurtTimer = Math.max(0, e.hurtTimer - dt);

      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        e.rig.coatMat.emissive.setHex(e.hitFlash > 0 ? 0xff4444 : e.skin === 'lava' ? 0xff5500 : 0x000000);
        e.rig.coatMat.emissiveIntensity = e.hitFlash > 0 ? 0.9 : e.skin === 'lava' ? 1.4 : 0;
      }

      // Apply knockback velocity decay
      if (e.vel.lengthSq() > 0.01) {
        e.pos.x += e.vel.x * dt;
        e.pos.z += e.vel.z * dt;
        e.vel.multiplyScalar(Math.max(0, 1 - dt * 8));
      }

      let moving = false;

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        e.stateLabel = '💫 Choáng cuộn len';
      } else {
        // Choose target: Stay inside Storm Ring first, else loot nearby crate, else hunt player / rival dog
        const distCenter = Math.hypot(e.pos.x, e.pos.z);
        const outsideStorm = this.config.mode === 'royale' && distCenter > this.stormRadius - 2.5;

        let targetX = this.playerPos.x;
        let targetZ = this.playerPos.z;
        let targetEnemy: EnemyDog | null = null;
        let targetIsLoot = false;

        if (outsideStorm) {
          targetX = 0;
          targetZ = 0;
          e.stateLabel = '🌀 Chạy vào vòng bo';
        } else {
          // Check for nearby loot crate if unarmed
          let nearestLoot: LootDrop | null = null;
          let lootDist = e.gear.weapon === 'none' ? 11 : 5;
          for (const l of this.lootDrops) {
            const d = Math.hypot(l.pos.x - e.pos.x, l.pos.z - e.pos.z);
            if (d < lootDist) {
              lootDist = d;
              nearestLoot = l;
            }
          }

          if (nearestLoot) {
            targetX = nearestLoot.pos.x;
            targetZ = nearestLoot.pos.z;
            targetIsLoot = true;
            e.stateLabel = '📦 Nhặt trang bị';
          } else {
            // In Battle Royale, Dogs can also fight other nearby rival Dogs!
            let bestDist = Math.hypot(this.playerPos.x - e.pos.x, this.playerPos.z - e.pos.z);
            if (this.config.mode === 'royale') {
              for (const other of this.enemies) {
                if (!other.alive || other.id === e.id) continue;
                const d = Math.hypot(other.pos.x - e.pos.x, other.pos.z - e.pos.z);
                if (d < bestDist - 3.5 && d < 14) {
                  bestDist = d;
                  targetEnemy = other;
                  targetX = other.pos.x;
                  targetZ = other.pos.z;
                }
              }
            }
            e.stateLabel = e.isBoss ? '🐺 Sói Boss truy đuổi' : e.gear.weapon !== 'none' ? '🔫 Đang ngắm bắn' : '🎯 Đang truy đuổi';
          }
        }

        const dx = targetX - e.pos.x;
        const dz = targetZ - e.pos.z;
        const dist = Math.hypot(dx, dz) || 0.001;
        e.yaw = Math.atan2(dx, dz);

        const moveSpeed = (e.isBoss ? 5.9 : 5.2) * (e.gear.boots ? 1.2 : 1.0);
        const hasGun = e.gear.weapon === 'fishgun' || e.gear.weapon === 'shotgun' || e.gear.weapon === 'bazooka';
        const stopDist = targetIsLoot ? 0.5 : hasGun ? 8.5 : 1.9;

        if (dist > stopDist) {
          const nx = e.pos.x + (dx / dist) * moveSpeed * dt;
          const nz = e.pos.z + (dz / dist) * moveSpeed * dt;
          if (walkableHeightAt(nx, nz) < 6.4) {
            e.pos.x = nx;
            e.pos.z = nz;
            moving = true;
          }
        } else if (!targetIsLoot && !outsideStorm) {
          // Tactical sidestep strafe when in firing range
          const sx = (-dz / dist) * e.strafeDir * moveSpeed * 0.45 * dt;
          const sz = (dx / dist) * e.strafeDir * moveSpeed * 0.45 * dt;
          e.pos.x += sx;
          e.pos.z += sz;
          moving = true;
        }

        // Occasional close-range growl / boss intimidation
        if (!targetIsLoot && !outsideStorm && dist < 7.0 && (e.isBoss || Math.random() < dt * 0.45)) {
          gameAudio.dogGrowl(e.isBoss);
        }

        // Combat attack when in range
        if (!targetIsLoot && !outsideStorm && e.attackCd <= 0) {
          if (hasGun && dist < 17) {
            e.attackCd = e.gear.weapon === 'bazooka' ? 2.6 : 1.65;
            e.attackAnimTimer = 0.28;
            gameAudio.dogBark(e.isBoss);
            const origin = new THREE.Vector3(
              e.pos.x + (dx / dist) * 0.8,
              e.pos.y + 1.0,
              e.pos.z + (dz / dist) * 0.8,
            );
            const dir = new THREE.Vector3(dx / dist, 0, dz / dist);
            const kind = e.gear.weapon === 'bazooka' ? 'rocket' : 'dogshot';
            const dmg = e.gear.weapon === 'bazooka' ? 22 : 11;
            this.spawnProjectile(origin, dir, kind === 'rocket' ? 15 : 19, dmg, kind, 'enemy', e.id, e.name);
          } else if (dist < 2.4) {
            e.attackCd = e.isBoss ? 1.15 : 1.35;
            e.attackAnimTimer = 0.3;
            gameAudio.dogBark(e.isBoss);
            const meleeDmg = e.isBoss ? 18 : 11;
            if (targetEnemy) {
              this.damageEnemy(targetEnemy, meleeDmg * 1.4, e.name, 'Cắn', false);
            } else {
              this.damagePlayer(meleeDmg, e.name);
            }
          }
        }
      }

      // Storm damage to rival dogs in Battle Royale
      if (this.config.mode === 'royale') {
        const distCenter = Math.hypot(e.pos.x, e.pos.z);
        if (distCenter > this.stormRadius + 0.5) {
          e.hp -= 6.5 * dt;
          if (e.hp <= 0) {
            this.damageEnemy(e, 999, 'Vòng Bo', 'Vòng Bo', false);
            continue;
          }
        }
      }

      this.resolveObstacles(e.pos, 0.72);
      e.pos.y = walkableHeightAt(e.pos.x, e.pos.z);
      e.rig.root.position.copy(e.pos);
      e.rig.root.rotation.y = e.yaw;
      e.shadow.position.set(e.pos.x, e.pos.y + 0.05, e.pos.z);

      const action: CharacterActionId | 'hurt' =
        e.hurtTimer > 0 ? 'hurt' : e.attackAnimTimer > 0 ? 'attack' : moving ? 'run' : 'idle';
      updateCharacterAnimation(e.rig, this.elapsed + e.id * 0.4, dt, {
        bipedal: e.gear.weapon !== 'none' || e.isBoss,
        transformed: e.transformed,
        action,
        weapon: e.gear.weapon,
        hurtIntensity: Math.min(1, e.hurtTimer / 0.35),
      });
    }
  }

  private updateAllies(dt: number) {
    for (let i = this.allies.length - 1; i >= 0; i--) {
      const a = this.allies[i];
      a.life -= dt;
      a.attackCd = Math.max(0, a.attackCd - dt);
      a.attackAnimTimer = Math.max(0, a.attackAnimTimer - dt);

      if (a.life <= 0) {
        this.dynamicGroup.remove(a.rig.root, a.shadow);
        this.allies.splice(i, 1);
        continue;
      }

      // Find nearest enemy to attack, or follow player
      let nearest: EnemyDog | null = null;
      let bestDist = 20;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const d = Math.hypot(e.pos.x - a.pos.x, e.pos.z - a.pos.z);
        if (d < bestDist) {
          bestDist = d;
          nearest = e;
        }
      }

      const tx = nearest ? nearest.pos.x : this.playerPos.x + 1.8;
      const tz = nearest ? nearest.pos.z : this.playerPos.z - 1.5;
      const dx = tx - a.pos.x;
      const dz = tz - a.pos.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      a.yaw = Math.atan2(dx, dz);

      let moving = false;
      if (dist > (nearest ? 2.1 : 2.6)) {
        a.pos.x += (dx / dist) * 7.8 * dt;
        a.pos.z += (dz / dist) * 7.8 * dt;
        moving = true;
      } else if (nearest && a.attackCd <= 0) {
        a.attackCd = 0.72;
        a.attackAnimTimer = 0.26;
        this.damageEnemy(nearest, 22, 'Mèo Đồng Đội', 'Kiếm Đồng Đội', true);
      }

      a.pos.y = walkableHeightAt(a.pos.x, a.pos.z);
      a.rig.root.position.copy(a.pos);
      a.rig.root.rotation.y = a.yaw;
      a.shadow.position.set(a.pos.x, a.pos.y + 0.05, a.pos.z);

      updateCharacterAnimation(a.rig, this.elapsed + a.id, dt, {
        bipedal: true,
        transformed: false,
        action: a.attackAnimTimer > 0 ? 'attack' : moving ? 'run' : 'idle',
        weapon: 'sword',
      });
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      if (p.kind === 'yarn') {
        p.mesh.rotation.x += dt * 11;
        p.mesh.rotation.y += dt * 8;
      }

      let hit = false;

      // Check terrain/ground collision for angled FPS shots
      if (p.pos.y < walkableHeightAt(p.pos.x, p.pos.z) - 0.08) {
        hit = true;
      }

      // Check house obstacle collision (players can take cover behind houses!)
      if (!hit) {
        for (const h of HOUSE_COLLIDERS) {
          if (Math.hypot(p.pos.x - h.x, p.pos.z - h.z) < h.radius) {
            hit = true;
            break;
          }
        }
      }

      // Check entity hit
      if (!hit) {
        if (p.owner === 'player') {
          for (const e of this.enemies) {
            if (!e.alive) continue;
            if (
              Math.hypot(p.pos.x - e.pos.x, p.pos.z - e.pos.z) < 0.95 + p.radius &&
              Math.abs(p.pos.y - (e.pos.y + 0.95)) < 1.85
            ) {
              hit = true;
              if (p.kind === 'rocket') {
                this.triggerExplosion(p.pos, p.damage, 'player', 'Mèo');
              } else {
                const label = p.kind === 'yarn' ? 'Cuộn len' : p.kind === 'pellet' ? 'Shotgun' : 'Súng Cá';
                this.damageEnemy(e, p.damage, 'Mèo', label, true);
                if (p.kind === 'yarn') {
                  e.stunTimer = 2.2;
                  this.spawnBurst(p.pos, 0xa855f7, 1.8, 0.26);
                } else {
                  this.spawnBurst(p.pos, 0xfef08a, 1.1, 0.16);
                }
              }
              break;
            }
          }
        } else {
          // Enemy projectile can hit player OR other enemy dogs in Battle Royale!
          if (Math.hypot(p.pos.x - this.playerPos.x, p.pos.z - this.playerPos.z) < 0.9 + p.radius) {
            hit = true;
            if (p.kind === 'rocket') {
              this.triggerExplosion(p.pos, p.damage, 'enemy', p.ownerName);
            } else {
              this.damagePlayer(p.damage, p.ownerName);
              this.spawnBurst(p.pos, 0xf97316, 1.1, 0.18);
            }
          } else if (this.config.mode === 'royale') {
            for (const e of this.enemies) {
              if (!e.alive || e.id === p.ownerId) continue;
              if (Math.hypot(p.pos.x - e.pos.x, p.pos.z - e.pos.z) < 0.95 + p.radius) {
                hit = true;
                this.damageEnemy(e, p.damage * 1.4, p.ownerName, 'Súng', false);
                this.spawnBurst(p.pos, 0xf97316, 1.2, 0.18);
                break;
              }
            }
          }
        }
      }

      if (hit || p.life <= 0) {
        if (hit && p.kind === 'rocket' && p.life > 0) {
          // Ensure wall-hit rockets also explode
          this.triggerExplosion(p.pos, p.damage * 0.75, p.owner, p.ownerName);
        }
        this.dynamicGroup.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private triggerExplosion(
    center: THREE.Vector3,
    damage: number,
    owner: 'player' | 'enemy',
    ownerName: string,
  ) {
    gameAudio.explosion();
    this.camShake = Math.max(this.camShake, 0.42);
    this.spawnBurst(center, 0xf97316, 5.2, 0.42);
    this.spawnBurst(center, 0xfef08a, 3.2, 0.28);

    const blastRadius = 4.6;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.pos.x - center.x, e.pos.z - center.z);
      if (d < blastRadius) {
        const falloff = 1 - d / blastRadius;
        this.damageEnemy(e, damage * Math.max(0.35, falloff), ownerName, 'Bazooka', owner === 'player');
      }
    }
    if (owner === 'enemy') {
      const dp = Math.hypot(this.playerPos.x - center.x, this.playerPos.z - center.z);
      if (dp < blastRadius) {
        this.damagePlayer(damage * (1 - dp / blastRadius), ownerName);
      }
    }
  }

  private updateLootAndCollectibles(dt: number) {
    // Periodic loot crate drop in Royale & Combat
    if (this.config.mode !== 'classic') {
      this.lootSpawnTimer -= dt;
      if (this.lootSpawnTimer <= 0) {
        this.lootSpawnTimer = this.config.mode === 'royale' ? 7.5 : 10;
        this.spawnLootCrate();
      }
    }

    for (let i = this.lootDrops.length - 1; i >= 0; i--) {
      const l = this.lootDrops[i];
      l.mesh.rotation.y += dt * 1.4;
      l.mesh.position.y = l.pos.y + Math.sin(this.elapsed * 3 + l.id) * 0.14;
      l.ring.scale.setScalar(1 + Math.sin(this.elapsed * 4 + l.id) * 0.08);

      // Player pickup
      if (Math.hypot(this.playerPos.x - l.pos.x, this.playerPos.z - l.pos.z) < 1.55) {
        this.applyLootToPlayer(l);
        this.dynamicGroup.remove(l.mesh, l.ring);
        this.lootDrops.splice(i, 1);
        continue;
      }

      // Rival AI Dogs can also pick up crates!
      let takenByDog = false;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (Math.hypot(e.pos.x - l.pos.x, e.pos.z - l.pos.z) < 1.45) {
          if (l.kind === 'armor') e.gear.armor = true;
          else if (l.kind === 'boots') e.gear.boots = true;
          else if (l.kind === 'helmet') e.gear.helmet = true;
          else if (l.kind === 'medkit') e.hp = Math.min(e.maxHp, e.hp + 35);
          else e.gear.weapon = l.kind;
          applyDogAppearance(e.rig, e.skin, e.gear, this.textures);
          this.pushKillFeed(`📦 ${e.name} nhặt ${l.label}`, 'loot');
          takenByDog = true;
          break;
        }
      }
      if (takenByDog) {
        this.dynamicGroup.remove(l.mesh, l.ring);
        this.lootDrops.splice(i, 1);
      }
    }

    // Classic mode Fish + Falling Raindrops
    if (this.config.mode === 'classic') {
      this.fishSpawnTimer -= dt;
      if (this.fishSpawnTimer <= 0) {
        this.fishSpawnTimer = 2.0;
        this.spawnFish();
      }
      for (let i = this.fishes.length - 1; i >= 0; i--) {
        const f = this.fishes[i];
        f.mesh.rotation.y += dt * 2.4;
        f.mesh.position.y = f.pos.y + Math.sin(this.elapsed * 3.5 + f.bobPhase) * 0.22;
        if (Math.hypot(this.playerPos.x - f.pos.x, this.playerPos.z - f.pos.z) < 1.5) {
          gameAudio.pickup();
          if (f.golden) {
            gameAudio.catMeow('happy', 1.08);
          }
          this.bumpCombo();
          this.addScore(f.golden ? 100 : 35);
          this.addTransformCharge(f.golden ? 22 : 10);
          this.spawnBurst(f.pos, f.golden ? 0xfacc15 : 0x38bdf8, 1.6, 0.24);
          this.dynamicGroup.remove(f.mesh);
          this.fishes.splice(i, 1);
        }
      }

      this.rainSpawnTimer -= dt;
      if (this.rainSpawnTimer <= 0) {
        this.rainSpawnTimer = 1.1;
        this.spawnRainHazard();
      }
      for (let i = this.rains.length - 1; i >= 0; i--) {
        const r = this.rains[i];
        r.y -= r.speed * dt;
        r.drop.position.y = r.y;
        if (r.y <= r.groundY + 0.35) {
          if (Math.hypot(this.playerPos.x - r.x, this.playerPos.z - r.z) < 1.35) {
            this.damagePlayer(18, 'Giọt nước');
          }
          this.spawnBurst(new THREE.Vector3(r.x, r.groundY + 0.3, r.z), 0x38bdf8, 1.5, 0.22);
          this.dynamicGroup.remove(r.drop, r.warning);
          this.rains.splice(i, 1);
        }
      }
    }
  }

  private applyLootToPlayer(l: LootDrop) {
    gameAudio.pickup();
    gameAudio.catMeow('happy', 1.08);
    this.addScore(40);
    this.spawnBurst(l.pos.clone().add(new THREE.Vector3(0, 0.6, 0)), 0xfacc15, 2.0, 0.28);

    if (l.kind === 'armor') {
      this.playerGear.armor = true;
      this.playerShield = Math.min(100, this.playerShield + 60);
    } else if (l.kind === 'boots') {
      this.playerGear.boots = true;
    } else if (l.kind === 'helmet') {
      this.playerGear.helmet = true;
    } else if (l.kind === 'medkit') {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 35);
    } else {
      this.playerGear.weapon = l.kind;
      this.weaponAmmo = WEAPON_META[l.kind].ammo;
    }

    applyCatAppearance(
      this.playerRig,
      this.config.catSkin,
      this.config.catBreed,
      this.playerGear,
      this.textures,
    );
    this.syncFpAppearance();
    this.showToast(`Đã nhặt ${l.label}!`);
    this.emitHud();
  }

  private updateStorm(dt: number) {
    if (this.config.mode !== 'royale') return;

    this.stormTimer -= dt;
    if (this.stormTimer <= 0) {
      this.stormTimer = 14;
      this.stormTargetRadius = Math.max(7.5, this.stormTargetRadius - 6.5);
      this.showToast(`🌀 Vòng bo đang thu hẹp xuống ${Math.round(this.stormTargetRadius)}m!`);
    }
    this.stormRadius = THREE.MathUtils.damp(this.stormRadius, this.stormTargetRadius, 0.75, dt);
    this.world.setStormRadius(this.stormRadius);

    const playerDist = Math.hypot(this.playerPos.x, this.playerPos.z);
    if (playerDist > this.stormRadius) {
      this.stormDamageAccum += dt;
      if (this.stormDamageAccum >= 0.85) {
        this.stormDamageAccum = 0;
        this.damagePlayer(8, 'Vòng Bo');
      }
    } else {
      this.stormDamageAccum = 0;
    }
  }

  private updateBursts(dt: number) {
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.age += dt;
      const t = Math.min(1, b.age / b.maxAge);
      b.mesh.scale.setScalar(0.35 + t * b.maxScale);
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.82;
      if (b.age >= b.maxAge) {
        this.dynamicGroup.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
        this.bursts.splice(i, 1);
      }
    }
  }

  private updateCamera(dt: number) {
    if (this.phase === 'menu') {
      // Sweeping scenic orbit over the 3D Island & Village behind the Start Menu
      const a = this.elapsed * 0.14;
      this.camera.position.set(Math.sin(a) * 26 - 3, 16.5, Math.cos(a) * 28 + 4);
      this.camera.lookAt(-2, 1.6, 2);
      return;
    }

    // Gentle continuous rotation when cursor reaches left/right screen edge in free mouse-look mode
    if (this.phase === 'playing' && !this.pointerLocked && this.edgeTurnDir !== 0) {
      this.camYaw += this.edgeTurnDir * 2.1 * dt;
    }

    if (this.config.mode === 'throw') {
      this.fpRig.visible = false;
      this.camera.position.set(0, 4.9, 17.8);
      if (this.camShake > 0.005) {
        this.camera.position.x += (Math.random() - 0.5) * this.camShake;
        this.camera.position.y += (Math.random() - 0.5) * this.camShake;
        this.camShake = Math.max(0, this.camShake - dt * 1.4);
      }
      this.camera.lookAt(0, 3.2, 0);
      return;
    }

    if (this.cameraView === 'first' && this.phase === 'playing') {
      const eyeHeight = this.transformActive ? 1.85 : 1.52;
      const isMoving =
        this.keys.has('KeyW') ||
        this.keys.has('KeyS') ||
        this.keys.has('KeyA') ||
        this.keys.has('KeyD') ||
        this.keys.has('ArrowUp') ||
        this.keys.has('ArrowDown') ||
        this.keys.has('ArrowLeft') ||
        this.keys.has('ArrowRight') ||
        this.virtualInput.up ||
        this.virtualInput.down ||
        this.virtualInput.left ||
        this.virtualInput.right;
      const bobY = isMoving && this.playerGrounded ? Math.sin(this.fpWalkBob) * 0.055 : 0;
      const bobX = isMoving && this.playerGrounded ? Math.cos(this.fpWalkBob * 0.5) * 0.025 : 0;

      this.camera.position.set(
        this.playerPos.x + Math.cos(this.camYaw) * bobX,
        this.playerPos.y + eyeHeight + bobY,
        this.playerPos.z - Math.sin(this.camYaw) * bobX,
      );

      if (this.camShake > 0.005) {
        this.camera.position.x += (Math.random() - 0.5) * this.camShake * 0.45;
        this.camera.position.y += (Math.random() - 0.5) * this.camShake * 0.45;
        this.camShake = Math.max(0, this.camShake - dt * 1.6);
      }

      const cosP = Math.cos(this.fpPitch);
      _lookGoal.set(
        this.camera.position.x - Math.sin(this.camYaw) * cosP * 10,
        this.camera.position.y - Math.sin(this.fpPitch) * 10,
        this.camera.position.z - Math.cos(this.camYaw) * cosP * 10,
      );
      this.camera.lookAt(_lookGoal);

      // Animate 3D First-Person Cat Paws & Weapon Viewmodel
      this.fpRig.visible = true;
      const breath = Math.sin(this.elapsed * 2.6) * 0.009;
      const swayX = isMoving && this.playerGrounded ? Math.cos(this.fpWalkBob * 0.5) * 0.022 : 0;
      const swayY = isMoving && this.playerGrounded ? Math.abs(Math.sin(this.fpWalkBob * 0.5)) * 0.024 : 0;
      const jumpOffset = this.playerGrounded ? 0 : THREE.MathUtils.clamp(-this.playerVel.y * 0.006, -0.06, 0.05);

      const isSword = this.playerGear.weapon === 'sword';
      const recoil = this.fpRecoil;
      const swipe = this.fpLeftSwipe;

      // Left paw (claw / yarn lunge)
      const swipeCurve = Math.sin(swipe * Math.PI);
      this.fpLeftArm.position.set(
        -0.32 - swayX * 0.8 + swipeCurve * 0.22,
        -0.31 + breath - swayY + jumpOffset + swipeCurve * 0.08,
        -0.48 - swipeCurve * 0.24,
      );
      this.fpLeftArm.rotation.set(
        0.12 + swipeCurve * 0.35,
        -0.22 - swipeCurve * 0.55,
        0.14 - swipeCurve * 0.45,
      );

      // Right paw + equipped weapon recoil / sword slash
      if (isSword) {
        const slashCurve = Math.sin(recoil * Math.PI);
        this.fpRightArm.position.set(
          0.32 + swayX - slashCurve * 0.26,
          -0.29 + breath - swayY + jumpOffset + slashCurve * 0.06,
          -0.5 - slashCurve * 0.14,
        );
        this.fpRightArm.rotation.set(
          0.05 - slashCurve * 0.5,
          0.1 + slashCurve * 0.95,
          -0.06 + slashCurve * 0.75,
        );
        this.fpWeaponRig.slashArc.visible = recoil > 0.42;
        this.fpWeaponRig.muzzleFlash.visible = false;
      } else {
        this.fpRightArm.position.set(
          0.32 + swayX,
          -0.29 + breath - swayY + jumpOffset + recoil * 0.025,
          -0.5 + recoil * 0.12,
        );
        this.fpRightArm.rotation.set(
          0.05 + recoil * 0.22,
          0.1,
          -0.06,
        );
        this.fpWeaponRig.muzzleFlash.visible =
          this.playerGear.weapon !== 'none' && recoil > 0.65;
        this.fpWeaponRig.slashArc.visible = false;
      }
      return;
    }

    this.fpRig.visible = false;
    const horiz = Math.cos(this.camPitch) * this.camDist;
    const vert = Math.sin(this.camPitch) * this.camDist;

    _camGoal.set(
      this.playerPos.x + Math.sin(this.camYaw) * horiz,
      this.playerPos.y + vert + 1.35,
      this.playerPos.z + Math.cos(this.camYaw) * horiz,
    );
    _lookGoal.set(this.playerPos.x, this.playerPos.y + 1.15, this.playerPos.z);

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoal.x, 8, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoal.y, 8, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoal.z, 8, dt);

    if (this.camShake > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.camShake;
      this.camera.position.y += (Math.random() - 0.5) * this.camShake;
      this.camShake = Math.max(0, this.camShake - dt * 1.4);
    }

    this.camera.lookAt(_lookGoal);
  }

  private drawMinimap() {
    const canvas = this.minimapCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const half = w / 2;
    const scale = w / 86; // maps [-43..43] to [0..w]

    const toX = (wx: number) => half + wx * scale;
    const toY = (wz: number) => half + wz * scale;

    // Ocean background
    ctx.fillStyle = '#0c3b66';
    ctx.fillRect(0, 0, w, h);

    // Island landmass circle
    ctx.fillStyle = '#3f7d3a';
    ctx.beginPath();
    ctx.arc(half, half, 40 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Northern mountain zone
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.ellipse(toX(-4), toY(-24), 22 * scale, 9 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Winding river curve
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    for (let z = -25; z <= 38; z += 4) {
      const rx = toX(riverCenterX(z));
      const ry = toY(z);
      if (z === -25) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.stroke();

    // Tunnel & Bunker icons
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(toX(-11) - 3, toY(-22) - 5, 6, 10); // Tunnel
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(toX(21) - 4, toY(-3) - 4, 8, 8); // Bunker

    // Houses
    ctx.fillStyle = '#d97706';
    for (const hc of HOUSE_COLLIDERS) {
      ctx.fillRect(toX(hc.x) - 2.2, toY(hc.z) - 2.2, 4.4, 4.4);
    }

    // Loot crates
    ctx.fillStyle = '#facc15';
    for (const l of this.lootDrops) {
      ctx.fillRect(toX(l.pos.x) - 2, toY(l.pos.z) - 2, 4, 4);
    }

    // Fish in classic mode
    ctx.fillStyle = '#67e8f9';
    for (const f of this.fishes) {
      ctx.beginPath();
      ctx.arc(toX(f.pos.x), toY(f.pos.z), 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Storm ring
    if (this.config.mode === 'royale') {
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(half, half, this.stormRadius * scale, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Allies
    ctx.fillStyle = '#38bdf8';
    for (const a of this.allies) {
      ctx.beginPath();
      ctx.arc(toX(a.pos.x), toY(a.pos.z), 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Enemy Dogs
    for (const e of this.enemies) {
      if (!e.alive) continue;
      ctx.fillStyle = e.isBoss ? '#f59e0b' : '#ef4444';
      ctx.beginPath();
      ctx.arc(toX(e.pos.x), toY(e.pos.z), e.isBoss ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player Cat arrow
    const px = toX(this.playerPos.x);
    const py = toY(this.playerPos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-this.playerYaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(3.8, 4);
    ctx.lineTo(-3.8, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private getTargetDogHud(): HudSnapshot['targetDog'] {
    let best: EnemyDog | null = null;
    let bestDist = 24;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.isBoss) {
        best = e;
        break;
      }
      const d = Math.hypot(e.pos.x - this.playerPos.x, e.pos.z - this.playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    if (!best) return null;
    return {
      name: best.name,
      hp: Math.ceil(best.hp),
      maxHp: best.maxHp,
      stateLabel: best.stateLabel,
      isBoss: best.isBoss,
    };
  }

  // --- "Chọi nhau" (Fleabag vs Mutt 3D) Mode ---

  private clearThrowEntities() {
    if (this.throwDogRig) {
      this.dynamicGroup.remove(this.throwDogRig.root);
      this.throwDogRig = null;
    }
    if (this.throwDogShadow) {
      this.dynamicGroup.remove(this.throwDogShadow);
      this.throwDogShadow = null;
    }
    if (this.throwProjectile) {
      this.dynamicGroup.remove(this.throwProjectile.mesh);
      this.throwProjectile = null;
    }
    for (const ft of this.throwFloatingTexts) {
      this.dynamicGroup.remove(ft.sprite);
      (ft.sprite.material as THREE.SpriteMaterial).map?.dispose();
      ft.sprite.material.dispose();
    }
    this.throwFloatingTexts = [];
    this.throwCharging = false;
    this.throwChargePower = 0;
    this.throwChargeDir = 1;
    this.throwChargeSource = null;
    this.throwAiPhase = 'idle';
    this.throwAiTimer = 0;
    this.throwTurnDelay = 0;
    this.throwPendingAutoPower = null;
    this.throwAutoSecondDelay = 0;
  }

  private rollThrowWind(): number {
    // Wind in [-1.0, 1.0], quantized to 2 decimals
    return Math.round((Math.random() * 2 - 1) * 100) / 100;
  }

  private initThrowMode(cfg: GameConfig) {
    this.clearThrowEntities();

    this.cameraView = 'third';
    this.fpRig.visible = false;
    this.playerRig.root.visible = true;
    this.playerShadow.visible = true;
    this.camera.fov = 46;
    this.camera.updateProjectionMatrix();

    // Place Cat on left wooden crate facing +X
    this.playerPos.set(THROW_STAGE.catX, THROW_STAGE.catY, 0);
    this.playerYaw = Math.PI / 2;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerShadow.position.set(THROW_STAGE.catX, THROW_STAGE.catY + 0.04, 0);

    // Build single opponent Dog on right backyard facing -X
    const dogSkin: DogSkinId = cfg.dogSkin === 'random' ? 'classic' : cfg.dogSkin;
    const dogRig = buildDogCharacter(this.textures);
    applyDogAppearance(
      dogRig,
      dogSkin,
      { weapon: 'none', armor: false, boots: false, helmet: false },
      this.textures,
    );
    dogRig.root.position.set(THROW_STAGE.dogX, THROW_STAGE.dogY, 0);
    dogRig.root.rotation.y = -Math.PI / 2;

    const dogShadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    dogShadow.rotation.x = -Math.PI / 2;
    dogShadow.position.set(THROW_STAGE.dogX, THROW_STAGE.dogY + 0.04, 0);

    this.dynamicGroup.add(dogRig.root, dogShadow);
    this.throwDogRig = dogRig;
    this.throwDogShadow = dogShadow;
    this.throwDogHitFlash = 0;
    this.throwCatHitFlash = 0;
    this.throwDogHurtTimer = 0;
    this.throwCatHurtTimer = 0;
    this.throwDogRecoil = 0;
    this.throwCatRecoil = 0;
    this.throwDogHopY = 0;
    this.throwDogHopVel = 0;
    this.throwCatHopY = 0;
    this.throwCatHopVel = 0;
    this.throwDogAnimTimer = 0;
    this.throwCatAnimTimer = 0;

    this.throwCatHp = this.throwMaxHp;
    this.throwDogHp = this.throwMaxHp;
    this.throwTurn = 'cat';
    this.throwWind = this.rollThrowWind();
    this.throwCatSkills = { x2: true, power: true, stink: true, heal: true };
    this.throwDogSkills = { x2: true, power: true, stink: true, heal: true };
    this.throwActiveSkill = null;
    this.throwShotsLeft = 1;
    this.throwTurnDelay = 0;
    this.throwAiPhase = 'idle';
    this.throwStatusText = '🐱 Lượt của Mèo — Giữ Chuột trái hoặc Space để ném!';

    // Frame side-view stage immediately
    this.camera.position.set(0, 4.9, 17.8);
    this.camera.lookAt(0, 3.2, 0);

    this.showToast(
      cfg.throwSubMode === 'pvp'
        ? '🎯 Chọi nhau 2 Người! Mèo ném trước — Canh gió WIND!'
        : '🎯 Chọi nhau 3D! Giữ Chuột trái nạp lực ném qua tường!',
      3.0,
    );
  }

  private canHumanThrowNow(): boolean {
    if (this.phase !== 'playing' || this.config.mode !== 'throw') return false;
    if (this.throwProjectile || this.throwTurnDelay > 0 || this.throwPendingAutoPower !== null) return false;
    return this.throwTurn === 'cat' || this.config.throwSubMode === 'pvp';
  }

  public useThrowSkill(side: 'cat' | 'dog', skill: ThrowSkillId) {
    if (this.phase !== 'playing' || this.config.mode !== 'throw') return;
    if (this.throwProjectile || this.throwTurnDelay > 0 || this.throwCharging) return;
    if (side !== this.throwTurn) return;
    if (side === 'dog' && this.config.throwSubMode === 'ai') return;
    this.activateThrowSkill(side, skill);
  }

  private activateThrowSkill(side: 'cat' | 'dog', skill: ThrowSkillId) {
    const skills = side === 'cat' ? this.throwCatSkills : this.throwDogSkills;
    if (!skills[skill]) return;
    skills[skill] = false;

    const actorX = side === 'cat' ? THROW_STAGE.catX : THROW_STAGE.dogX;
    const actorY = side === 'cat' ? THROW_STAGE.catY + 1.0 : THROW_STAGE.dogY + 1.0;

    if (skill === 'heal') {
      if (side === 'cat') {
        this.throwCatHp = Math.min(this.throwMaxHp, this.throwCatHp + 25);
        gameAudio.catMeow('happy', 1.12);
      } else {
        this.throwDogHp = Math.min(this.throwMaxHp, this.throwDogHp + 25);
        gameAudio.dogBark(false, false);
      }
      gameAudio.pickup();
      this.spawnBurst(new THREE.Vector3(actorX, actorY, 0), 0x22c55e, 2.2, 0.38);
      this.spawnThrowFloatingText(actorX, actorY + 1.1, '🩹 +25 HP', '#4ade80');
      this.throwStatusText =
        side === 'cat'
          ? '🩹 Mèo hồi +25 HP! Tiếp tục nạp lực ném!'
          : '🩹 Chó hồi +25 HP! Tiếp tục lượt ném!';
    } else if (skill === 'x2') {
      this.throwShotsLeft = 2;
      this.throwActiveSkill = 'x2';
      gameAudio.pickup();
      this.spawnBurst(new THREE.Vector3(actorX, actorY, 0), 0x38bdf8, 1.8, 0.3);
      this.spawnThrowFloatingText(actorX, actorY + 1.1, 'x2 TỰ NÉM ĐÔI!', '#38bdf8');
      this.throwStatusText =
        side === 'cat'
          ? '✌️ Mèo bật Ném x2! Phát 2 sẽ tự động ném cùng lực phát 1!'
          : '✌️ Chó bật Ném x2!';
    } else if (skill === 'power') {
      this.throwActiveSkill = 'power';
      gameAudio.transform();
      this.spawnBurst(new THREE.Vector3(actorX, actorY, 0), 0xfacc15, 2.2, 0.35);
      this.spawnThrowFloatingText(actorX, actorY + 1.1, '⚡ SIÊU LỰC!', '#facc15');
      this.throwStatusText =
        side === 'cat' ? '⚡ Mèo nạp Siêu Lực! Phát ném tiếp theo cực mạnh!' : '⚡ Chó nạp Siêu Lực!';
    } else if (skill === 'stink') {
      this.throwActiveSkill = 'stink';
      gameAudio.pickup();
      this.spawnBurst(new THREE.Vector3(actorX, actorY, 0), 0x22d3ee, 2.1, 0.35);
      this.spawnThrowFloatingText(actorX, actorY + 1.1, '🎯 TỰ NGẮM 100%!', '#22d3ee');
      this.throwStatusText =
        side === 'cat'
          ? '🎯 Đã bật Tự Động Ngắm Chuẩn — bấm ném là trúng 100%!'
          : '🎯 Chó bật Tự Động Ngắm Chuẩn!';
    }

    this.emitHud();
  }

  private solveExactAutoAimVelocity(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
  ): { vx: number; vy: number } {
    const ax = this.throwWind * 5.8;
    const g = 18.5;
    // Try flight times that comfortably clear the center wall (wallTopY = 4.5) and land dead-center
    for (const T of [1.65, 1.85, 2.05]) {
      const vx = (toX - fromX - 0.5 * ax * T * T) / T;
      const vy = (toY - fromY + 0.5 * g * T * T) / T;
      // Check wall clearance at x = THROW_STAGE.wallX by quick simulation
      let x = fromX;
      let y = fromY;
      let curVx = vx;
      let curVy = vy;
      let cleared = true;
      const step = 0.016;
      for (let t = 0; t < T; t += step) {
        curVx += ax * step;
        curVy -= g * step;
        x += curVx * step;
        y += curVy * step;
        if (Math.abs(x - THROW_STAGE.wallX) < THROW_STAGE.wallHalfW + 0.45 && y < THROW_STAGE.wallTopY + 0.35) {
          cleared = false;
          break;
        }
      }
      if (cleared) return { vx, vy };
    }
    const T = 2.15;
    return {
      vx: (toX - fromX - 0.5 * ax * T * T) / T,
      vy: (toY - fromY + 0.5 * g * T * T) / T,
    };
  }

  private releaseThrowShot() {
    if (!this.throwCharging) return;
    const power = Math.max(0.08, this.throwChargePower);
    this.throwCharging = false;
    this.throwChargeSource = null;
    if (this.throwShotsLeft === 2) {
      this.throwPendingAutoPower = power;
    }
    this.launchThrowProjectile(this.throwTurn, power);
    this.emitHud();
  }

  private launchThrowProjectile(owner: 'cat' | 'dog', power: number) {
    const isPower = this.throwActiveSkill === 'power';
    const isAutoAim = this.throwActiveSkill === 'stink';
    const kind: 'can' | 'bone' | 'stink' = owner === 'cat' ? 'can' : 'bone';

    const launchAngle = (52 * Math.PI) / 180;
    const speed = 8.5 + power * 16.5;
    const dirX = owner === 'cat' ? 1 : -1;
    const startX = owner === 'cat' ? THROW_STAGE.catX + 0.65 : THROW_STAGE.dogX - 0.65;
    const startY = owner === 'cat' ? THROW_STAGE.catY + 1.25 : THROW_STAGE.dogY + 1.15;
    const targetX = owner === 'cat' ? THROW_STAGE.dogX : THROW_STAGE.catX;
    const targetY = owner === 'cat' ? THROW_STAGE.dogY + 1.05 : THROW_STAGE.catY + 0.9;

    const mesh = createThrowProjectileMesh(kind, isPower);
    if (isAutoAim) {
      const aimRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.055, 8, 22),
        new THREE.MeshBasicMaterial({ color: 0x22d3ee }),
      );
      const innerGlow = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.035, 8, 18),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
      );
      innerGlow.rotation.x = Math.PI / 2;
      mesh.add(aimRing, innerGlow);
      mesh.scale.setScalar(1.25);
    }
    mesh.position.set(startX, startY, 0);
    this.dynamicGroup.add(mesh);

    let vx = dirX * Math.cos(launchAngle) * speed;
    let vy = Math.sin(launchAngle) * speed;
    if (isAutoAim) {
      const exact = this.solveExactAutoAimVelocity(startX, startY, targetX, targetY);
      vx = exact.vx;
      vy = exact.vy;
      this.showToast('🎯 Bách phát bách trúng! Tự động canh lực & gió!', 2.4);
    }

    this.throwProjectile = {
      mesh,
      x: startX,
      y: startY,
      vx,
      vy,
      owner,
      kind,
      isPower,
      isAutoAim,
      trailTimer: 0,
    };

    if (owner === 'cat') {
      this.throwCatAnimTimer = 0.35;
      gameAudio.yarn();
      gameAudio.catMeow('attack');
      this.throwStatusText = isAutoAim
        ? '🎯 Mèo tung cú ném Bách Phát Bách Trúng!'
        : isPower
          ? '⚡ Mèo tung cú ném Siêu Lực!'
          : '🐱 Mèo đã ném lon cá!';
    } else {
      this.throwDogAnimTimer = 0.35;
      gameAudio.yarn();
      gameAudio.dogBark(false);
      this.throwStatusText = isAutoAim
        ? '🎯 Chó tung cú ném Bách Phát Bách Trúng!'
        : isPower
          ? '⚡ Chó tung cú ném Siêu Lực!'
          : '🐕 Chó đã ném cục xương!';
    }
  }

  private solveAiThrowPower(): number {
    const launchAngle = (52 * Math.PI) / 180;
    const cosA = Math.cos(launchAngle);
    const sinA = Math.sin(launchAngle);
    const ax = this.throwWind * 5.8;
    const g = 18.5;
    const x0 = THROW_STAGE.dogX - 0.65;
    const y0 = THROW_STAGE.dogY + 1.15;
    const targetX = THROW_STAGE.catX;
    const targetY = THROW_STAGE.catY + 0.9;

    let bestPower = 0.56;
    let bestErr = Infinity;

    for (let i = 0; i <= 70; i++) {
      const p = 0.12 + (i / 70) * 0.86;
      const speed = 8.5 + p * 16.5;
      let x = x0;
      let y = y0;
      let vx = -cosA * speed;
      let vy = sinA * speed;
      let hitWall = false;
      let minDist = Infinity;

      const step = 0.025;
      for (let t = 0; t < 3.5; t += step) {
        vx += ax * step;
        vy -= g * step;
        x += vx * step;
        y += vy * step;

        if (Math.abs(x - THROW_STAGE.wallX) < THROW_STAGE.wallHalfW + 0.4 && y < THROW_STAGE.wallTopY + 0.2) {
          hitWall = true;
          break;
        }
        const d = Math.hypot(x - targetX, y - targetY);
        if (d < minDist) minDist = d;
        if (y <= 0.1 || x < -14) break;
      }

      if (!hitWall && minDist < bestErr) {
        bestErr = minDist;
        bestPower = p;
      }
    }

    // Fair ±8% human-like jitter so matches are exciting & winnable
    const jitter = 1 + (Math.random() * 2 - 1) * 0.08;
    return THREE.MathUtils.clamp(bestPower * jitter, 0.12, 0.98);
  }

  private spawnThrowFloatingText(x: number, y: number, text: string, colorHex: string) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = '900 44px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeText(text, 128, 48);
    ctx.fillStyle = colorHex;
    ctx.fillText(text, 128, 48);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, 0.6);
    sprite.scale.set(3.2, 1.2, 1);
    this.dynamicGroup.add(sprite);
    this.throwFloatingTexts.push({ sprite, age: 0, maxAge: 1.15, vy: 1.8 });
  }

  private finishThrowShot(afterHit = false) {
    if (this.throwProjectile) {
      this.dynamicGroup.remove(this.throwProjectile.mesh);
      this.throwProjectile = null;
    }
    if (this.phase !== 'playing') return;

    // Clear single-shot skill buff
    if (this.throwActiveSkill === 'power' || this.throwActiveSkill === 'stink') {
      this.throwActiveSkill = this.throwShotsLeft > 1 ? 'x2' : null;
    }

    this.throwShotsLeft--;
    if (this.throwShotsLeft > 0) {
      this.throwTurnDelay = 0;
      this.throwAutoSecondDelay = 0.42;
      this.throwStatusText =
        this.throwTurn === 'cat'
          ? '🔁 Phát thứ 2 tự động (cùng lực)!'
          : '🔁 Chó chuẩn bị phát thứ 2 tự động (cùng lực)!';
    } else {
      this.throwPendingAutoPower = null;
      this.throwAutoSecondDelay = 0;
      this.throwTurn = this.throwTurn === 'cat' ? 'dog' : 'cat';
      this.throwShotsLeft = 1;
      this.throwActiveSkill = null;
      this.throwWind = this.rollThrowWind();
      this.throwTurnDelay = afterHit ? 0.95 : 0.65;

      if (this.throwTurn === 'cat') {
        this.throwAiPhase = 'idle';
        this.throwStatusText = '🐱 Lượt của Mèo — Giữ Chuột trái hoặc Space để ném!';
      } else if (this.config.throwSubMode === 'pvp') {
        this.throwAiPhase = 'idle';
        this.throwStatusText = '🐕 Lượt của Chó (2P) — Giữ Chuột trái hoặc Space để ném!';
      } else {
        this.throwAiPhase = 'thinking';
        this.throwAiTimer = 0.85;
        this.throwStatusText = '🤖 Lượt của Chó Máy — Đang canh gió...';
      }
    }

    this.emitHud();
  }

  private updateThrowMode(dt: number) {
    // Update floating damage sprites
    for (let i = this.throwFloatingTexts.length - 1; i >= 0; i--) {
      const ft = this.throwFloatingTexts[i];
      ft.age += dt;
      ft.sprite.position.y += ft.vy * dt;
      const mat = ft.sprite.material as THREE.SpriteMaterial;
      mat.opacity = Math.max(0, 1 - ft.age / ft.maxAge);
      if (ft.age >= ft.maxAge) {
        this.dynamicGroup.remove(ft.sprite);
        mat.map?.dispose();
        mat.dispose();
        this.throwFloatingTexts.splice(i, 1);
      }
    }

    // Update character hit flashes, pain recoil/hop & idle/throw/hurt animations
    this.throwCatAnimTimer = Math.max(0, this.throwCatAnimTimer - dt);
    this.throwDogAnimTimer = Math.max(0, this.throwDogAnimTimer - dt);
    this.throwCatHurtTimer = Math.max(0, this.throwCatHurtTimer - dt);
    this.throwDogHurtTimer = Math.max(0, this.throwDogHurtTimer - dt);

    this.throwCatRecoil = THREE.MathUtils.damp(this.throwCatRecoil, 0, 5.5, dt);
    this.throwDogRecoil = THREE.MathUtils.damp(this.throwDogRecoil, 0, 5.5, dt);

    if (this.throwCatHopY > 0 || this.throwCatHopVel > 0) {
      this.throwCatHopVel -= 18 * dt;
      this.throwCatHopY += this.throwCatHopVel * dt;
      if (this.throwCatHopY <= 0) {
        this.throwCatHopY = 0;
        this.throwCatHopVel = 0;
      }
    }
    if (this.throwDogHopY > 0 || this.throwDogHopVel > 0) {
      this.throwDogHopVel -= 18 * dt;
      this.throwDogHopY += this.throwDogHopVel * dt;
      if (this.throwDogHopY <= 0) {
        this.throwDogHopY = 0;
        this.throwDogHopVel = 0;
      }
    }

    if (this.throwCatHitFlash > 0) {
      this.throwCatHitFlash = Math.max(0, this.throwCatHitFlash - dt);
      this.playerRig.coatMat.emissive.setHex(this.throwCatHitFlash > 0 ? 0xff3366 : 0x000000);
      this.playerRig.coatMat.emissiveIntensity = this.throwCatHitFlash > 0 ? 0.9 : 0;
    }

    const catX = THROW_STAGE.catX + this.throwCatRecoil;
    this.playerRig.root.position.set(catX, THROW_STAGE.catY + this.throwCatHopY, 0);
    this.playerRig.root.rotation.y = Math.PI / 2;
    this.playerShadow.position.set(catX, THROW_STAGE.catY + 0.04, 0);
    updateCharacterAnimation(this.playerRig, this.elapsed, dt, {
      bipedal: true,
      transformed: false,
      action:
        this.throwCatHurtTimer > 0
          ? 'hurt'
          : this.throwCatAnimTimer > 0
            ? 'attack'
            : 'idle',
      weapon: 'none',
      hurtIntensity: Math.min(1.15, this.throwCatHurtTimer / 0.45),
    });

    if (this.throwDogRig && this.throwDogShadow) {
      if (this.throwDogHitFlash > 0) {
        this.throwDogHitFlash = Math.max(0, this.throwDogHitFlash - dt);
        this.throwDogRig.coatMat.emissive.setHex(this.throwDogHitFlash > 0 ? 0xff3366 : 0x000000);
        this.throwDogRig.coatMat.emissiveIntensity = this.throwDogHitFlash > 0 ? 0.9 : 0;
      }
      const dogX = THROW_STAGE.dogX + this.throwDogRecoil;
      this.throwDogRig.root.position.set(dogX, THROW_STAGE.dogY + this.throwDogHopY, 0);
      this.throwDogRig.root.rotation.y = -Math.PI / 2;
      this.throwDogShadow.position.set(dogX, THROW_STAGE.dogY + 0.04, 0);
      updateCharacterAnimation(this.throwDogRig, this.elapsed + 0.5, dt, {
        bipedal: true,
        transformed: false,
        action:
          this.throwDogHurtTimer > 0
            ? 'hurt'
            : this.throwDogAnimTimer > 0
              ? 'attack'
              : 'idle',
        weapon: 'none',
        hurtIntensity: Math.min(1.15, this.throwDogHurtTimer / 0.45),
      });
    }

    // Active projectile flight physics
    if (this.throwProjectile) {
      const p = this.throwProjectile;
      p.vx += this.throwWind * 5.8 * dt;
      p.vy -= 18.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.mesh.position.set(p.x, p.y, 0);
      p.mesh.rotation.z += (p.owner === 'cat' ? -8.5 : 8.5) * dt;
      p.mesh.rotation.x += 3.2 * dt;

      // Subtle flight trail puff
      p.trailTimer += dt;
      if (p.trailTimer >= 0.06) {
        p.trailTimer = 0;
        const trailColor =
          p.isAutoAim ? 0x22d3ee : p.isPower ? 0xfacc15 : 0xffffff;
        this.spawnBurst(new THREE.Vector3(p.x, p.y, -0.05), trailColor, 0.42, 0.22);
      }

      // 1. Center Wall Collision
      if (
        Math.abs(p.x - THROW_STAGE.wallX) < THROW_STAGE.wallHalfW + 0.35 &&
        p.y < THROW_STAGE.wallTopY
      ) {
        gameAudio.hit();
        this.spawnBurst(new THREE.Vector3(p.x, p.y, 0.2), 0xe2e8f0, 1.9, 0.32);
        this.spawnThrowFloatingText(p.x, p.y + 0.8, '🧱 Trúng tường!', '#e2e8f0');
        this.finishThrowShot();
        return;
      }

      // 2. Opponent Hit Detection
      const targetX = p.owner === 'cat' ? THROW_STAGE.dogX : THROW_STAGE.catX;
      const targetY = p.owner === 'cat' ? THROW_STAGE.dogY + 1.05 : THROW_STAGE.catY + 0.9;
      if (Math.hypot(p.x - targetX, p.y - targetY) <= 1.45) {
        const dmg = p.isAutoAim ? 26 : p.isPower ? 34 : 18;
        this.camShake = Math.max(this.camShake, p.isPower || p.isAutoAim ? 0.34 : 0.22);
        gameAudio.hit();

        const burstColor =
          p.isAutoAim ? 0x22d3ee : p.isPower ? 0xfacc15 : 0xf97316;
        this.spawnBurst(
          new THREE.Vector3(targetX, targetY, 0.2),
          burstColor,
          p.isAutoAim ? 2.9 : p.isPower ? 2.8 : 2.1,
          0.42,
        );
        if (p.isAutoAim) {
          this.spawnBurst(new THREE.Vector3(targetX, targetY + 0.5, 0.3), 0xfacc15, 2.2, 0.45);
        }

        const dmgLabel =
          p.isAutoAim
            ? `🎯 -${dmg}!`
            : p.isPower
              ? `⚡ -${dmg}!`
              : `-${dmg}`;
        const dmgColor =
          p.isAutoAim ? '#22d3ee' : p.isPower ? '#facc15' : '#f87171';
        this.spawnThrowFloatingText(targetX, targetY + 1.2, dmgLabel, dmgColor);

        if (p.owner === 'cat') {
          this.throwDogHp = Math.max(0, this.throwDogHp - dmg);
          this.throwDogHitFlash = 0.34;
          this.throwDogHurtTimer = p.isPower || p.isAutoAim ? 1.45 : 1.15;
          this.throwDogRecoil = 0.65;
          this.throwDogHopVel = 5.4;
          this.addScore(dmg * 5);
          gameAudio.dogWhimper(false);

          if (this.throwDogHp <= 0) {
            this.dynamicGroup.remove(p.mesh);
            this.throwProjectile = null;
            this.koCount++;
            this.addScore(500);
            this.placement = 1;
            this.phase = 'victory';
            this.throwStatusText = '🏆 MÈO THẮNG CHỌI NHAU!';
            gameAudio.victory();
            gameAudio.catMeow('victory');
            this.showToast('🏆 MÈO THẮNG CHỌI NHAU!', 5);
            this.emitHud();
            return;
          }
        } else {
          this.throwCatHp = Math.max(0, this.throwCatHp - dmg);
          this.throwCatHitFlash = 0.34;
          this.throwCatHurtTimer = p.isPower || p.isAutoAim ? 1.45 : 1.15;
          this.throwCatRecoil = -0.65;
          this.throwCatHopVel = 5.4;
          gameAudio.catMeow('hurt');

          if (this.throwCatHp <= 0) {
            this.dynamicGroup.remove(p.mesh);
            this.throwProjectile = null;
            this.placement = 2;
            this.phase = 'gameover';
            const winMsg =
              this.config.throwSubMode === 'pvp'
                ? '🏆 CHÓ THẮNG CHỌI NHAU!'
                : '🐕 CHÓ THẮNG CHỌI NHAU!';
            this.throwStatusText = winMsg;
            gameAudio.gameOver();
            gameAudio.dogHowl(false);
            this.showToast(winMsg, 5);
            this.emitHud();
            return;
          }
        }

        this.finishThrowShot(true);
        return;
      }

      // 3. Ground / Out-of-bounds Miss
      if (p.y <= 0.15 || Math.abs(p.x) > 14) {
        gameAudio.hit();
        this.spawnBurst(
          new THREE.Vector3(THREE.MathUtils.clamp(p.x, -13, 13), Math.max(0.25, p.y), 0.1),
          0xd6d3d1,
          1.4,
          0.28,
        );
        this.finishThrowShot();
        return;
      }
      return;
    }

    // Automatic 2nd throw for x2 skill (identical power to Shot 1!)
    if (this.throwPendingAutoPower !== null) {
      this.throwAutoSecondDelay -= dt;
      if (this.throwAutoSecondDelay <= 0) {
        const autoPower = this.throwPendingAutoPower;
        this.throwPendingAutoPower = null;
        this.showToast('🔁 Phát thứ 2 tự động (cùng lực)!', 2.2);
        this.launchThrowProjectile(this.throwTurn, autoPower);
        this.emitHud();
      }
      return;
    }

    // Turn transition pause
    if (this.throwTurnDelay > 0) {
      this.throwTurnDelay = Math.max(0, this.throwTurnDelay - dt);
      return;
    }

    // Human charging bar (oscillates cleanly 0 -> 1 -> 0 in ~1.15s per sweep)
    if (this.throwCharging && this.canHumanThrowNow()) {
      this.throwChargePower += (dt / 1.15) * this.throwChargeDir;
      if (this.throwChargePower >= 1) {
        this.throwChargePower = 1;
        this.throwChargeDir = -1;
      } else if (this.throwChargePower <= 0) {
        this.throwChargePower = 0;
        this.throwChargeDir = 1;
      }
      return;
    }

    // Smart AI Dog Turn
    if (this.throwTurn === 'dog' && this.config.throwSubMode === 'ai') {
      if (this.throwAiPhase === 'idle') {
        this.throwAiPhase = 'thinking';
        this.throwAiTimer = 0.85;
      } else if (this.throwAiPhase === 'thinking') {
        this.throwAiTimer -= dt;
        if (this.throwAiTimer <= 0) {
          // Optional smart skill choice
          if (this.throwDogHp <= 45 && this.throwDogSkills.heal) {
            this.activateThrowSkill('dog', 'heal');
          } else if (Math.random() < 0.3) {
            const avail: ThrowSkillId[] = [];
            if (this.throwDogSkills.power) avail.push('power');
            if (this.throwDogSkills.stink) avail.push('stink');
            if (this.throwDogSkills.x2) avail.push('x2');
            if (avail.length > 0) {
              const pick = avail[Math.floor(Math.random() * avail.length)];
              this.activateThrowSkill('dog', pick);
            }
          }

          this.throwAiTargetPower = this.solveAiThrowPower();
          this.throwAiPhase = 'charging';
          this.throwAiTimer = 0.6;
          this.throwCharging = true;
          this.throwChargePower = 0;
          this.emitHud();
        }
      } else if (this.throwAiPhase === 'charging') {
        this.throwAiTimer -= dt;
        const progress = THREE.MathUtils.clamp(1 - this.throwAiTimer / 0.6, 0, 1);
        this.throwChargePower = this.throwAiTargetPower * progress;
        if (this.throwAiTimer <= 0) {
          this.throwCharging = false;
          this.throwAiPhase = 'idle';
          if (this.throwShotsLeft === 2) {
            this.throwPendingAutoPower = this.throwAiTargetPower;
          }
          this.launchThrowProjectile('dog', this.throwAiTargetPower);
          this.emitHud();
        }
      }
    }
  }

  private getThrowSnapshot(): ThrowModeSnapshot {
    return {
      catHp: Math.ceil(this.throwCatHp),
      dogHp: Math.ceil(this.throwDogHp),
      maxHp: this.throwMaxHp,
      turn: this.throwTurn,
      wind: this.throwWind,
      charging: this.throwCharging,
      chargePower: this.throwChargePower,
      catSkills: { ...this.throwCatSkills },
      dogSkills: { ...this.throwDogSkills },
      activeSkill: this.throwActiveSkill,
      shotsLeft: this.throwShotsLeft,
      subMode: this.config.throwSubMode,
      statusText: this.throwStatusText,
    };
  }

  private emitHud() {
    const aliveEnemies = this.enemies.filter((e) => e.alive).length;
    const inStorm =
      this.config.mode === 'royale' &&
      Math.hypot(this.playerPos.x, this.playerPos.z) > this.stormRadius;

    this.onHudUpdate({
      phase: this.phase,
      mode: this.config.mode,
      score: this.score,
      highScore: this.highScore,
      hp: Math.ceil(this.playerHp),
      maxHp: this.playerMaxHp,
      shield: Math.ceil(this.playerShield),
      koCount: this.koCount,
      aliveCount: this.phase === 'gameover' ? aliveEnemies : aliveEnemies + 1,
      totalFighters: this.totalFighters,
      wave: this.wave,
      allyCount: this.allies.length,
      enemyCount: aliveEnemies,
      combo: this.combo,
      zoneRadius: Math.round(this.stormRadius),
      zoneTimer: Math.max(0, Math.ceil(this.stormTimer)),
      inStorm,
      gear: { ...this.playerGear },
      weaponAmmo: this.weaponAmmo,
      fireCd: this.fireCd,
      clawCd: this.clawCd,
      yarnCd: this.yarnCd,
      dashCd: this.dashCd,
      summonCd: this.summonCd,
      transformCharge: this.transformCharge,
      transformActive: this.transformActive,
      transformRemaining: Math.max(0, Math.ceil(this.transformTimer)),
      targetDog: this.phase === 'playing' ? this.getTargetDogHud() : null,
      toast: this.toastTimer > 0 ? this.toastText : null,
      killFeed: this.killFeed,
      placement: this.placement,
      cameraView: this.cameraView,
      pointerLocked: this.pointerLocked,
      throwState: this.config.mode === 'throw' ? this.getThrowSnapshot() : null,
    });
  }

  // --- Event Handlers ---

  private handleKeyDown(e: KeyboardEvent) {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const code = e.code;

    if (code === 'Escape' || code === 'KeyP') {
      if (!e.repeat && (this.phase === 'playing' || this.phase === 'paused')) {
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyR' && !e.repeat && (this.phase === 'playing' || this.phase === 'gameover' || this.phase === 'victory')) {
      this.startGame(this.config);
      return;
    }

    if (this.phase !== 'playing') return;

    if (this.config.mode === 'throw') {
      if (code === 'Space' && !e.repeat) {
        e.preventDefault();
        if (this.canHumanThrowNow() && !this.throwCharging) {
          this.throwCharging = true;
          this.throwChargePower = 0;
          this.throwChargeDir = 1;
          this.throwChargeSource = 'space';
          this.emitHud();
        }
      }
      return;
    }

    // Only track physical movement codes so Shift/Vietnamese IME can never leave a key stuck
    if (
      code === 'KeyW' ||
      code === 'KeyS' ||
      code === 'KeyA' ||
      code === 'KeyD' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      this.keys.add(code);
      if (code.startsWith('Arrow')) e.preventDefault();
      return;
    }

    if (e.repeat) return;

    if (code === 'Space') {
      e.preventDefault();
      this.triggerJump();
    } else if (code === 'KeyV') {
      this.toggleCameraView();
    } else if (code === 'KeyG') {
      this.triggerFire();
    } else if (code === 'KeyF' || code === 'KeyJ') {
      this.triggerClaw();
    } else if (code === 'KeyE' || code === 'KeyK') {
      this.triggerYarn();
    } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyL') {
      this.triggerDash();
    } else if (code === 'KeyC' || code === 'KeyI') {
      this.triggerSummon();
    } else if (code === 'KeyQ' || code === 'KeyU') {
      this.triggerTransform();
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
    if (
      this.config.mode === 'throw' &&
      e.code === 'Space' &&
      this.throwCharging &&
      this.throwChargeSource === 'space'
    ) {
      this.releaseThrowShot();
    }
  }

  private handlePointerDown(e: PointerEvent) {
    if (this.phase !== 'playing') return;
    gameAudio.unlock();

    if (this.config.mode === 'throw') {
      if (e.button === 0 && this.canHumanThrowNow() && !this.throwCharging) {
        this.throwCharging = true;
        this.throwChargePower = 0;
        this.throwChargeDir = 1;
        this.throwChargeSource = 'mouse';
        this.emitHud();
      }
      return;
    }

    if (e.pointerType === 'touch') {
      this.isDraggingOrbit = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      return;
    }

    if (!this.pointerLocked) {
      this.requestPointerLock();
    }

    if (e.button === 0) {
      this.triggerFire();
    } else if (e.button === 2) {
      e.preventDefault();
      this.triggerTransform();
    } else if (e.button === 1) {
      e.preventDefault();
      this.triggerSummon();
    }
  }

  private handlePointerMove(e: PointerEvent) {
    if (this.phase !== 'playing' || this.config.mode === 'throw') return;

    if (this.pointerLocked) {
      this.edgeTurnDir = 0;
      this.camYaw -= e.movementX * 0.0028;
      if (this.cameraView === 'first') {
        this.fpPitch = THREE.MathUtils.clamp(this.fpPitch + e.movementY * 0.0022, -0.72, 0.78);
      } else {
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * 0.0024, 0.18, 1.12);
      }
      return;
    }

    // Mobile touch drag rotation
    if (e.pointerType === 'touch') {
      this.edgeTurnDir = 0;
      if (!this.isDraggingOrbit) return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      if (this.cameraView === 'first') {
        this.camYaw -= dx * 0.0055;
        this.fpPitch = THREE.MathUtils.clamp(this.fpPitch + dy * 0.0042, -0.72, 0.78);
      } else {
        this.camYaw -= dx * 0.0065;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.005, 0.18, 1.12);
      }
      return;
    }

    // Pause free mouse-look while hovering interactive HUD buttons so clicking UI is steady
    const overButton = e.target instanceof Element && Boolean(e.target.closest('button'));
    if (overButton) {
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.hasLastPointer = true;
      this.edgeTurnDir = 0;
      return;
    }

    if (!this.hasLastPointer) {
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.hasLastPointer = true;
      return;
    }

    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    // Ignore large single-frame cursor jumps (e.g., re-entering window)
    if (Math.abs(dx) > 160 || Math.abs(dy) > 160) return;

    if (this.cameraView === 'first') {
      this.camYaw -= dx * 0.0048;
      this.fpPitch = THREE.MathUtils.clamp(this.fpPitch + dy * 0.0036, -0.72, 0.78);
    } else {
      this.camYaw -= dx * 0.0052;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0036, 0.18, 1.12);
    }

    // Gentle edge-turn assist so players can rotate full 360° even without Pointer Lock
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (e.clientX <= rect.left + 26) {
      this.edgeTurnDir = 1;
    } else if (e.clientX >= rect.right - 26) {
      this.edgeTurnDir = -1;
    } else {
      this.edgeTurnDir = 0;
    }
  }

  private handlePointerUp() {
    this.isDraggingOrbit = false;
    if (
      this.config.mode === 'throw' &&
      this.throwCharging &&
      this.throwChargeSource === 'mouse'
    ) {
      this.releaseThrowShot();
    }
  }

  private handlePointerLeave() {
    this.isDraggingOrbit = false;
    this.hasLastPointer = false;
    this.edgeTurnDir = 0;
  }

  private handleWheel(e: WheelEvent) {
    if (this.phase !== 'playing' || this.cameraView === 'first' || this.config.mode === 'throw') return;
    this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.008, 5.5, 22);
  }

  private handleResize() {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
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

    if (this.phase === 'playing') {
      if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);

      if (this.config.mode === 'throw') {
        this.updateThrowMode(dt);
        this.updateBursts(dt);
        this.throwArena.update(dt, this.elapsed);
        this.updateCamera(dt);
      } else {
        this.updatePlayer(dt);
        this.updateEnemies(dt);
        this.updateAllies(dt);
        this.updateProjectiles(dt);
        this.updateLootAndCollectibles(dt);
        this.updateStorm(dt);
        this.updateBursts(dt);
        this.world.update(this.elapsed, dt);
        this.updateCamera(dt);
        this.drawMinimap();
      }

      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= (this.config.mode === 'throw' && this.throwCharging ? 0.03 : 0.09)) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    } else if (this.phase === 'menu') {
      this.world.update(this.elapsed, dt);
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
      this.playerShadow.position.set(this.playerPos.x, this.playerPos.y + 0.05, this.playerPos.z);
      updateCharacterAnimation(this.playerRig, this.elapsed, dt, {
        bipedal: true,
        transformed: false,
        action: 'idle',
        weapon: this.playerGear.weapon,
      });
      if (this.enemies[0]) {
        const d = this.enemies[0];
        d.rig.root.position.copy(d.pos);
        d.rig.root.rotation.y = d.yaw;
        d.shadow.position.set(d.pos.x, d.pos.y + 0.05, d.pos.z);
        updateCharacterAnimation(d.rig, this.elapsed + 0.4, dt, {
          bipedal: true,
          transformed: false,
          action: 'idle',
          weapon: d.gear.weapon,
        });
      }
      this.updateCamera(dt);
    } else {
      // Paused / Victory / GameOver: gentle ambient world waves
      if (this.config.mode === 'throw') {
        this.throwArena.update(dt * 0.25, this.elapsed);
      } else {
        this.world.update(this.elapsed, dt * 0.25);
      }
    }

    // Reuse scratch vectors to suppress unused var lint
    _v1.set(0, 0, 0);
    _v2.set(0, 0, 0);

    if (this.useComposer && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    gameAudio.stopBgm();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    this.releasePointerLock();
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onWindowBlurBound);
    document.removeEventListener('visibilitychange', this.onVisibilityChangeBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
    document.removeEventListener('pointerleave', this.onPointerLeaveBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('pointercancel', this.onPointerUpBound);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDownBound);
    dom.removeEventListener('mousedown', this.onMouseDownMiddleGuardBound);
    dom.removeEventListener('auxclick', this.onAuxClickBound);
    dom.removeEventListener('wheel', this.onWheelBound);
    dom.removeEventListener('contextmenu', this.onContextMenuBound);
    dom.removeEventListener('webglcontextlost', this.onContextLostBound);
    dom.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.textures.dispose();
    this.envHandle?.dispose();
    this.envHandle = null;
    this.composer?.dispose();
    this.composer = null;
    this.world.dispose();
    this.throwArena.dispose();
    this.shadowGeo.dispose();
    this.shadowMat.dispose();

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
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
