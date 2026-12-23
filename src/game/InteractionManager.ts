import type { ActiveInteractable, InteractableDef } from './types';

/**
 * Finds the best interactive object near the player, favoring proximity and
 * forward facing alignment so interaction prompts feel intentional.
 */
export class InteractionManager {
  private items: InteractableDef[] = [];

  setInteractables(items: InteractableDef[]): void {
    this.items = items;
  }

  findClosest(
    playerX: number,
    playerZ: number,
    playerYaw: number,
  ): { def: InteractableDef; prompt: ActiveInteractable } | null {
    const forwardX = Math.sin(playerYaw);
    const forwardZ = Math.cos(playerYaw);

    let bestDef: InteractableDef | null = null;
    let bestScore = Infinity;
    let bestDist = Infinity;

    for (let i = 0; i < this.items.length; i++) {
      const def = this.items[i];
      const dx = def.x - playerX;
      const dz = def.z - playerZ;
      const dist = Math.hypot(dx, dz);
      if (dist > def.radius) continue;

      const inv = dist > 1e-4 ? 1 / dist : 0;
      const dot = (dx * inv) * forwardX + (dz * inv) * forwardZ;
      // Favor objects in front of the player while still allowing close side interaction
      const score = dist - dot * 0.65;
      if (score < bestScore) {
        bestScore = score;
        bestDist = dist;
        bestDef = def;
      }
    }

    if (!bestDef) return null;

    return {
      def: bestDef,
      prompt: {
        id: bestDef.id,
        label: bestDef.label,
        actionLabel: bestDef.actionLabel,
        kind: bestDef.kind,
        distance: bestDist,
      },
    };
  }
}
