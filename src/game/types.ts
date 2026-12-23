export type GamePhase = 'title' | 'playing' | 'paused';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type TouchMode = 'auto' | 'always' | 'hidden';

export type TimeOfDayMode = 'auto' | 'morning' | 'noon' | 'sunset' | 'night';

export type CharacterAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'interact'
  | 'pickup'
  | 'use';

export type BusinessStatus = 'open' | 'closed' | 'setup';

export interface Vec2 {
  x: number;
  z: number;
}

export interface AABBCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
  /** When false, collision is temporarily disabled (e.g., an open sliding door). */
  active: boolean;
  /** Whether the third-person camera should pull in when occluded by this box. */
  blocksCamera: boolean;
  label?: string;
}

export interface WorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export type InteractionKind =
  | 'door'
  | 'signboard'
  | 'cashier'
  | 'shelf'
  | 'cooler'
  | 'crate'
  | 'bench'
  | 'info';

export interface InteractableDef {
  id: string;
  label: string;
  actionLabel: string;
  kind: InteractionKind;
  x: number;
  y: number;
  z: number;
  radius: number;
  anim: 'interact' | 'pickup' | 'use';
  buildingId?: string;
  detail?: string;
}

export interface ActiveInteractable {
  id: string;
  label: string;
  actionLabel: string;
  kind: InteractionKind;
  distance: number;
}

export interface BusinessBlueprint {
  id: string;
  type: 'minimarket' | 'cafe' | 'electronics' | 'pharmacy';
  name: string;
  tagline: string;
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
  wallHeight: number;
  wallThickness: number;
  doorWidth: number;
  doorHeight: number;
  floorY: number;
  primaryColor: string;
  accentColor: string;
  trimColor: string;
  initialCapital: number;
}

export interface BusinessSnapshot {
  id: string;
  name: string;
  typeLabel: string;
  status: BusinessStatus;
  cashBalance: number;
  dailyRevenue: number;
  dailyExpenses: number;
  netProfit: number;
  doorOpen: boolean;
  isPlayerInside: boolean;
  holdingItemName: string | null;
}

export interface HudSnapshot {
  phase: GamePhase;
  locationLabel: string;
  isInside: boolean;
  playerX: number;
  playerZ: number;
  isRunning: boolean;
  clockText: string;
  dayPeriod: 'Pagi' | 'Siang' | 'Sore' | 'Malam';
  timeMode: TimeOfDayMode;
  business: BusinessSnapshot;
  activePrompt: ActiveInteractable | null;
  toast: { id: number; message: string } | null;
  quality: GraphicsQuality;
  touchMode: TouchMode;
  muted: boolean;
  fps: number;
  frameTimeMs: number;
  showFpsMonitor: boolean;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  stageLabel: string;
}

export interface InputMoveVector {
  x: number;
  y: number;
}

export interface SaveDataV1 {
  version: 1;
  savedAt: number;
  player: { x: number; z: number; yaw: number };
  business: {
    id: string;
    status: BusinessStatus;
    cashBalance: number;
    dailyRevenue: number;
    dailyExpenses: number;
  };
  inventory: Array<{ sku: string; name: string; qty: number; unitCost: number; unitPrice: number }>;
  timeMinutes: number;
  quality: GraphicsQuality;
}
