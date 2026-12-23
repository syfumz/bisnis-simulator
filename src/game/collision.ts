import type { AABBCollider, BusinessBlueprint, Vec2, WorldBounds } from './types';

export const DEFAULT_PLAYER_RADIUS = 0.42;

/**
 * Resolves a horizontal circle (player) against a single AABB collider using
 * shortest-axis push-out so sliding along walls feels smooth and natural.
 */
export function resolveCircleVsAABB(
  pos: Vec2,
  radius: number,
  box: AABBCollider,
): { collided: boolean; x: number; z: number } {
  if (!box.active) {
    return { collided: false, x: pos.x, z: pos.z };
  }

  const closestX = Math.max(box.minX, Math.min(pos.x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(pos.z, box.maxZ));

  const dx = pos.x - closestX;
  const dz = pos.z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) {
    return { collided: false, x: pos.x, z: pos.z };
  }

  // Case 1: Center is strictly outside the box
  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return {
      collided: true,
      x: pos.x + (dx / dist) * push,
      z: pos.z + (dz / dist) * push,
    };
  }

  // Case 2: Center is inside the box — push out along the shallowest penetration axis
  const penLeft = pos.x - box.minX;
  const penRight = box.maxX - pos.x;
  const penTop = pos.z - box.minZ;
  const penBottom = box.maxZ - pos.z;

  const minPen = Math.min(penLeft, penRight, penTop, penBottom);

  if (minPen === penLeft) {
    return { collided: true, x: box.minX - radius, z: pos.z };
  }
  if (minPen === penRight) {
    return { collided: true, x: box.maxX + radius, z: pos.z };
  }
  if (minPen === penTop) {
    return { collided: true, x: pos.x, z: box.minZ - radius };
  }
  return { collided: true, x: pos.x, z: box.maxZ + radius };
}

/**
 * Resolves player movement against all active colliders (2 relaxation passes
 * prevent corner snagging and wall tunneling) and clamps to outer world bounds.
 */
export function resolveCircleVsWorld(
  targetX: number,
  targetZ: number,
  radius: number,
  colliders: readonly AABBCollider[],
  bounds: WorldBounds,
): { x: number; z: number; collided: boolean } {
  let x = targetX;
  let z = targetZ;
  let collided = false;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const res = resolveCircleVsAABB({ x, z }, radius, colliders[i]);
      if (res.collided) {
        x = res.x;
        z = res.z;
        collided = true;
      }
    }
  }

  const clampedX = Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, x));
  const clampedZ = Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, z));
  if (clampedX !== x || clampedZ !== z) {
    collided = true;
  }

  return { x: clampedX, z: clampedZ, collided };
}

/**
 * Slab-method ray-vs-AABB intersection returning entry parameter t in [0, 1]
 * along the segment from (ox, oy, oz) to (tx, ty, tz), or null if no hit.
 */
export function intersectSegmentAABB(
  ox: number,
  oy: number,
  oz: number,
  tx: number,
  ty: number,
  tz: number,
  box: AABBCollider,
): number | null {
  if (!box.active || !box.blocksCamera) return null;

  const minY = box.minY ?? 0;
  const maxY = box.maxY ?? 5;

  const dx = tx - ox;
  const dy = ty - oy;
  const dz = tz - oz;

  let tMin = 0;
  let tMax = 1;

  const checkAxis = (o: number, d: number, bMin: number, bMax: number): boolean => {
    if (Math.abs(d) < 1e-6) {
      return o >= bMin && o <= bMax;
    }
    let t1 = (bMin - o) / d;
    let t2 = (bMax - o) / d;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    return tMin <= tMax;
  };

  if (!checkAxis(ox, dx, box.minX, box.maxX)) return null;
  if (!checkAxis(oy, dy, minY, maxY)) return null;
  if (!checkAxis(oz, dz, box.minZ, box.maxZ)) return null;

  return tMin >= 0 && tMin <= 1 ? tMin : null;
}

/**
 * Computes the safe camera distance factor (0..1) so the third-person camera
 * pulls smoothly in front of walls instead of clipping behind them.
 */
export function computeCameraPullInFactor(
  anchorX: number,
  anchorY: number,
  anchorZ: number,
  desiredX: number,
  desiredY: number,
  desiredZ: number,
  colliders: readonly AABBCollider[],
  padding = 0.08,
): number {
  let closest = 1;
  for (let i = 0; i < colliders.length; i++) {
    const t = intersectSegmentAABB(
      anchorX,
      anchorY,
      anchorZ,
      desiredX,
      desiredY,
      desiredZ,
      colliders[i],
    );
    if (t !== null && t < closest) {
      closest = t;
    }
  }
  return closest < 1 ? Math.max(0.22, closest - padding) : 1;
}

/**
 * Checks whether a horizontal point lies strictly inside a modular business
 * building footprint (accounting for wall thickness).
 */
export function isPointInsideBlueprint(
  x: number,
  z: number,
  bp: BusinessBlueprint,
): boolean {
  const halfW = bp.width / 2 - bp.wallThickness;
  const halfD = bp.depth / 2 - bp.wallThickness;
  return (
    x >= bp.centerX - halfW &&
    x <= bp.centerX + halfW &&
    z >= bp.centerZ - halfD &&
    z <= bp.centerZ + halfD
  );
}

/**
 * Returns the floor elevation at any world (x, z) coordinate so characters,
 * vehicles, and props sit cleanly grounded without floating or Z-fighting.
 */
export function groundHeightAt(
  x: number,
  z: number,
  businesses: readonly BusinessBlueprint[],
): number {
  for (let i = 0; i < businesses.length; i++) {
    const bp = businesses[i];
    const halfW = bp.width / 2;
    const halfD = bp.depth / 2;
    if (
      x >= bp.centerX - halfW &&
      x <= bp.centerX + halfW &&
      z >= bp.centerZ - halfD &&
      z <= bp.centerZ + halfD
    ) {
      return bp.floorY;
    }
  }

  // Main street (Jl. Niaga)
  if (z >= 5 && z <= 15) return 0.02;
  // Cross streets
  if (x >= -30 && x <= -22 && z >= -46 && z <= 46) return 0.02;
  if (x >= 24 && x <= 32 && z >= -46 && z <= 46) return 0.02;

  // North sidewalk apron
  if (x >= -22 && x <= 24 && z >= 1.5 && z <= 5) return 0.1;
  // South sidewalk apron
  if (x >= -22 && x <= 24 && z >= 15 && z <= 18.5) return 0.1;
  // Main business plaza
  if (x >= -21 && x <= 8.2 && z >= -16 && z <= 1.5) return 0.08;
  // Parking lot asphalt
  if (x > 8.2 && x <= 23.5 && z >= -12 && z <= 1.5) return 0.06;

  return 0;
}

/**
 * Builds the wall + dynamic door colliders for any BusinessBlueprint.
 * Separating left/right front jambs guarantees a clean walkable entrance gap.
 */
export function buildBuildingColliders(bp: BusinessBlueprint): AABBCollider[] {
  const halfW = bp.width / 2;
  const halfD = bp.depth / 2;
  const t = bp.wallThickness;
  const doorHalf = bp.doorWidth / 2;
  const h = bp.wallHeight;

  const minX = bp.centerX - halfW;
  const maxX = bp.centerX + halfW;
  const minZ = bp.centerZ - halfD;
  const maxZ = bp.centerZ + halfD;

  return [
    {
      id: `${bp.id}_wall_back`,
      minX,
      maxX,
      minZ,
      maxZ: minZ + t,
      minY: 0,
      maxY: h,
      active: true,
      blocksCamera: true,
      label: 'Dinding Belakang',
    },
    {
      id: `${bp.id}_wall_left`,
      minX,
      maxX: minX + t,
      minZ,
      maxZ,
      minY: 0,
      maxY: h,
      active: true,
      blocksCamera: true,
      label: 'Dinding Kiri',
    },
    {
      id: `${bp.id}_wall_right`,
      minX: maxX - t,
      maxX,
      minZ,
      maxZ,
      minY: 0,
      maxY: h,
      active: true,
      blocksCamera: true,
      label: 'Dinding Kanan',
    },
    {
      id: `${bp.id}_wall_front_left`,
      minX,
      maxX: bp.centerX - doorHalf,
      minZ: maxZ - t,
      maxZ,
      minY: 0,
      maxY: h,
      active: true,
      blocksCamera: true,
      label: 'Dinding Depan Kiri',
    },
    {
      id: `${bp.id}_wall_front_right`,
      minX: bp.centerX + doorHalf,
      maxX,
      minZ: maxZ - t,
      maxZ,
      minY: 0,
      maxY: h,
      active: true,
      blocksCamera: true,
      label: 'Dinding Depan Kanan',
    },
    {
      id: `${bp.id}_door_blocker`,
      minX: bp.centerX - doorHalf,
      maxX: bp.centerX + doorHalf,
      minZ: maxZ - t * 0.85,
      maxZ: maxZ - t * 0.15,
      minY: 0,
      maxY: bp.doorHeight,
      active: true,
      blocksCamera: false,
      label: 'Pintu Masuk',
    },
  ];
}
