import { Activity, Maximize2, Minimize2, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import type { GraphicsQuality, HudSnapshot, TimeOfDayMode, TouchMode } from '../game/types';

interface PauseMenuProps {
  hud: HudSnapshot;
  onResume: () => void;
  onSetQuality: (q: GraphicsQuality) => void;
  onSetTouchMode: (m: TouchMode) => void;
  onSetTimeMode: (mode: TimeOfDayMode) => void;
  onSetShowFpsMonitor: (show: boolean) => void;
  onToggleFullscreen: () => void;
  onToggleMute: () => void;
  onResetPosition: () => void;
  onBackToTitle: () => void;
}

const QUALITY_OPTIONS: Array<{ value: GraphicsQuality; label: string }> = [
  { value: 'low', label: 'Rendah' },
  { value: 'medium', label: 'Sedang' },
  { value: 'high', label: 'Tinggi' },
];

const TOUCH_OPTIONS: Array<{ value: TouchMode; label: string }> = [
  { value: 'auto', label: 'Otomatis' },
  { value: 'always', label: 'Selalu' },
  { value: 'hidden', label: 'Sembunyi' },
];

const TIME_OPTIONS: Array<{ value: TimeOfDayMode; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 'morning', label: 'Pagi' },
  { value: 'noon', label: 'Siang' },
  { value: 'sunset', label: 'Sore' },
  { value: 'night', label: 'Malam' },
];

export function PauseMenu({
  hud,
  onResume,
  onSetQuality,
  onSetTouchMode,
  onSetTimeMode,
  onSetShowFpsMonitor,
  onToggleFullscreen,
  onToggleMute,
  onResetPosition,
  onBackToTitle,
}: PauseMenuProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 18, 26, 0.68)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Menu Jeda dan Pengaturan"
    >
      <div
        className="w-full max-w-md rounded-xl border border-white/15 p-6 text-slate-100 shadow-2xl"
        style={{ backgroundColor: '#13202c' }}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="text-xl font-bold text-white">Menu Permainan</h2>
            <p className="mt-0.5 text-xs text-slate-300">
              {hud.business.name} · {hud.business.typeLabel} · {hud.stageLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onResume}
            aria-label="Tutup menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-slate-200 hover:bg-slate-700/70 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Graphics Quality */}
          <div>
            <p className="mb-2 text-xs font-semibold text-slate-300">Kualitas Grafis</p>
            <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-900/70 p-1">
              {QUALITY_OPTIONS.map((opt) => {
                const active = hud.quality === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onSetQuality(opt.value)}
                    aria-pressed={active}
                    className={`min-h-[38px] rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#0f766e] text-white shadow-sm'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Time of Day / Lighting Cycle */}
          <div>
            <p className="mb-2 text-xs font-semibold text-slate-300">Waktu & Pencahayaan</p>
            <div className="grid grid-cols-5 gap-1 rounded-lg bg-slate-900/70 p-1">
              {TIME_OPTIONS.map((opt) => {
                const active = hud.timeMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onSetTimeMode(opt.value)}
                    aria-pressed={active}
                    className={`min-h-[36px] rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#0f766e] text-white shadow-sm'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Touch Controls Mode */}
          <div>
            <p className="mb-2 text-xs font-semibold text-slate-300">Kontrol Sentuh (Android / Tablet)</p>
            <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-900/70 p-1">
              {TOUCH_OPTIONS.map((opt) => {
                const active = hud.touchMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onSetTouchMode(opt.value)}
                    aria-pressed={active}
                    className={`min-h-[38px] rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#0f766e] text-white shadow-sm'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Utility Actions: Audio, Reset, FPS Monitor, Fullscreen */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              data-testid="menu-fps-toggle"
              onClick={() => onSetShowFpsMonitor(!hud.showFpsMonitor)}
              aria-pressed={hud.showFpsMonitor}
              className={`flex min-h-[42px] items-center justify-center gap-2 rounded-lg border px-3 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                hud.showFpsMonitor
                  ? 'border-teal-400/50 bg-[#0f766e]/40 text-teal-100'
                  : 'border-white/15 bg-slate-800/70 text-slate-100 hover:bg-slate-700'
              }`}
            >
              <Activity className="h-4 w-4" />
              <span>{hud.showFpsMonitor ? 'Sembunyi FPS' : 'Tampil FPS'}</span>
            </button>

            <button
              type="button"
              data-testid="menu-fullscreen-btn"
              onClick={onToggleFullscreen}
              className="flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-white/15 bg-slate-800/70 px-3 text-xs font-semibold text-slate-100 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
            >
              {hud.isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              <span>{hud.isFullscreen ? 'Keluar Penuh' : 'Layar Penuh'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className="flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-white/15 bg-slate-800/70 px-3 text-xs font-semibold text-slate-100 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
            >
              {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              <span>{hud.muted ? 'Suara Mati' : 'Suara Aktif'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onResetPosition();
                onResume();
              }}
              className="flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-white/15 bg-slate-800/70 px-3 text-xs font-semibold text-slate-100 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reset Posisi</span>
            </button>
          </div>

          <p className="border-t border-white/10 pt-3 text-[11px] leading-relaxed text-slate-400">
            Kontrol PC: WASD bergerak · Shift lari · Seret mouse kamera · Scroll zoom · E interaksi · Esc menu / keluar layar penuh. Di Android, orientasi landscape direkomendasikan.
          </p>
        </div>

        {/* Footer Primary CTAs */}
        <div className="mt-5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToTitle}
            className="min-h-[44px] flex-1 rounded-lg border border-white/15 bg-slate-800/60 px-4 text-sm font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
          >
            Layar Judul
          </button>
          <button
            type="button"
            onClick={onResume}
            className="min-h-[44px] flex-1 rounded-lg bg-[#0f766e] px-4 text-sm font-bold text-white hover:bg-[#115e59] cursor-pointer whitespace-nowrap"
          >
            Lanjutkan
          </button>
        </div>
      </div>
    </div>
  );
}
