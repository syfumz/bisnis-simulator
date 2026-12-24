import { useEffect, useRef, useState } from 'react';
import { UIManager } from './components/UIManager';
import { MINIMARKET_BLUEPRINT } from './game/businessConfig';
import { GameScene } from './game/GameScene';
import type { GraphicsQuality, HudSnapshot, TimeOfDayMode, TouchMode } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  locationLabel: 'Trotoar · Jl. Niaga',
  isInside: false,
  playerX: 0,
  playerZ: 3.6,
  isRunning: false,
  clockText: '08:30',
  dayPeriod: 'Pagi',
  timeMode: 'auto',
  business: {
    id: MINIMARKET_BLUEPRINT.id,
    name: MINIMARKET_BLUEPRINT.name,
    typeLabel: 'Minimarket',
    status: 'setup',
    cashBalance: MINIMARKET_BLUEPRINT.initialCapital,
    dailyRevenue: 0,
    dailyExpenses: 0,
    netProfit: 0,
    doorOpen: false,
    isPlayerInside: false,
    holdingItemName: null,
  },
  activePrompt: null,
  toast: null,
  quality: 'medium',
  touchMode: 'auto',
  muted: false,
  fps: 60,
  frameTimeMs: 16.7,
  showFpsMonitor: false,
  isFullscreen: false,
  fullscreenSupported: true,
  stageLabel: 'Tahap 1 · Prototype 3D',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<GameScene | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    const initialPhase = autostart ? 'playing' : 'title';
    document.body.dataset.state = initialPhase;

    let gameScene: GameScene | null = null;
    try {
      gameScene = new GameScene(
        container,
        {
          onHudUpdate: (snapshot) => setHud(snapshot),
          onWebGLContextLost: () => setContextLost(true),
        },
        initialPhase,
      );
      sceneRef.current = gameScene;
    } catch {
      setContextLost(true);
    }

    return () => {
      gameScene?.dispose();
      sceneRef.current = null;
    };
  }, []);

  const handleStart = () => sceneRef.current?.startGame();
  const handleResume = () => sceneRef.current?.setPhase('playing');
  const handleOpenMenu = () => sceneRef.current?.setPhase('paused');
  const handleBackToTitle = () => sceneRef.current?.setPhase('title');
  const handleSetQuality = (q: GraphicsQuality) => sceneRef.current?.setQuality(q);
  const handleSetTouchMode = (m: TouchMode) => sceneRef.current?.setTouchMode(m);
  const handleSetTimeMode = (mode: TimeOfDayMode) => sceneRef.current?.setTimeMode(mode);
  const handleSetShowFpsMonitor = (show: boolean) => sceneRef.current?.setShowFpsMonitor(show);
  const handleToggleFullscreen = () => {
    void sceneRef.current?.toggleFullscreen();
  };
  const handleToggleMute = () => sceneRef.current?.toggleMute();
  const handleResetPosition = () => sceneRef.current?.resetPlayerPosition();
  const handleInteract = () => sceneRef.current?.triggerInteract();
  const handleTouchMove = (x: number, y: number) => sceneRef.current?.setTouchMove(x, y);
  const handleTouchSprint = (sprinting: boolean) => sceneRef.current?.setTouchSprint(sprinting);
  const handleCameraRotate = (dx: number, dy: number) => sceneRef.current?.rotateCamera(dx, dy);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#c8e2f6]">
      {/* Dedicated isolated WebGL canvas container so React HUD re-renders never reset 3D scene */}
      <div
        ref={mountRef}
        data-testid="game-viewport"
        className="absolute inset-0 h-full w-full"
      />

      {contextLost && (
        <div
          className="fixed inset-0 z-40 flex flex-col items-center justify-center p-6 text-center text-white"
          style={{ backgroundColor: 'rgba(15, 25, 34, 0.94)' }}
        >
          <h2 className="text-xl font-bold">Tampilan 3D Terhenti</h2>
          <p className="mt-2 max-w-sm text-sm text-slate-300">
            Konteks grafis WebGL terputus. Muat ulang halaman untuk melanjutkan permainan.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-lg bg-[#0f766e] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#115e59] cursor-pointer"
          >
            Muat Ulang
          </button>
        </div>
      )}

      <UIManager
        hud={hud}
        onStart={handleStart}
        onResume={handleResume}
        onOpenMenu={handleOpenMenu}
        onBackToTitle={handleBackToTitle}
        onSetQuality={handleSetQuality}
        onSetTouchMode={handleSetTouchMode}
        onSetTimeMode={handleSetTimeMode}
        onSetShowFpsMonitor={handleSetShowFpsMonitor}
        onToggleFullscreen={handleToggleFullscreen}
        onToggleMute={handleToggleMute}
        onResetPosition={handleResetPosition}
        onInteract={handleInteract}
        onTouchMove={handleTouchMove}
        onTouchSprint={handleTouchSprint}
        onCameraRotate={handleCameraRotate}
      />
    </main>
  );
}
