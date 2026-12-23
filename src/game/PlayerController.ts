import * as THREE from 'three';
import { DEFAULT_PLAYER_RADIUS, groundHeightAt, resolveCircleVsWorld } from './collision';
import type { ArticulatedCharacter } from './geometry/characterMesh';
import type {
  AABBCollider,
  BusinessBlueprint,
  CharacterAnimState,
  InputMoveVector,
  WorldBounds,
} from './types';

export interface PlayerUpdateResult {
  speed: number;
  isRunning: boolean;
  animState: CharacterAnimState;
  stepped: boolean;
}

const _desired = new THREE.Vector2();

export class PlayerController {
  readonly character: ArticulatedCharacter;
  x = 0;
  y = 0.1;
  z = 3.6;
  yaw = Math.PI; // Facing North (-Z) straight toward NusaMart entrance
  private vx = 0;
  private vz = 0;
  private turnRate = 0;
  private walkSpeed = 4.2;
  private runSpeed = 7.4;

  // One-shot action animation state (interact / pickup / use)
  private actionState: 'interact' | 'pickup' | 'use' | null = null;
  private actionTimer = 0;
  private actionDuration = 0.55;

  // Input states
  private keys = new Set<string>();
  private touchMove: InputMoveVector = { x: 0, y: 0 };
  private touchSprint = false;
  private interactQueued = false;

  constructor(character: ArticulatedCharacter) {
    this.character = character;
    this.syncMesh();
  }

  setKey(code: string, down: boolean): void {
    if (down) {
      if (code === 'KeyE' && !this.keys.has(code)) {
        this.interactQueued = true;
      }
      this.keys.add(code);
    } else {
      this.keys.delete(code);
    }
  }

  setTouchMove(x: number, y: number): void {
    this.touchMove.x = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMove.y = THREE.MathUtils.clamp(y, -1, 1);
  }

  setTouchSprint(sprinting: boolean): void {
    this.touchSprint = sprinting;
  }

  queueInteract(): void {
    this.interactQueued = true;
  }

  consumeInteract(): boolean {
    if (!this.interactQueued) return false;
    this.interactQueued = false;
    return true;
  }

  clearInputs(): void {
    this.keys.clear();
    this.touchMove.x = 0;
    this.touchMove.y = 0;
    this.touchSprint = false;
    this.interactQueued = false;
    this.vx = 0;
    this.vz = 0;
  }

  triggerAction(kind: 'interact' | 'pickup' | 'use'): void {
    this.actionState = kind;
    this.actionTimer = 0;
    this.actionDuration = kind === 'use' ? 0.85 : kind === 'pickup' ? 0.62 : 0.48;
  }

  resetPosition(businesses: readonly BusinessBlueprint[]): void {
    this.x = 0;
    this.z = 3.6;
    this.y = groundHeightAt(this.x, this.z, businesses);
    this.yaw = Math.PI;
    this.vx = 0;
    this.vz = 0;
    this.actionState = null;
    this.syncMesh();
  }

  private syncMesh(): void {
    this.character.root.position.set(this.x, this.y, this.z);
    this.character.root.rotation.y = this.yaw;
  }

  update(
    dt: number,
    cameraYaw: number,
    colliders: readonly AABBCollider[],
    bounds: WorldBounds,
    businesses: readonly BusinessBlueprint[],
    allowMovement: boolean,
  ): PlayerUpdateResult {
    let moveX = 0;
    let moveY = 0;

    if (allowMovement) {
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY -= 1;

      if (Math.hypot(this.touchMove.x, this.touchMove.y) > 0.08) {
        moveX = this.touchMove.x;
        moveY = this.touchMove.y;
      }
    }

    const inputMag = Math.min(1, Math.hypot(moveX, moveY));
    const isRunning =
      allowMovement &&
      inputMag > 0.15 &&
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint);

    // Camera-relative horizontal directions
    const fwdX = -Math.sin(cameraYaw);
    const fwdZ = -Math.cos(cameraYaw);
    const rightX = Math.cos(cameraYaw);
    const rightZ = -Math.sin(cameraYaw);

    _desired.set(0, 0);
    if (inputMag > 0.01) {
      const nx = moveX / Math.max(1, Math.hypot(moveX, moveY));
      const ny = moveY / Math.max(1, Math.hypot(moveX, moveY));
      _desired.x = (rightX * nx + fwdX * ny) * (isRunning ? this.runSpeed : this.walkSpeed);
      _desired.y = (rightZ * nx + fwdZ * ny) * (isRunning ? this.runSpeed : this.walkSpeed);
    }

    // Smooth acceleration and crisp stopping
    const accel = inputMag > 0.05 ? 14 : 16;
    const blend = 1 - Math.exp(-accel * dt);
    this.vx = THREE.MathUtils.lerp(this.vx, _desired.x, blend);
    this.vz = THREE.MathUtils.lerp(this.vz, _desired.y, blend);

    const nextX = this.x + this.vx * dt;
    const nextZ = this.z + this.vz * dt;

    const resolved = resolveCircleVsWorld(nextX, nextZ, DEFAULT_PLAYER_RADIUS, colliders, bounds);
    this.x = resolved.x;
    this.z = resolved.z;

    const targetY = groundHeightAt(this.x, this.z, businesses);
    this.y = THREE.MathUtils.lerp(this.y, targetY, 1 - Math.exp(-18 * dt));

    const speed = Math.hypot(this.vx, this.vz);

    // Rotate character smoothly toward movement direction
    let frameTurnRate = 0;
    if (speed > 0.25 && inputMag > 0.05) {
      const targetYaw = Math.atan2(this.vx, this.vz);
      let deltaYaw = targetYaw - this.yaw;
      while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
      while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
      const yawStep = deltaYaw * (1 - Math.exp(-14 * dt));
      this.yaw += yawStep;
      frameTurnRate = THREE.MathUtils.clamp(yawStep / Math.max(dt, 0.001), -6, 6);
    }
    this.turnRate = THREE.MathUtils.lerp(this.turnRate, frameTurnRate, 1 - Math.exp(-10 * dt));

    // Determine animation state
    let animState: CharacterAnimState = 'idle';
    let actionProgress = 0;

    if (this.actionState) {
      this.actionTimer += dt;
      actionProgress = Math.min(1, this.actionTimer / this.actionDuration);
      animState = this.actionState;
      if (this.actionTimer >= this.actionDuration) {
        this.actionState = null;
      }
    } else if (speed > 0.35) {
      animState = isRunning ? 'run' : 'walk';
    }

    this.character.updateAnimation(dt, speed, isRunning, animState, actionProgress, this.turnRate);
    this.syncMesh();

    return {
      speed,
      isRunning,
      animState,
      stepped: allowMovement && speed > 0.8 && !this.actionState,
    };
  }
}
