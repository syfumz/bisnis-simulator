import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBuildingColliders,
  computeCameraPullInFactor,
  groundHeightAt,
  isPointInsideBlueprint,
  resolveCircleVsAABB,
  resolveCircleVsWorld,
} from './collision';
import type { AABBCollider, BusinessBlueprint } from './types';

const TEST_MARKET: BusinessBlueprint = {
  id: 'nusamart',
  type: 'minimarket',
  name: 'NusaMart',
  tagline: 'Minimarket Modern',
  centerX: 0,
  centerZ: -6.5,
  width: 14,
  depth: 11,
  wallHeight: 4.6,
  wallThickness: 0.35,
  doorWidth: 2.8,
  doorHeight: 2.8,
  floorY: 0.14,
  primaryColor: '#f8fafc',
  accentColor: '#0f766e',
  trimColor: '#e2e8f0',
  initialCapital: 15_000_000,
};

test('resolveCircleVsAABB pushes player smoothly outside wall', () => {
  const wall: AABBCollider = {
    id: 'w1',
    minX: -5,
    maxX: 5,
    minZ: -1,
    maxZ: 0,
    active: true,
    blocksCamera: true,
  };
  const res = resolveCircleVsAABB({ x: 0, z: 0.2 }, 0.45, wall);
  assert.equal(res.collided, true);
  assert.ok(Math.abs(res.z - 0.45) < 1e-6, `Expected z=0.45, got ${res.z}`);
  assert.equal(res.x, 0);
});

test('resolveCircleVsAABB ignores inactive colliders (open doors)', () => {
  const door: AABBCollider = {
    id: 'door',
    minX: -1.4,
    maxX: 1.4,
    minZ: -1.3,
    maxZ: -1.0,
    active: false,
    blocksCamera: false,
  };
  const res = resolveCircleVsAABB({ x: 0, z: -1.1 }, 0.42, door);
  assert.equal(res.collided, false);
  assert.equal(res.x, 0);
  assert.equal(res.z, -1.1);
});

test('player can walk through open doorway of modular business blueprint', () => {
  const colliders = buildBuildingColliders(TEST_MARKET);
  const bounds = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };

  // When door is closed, crossing doorway center is blocked
  const closedTry = resolveCircleVsWorld(0, -1.15, 0.42, colliders, bounds);
  assert.equal(closedTry.collided, true);

  // When door is open, player passes straight through with zero collision
  const door = colliders.find((c) => c.id === 'nusamart_door_blocker');
  assert.ok(door);
  door.active = false;

  const openTry = resolveCircleVsWorld(0, -1.15, 0.42, colliders, bounds);
  assert.equal(openTry.collided, false);
  assert.equal(isPointInsideBlueprint(0, -4.0, TEST_MARKET), true);
  assert.equal(isPointInsideBlueprint(0, 3.0, TEST_MARKET), false);
});

test('resolveCircleVsWorld clamps player inside outer world perimeter', () => {
  const bounds = { minX: -20, maxX: 20, minZ: -20, maxZ: 20 };
  const res = resolveCircleVsWorld(25, -30, 0.5, [], bounds);
  assert.equal(res.collided, true);
  assert.equal(res.x, 19.5);
  assert.equal(res.z, -19.5);
});

test('computeCameraPullInFactor pulls camera inside before clipping through wall', () => {
  const colliders = buildBuildingColliders(TEST_MARKET);
  // Anchor inside near back wall, desired camera far behind back wall
  const factor = computeCameraPullInFactor(0, 1.8, -10.0, 0, 2.2, -16.0, colliders);
  assert.ok(factor < 0.4, `Expected pull-in factor < 0.4, got ${factor}`);

  // Unobstructed shot outdoors
  const clearFactor = computeCameraPullInFactor(0, 1.8, 3.6, 0, 3.2, 9.0, colliders);
  assert.equal(clearFactor, 1);
});

test('groundHeightAt layers road, sidewalk, plaza, and interior cleanly without Z-fighting', () => {
  const roadY = groundHeightAt(0, 10, [TEST_MARKET]);
  const sidewalkY = groundHeightAt(0, 3.5, [TEST_MARKET]);
  const plazaY = groundHeightAt(0, 0.5, [TEST_MARKET]);
  const insideY = groundHeightAt(0, -6.5, [TEST_MARKET]);

  assert.equal(roadY, 0.02);
  assert.equal(sidewalkY, 0.1);
  assert.equal(plazaY, 0.08);
  assert.equal(insideY, 0.14);
  assert.ok(insideY - sidewalkY >= 0.02);
  assert.ok(sidewalkY - plazaY >= 0.02);
  assert.ok(plazaY - roadY >= 0.02);
});
