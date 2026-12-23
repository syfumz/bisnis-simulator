import { useEffect, useState } from 'react';
import type { GraphicsQuality, HudSnapshot, TimeOfDayMode, TouchMode } from '../game/types';
import { GameHUD } from './GameHUD';
import { PauseMenu } from './PauseMenu';
import { TitleScreen } from './TitleScreen';
import { TouchControls } from './TouchControls';

interface UIManagerProps {
  hud: HudSnapshot;
  onStart: () => void;
  onResume: () => void;
  onOpenMenu: () => void;
  onBackToTitle: () => void;
  onSetQuality: (q: GraphicsQuality) => void;
  onSetTouchMode: (m: TouchMode) => void;
  onSetTimeMode: (mode: TimeOfDayMode) => void;
  onSetShowFpsMonitor: (show: boolean) => void;
  onToggleFullscreen: () => void;
  onToggleMute: () => void;
  onResetPosition: () => void;
  onInteract: () => void;
  onTouchMove: (x: number, y: number) => void;
  onTouchSprint: (sprinting: boolean) => void;
  onCameraRotate: (dx: number, dy: number) => void;
}

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const hasTouch = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
  const narrow = window.innerWidth <= 768;
  return coarse || narrow || (hasTouch && window.innerWidth <= 1024);
}

export function UIManager({
  hud,
  onStart,
  onResume,
  onOpenMenu,
  onBackToTitle,
  onSetQuality,
  onSetTouchMode,
  onSetTimeMode,
  onSetShowFpsMonitor,
  onToggleFullscreen,
  onToggleMute,
  onResetPosition,
  onInteract,
  onTouchMove,
  onTouchSprint,
  onCameraRotate,
}: UIManagerProps) {
  const [isTouchEnv, setIsTouchEnv] = useState(detectTouchDevice);

  useEffect(() => {
    const onResize = () => setIsTouchEnv(detectTouchDevice());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const showTouch =
    hud.phase === 'playing' &&
    (hud.touchMode === 'always' || (hud.touchMode === 'auto' && isTouchEnv));

  if (hud.phase === 'title') {
    return <TitleScreen onStart={onStart} />;
  }

  return (
    <>
      <GameHUD
        hud={hud}
        onInteract={onInteract}
        onOpenMenu={onOpenMenu}
        onToggleFullscreen={onToggleFullscreen}
        onToggleMute={onToggleMute}
      />

      <TouchControls
        visible={showTouch}
        canInteract={hud.activePrompt !== null}
        onMoveChange={onTouchMove}
        onSprintChange={onTouchSprint}
        onCameraRotate={onCameraRotate}
        onInteract={onInteract}
      />

      {hud.phase === 'paused' && (
        <PauseMenu
          hud={hud}
          onResume={onResume}
          onSetQuality={onSetQuality}
          onSetTouchMode={onSetTouchMode}
          onSetTimeMode={onSetTimeMode}
          onSetShowFpsMonitor={onSetShowFpsMonitor}
          onToggleFullscreen={onToggleFullscreen}
          onToggleMute={onToggleMute}
          onResetPosition={onResetPosition}
          onBackToTitle={onBackToTitle}
        />
      )}
    </>
  );
}
