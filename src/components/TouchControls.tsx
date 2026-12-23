import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Footprints, Hand } from 'lucide-react';

interface TouchControlsProps {
  visible: boolean;
  canInteract: boolean;
  onMoveChange: (x: number, y: number) => void;
  onSprintChange: (sprinting: boolean) => void;
  onCameraRotate: (deltaX: number, deltaY: number) => void;
  onInteract: () => void;
}

const MAX_RADIUS = 44;

export function TouchControls({
  visible,
  canInteract,
  onMoveChange,
  onSprintChange,
  onCameraRotate,
  onInteract,
}: TouchControlsProps) {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [sprinting, setSprinting] = useState(false);

  const stickPointerId = useRef<number | null>(null);
  const stickCenter = useRef({ x: 0, y: 0 });
  const camPointerId = useRef<number | null>(null);
  const camLast = useRef({ x: 0, y: 0 });

  if (!visible) return null;

  const handleStickDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== null) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    stickPointerId.current = e.pointerId;
    stickCenter.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    updateStick(e.clientX, e.clientY);
  };

  const updateStick = (clientX: number, clientY: number) => {
    let dx = clientX - stickCenter.current.x;
    let dy = clientY - stickCenter.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }
    setKnobOffset({ x: dx, y: dy });
    // Screen Y down is negative forward movement
    onMoveChange(dx / MAX_RADIUS, -dy / MAX_RADIUS);
  };

  const handleStickMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== stickPointerId.current) return;
    e.stopPropagation();
    updateStick(e.clientX, e.clientY);
  };

  const handleStickUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== stickPointerId.current) return;
    e.stopPropagation();
    stickPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMoveChange(0, 0);
  };

  const handleCamDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (camPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    camPointerId.current = e.pointerId;
    camLast.current = { x: e.clientX, y: e.clientY };
  };

  const handleCamMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== camPointerId.current) return;
    const dx = e.clientX - camLast.current.x;
    const dy = e.clientY - camLast.current.y;
    camLast.current = { x: e.clientX, y: e.clientY };
    onCameraRotate(dx, dy);
  };

  const handleCamUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== camPointerId.current) return;
    camPointerId.current = null;
  };

  const toggleSprint = () => {
    const next = !sprinting;
    setSprinting(next);
    onSprintChange(next);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 select-none touch-none">
      {/* Right-Side Camera Drag Zone (non-blocking, leaves center-top buttons free) */}
      <div
        aria-label="Area geser kamera"
        onPointerDown={handleCamDown}
        onPointerMove={handleCamMove}
        onPointerUp={handleCamUp}
        onPointerCancel={handleCamUp}
        className="pointer-events-auto fixed bottom-0 right-0 top-16 w-[52%]"
      />

      {/* Left-Bottom Virtual Joystick */}
      <div
        role="application"
        aria-label="Joystick gerak"
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickUp}
        onPointerCancel={handleStickUp}
        className="pointer-events-auto fixed bottom-6 left-5 flex h-28 w-28 items-center justify-center rounded-full border-2 border-white/25 touch-none"
        style={{ backgroundColor: 'rgba(15, 25, 34, 0.45)' }}
      >
        <div
          className="h-12 w-12 rounded-full border border-white/50 shadow-md"
          style={{
            backgroundColor: 'rgba(248, 250, 252, 0.82)',
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
        />
      </div>

      {/* Right-Bottom Action Buttons: Sprint + Interact */}
      <div className="pointer-events-auto fixed bottom-6 right-5 flex items-end gap-3">
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={toggleSprint}
          aria-label="Aktifkan atau matikan lari"
          aria-pressed={sprinting}
          className={`flex h-14 w-14 flex-col items-center justify-center rounded-full border text-[10px] font-bold shadow-md transition-colors cursor-pointer ${
            sprinting
              ? 'border-amber-300 bg-amber-500 text-slate-950'
              : 'border-white/25 text-white'
          }`}
          style={sprinting ? undefined : { backgroundColor: 'rgba(15, 25, 34, 0.72)' }}
        >
          <Footprints className="h-5 w-5" />
          <span>Lari</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onInteract}
          aria-label="Interaksi dengan objek"
          className={`flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 text-[10px] font-bold shadow-lg transition-colors cursor-pointer ${
            canInteract
              ? 'border-amber-300 bg-[#0f766e] text-white'
              : 'border-white/25 text-slate-100'
          }`}
          style={canInteract ? undefined : { backgroundColor: 'rgba(15, 25, 34, 0.72)' }}
        >
          <Hand className="h-5 w-5" />
          <span>Aksi</span>
        </button>
      </div>
    </div>
  );
}
