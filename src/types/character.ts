export type CharacterViewMode = 'versus' | 'cat' | 'dog';

export type CatBreedId = 'orange' | 'ninja' | 'mage';

export type CatSkinId = 'classic' | 'sakura' | 'cyber' | 'golden' | 'tuxedo' | 'frost';

export type DogSkinId = 'classic' | 'shiba' | 'husky' | 'mecha' | 'lava' | 'royal';

export type WeaponId = 'none' | 'fishgun' | 'shotgun' | 'sword' | 'bazooka';

export type CharacterActionId = 'idle' | 'run' | 'attack' | 'dash';

export type MapLandmarkId =
  | 'overview'
  | 'village'
  | 'tunnel'
  | 'bunker'
  | 'mountain'
  | 'river'
  | 'beach'
  | 'closeup';

export type TimeOfDayId = 'day' | 'sunset' | 'night';

export interface GearLoadout {
  weapon: WeaponId;
  armor: boolean;
  boots: boolean;
  helmet: boolean;
}

export interface CharacterStudioState {
  viewMode: CharacterViewMode;
  catBreed: CatBreedId;
  catSkin: CatSkinId;
  dogSkin: DogSkinId;
  catGear: GearLoadout;
  dogGear: GearLoadout;
  bipedal: boolean;
  transformed: boolean;
  action: CharacterActionId;
  autoRotate: boolean;
  landmark: MapLandmarkId;
  timeOfDay: TimeOfDayId;
  stormRing: boolean;
  followHero: boolean;
}

export interface OptionMeta<T extends string> {
  id: T;
  label: string;
  swatch?: string;
  accent?: string;
  subtitle?: string;
}

export const CAT_BREEDS: OptionMeta<CatBreedId>[] = [
  { id: 'orange', label: 'Mèo Cam', subtitle: 'Cân bằng', swatch: '#f97316' },
  { id: 'ninja', label: 'Mèo Ninja', subtitle: 'Băng trán tốc độ', swatch: '#1e293b' },
  { id: 'mage', label: 'Mèo Pháp Sư', subtitle: 'Mũ chóp ma thuật', swatch: '#8b5cf6' },
];

export const CAT_SKINS: OptionMeta<CatSkinId>[] = [
  { id: 'classic', label: 'Cổ điển', swatch: '#f58220', accent: '#fde6c4' },
  { id: 'sakura', label: 'Anh Đào', swatch: '#f48fb1', accent: '#fff1f5' },
  { id: 'cyber', label: 'Cyber', swatch: '#334155', accent: '#22d3ee' },
  { id: 'golden', label: 'Hoàng Kim', swatch: '#eab308', accent: '#fef08a' },
  { id: 'tuxedo', label: 'Tuxedo', swatch: '#18181b', accent: '#f8fafc' },
  { id: 'frost', label: 'Băng Giá', swatch: '#7dd3fc', accent: '#e0f2fe' },
];

export const DOG_SKINS: OptionMeta<DogSkinId>[] = [
  { id: 'classic', label: 'Nâu Cổ điển', swatch: '#a1623b', accent: '#e8c49a' },
  { id: 'shiba', label: 'Shiba', swatch: '#d97736', accent: '#fff7e8' },
  { id: 'husky', label: 'Husky', swatch: '#475569', accent: '#f1f5f9' },
  { id: 'mecha', label: 'Mecha', swatch: '#64748b', accent: '#38bdf8' },
  { id: 'lava', label: 'Dung Nham', swatch: '#292524', accent: '#f97316' },
  { id: 'royal', label: 'Quý Tộc', swatch: '#312e81', accent: '#fbbf24' },
];

export const WEAPONS: OptionMeta<WeaponId>[] = [
  { id: 'none', label: 'Tay không' },
  { id: 'fishgun', label: 'Súng Cá' },
  { id: 'shotgun', label: 'Shotgun' },
  { id: 'sword', label: 'Kiếm Ánh Sáng' },
  { id: 'bazooka', label: 'Bazooka' },
];

export const ACTIONS: OptionMeta<CharacterActionId>[] = [
  { id: 'idle', label: 'Đứng thở' },
  { id: 'run', label: 'Chạy' },
  { id: 'attack', label: 'Tấn công' },
  { id: 'dash', label: 'Lướt né' },
];

export const LANDMARKS: OptionMeta<MapLandmarkId>[] = [
  { id: 'overview', label: 'Toàn cảnh Đảo' },
  { id: 'village', label: 'Làng Nhà' },
  { id: 'tunnel', label: 'Đường Hầm' },
  { id: 'bunker', label: 'Hầm Trú Ẩn' },
  { id: 'mountain', label: 'Núi & Thác' },
  { id: 'river', label: 'Sông & Cầu' },
  { id: 'beach', label: 'Biển & Bến Tàu' },
  { id: 'closeup', label: 'Cận Nhân Vật' },
];

export const TIMES_OF_DAY: OptionMeta<TimeOfDayId>[] = [
  { id: 'day', label: 'Ban ngày', swatch: '#38bdf8' },
  { id: 'sunset', label: 'Hoàng hôn', swatch: '#f97316' },
  { id: 'night', label: 'Ban đêm', swatch: '#312e81' },
];
