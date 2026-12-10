import type { RefObject } from 'react';
import {
  Crosshair,
  Eye,
  Music,
  Pause,
  Shield,
  Sun,
  Sunset,
  Moon,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { TimeOfDayId } from '../types/character';
import { WEAPON_META, type HudSnapshot } from '../types/game';

interface GameHudProps {
  hud: HudSnapshot;
  timeOfDay: TimeOfDayId;
  muted: boolean;
  bgmOn: boolean;
  minimapRef: RefObject<HTMLCanvasElement | null>;
  onCycleTime: () => void;
  onToggleCameraView: () => void;
  onTogglePointerLock: () => void;
  onToggleBgm: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onFire: () => void;
  onClaw: () => void;
  onYarn: () => void;
  onDash: () => void;
  onSummon: () => void;
  onTransform: () => void;
  onJump: () => void;
  onVirtualMove: (dir: 'up' | 'down' | 'left' | 'right', active: boolean) => void;
}

function fmtCd(cd: number): string {
  return cd > 0.05 ? `${cd.toFixed(1)}s` : 'Sẵn sàng';
}

export function GameHud({
  hud,
  timeOfDay,
  muted,
  bgmOn,
  minimapRef,
  onCycleTime,
  onToggleCameraView,
  onTogglePointerLock,
  onToggleBgm,
  onToggleMute,
  onPause,
  onFire,
  onClaw,
  onYarn,
  onDash,
  onSummon,
  onTransform,
  onJump,
  onVirtualMove,
}: GameHudProps) {
  const weaponMeta = WEAPON_META[hud.gear.weapon];
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const shieldPct = Math.max(0, Math.min(100, hud.shield));
  const isFirstPerson = hud.cameraView === 'first';
  const hasRangedWeapon =
    hud.gear.weapon === 'fishgun' ||
    hud.gear.weapon === 'shotgun' ||
    hud.gear.weapon === 'bazooka';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
      {/* Storm Damage Edge Vignette */}
      {hud.inStorm && (
        <div
          className="pointer-events-none fixed inset-0 z-0"
          style={{
            boxShadow:
              'inset 0 0 46px 14px rgba(168, 85, 247, 0.55), inset 0 0 84px 18px rgba(220, 38, 38, 0.42)',
          }}
        />
      )}

      {/* First-Person Precision Center Crosshair */}
      {isFirstPerson && (
        <div
          className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center"
          aria-hidden="true"
        >
          <div className="relative h-7 w-7">
            <span
              className={`absolute top-0 left-1/2 h-2 w-[2px] -translate-x-1/2 rounded-full shadow-[0_0_2px_rgba(0,0,0,0.95)] ${
                hasRangedWeapon ? 'bg-amber-300' : 'bg-white/95'
              }`}
            />
            <span
              className={`absolute bottom-0 left-1/2 h-2 w-[2px] -translate-x-1/2 rounded-full shadow-[0_0_2px_rgba(0,0,0,0.95)] ${
                hasRangedWeapon ? 'bg-amber-300' : 'bg-white/95'
              }`}
            />
            <span
              className={`absolute top-1/2 left-0 h-[2px] w-2 -translate-y-1/2 rounded-full shadow-[0_0_2px_rgba(0,0,0,0.95)] ${
                hasRangedWeapon ? 'bg-amber-300' : 'bg-white/95'
              }`}
            />
            <span
              className={`absolute top-1/2 right-0 h-[2px] w-2 -translate-y-1/2 rounded-full shadow-[0_0_2px_rgba(0,0,0,0.95)] ${
                hasRangedWeapon ? 'bg-amber-300' : 'bg-white/95'
              }`}
            />
            <span
              className={`absolute top-1/2 left-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-[0_0_2px_rgba(0,0,0,0.95)] ${
                hasRangedWeapon ? 'bg-amber-400' : 'bg-white'
              }`}
            />
          </div>
        </div>
      )}

      {/* Top HUD Bar */}
      <div className="relative z-10 flex items-start justify-between gap-3">
        {/* Left: Compact Stats + Minimap */}
        <div className="flex flex-col gap-2">
          <div className="pointer-events-auto flex flex-wrap items-center gap-x-3.5 gap-y-1 rounded-xl border border-slate-700/80 bg-[#0f172a]/88 px-3.5 py-2 text-xs text-slate-200 tabular-nums">
            <span>
              Điểm <strong className="font-bold text-amber-300">{hud.score}</strong>
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span>
              Kỷ lục <strong className="font-semibold text-white">{hud.highScore}</strong>
            </span>
            {hud.mode === 'royale' && (
              <>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span>
                  Còn sống{' '}
                  <strong className="font-bold text-violet-300">
                    {hud.aliveCount}/{hud.totalFighters}
                  </strong>
                </span>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span>
                  Bo <strong className="font-bold text-fuchsia-300">{hud.zoneTimer}s</strong>
                </span>
              </>
            )}
            {hud.mode === 'combat' && (
              <>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span>
                  Đợt <strong className="font-bold text-amber-300">{hud.wave}</strong>
                </span>
              </>
            )}
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span>
              Hạ <strong className="font-bold text-rose-300">{hud.koCount}</strong>
            </span>
            {hud.combo > 1 && (
              <>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span className="font-bold text-amber-300">Combo x{hud.combo}</span>
              </>
            )}
          </div>

          {/* Live 2D Minimap */}
          <div className="w-fit overflow-hidden rounded-xl border border-slate-700/90 bg-[#0c1a2e]/90 p-1 shadow-lg">
            <canvas
              ref={minimapRef}
              width={120}
              height={120}
              className="block h-[108px] w-[108px] rounded-lg sm:h-[120px] sm:w-[120px]"
              aria-label="Bản đồ nhỏ"
            />
          </div>
        </div>

        {/* Center: Target / Boss Dog HP Bar + Toast */}
        <div className="hidden flex-col items-center gap-2 md:flex">
          {hud.targetDog && (
            <div
              className={`w-72 rounded-xl border px-3.5 py-2 shadow-lg ${
                hud.targetDog.isBoss
                  ? 'border-amber-500/90 bg-[#1f1612]/92'
                  : 'border-slate-700/85 bg-[#0f172a]/88'
              }`}
            >
              <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                <span className={hud.targetDog.isBoss ? 'text-amber-300' : 'text-rose-200'}>
                  {hud.targetDog.name}
                </span>
                <span className="text-slate-300 tabular-nums">
                  {hud.targetDog.hp} / {hud.targetDog.maxHp}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full transition-all duration-150 ${
                    hud.targetDog.isBoss ? 'bg-amber-500' : 'bg-rose-500'
                  }`}
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.targetDog.hp / hud.targetDog.maxHp) * 100))}%`,
                  }}
                />
              </div>
              <p className="mt-1 text-center text-[11px] font-medium text-slate-300">
                {hud.targetDog.stateLabel}
              </p>
            </div>
          )}

          {hud.toast && (
            <div className="rounded-lg border border-amber-500/60 bg-[#1a1410]/92 px-4 py-1.5 text-xs font-semibold text-amber-200 shadow-lg">
              {hud.toast}
            </div>
          )}
        </div>

        {/* Right: HP/Shield + Audio/Time/Pause Controls + Kill Feed */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-slate-700/80 bg-[#0f172a]/88 px-3 py-2">
            {/* HP & Shield Bars */}
            <div className="flex w-28 flex-col gap-1 sm:w-32">
              <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums">
                <span className="text-rose-300">HP {hud.hp}</span>
                {hud.shield > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-sky-300">
                    <Shield className="h-3 w-3" />
                    {hud.shield}
                  </span>
                )}
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-rose-500 transition-all duration-150"
                  style={{ width: `${hpPct}%` }}
                />
              </div>
              {hud.shield > 0 && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-sky-400 transition-all duration-150"
                    style={{ width: `${shieldPct}%` }}
                  />
                </div>
              )}
            </div>

            <div className="h-6 w-px bg-slate-700" aria-hidden="true" />

            <button
              type="button"
              onClick={onToggleCameraView}
              title="Đổi góc nhìn thứ nhất / thứ ba (Phím V)"
              aria-label="Đổi góc nhìn camera"
              className={`flex h-8 items-center gap-1.5 rounded-lg border px-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isFirstPerson
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                  : 'border-slate-700 bg-[#182132] text-slate-200 hover:border-amber-400 hover:text-amber-300'
              }`}
            >
              {isFirstPerson ? <Eye className="h-3.5 w-3.5" /> : <Video className="h-3.5 w-3.5" />}
              <span>{isFirstPerson ? '1st' : '3rd'}</span>
            </button>

            {isFirstPerson && (
              <button
                type="button"
                onClick={onTogglePointerLock}
                title="Khóa chuột để xoay góc nhìn tự do (Esc để mở khóa)"
                aria-label="Khóa hoặc mở khóa chuột FPS"
                className={`hidden h-8 items-center gap-1 rounded-lg border px-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:flex ${
                  hud.pointerLocked
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                    : 'border-slate-700 bg-[#182132] text-slate-200 hover:border-sky-400 hover:text-sky-200'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5" />
                <span>{hud.pointerLocked ? 'Đã khóa' : 'Khóa chuột'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onCycleTime}
              title="Đổi thời gian (Ban ngày / Hoàng hôn / Ban đêm)"
              aria-label="Đổi thời gian"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-[#182132] text-slate-200 transition-colors hover:border-amber-400 hover:text-amber-300"
            >
              {timeOfDay === 'day' ? (
                <Sun className="h-4 w-4" />
              ) : timeOfDay === 'sunset' ? (
                <Sunset className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onToggleBgm}
              title="Bật/Tắt nhạc nền"
              aria-label="Bật hoặc tắt nhạc nền"
              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                bgmOn
                  ? 'border-slate-700 bg-[#182132] text-amber-300 hover:border-amber-400'
                  : 'border-slate-800 bg-[#111724] text-slate-500'
              }`}
            >
              <Music className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              title="Bật/Tắt âm thanh"
              aria-label="Bật hoặc tắt âm thanh"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-[#182132] text-slate-200 transition-colors hover:border-amber-400"
            >
              {muted ? <VolumeX className="h-4 w-4 text-slate-500" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onPause}
              title="Tạm dừng (Esc / P)"
              aria-label="Tạm dừng"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-[#182132] text-slate-200 transition-colors hover:border-amber-400"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          {/* Kill Feed */}
          {hud.killFeed.length > 0 && (
            <div className="flex max-w-[240px] flex-col items-end gap-1">
              {hud.killFeed.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-slate-700/80 bg-[#0f172a]/85 px-2.5 py-1 text-[11px] font-medium text-slate-100"
                >
                  {item.text}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Toast */}
      {hud.toast && (
        <div className="mx-auto rounded-lg border border-amber-500/60 bg-[#1a1410]/92 px-3.5 py-1 text-xs font-semibold text-amber-200 md:hidden">
          {hud.toast}
        </div>
      )}

      {/* Bottom Bar: Touch Controls (mobile) + Equipment + Combat Skill Bar */}
      <div className="relative z-10 flex flex-col items-center gap-2">
        {/* Equipment Summary Strip */}
        <div className="flex items-center gap-3 rounded-lg border border-slate-700/75 bg-[#0f172a]/85 px-3 py-1 text-[11px] font-medium text-slate-300">
          <span className={hud.gear.weapon !== 'none' ? 'text-amber-300 font-semibold' : 'text-slate-500'}>
            Vũ khí: {weaponMeta.short}
            {hud.gear.weapon !== 'none' ? ` (${hud.weaponAmmo})` : ''}
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className={hud.gear.armor ? 'text-sky-300 font-semibold' : 'text-slate-500'}>
            Giáp Khiên
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className={hud.gear.boots ? 'text-amber-300 font-semibold' : 'text-slate-500'}>
            Giày Tốc
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className={hud.gear.helmet ? 'text-emerald-300 font-semibold' : 'text-slate-500'}>
            Mũ Chiến
          </span>
          {hud.allyCount > 0 && (
            <>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="text-sky-300 font-semibold">Đồng đội: {hud.allyCount}</span>
            </>
          )}
        </div>

        {/* Clickable Skill Bar */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-slate-700/85 bg-[#0f172a]/92 p-2 shadow-xl">
          <button
            type="button"
            onClick={onFire}
            className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition-colors whitespace-nowrap shrink-0 ${
              hud.gear.weapon !== 'none' && hud.fireCd <= 0.05
                ? 'border-sky-400 bg-sky-500/15 text-sky-100 hover:bg-sky-500/25'
                : 'border-slate-700 bg-[#182132] text-slate-300'
            }`}
          >
            <div>
              <div className="text-xs font-semibold leading-tight">
                {hud.gear.weapon !== 'none' ? weaponMeta.short : 'Bắn / Cào'}
              </div>
              <div className="text-[10px] text-slate-400">G / Trái</div>
            </div>
            <span className="text-[11px] font-semibold text-sky-300 tabular-nums">
              {hud.gear.weapon !== 'none' ? (hud.fireCd > 0.05 ? fmtCd(hud.fireCd) : `${hud.weaponAmmo}`) : 'Cào'}
            </span>
          </button>

          <button
            type="button"
            onClick={onClaw}
            className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition-colors whitespace-nowrap shrink-0 ${
              hud.clawCd <= 0.05
                ? 'border-amber-400/80 bg-amber-500/12 text-amber-100 hover:bg-amber-500/20'
                : 'border-slate-700 bg-[#182132] text-slate-400'
            }`}
          >
            <div>
              <div className="text-xs font-semibold leading-tight">Cào móng</div>
              <div className="text-[10px] text-slate-400">F / J</div>
            </div>
            <span className="text-[11px] font-semibold text-amber-300 tabular-nums">
              {fmtCd(hud.clawCd)}
            </span>
          </button>

          <button
            type="button"
            onClick={onYarn}
            className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition-colors whitespace-nowrap shrink-0 ${
              hud.yarnCd <= 0.05
                ? 'border-violet-400/80 bg-violet-500/12 text-violet-100 hover:bg-violet-500/20'
                : 'border-slate-700 bg-[#182132] text-slate-400'
            }`}
          >
            <div>
              <div className="text-xs font-semibold leading-tight">Ném len</div>
              <div className="text-[10px] text-slate-400">E / K</div>
            </div>
            <span className="text-[11px] font-semibold text-violet-300 tabular-nums">
              {fmtCd(hud.yarnCd)}
            </span>
          </button>

          <button
            type="button"
            onClick={onDash}
            className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition-colors whitespace-nowrap shrink-0 ${
              hud.dashCd <= 0.05
                ? 'border-emerald-400/80 bg-emerald-500/12 text-emerald-100 hover:bg-emerald-500/20'
                : 'border-slate-700 bg-[#182132] text-slate-400'
            }`}
          >
            <div>
              <div className="text-xs font-semibold leading-tight">Lướt né</div>
              <div className="text-[10px] text-slate-400">Shift / L</div>
            </div>
            <span className="text-[11px] font-semibold text-emerald-300 tabular-nums">
              {fmtCd(hud.dashCd)}
            </span>
          </button>

          <button
            type="button"
            onClick={onSummon}
            className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition-colors whitespace-nowrap shrink-0 ${
              hud.summonCd <= 0.05
                ? 'border-sky-400/80 bg-sky-500/12 text-sky-100 hover:bg-sky-500/20'
                : 'border-slate-700 bg-[#182132] text-slate-400'
            }`}
          >
            <div>
              <div className="text-xs font-semibold leading-tight">Đồng đội</div>
              <div className="text-[10px] text-slate-400">C / I</div>
            </div>
            <span className="text-[11px] font-semibold text-sky-300 tabular-nums">
              {fmtCd(hud.summonCd)}
            </span>
          </button>

          <button
            type="button"
            onClick={onTransform}
            className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition-colors whitespace-nowrap shrink-0 ${
              hud.transformActive
                ? 'border-rose-400 bg-rose-500/25 text-rose-100'
                : hud.transformCharge >= 100
                  ? 'border-amber-400 bg-amber-500/25 text-amber-100 hover:bg-amber-500/35'
                  : 'border-slate-700 bg-[#182132] text-slate-300'
            }`}
          >
            <div className="min-w-[66px]">
              <div className="text-xs font-semibold leading-tight">Biến hình</div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full transition-all duration-150 ${
                    hud.transformActive ? 'bg-rose-400' : 'bg-amber-400'
                  }`}
                  style={{
                    width: `${hud.transformActive ? (hud.transformRemaining / 12) * 100 : hud.transformCharge}%`,
                  }}
                />
              </div>
            </div>
            <span className="text-[11px] font-bold text-amber-300 tabular-nums">
              {hud.transformActive ? `${hud.transformRemaining}s` : `${Math.floor(hud.transformCharge)}%`}
            </span>
          </button>
        </div>

        {/* Touch Movement Pad on Mobile */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:hidden">
          {(
            [
              ['left', '◀'],
              ['up', '▲'],
              ['down', '▼'],
              ['right', '▶'],
            ] as const
          ).map(([dir, sym]) => (
            <button
              key={dir}
              type="button"
              onPointerDown={() => onVirtualMove(dir, true)}
              onPointerUp={() => onVirtualMove(dir, false)}
              onPointerLeave={() => onVirtualMove(dir, false)}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-[#0f172a]/90 text-sm font-bold text-white active:bg-amber-500 active:text-slate-950"
            >
              {sym}
            </button>
          ))}
          <button
            type="button"
            onClick={onJump}
            className="h-11 rounded-xl border border-amber-500/80 bg-amber-500/20 px-4 text-xs font-bold text-amber-200 active:bg-amber-500 active:text-slate-950"
          >
            Nhảy
          </button>
        </div>

        <p className="hidden text-[11px] font-medium text-slate-200/90 drop-shadow sm:block">
          {isFirstPerson
            ? 'WASD di chuyển · Di chuột xoay & ngắm bắn · Chuột trái bắn/cào · Chuột phải ném len · Space nhảy kép · V đổi góc nhìn · R chơi lại'
            : 'WASD / Mũi tên di chuyển · Di chuột xoay camera · Chuột trái bắn/cào · Chuột phải ném len · Space nhảy kép · V góc nhìn thứ nhất · R chơi lại'}
        </p>
      </div>
    </div>
  );
}
