interface TitleScreenProps {
  onStart: () => void;
}

export function TitleScreen({ onStart }: TitleScreenProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 md:p-14">
      {/* Subtle scrim strictly behind top-left emblem for high WCAG contrast against sky/buildings */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(120deg, rgba(12, 24, 34, 0.72) 0%, rgba(12, 24, 34, 0.34) 40%, rgba(12, 24, 34, 0) 68%)',
        }}
      />

      {/* Top-Left Title Emblem & Primary Action */}
      <div className="relative z-10 max-w-md pt-2 sm:pt-6">
        {/* Custom inline SVG brand lockup */}
        <svg
          viewBox="0 0 360 112"
          className="h-auto w-[260px] sm:w-[330px]"
          role="img"
          aria-label="Kota Niaga 3D"
        >
          <rect x="0" y="10" width="66" height="66" rx="14" fill="#0f766e" stroke="#f8fafc" strokeWidth="3" />
          <path d="M16 40h34l-3 24H19l-3-24Z" fill="#f8fafc" />
          <path d="M14 34c0-5 4-9 9-9h20c5 0 9 4 9 9v6H14v-6Z" fill="#f59e0b" />
          <rect x="26" y="49" width="14" height="15" rx="2" fill="#0f766e" />
          <text
            x="84"
            y="49"
            fill="#f8fafc"
            fontSize="40"
            fontWeight="800"
            letterSpacing="-1"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
          >
            Kota Niaga
          </text>
          <text
            x="86"
            y="78"
            fill="#fbbf24"
            fontSize="17"
            fontWeight="700"
            letterSpacing="3.5"
            fontFamily="JetBrains Mono, monospace"
          >
            SIMULATOR BISNIS 3D
          </text>
        </svg>

        <p className="mt-3 max-w-[36ch] text-sm font-medium leading-relaxed text-slate-100/90 sm:text-base">
          Jelajahi kota modern, masuk ke bangunan usahamu, dan kelola bisnis dari usaha kecil hingga berkembang besar.
        </p>

        <div className="pointer-events-auto mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="inline-flex min-h-[48px] items-center justify-center rounded-lg bg-[#0f766e] px-7 py-3 text-base font-bold text-white shadow-lg transition-colors hover:bg-[#115e59] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f59e0b] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Mulai Bermain
          </button>
        </div>
      </div>

      {/* Bottom Safe Margin: Flat, Borderless Single-Line Control Hint */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 h-20"
        style={{
          background:
            'linear-gradient(0deg, rgba(12, 22, 32, 0.72) 0%, rgba(12, 22, 32, 0) 100%)',
        }}
      />
      <div className="relative z-10 flex items-center justify-between gap-4 text-xs font-semibold text-white/95 sm:text-sm">
        <p style={{ textShadow: '0 1px 6px rgba(0,0,0,0.85)' }}>
          WASD Gerak · Geser Mouse Kamera · Shift Lari · E Interaksi · Esc Menu
        </p>
        <p className="hidden sm:block text-white/90" style={{ textShadow: '0 1px 6px rgba(0,0,0,0.85)' }}>
          Tahap 1 · Prototype 3D
        </p>
      </div>
    </div>
  );
}
