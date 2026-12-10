import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Map,
  RotateCw,
  Shield,
  Sparkles,
  Swords,
  User,
} from 'lucide-react';
import {
  ACTIONS,
  CAT_BREEDS,
  CAT_SKINS,
  DOG_SKINS,
  LANDMARKS,
  TIMES_OF_DAY,
  WEAPONS,
  type CatBreedId,
  type CatSkinId,
  type CharacterActionId,
  type CharacterStudioState,
  type CharacterViewMode,
  type DogSkinId,
  type GearLoadout,
  type MapLandmarkId,
  type TimeOfDayId,
  type WeaponId,
} from '../types/character';

type DockTab = 'map' | 'appearance' | 'gear' | 'pose';

interface ControlDockProps {
  state: CharacterStudioState;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onChange: (updater: (prev: CharacterStudioState) => CharacterStudioState) => void;
}

export function ControlDock({
  state,
  collapsed,
  onToggleCollapse,
  onChange,
}: ControlDockProps) {
  const [activeTab, setActiveTab] = useState<DockTab>('map');
  const [gearTarget, setGearTarget] = useState<'cat' | 'dog'>('cat');

  const effectiveGearTarget: 'cat' | 'dog' =
    state.viewMode === 'cat' ? 'cat' : state.viewMode === 'dog' ? 'dog' : gearTarget;
  const activeGear: GearLoadout =
    effectiveGearTarget === 'cat' ? state.catGear : state.dogGear;

  const setViewMode = (viewMode: CharacterViewMode) =>
    onChange((prev) => ({ ...prev, viewMode }));

  const setCatBreed = (catBreed: CatBreedId) =>
    onChange((prev) => ({ ...prev, catBreed }));

  const setCatSkin = (catSkin: CatSkinId) =>
    onChange((prev) => ({ ...prev, catSkin }));

  const setDogSkin = (dogSkin: DogSkinId) =>
    onChange((prev) => ({ ...prev, dogSkin }));

  const setLandmark = (landmark: MapLandmarkId) =>
    onChange((prev) => ({ ...prev, landmark }));

  const setTimeOfDay = (timeOfDay: TimeOfDayId) =>
    onChange((prev) => ({ ...prev, timeOfDay }));

  const updateActiveGear = (patch: Partial<GearLoadout>) =>
    onChange((prev) => {
      if (effectiveGearTarget === 'cat') {
        return { ...prev, catGear: { ...prev.catGear, ...patch } };
      }
      return { ...prev, dogGear: { ...prev.dogGear, ...patch } };
    });

  const equipFullGear = () =>
    onChange((prev) => {
      const full: GearLoadout = {
        weapon: effectiveGearTarget === 'cat' ? 'sword' : 'bazooka',
        armor: true,
        boots: true,
        helmet: true,
      };
      return effectiveGearTarget === 'cat'
        ? { ...prev, catGear: full, bipedal: true }
        : { ...prev, dogGear: full, bipedal: true };
    });

  const setAction = (action: CharacterActionId) =>
    onChange((prev) => ({ ...prev, action }));

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center px-3 pb-3 sm:px-5 sm:pb-4">
      {/* Collapse / Expand toggle tab */}
      <button
        type="button"
        onClick={onToggleCollapse}
        className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-t-lg rounded-b-md border border-slate-700/90 bg-[#121826]/95 px-3.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-amber-500/60 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0"
        aria-expanded={!collapsed}
      >
        {collapsed ? (
          <>
            <ChevronUp className="h-3.5 w-3.5 text-amber-400" />
            <span>Mở bảng điều khiển (H)</span>
          </>
        ) : (
          <>
            <ChevronDown className="h-3.5 w-3.5 text-amber-400" />
            <span>Ẩn bảng (H)</span>
          </>
        )}
      </button>

      {/* Main collapsible horizontal dock */}
      <div
        className={`pointer-events-auto w-full max-w-[960px] rounded-2xl border border-slate-700/85 bg-[#121826]/95 shadow-2xl transition-all duration-200 ease-out ${
          collapsed
            ? 'pointer-events-none translate-y-[120%] opacity-0 max-h-0 overflow-hidden border-transparent py-0'
            : 'translate-y-0 opacity-100 p-3 sm:p-4'
        }`}
      >
        {/* Top Dock Row: Section Tabs + Quick Character Mode */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
          {/* Dock Category Tabs */}
          <div className="inline-flex items-center gap-1 rounded-lg bg-[#0c111b] p-1 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveTab('map')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'map'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Map className="h-3.5 w-3.5" />
              <span>Bản đồ &amp; Cảnh quan</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('appearance')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'appearance'
                  ? 'bg-slate-800 text-amber-300'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <User className="h-3.5 w-3.5" />
              <span>Nhân vật &amp; Skin</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('gear')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'gear'
                  ? 'bg-slate-800 text-amber-300'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Swords className="h-3.5 w-3.5" />
              <span>Vũ khí &amp; Trang bị</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pose')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'pose'
                  ? 'bg-slate-800 text-amber-300'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Hành động</span>
            </button>
          </div>

          {/* View Mode Segmented Control */}
          <div className="inline-flex items-center gap-1 rounded-lg bg-[#0c111b] p-1">
            {(
              [
                { id: 'versus', label: 'Mèo & Chó' },
                { id: 'cat', label: 'Mèo' },
                { id: 'dog', label: 'Chó' },
              ] as const
            ).map((opt) => {
              const active = state.viewMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setViewMode(opt.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab 1: 3D Map & Landmarks */}
        {activeTab === 'map' && (
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-20 shrink-0 text-xs font-medium text-slate-400">
                Địa danh
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {LANDMARKS.map((lm) => {
                  const active = state.landmark === lm.id;
                  return (
                    <button
                      key={lm.id}
                      type="button"
                      onClick={() => setLandmark(lm.id)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                          : 'border-slate-700/80 bg-[#182132] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {lm.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-20 shrink-0 text-xs font-medium text-slate-400">
                  Thời gian
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {TIMES_OF_DAY.map((t) => {
                    const active = state.timeOfDay === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTimeOfDay(t.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                            : 'border-slate-700/80 bg-[#182132] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-sm"
                          style={{ backgroundColor: t.swatch }}
                        />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onChange((p) => ({ ...p, stormRing: !p.stormRing }))}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    state.stormRing
                      ? 'border-fuchsia-400 bg-fuchsia-500/15 text-fuchsia-200'
                      : 'border-slate-700/80 bg-[#182132] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {state.stormRing ? 'Vòng Bo: Bật' : 'Vòng Bo: Tắt'}
                </button>
                <button
                  type="button"
                  onClick={() => onChange((p) => ({ ...p, followHero: !p.followHero }))}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    state.followHero
                      ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                      : 'border-slate-700/80 bg-[#182132] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  Theo nhân vật
                </button>
                <button
                  type="button"
                  onClick={() => onChange((p) => ({ ...p, autoRotate: !p.autoRotate }))}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    state.autoRotate
                      ? 'border-sky-400 bg-sky-500/15 text-sky-200'
                      : 'border-slate-700/80 bg-[#182132] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>Xoay cảnh</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Appearance (Breeds + 6 Cat Skins + 6 Dog Skins) */}
        {activeTab === 'appearance' && (
          <div className="flex flex-col gap-2.5">
            {state.viewMode !== 'dog' && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-20 shrink-0 text-xs font-medium text-slate-400">
                  Giống Mèo
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {CAT_BREEDS.map((b) => {
                    const active = state.catBreed === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setCatBreed(b.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                            : 'border-slate-700/80 bg-[#182132] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-sm"
                          style={{ backgroundColor: b.swatch }}
                        />
                        <span>{b.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {state.viewMode !== 'dog' && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-20 shrink-0 text-xs font-medium text-slate-400">
                  Skin Mèo
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {CAT_SKINS.map((s) => {
                    const active = state.catSkin === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setCatSkin(s.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                            : 'border-slate-700/80 bg-[#182132] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-sm border border-white/25"
                          style={{ backgroundColor: s.swatch }}
                        />
                        <span>{s.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {state.viewMode !== 'cat' && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-20 shrink-0 text-xs font-medium text-slate-400">
                  Skin Chó
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {DOG_SKINS.map((s) => {
                    const active = state.dogSkin === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setDogSkin(s.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                            : 'border-slate-700/80 bg-[#182132] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-sm border border-white/25"
                          style={{ backgroundColor: s.swatch }}
                        />
                        <span>{s.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Weapons & Equipment Gear */}
        {activeTab === 'gear' && (
          <div className="flex flex-col gap-2.5">
            {state.viewMode === 'versus' && (
              <div className="flex items-center gap-2">
                <span className="w-20 shrink-0 text-xs font-medium text-slate-400">
                  Trang bị cho
                </span>
                <div className="inline-flex items-center gap-1 rounded-lg bg-[#0c111b] p-0.5">
                  <button
                    type="button"
                    onClick={() => setGearTarget('cat')}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      effectiveGearTarget === 'cat'
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Mèo
                  </button>
                  <button
                    type="button"
                    onClick={() => setGearTarget('dog')}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      effectiveGearTarget === 'dog'
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Chó
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <span className="w-20 shrink-0 text-xs font-medium text-slate-400">
                Vũ khí 3D
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {WEAPONS.map((w) => {
                  const active = activeGear.weapon === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => updateActiveGear({ weapon: w.id as WeaponId })}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                          : 'border-slate-700/80 bg-[#182132] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {w.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-20 shrink-0 text-xs font-medium text-slate-400">
                  Giáp &amp; Đồ
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateActiveGear({ armor: !activeGear.armor })}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      activeGear.armor
                        ? 'border-sky-400 bg-sky-500/15 text-sky-200'
                        : 'border-slate-700/80 bg-[#182132] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <Shield className="h-3.5 w-3.5" />
                    <span>Giáp Khiên</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updateActiveGear({ helmet: !activeGear.helmet })}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      activeGear.helmet
                        ? 'border-sky-400 bg-sky-500/15 text-sky-200'
                        : 'border-slate-700/80 bg-[#182132] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    Mũ Chiến Binh
                  </button>
                  <button
                    type="button"
                    onClick={() => updateActiveGear({ boots: !activeGear.boots })}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      activeGear.boots
                        ? 'border-sky-400 bg-sky-500/15 text-sky-200'
                        : 'border-slate-700/80 bg-[#182132] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    Giày Thần Tốc
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={equipFullGear}
                className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
              >
                Mặc đủ bộ
              </button>
            </div>
          </div>
        )}

        {/* Tab 4: Animations, Stance & Transformation */}
        {activeTab === 'pose' && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-20 shrink-0 text-xs font-medium text-slate-400">
              Hành động
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {ACTIONS.map((a) => {
                const active = state.action === a.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAction(a.id)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                        : 'border-slate-700/80 bg-[#182132] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {a.label}
                  </button>
                );
              })}

              <span className="mx-1 h-4 w-px bg-slate-700" aria-hidden="true" />

              <button
                type="button"
                onClick={() => onChange((p) => ({ ...p, bipedal: !p.bipedal }))}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  state.bipedal
                    ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-700/80 bg-[#182132] text-slate-300 hover:border-slate-500'
                }`}
              >
                {state.bipedal ? 'Tư thế: 2 chân' : 'Tư thế: 4 chân'}
              </button>

              <button
                type="button"
                onClick={() => onChange((p) => ({ ...p, transformed: !p.transformed }))}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  state.transformed
                    ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                    : 'border-slate-700/80 bg-[#182132] text-slate-300 hover:border-slate-500'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Biến hình Siêu Cấp</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
