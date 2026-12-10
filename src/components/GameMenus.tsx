import {
  CAT_BREEDS,
  CAT_SKINS,
  DOG_SKINS,
  TIMES_OF_DAY,
} from '../types/character';
import type {
  DogSkinChoice,
  GameConfig,
  GameMode,
  HudSnapshot,
} from '../types/game';

interface GameMenusProps {
  config: GameConfig;
  hud: HudSnapshot;
  onConfigChange: (next: GameConfig) => void;
  onStart: () => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnMenu: () => void;
}

const MODES: { id: GameMode; title: string; desc: string }[] = [
  { id: 'royale', title: 'Battle Royale 3D', desc: '8 đấu sĩ · Vòng bo · Nhặt hòm đồ' },
  { id: 'combat', title: 'Đấu Đợt', desc: 'Chó AI & Sói Boss theo từng đợt' },
  { id: 'classic', title: 'Bắt cá 3D', desc: 'Săn cá vàng · Né giọt nước rơi' },
];

export function GameMenus({
  config,
  hud,
  onConfigChange,
  onStart,
  onResume,
  onRestart,
  onReturnMenu,
}: GameMenusProps) {
  if (hud.phase === 'playing') return null;

  if (hud.phase === 'menu') {
    return (
      <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#090d16]/55 p-4">
        <div className="max-h-[94vh] w-full max-w-[660px] overflow-y-auto rounded-2xl border border-slate-700/90 bg-[#121826]/95 p-5 text-slate-100 shadow-2xl sm:p-6">
          <div className="text-center">
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Mèo vs Chó 3D — Battle Royale
            </h1>
            <p className="mt-1.5 text-xs text-slate-300 sm:text-sm">
              Chiến đấu trên đảo 3D với đường hầm xuyên núi, hầm trú ẩn, sông cầu, bãi biển và vòng bo thu hẹp.
            </p>
          </div>

          {/* Mode Selection */}
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {MODES.map((m) => {
              const active = config.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onConfigChange({ ...config, mode: m.id })}
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors ${
                    active
                      ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                      : 'border-slate-700/80 bg-[#182132] text-slate-200 hover:border-slate-500'
                  }`}
                >
                  <span className="text-sm font-bold">{m.title}</span>
                  <span className="mt-0.5 text-[11px] text-slate-400">{m.desc}</span>
                </button>
              );
            })}
          </div>

          {/* Cat Breed */}
          <div className="mt-4 grid grid-cols-3 gap-2">
            {CAT_BREEDS.map((b) => {
              const active = config.catBreed === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onConfigChange({ ...config, catBreed: b.id })}
                  className={`flex flex-col items-center rounded-xl border px-2 py-2 text-center transition-colors ${
                    active
                      ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                      : 'border-slate-700/80 bg-[#182132] text-slate-200 hover:border-slate-500'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: b.swatch }}
                    />
                    {b.label}
                  </span>
                  <span className="mt-0.5 text-[10.5px] text-slate-400">{b.subtitle}</span>
                </button>
              );
            })}
          </div>

          {/* Skins & Time of Day */}
          <div className="mt-4 flex flex-col gap-2.5 rounded-xl border border-slate-800 bg-[#0d131f] p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-18 shrink-0 text-xs font-semibold text-slate-400">Skin Mèo</span>
              <div className="flex flex-wrap gap-1.5">
                {CAT_SKINS.map((s) => {
                  const active = config.catSkin === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onConfigChange({ ...config, catSkin: s.id })}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                          : 'border-slate-700/80 bg-[#182132] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-sm border border-white/25"
                        style={{ backgroundColor: s.swatch }}
                      />
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="w-18 shrink-0 text-xs font-semibold text-slate-400">Skin Chó</span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => onConfigChange({ ...config, dogSkin: 'random' })}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    config.dogSkin === 'random'
                      ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                      : 'border-slate-700/80 bg-[#182132] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  Đa dạng
                </button>
                {DOG_SKINS.map((s) => {
                  const active = config.dogSkin === (s.id as DogSkinChoice);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onConfigChange({ ...config, dogSkin: s.id })}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                          : 'border-slate-700/80 bg-[#182132] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-sm border border-white/25"
                        style={{ backgroundColor: s.swatch }}
                      />
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="w-18 shrink-0 text-xs font-semibold text-slate-400">Ánh sáng</span>
              <div className="flex flex-wrap gap-1.5">
                {TIMES_OF_DAY.map((t) => {
                  const active = config.timeOfDay === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onConfigChange({ ...config, timeOfDay: t.id })}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                          : 'border-slate-700/80 bg-[#182132] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: t.swatch }}
                      />
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="w-18 shrink-0 text-xs font-semibold text-slate-400">Góc nhìn</span>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['third', 'Thứ ba (TPS)'],
                    ['first', 'Thứ nhất (FPS)'],
                  ] as const
                ).map(([viewId, label]) => {
                  const active = config.cameraView === viewId;
                  return (
                    <button
                      key={viewId}
                      type="button"
                      onClick={() => onConfigChange({ ...config, cameraView: viewId })}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                          : 'border-slate-700/80 bg-[#182132] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Concise Controls Reference */}
          <div className="mt-3.5 rounded-xl border border-slate-800 bg-[#161e2e] px-3.5 py-2.5 text-xs leading-relaxed text-slate-300">
            <div>
              <strong className="text-amber-300">Di chuyển:</strong> WASD / Mũi tên ·{' '}
              <strong className="text-amber-300">Nhảy kép:</strong> Space ·{' '}
              <strong className="text-amber-300">Xoay camera:</strong> Di chuột qua lại ·{' '}
              <strong className="text-amber-300">Góc nhìn 1st/3rd:</strong> Phím V
            </div>
            <div className="mt-0.5">
              <strong className="text-sky-300">Kỹ năng:</strong> Chuột trái / G bắn súng · Chuột phải / E ném cuộn len (choáng) · F cào móng · Shift lướt · C gọi đồng đội · Q biến hình
            </div>
          </div>

          <div className="mt-5 flex justify-center">
            <button
              type="button"
              onClick={onStart}
              className="rounded-xl bg-amber-500 px-8 py-3 text-sm font-bold text-slate-950 shadow-lg transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              Bắt đầu chơi 3D
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase === 'paused') {
    return (
      <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#090d16]/65 p-4">
        <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#121826]/95 p-6 text-center shadow-2xl">
          <h2 className="text-xl font-bold text-white">Tạm dừng</h2>
          <p className="mt-1 text-xs text-slate-400">
            Mèo nghỉ lấy hơi một chút trước khi tiếp tục trận đấu.
          </p>
          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="w-full rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
            >
              Tiếp tục chơi
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="w-full rounded-xl border border-slate-700 bg-[#182132] py-2.5 text-sm font-semibold text-slate-100 transition-colors hover:border-slate-500"
            >
              Chơi lại từ đầu
            </button>
            <button
              type="button"
              onClick={onReturnMenu}
              className="w-full rounded-xl border border-slate-700 bg-[#182132] py-2.5 text-sm font-semibold text-slate-300 transition-colors hover:border-slate-500"
            >
              Về màn hình chính
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Victory or Game Over Modal
  const isVictory = hud.phase === 'victory';
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#090d16]/70 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#121826]/95 p-6 text-center shadow-2xl">
        <p className="text-xs font-semibold text-amber-400">
          {hud.mode === 'royale'
            ? isVictory
              ? 'TOP 1 · CHIẾN THẮNG TUYỆT ĐỐI'
              : `HẠNG #${hud.placement} / ${hud.totalFighters}`
            : hud.mode === 'combat'
              ? `ĐẠT ĐỢT ${hud.wave}`
              : 'CHẾ ĐỘ BẮT CÁ 3D'}
        </p>
        <h2 className="mt-1 text-2xl font-extrabold text-white">
          {isVictory ? 'Mèo giành chiến thắng!' : 'Mèo hết sức rồi!'}
        </h2>

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-[#0d131f] p-3 tabular-nums">
          <div>
            <div className="text-[11px] text-slate-400">Điểm số</div>
            <div className="mt-0.5 text-lg font-bold text-amber-300">{hud.score}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Kỷ lục</div>
            <div className="mt-0.5 text-lg font-bold text-white">{hud.highScore}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Hạ chó</div>
            <div className="mt-0.5 text-lg font-bold text-rose-300">{hud.koCount}</div>
          </div>
        </div>

        <div className="mt-5 flex justify-center gap-2.5">
          <button
            type="button"
            onClick={onRestart}
            className="rounded-xl bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
          >
            Chơi lại
          </button>
          <button
            type="button"
            onClick={onReturnMenu}
            className="rounded-xl border border-slate-700 bg-[#182132] px-5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-500"
          >
            Đổi chế độ
          </button>
        </div>
      </div>
    </div>
  );
}
