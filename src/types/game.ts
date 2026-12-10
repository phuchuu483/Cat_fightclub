import type {
  CatBreedId,
  CatSkinId,
  DogSkinId,
  GearLoadout,
  TimeOfDayId,
  WeaponId,
} from './character';

export type GameMode = 'royale' | 'combat' | 'classic' | 'throw';
export type GameModeId = GameMode;
export type GamePhase = 'menu' | 'playing' | 'paused' | 'victory' | 'gameover';
export type DogSkinChoice = 'random' | DogSkinId;
export type CameraViewMode = 'third' | 'first';
export type GraphicsQualityId = 'low' | 'medium' | 'high' | 'cinematic';
export type ThrowSkillId = 'x2' | 'power' | 'stink' | 'heal';
export type ThrowSubMode = 'ai' | 'pvp';

export interface ThrowSideSkills {
  x2: boolean;
  power: boolean;
  stink: boolean;
  heal: boolean;
}

export interface ThrowModeSnapshot {
  catHp: number;
  dogHp: number;
  maxHp: number;
  turn: 'cat' | 'dog';
  wind: number;
  charging: boolean;
  chargePower: number;
  catSkills: ThrowSideSkills;
  dogSkills: ThrowSideSkills;
  activeSkill: 'x2' | 'power' | 'stink' | null;
  shotsLeft: number;
  subMode: ThrowSubMode;
  statusText: string;
}

export interface GameConfig {
  mode: GameMode;
  catBreed: CatBreedId;
  catSkin: CatSkinId;
  dogSkin: DogSkinChoice;
  timeOfDay: TimeOfDayId;
  cameraView: CameraViewMode;
  graphicsQuality: GraphicsQualityId;
  throwSubMode: ThrowSubMode;
}

export interface KillFeedItem {
  id: number;
  text: string;
  tone: 'player' | 'enemy' | 'storm' | 'loot';
}

export interface TargetDogHud {
  name: string;
  hp: number;
  maxHp: number;
  stateLabel: string;
  isBoss: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  cameraView: CameraViewMode;
  pointerLocked: boolean;
  score: number;
  highScore: number;
  hp: number;
  maxHp: number;
  shield: number;
  koCount: number;
  aliveCount: number;
  totalFighters: number;
  wave: number;
  allyCount: number;
  enemyCount: number;
  combo: number;
  zoneRadius: number;
  zoneTimer: number;
  inStorm: boolean;
  gear: GearLoadout;
  weaponAmmo: number;
  fireCd: number;
  clawCd: number;
  yarnCd: number;
  dashCd: number;
  summonCd: number;
  transformCharge: number; // 0..100
  transformActive: boolean;
  transformRemaining: number;
  targetDog: TargetDogHud | null;
  toast: string | null;
  killFeed: KillFeedItem[];
  placement: number;
  drawCalls?: number;
  fps?: number;
  throwState?: ThrowModeSnapshot | null;
}

export const WEAPON_META: Record<
  WeaponId,
  { label: string; short: string; damage: number; cooldown: number; range: number; ammo: number }
> = {
  none: { label: 'Cào tay', short: 'Tay không', damage: 22, cooldown: 0.42, range: 3.0, ammo: 0 },
  fishgun: { label: 'Súng Cá SMG', short: 'Súng Cá', damage: 18, cooldown: 0.2, range: 26, ammo: 36 },
  shotgun: { label: 'Shotgun', short: 'Shotgun', damage: 13, cooldown: 0.68, range: 14, ammo: 14 },
  sword: { label: 'Kiếm Ánh Sáng', short: 'Kiếm', damage: 40, cooldown: 0.38, range: 4.2, ammo: 24 },
  bazooka: { label: 'Bazooka', short: 'Bazooka', damage: 64, cooldown: 1.15, range: 30, ammo: 8 },
};
