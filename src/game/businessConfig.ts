import type { BusinessBlueprint } from './types';

/**
 * Modular business definitions. Swap or append blueprints here to support
 * cafes, electronics stores, pharmacies, or expansion branches without altering
 * the core world, player, or interaction systems.
 */
export const MINIMARKET_BLUEPRINT: BusinessBlueprint = {
  id: 'nusamart_main',
  type: 'minimarket',
  name: 'NusaMart',
  tagline: 'Minimarket Modern · Cabang Pusat',
  centerX: 0,
  centerZ: -6.5,
  width: 14,
  depth: 11,
  wallHeight: 4.6,
  wallThickness: 0.35,
  doorWidth: 2.8,
  doorHeight: 2.8,
  floorY: 0.14,
  primaryColor: '#f3f1eb',
  accentColor: '#0f766e',
  trimColor: '#e08e26',
  initialCapital: 15_000_000,
};

export const BUSINESS_TYPE_LABELS: Record<BusinessBlueprint['type'], string> = {
  minimarket: 'Minimarket',
  cafe: 'Kafe',
  electronics: 'Toko Elektronik',
  pharmacy: 'Apotek',
};

export const ACTIVE_BUSINESS_BLUEPRINTS: BusinessBlueprint[] = [MINIMARKET_BLUEPRINT];
