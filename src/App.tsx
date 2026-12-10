/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameMenus } from './components/GameMenus';
import { gameAudio } from './three/audio3d';
import { MeoVsChoGameEngine } from './three/gameEngine';
import type { TimeOfDayId } from './types/character';
import type { GameConfig, GraphicsQualityId, HudSnapshot, ThrowSkillId } from './types/game';

const QUALITY_STORAGE_KEY = 'cat_fightclub_graphics_quality';

function loadSavedGraphicsQuality(): GraphicsQualityId {
  if (typeof window === 'undefined') return 'high';
  try {
    const saved = window.localStorage.getItem(QUALITY_STORAGE_KEY);
    if (saved === 'low' || saved === 'medium' || saved === 'high' || saved === 'cinematic') {
      return saved;
    }
  } catch {
    // Ignore localStorage access errors
  }
  return 'high';
}

type EngineWithQuality = MeoVsChoGameEngine & {
  setGraphicsQuality?: (quality: GraphicsQualityId) => void;
  useThrowSkill?: (side: 'cat' | 'dog', skill: ThrowSkillId) => void;
};

const INITIAL_CONFIG: GameConfig = {
  mode: 'royale',
  catBreed: 'orange',
  catSkin: 'classic',
  dogSkin: 'random',
  timeOfDay: 'day',
  cameraView: 'third',
  graphicsQuality: loadSavedGraphicsQuality(),
  throwSubMode: 'ai',
};

const INITIAL_HUD: HudSnapshot = {
  phase: 'menu',
  mode: 'royale',
  score: 0,
  highScore: 0,
  hp: 100,
  maxHp: 100,
  shield: 0,
  koCount: 0,
  aliveCount: 8,
  totalFighters: 8,
  wave: 1,
  allyCount: 0,
  enemyCount: 7,
  combo: 1,
  zoneRadius: 36,
  zoneTimer: 15,
  inStorm: false,
  gear: { weapon: 'none', armor: false, boots: false, helmet: false },
  weaponAmmo: 0,
  fireCd: 0,
  clawCd: 0,
  yarnCd: 0,
  dashCd: 0,
  summonCd: 0,
  transformCharge: 0,
  transformActive: false,
  transformRemaining: 0,
  targetDog: null,
  toast: null,
  killFeed: [],
  placement: 1,
  cameraView: 'third',
  pointerLocked: false,
};

const TIME_ORDER: TimeOfDayId[] = ['day', 'sunset', 'night'];

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<MeoVsChoGameEngine | null>(null);

  const [config, setConfig] = useState<GameConfig>(INITIAL_CONFIG);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [bgmOn, setBgmOn] = useState(true);
  const [webglLost, setWebglLost] = useState(false);

  // Mount Three.js 3D Game Engine once in isolated container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new MeoVsChoGameEngine(
      mount,
      INITIAL_CONFIG,
      (snapshot) => setHud(snapshot),
      (lost) => setWebglLost(lost),
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Attach live minimap canvas whenever playing HUD mounts
  useEffect(() => {
    engineRef.current?.setMinimapCanvas(hud.phase === 'playing' ? minimapRef.current : null);
  }, [hud.phase]);

  // Keep config cameraView aligned when toggled mid-match with V or HUD button
  useEffect(() => {
    setConfig((prev) =>
      prev.cameraView === hud.cameraView ? prev : { ...prev, cameraView: hud.cameraView },
    );
  }, [hud.cameraView]);

  const handleConfigChange = (next: GameConfig) => {
    setConfig(next);
    engineRef.current?.applyConfig(next);
  };

  const handleGraphicsQualityChange = (quality: GraphicsQualityId) => {
    try {
      window.localStorage.setItem(QUALITY_STORAGE_KEY, quality);
    } catch {
      // Ignore localStorage access errors
    }
    setConfig((prev) => ({ ...prev, graphicsQuality: quality }));
    (engineRef.current as EngineWithQuality | null)?.setGraphicsQuality?.(quality);
  };

  const handleCycleTime = () => {
    const idx = TIME_ORDER.indexOf(config.timeOfDay);
    const nextTime = TIME_ORDER[(idx + 1) % TIME_ORDER.length];
    const next = { ...config, timeOfDay: nextTime };
    setConfig(next);
    engineRef.current?.setTimeOfDay(nextTime);
  };

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      gameAudio.setMuted(next);
      return next;
    });
  };

  const handleToggleBgm = () => {
    setBgmOn((prev) => {
      const next = !prev;
      gameAudio.setBgmEnabled(next);
      return next;
    });
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#121826] select-none">
      {/* Isolated Full-Viewport 3D Game Canvas */}
      <div
        ref={canvasMountRef}
        className="h-full w-full"
        aria-label="Màn hình game 3D Mèo vs Chó"
      />

      {/* Active Gameplay HUD */}
      {hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          timeOfDay={config.timeOfDay}
          muted={muted}
          bgmOn={bgmOn}
          minimapRef={minimapRef}
          onCycleTime={handleCycleTime}
          onToggleCameraView={() => engineRef.current?.toggleCameraView()}
          onTogglePointerLock={() => engineRef.current?.togglePointerLock()}
          onToggleBgm={handleToggleBgm}
          onToggleMute={handleToggleMute}
          onPause={() => engineRef.current?.togglePause()}
          onFire={() => engineRef.current?.triggerFire()}
          onClaw={() => engineRef.current?.triggerClaw()}
          onYarn={() => engineRef.current?.triggerYarn()}
          onDash={() => engineRef.current?.triggerDash()}
          onSummon={() => engineRef.current?.triggerSummon()}
          onTransform={() => engineRef.current?.triggerTransform()}
          onJump={() => engineRef.current?.triggerJump()}
          onVirtualMove={(dir, active) => engineRef.current?.setVirtualInput(dir, active)}
          onUseThrowSkill={(side, skill) =>
            (engineRef.current as EngineWithQuality | null)?.useThrowSkill?.(side, skill)
          }
        />
      )}

      {/* Start, Pause, Victory & Game Over Overlays */}
      <GameMenus
        config={config}
        hud={hud}
        onConfigChange={handleConfigChange}
        onGraphicsQualityChange={handleGraphicsQualityChange}
        onStart={() => {
          engineRef.current?.startGame(config);
          if (config.mode !== 'throw') engineRef.current?.requestPointerLock();
        }}
        onResume={() => {
          engineRef.current?.togglePause();
          if (config.mode !== 'throw') engineRef.current?.requestPointerLock();
        }}
        onRestart={() => {
          engineRef.current?.startGame(config);
          if (config.mode !== 'throw') engineRef.current?.requestPointerLock();
        }}
        onReturnMenu={() => engineRef.current?.returnToMenu()}
      />

      {/* Graceful WebGL fallback overlay */}
      {webglLost && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#121826]/95 p-6 text-center">
          <div className="max-w-sm rounded-xl border border-slate-700 bg-[#1a2234] p-6">
            <h2 className="text-base font-semibold text-white">Đang khôi phục đồ họa 3D</h2>
            <p className="mt-2 text-sm text-slate-300">
              Ngữ cảnh WebGL tạm thời bị gián đoạn. Vui lòng chờ giây lát hoặc tải lại trang.
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
