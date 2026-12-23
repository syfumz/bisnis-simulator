import * as THREE from 'three';
import { computeCameraPullInFactor } from './collision';
import type { AABBCollider } from './types';

const _targetAnchor = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();
const _finalPos = new THREE.Vector3();
const _lookAt = new THREE.Vector3();

/**
 * Smooth third-person follow camera with orbit drag, scroll zoom,
 * automatic wall pull-in (never clips behind building walls), and
 * a gentle live-world orbit tour for the Title Screen.
 */
export class ThirdPersonCamera {
  readonly camera: THREE.PerspectiveCamera;
  yaw = 0; // 0 = behind player (South), looking North (-Z) toward NusaMart
  pitch = 0.16; // Balanced eye-level street framing showing full storefront + sign
  distance = 7.8;
  private readonly minDistance = 2.6;
  private readonly maxDistance = 12.0;
  private readonly minPitch = 0.06;
  private readonly maxPitch = 0.92;
  private currentPos = new THREE.Vector3(8.5, 4.4, 11.2);
  private currentLook = new THREE.Vector3(0, 1.8, -3.5);
  private tourTime = 0;
  private initialized = false;

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
  }

  rotate(deltaX: number, deltaY: number, sensitivity = 0.0062): void {
    this.yaw -= deltaX * sensitivity;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch + deltaY * sensitivity * 0.78,
      this.minPitch,
      this.maxPitch,
    );
  }

  zoom(delta: number): void {
    this.distance = THREE.MathUtils.clamp(
      this.distance + delta * 0.0045,
      this.minDistance,
      this.maxDistance,
    );
  }

  resetBehindPlayer(playerX: number, playerY: number, playerZ: number): void {
    this.yaw = 0;
    this.pitch = 0.16;
    this.distance = 7.8;
    this.initialized = true;
    _targetAnchor.set(playerX, playerY + 1.85, playerZ);
    this.currentPos.set(
      playerX + Math.sin(this.yaw) * Math.cos(this.pitch) * this.distance,
      playerY + 1.85 + Math.sin(this.pitch) * this.distance,
      playerZ + Math.cos(this.yaw) * Math.cos(this.pitch) * this.distance,
    );
    this.currentLook.copy(_targetAnchor);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  updateTitleTour(dt: number): void {
    this.tourTime += dt;
    // Gentle 3/4 street showcase orbiting NusaMart entrance + protagonist
    const angle = 0.52 + Math.sin(this.tourTime * 0.22) * 0.34;
    const radius = 14.5;
    _desiredPos.set(
      Math.sin(angle) * radius,
      4.5 + Math.sin(this.tourTime * 0.3) * 0.55,
      -0.8 + Math.cos(angle) * radius,
    );
    _lookAt.set(-1.0, 2.2, -3.5);

    const k = 1 - Math.exp(-3.2 * dt);
    this.currentPos.lerp(_desiredPos, k);
    this.currentLook.lerp(_lookAt, k);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  updateFollow(
    dt: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    colliders: readonly AABBCollider[],
    isInside: boolean,
  ): void {
    const anchorOffsetY = isInside ? 1.5 : 1.82;
    _targetAnchor.set(playerX, playerY + anchorOffsetY, playerZ);

    // Slightly tighten ideal distance indoors for cozy readability
    const activeDist = isInside ? Math.min(this.distance, 4.4) : this.distance;

    const horiz = Math.cos(this.pitch) * activeDist;
    _desiredPos.set(
      _targetAnchor.x + Math.sin(this.yaw) * horiz,
      _targetAnchor.y + Math.sin(this.pitch) * activeDist,
      _targetAnchor.z + Math.cos(this.yaw) * horiz,
    );

    // Pull camera inside if a building wall occludes line of sight
    const factor = computeCameraPullInFactor(
      _targetAnchor.x,
      _targetAnchor.y,
      _targetAnchor.z,
      _desiredPos.x,
      _desiredPos.y,
      _desiredPos.z,
      colliders,
      0.06,
    );

    _finalPos.copy(_targetAnchor).lerp(_desiredPos, factor);
    // Keep camera above ground / floor slab
    _finalPos.y = Math.max(playerY + 0.65, _finalPos.y);

    if (!this.initialized) {
      this.currentPos.copy(_finalPos);
      this.currentLook.copy(_targetAnchor);
      this.initialized = true;
    } else {
      const k = 1 - Math.exp(-10 * dt);
      const lk = 1 - Math.exp(-14 * dt);
      this.currentPos.lerp(_finalPos, k);
      this.currentLook.lerp(_targetAnchor, lk);
    }

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }
}
