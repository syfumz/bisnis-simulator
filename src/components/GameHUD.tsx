import { Menu, Volume2, VolumeX } from 'lucide-react';
import { formatRupiah } from '../game/EconomyManager';
import type { HudSnapshot } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  onInteract: () => void;
  onOpenMenu: () => void;
  onToggleMute: () => void;
}

const STATUS_LABEL: Record<HudSnapshot['business']['status'], string> = {
  setup: 'Siap Dibuka',
  open: 'Buka',
  closed: 'Tutup',
};

export function GameHUD({ hud, onInteract, onOpenMenu, onToggleMute }: GameHUDProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Row: Perimeter Corners Only (Central 85%+ Viewport Unobstructed) */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left Compact Business Readout */}
        <div
          className="rounded-lg border border-white/15 px-3.5 py-2.5 shadow-md"
          style={{ backgroundColor: 'rgba(15, 25, 34, 0.86)' }}
        >
          <div className="flex items-baseline gap-2.5">
            <span className="font-num text-lg font-bold tracking-tight text-white sm:text-xl">
              {formatRupiah(hud.business.cashBalance)}
            </span>
            <span className="text-[11px] font-semibold text-amber-400">
              {STATUS_LABEL[hud.business.status]}
            </span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] font-medium text-slate-300">
            <span className="font-num">{hud.clockText}</span>
            <span aria-hidden="true">·</span>
            <span>{hud.dayPeriod}</span>
            <span aria-hidden="true">·</span>
            <span data-testid="hud-location">{hud.locationLabel}</span>
          </div>
          {hud.business.holdingItemName && (
            <div className="mt-1 text-[11px] font-semibold text-teal-300">
              Membawa: {hud.business.holdingItemName}
            </div>
          )}
        </div>

        {/* Top-Right Compact Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-2">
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
