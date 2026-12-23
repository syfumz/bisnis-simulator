import { Maximize2, Menu, Minimize2, Volume2, VolumeX } from 'lucide-react';
import { formatRupiah } from '../game/EconomyManager';
import type { HudSnapshot } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  onInteract: () => void;
  onOpenMenu: () => void;
  onToggleFullscreen: () => void;
  onToggleMute: () => void;
}

const STATUS_LABEL: Record<HudSnapshot['business']['status'], string> = {
  setup: 'Siap Dibuka',
  open: 'Buka',
  closed: 'Tutup',
};

const QUALITY_SHORT: Record<HudSnapshot['quality'], string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

export function GameHUD({ hud, onInteract, onOpenMenu, onToggleFullscreen, onToggleMute }: GameHUDProps) {
  const fpsColorClass =
    hud.fps >= 50 ? 'text-emerald-400' : hud.fps >= 30 ? 'text-amber-400' : 'text-rose-400';
  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Row: Perimeter Corners Only (Central 85%+ Viewport Unobstructed) */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left Compact Business Readout + Optional Minimal Performance Monitor */}
        <div className="flex min-w-0 flex-col items-start gap-1.5">
          <div
            className="rounded-lg border border-white/15 px-2.5 py-2 shadow-md sm:px-3.5 sm:py-2.5"
            style={{ backgroundColor: 'rgba(15, 25, 34, 0.86)' }}
          >
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-num whitespace-nowrap text-base font-bold tracking-tight text-white sm:text-xl">
                {formatRupiah(hud.business.cashBalance)}
              </span>
              <span className="whitespace-nowrap text-[10px] font-semibold text-amber-400 sm:text-[11px]">
                {STATUS_LABEL[hud.business.status]}
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[10px] font-medium text-slate-300 sm:gap-x-2 sm:text-[11px]">
              <span className="font-num">{hud.clockText}</span>
              <span aria-hidden="true">·</span>
              <span>{hud.dayPeriod}</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span data-testid="hud-location" className="hidden sm:inline">{hud.locationLabel}</span>
            </div>
            {hud.business.holdingItemName && (
              <div className="mt-1 text-[11px] font-semibold text-teal-300">
                Membawa: {hud.business.holdingItemName}
              </div>
            )}
          </div>

          {hud.showFpsMonitor && (
            <div
              data-testid="fps-monitor"
              className="flex items-center gap-2 rounded-md border border-white/10 px-2.5 py-1 text-[10px] font-medium text-slate-200 shadow-sm sm:gap-2.5 sm:text-[11px]"
              style={{ backgroundColor: 'rgba(10, 16, 22, 0.72)' }}
            >
              <span className={`font-num font-bold ${fpsColorClass}`}>{hud.fps} FPS</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="font-num text-slate-300">{hud.frameTimeMs.toFixed(1)} ms</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-slate-200">{QUALITY_SHORT[hud.quality]}</span>
            </div>
          )}
        </div>

        {/* Top-Right Compact Utility Controls */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            tabIndex={-1}
            data-testid="fullscreen-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleFullscreen();
            }}
            aria-label={hud.isFullscreen ? 'Keluar layar penuh' : 'Mode layar penuh'}
            title={hud.isFullscreen ? 'Keluar Layar Penuh (Esc)' : 'Layar Penuh'}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 text-slate-100 shadow-md transition-colors hover:bg-slate-700/80 focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer"
            style={{ backgroundColor: 'rgba(15, 25, 34, 0.86)' }}
          >
            {hud.isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={hud.muted ? 'Aktifkan suara' : 'Matikan suara'}
            title={hud.muted ? 'Aktifkan Suara (M)' : 'Matikan Suara (M)'}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 text-slate-100 shadow-md transition-colors hover:bg-slate-700/80 focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer"
            style={{ backgroundColor: 'rgba(15, 25, 34, 0.86)' }}
          >
            {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMenu();
            }}
            aria-label="Buka menu jeda"
            title="Menu (Esc)"
            className="flex h-10 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs font-semibold text-slate-100 shadow-md transition-colors hover:bg-slate-700/80 focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'rgba(15, 25, 34, 0.86)' }}
          >
            <Menu className="h-4 w-4" />
            <span className="hidden sm:inline">Menu</span>
          </button>
        </div>
      </div>

      {/* Bottom Center: Contextual Interaction Prompt & Brief Feedback Toast */}
      <div className="flex flex-col items-center gap-2 pb-1 sm:pb-3">
        {hud.toast && (
          <div
            key={hud.toast.id}
            role="status"
            className="anim-fade-up rounded-lg border border-teal-400/30 px-4 py-2 text-center text-xs font-medium text-white shadow-md sm:text-sm"
            style={{ backgroundColor: 'rgba(13, 44, 42, 0.92)' }}
          >
            {hud.toast.message}
          </div>
        )}

        {hud.activePrompt && (
          <button
            type="button"
            data-testid="interact-prompt"
            onClick={onInteract}
            className="pointer-events-auto anim-fade-up flex items-center gap-2.5 rounded-lg border border-amber-400/50 px-4 py-2 text-left text-white shadow-lg transition-colors hover:bg-slate-800 cursor-pointer"
            style={{ backgroundColor: 'rgba(15, 25, 34, 0.92)' }}
          >
            <span className="font-num flex h-7 w-7 items-center justify-center rounded bg-amber-500 text-xs font-bold text-slate-950">
              E
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-xs font-bold text-white">{hud.activePrompt.actionLabel}</span>
              <span className="text-[11px] text-slate-300">{hud.activePrompt.label}</span>
            </span>
          </button>
        )}
      </div>

      {/* Hidden accessibility readout for automated verification without visual clutter */}
      <span className="sr-only" data-testid="player-coords">
        {hud.playerX.toFixed(1)},{hud.playerZ.toFixed(1)}
      </span>
    </div>
  );
}
