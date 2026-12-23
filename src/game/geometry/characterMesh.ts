import * as THREE from 'three';
import type { CharacterAnimState } from '../types';

export interface CharacterPalette {
  skin: string;
  hair: string;
  top: string;
  accent: string;
  pants: string;
  shoes: string;
  backpack?: string;
}

export const PLAYER_PALETTE: CharacterPalette = {
  skin: '#e0b18c',
  hair: '#1f1b1a',
  top: '#0f766e', // Teal smart business polo / vest
  accent: '#f59e0b', // Warm amber lanyard / collar trim
  pants: '#283444', // Dark slate chino pants
  shoes: '#f1f5f9', // Crisp sneakers
  backpack: '#3b4a5e',
};

export interface ArticulatedCharacter {
  root: THREE.Group;
  setHoldingPackage: (holding: boolean) => void;
  updateAnimation: (
    dt: number,
    speed: number,
    isRunning: boolean,
    animState: CharacterAnimState,
    actionProgress: number,
  ) => void;
  dispose: () => void;
}

export function createArticulatedCharacter(
  palette: CharacterPalette,
  contactShadowMap: THREE.Texture,
  options: { isPlayer?: boolean; scale?: number } = {},
): ArticulatedCharacter {
  const { isPlayer = false, scale = 1 } = options;
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Materials with clear roughness contrast (>= 0.25 variation between parts)
  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: palette.skin, roughness: 0.68, metalness: 0.0 }));
  const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: palette.hair, roughness: 0.85, metalness: 0.0 }));
  const topMat = trackMat(new THREE.MeshStandardMaterial({ color: palette.top, roughness: 0.78, metalness: 0.02 }));
  const accentMat = trackMat(new THREE.MeshStandardMaterial({ color: palette.accent, roughness: 0.42, metalness: 0.2 }));
  const pantsMat = trackMat(new THREE.MeshStandardMaterial({ color: palette.pants, roughness: 0.86, metalness: 0.0 }));
  const shoeMat = trackMat(new THREE.MeshStandardMaterial({ color: palette.shoes, roughness: 0.45, metalness: 0.05 }));
  const soleMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.92, metalness: 0.0 }));
  const eyeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.2, metalness: 0.1 }));
  const whiteShirtMat = trackMat(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.74, metalness: 0.0 }));

  // Ground contact shadow disc (always flush just above floor)
  const shadowDisc = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.46, 20)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: contactShadowMap,
        transparent: true,
        opacity: isPlayer ? 0.55 : 0.42,
        depthWrite: false,
      }),
    ),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  root.add(shadowDisc);

  // Body pivot centered at hip height (0.88m)
  const body = new THREE.Group();
  body.position.y = 0.88;
  root.add(body);

  // Pelvis / Belt
  const hips = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.14, 0.2)), pantsMat);
  hips.position.y = 0;
  hips.castShadow = isPlayer;
  body.add(hips);

  const belt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.335, 0.04, 0.215)), soleMat);
  belt.position.y = 0.06;
  body.add(belt);

  // Torso pivot for breathing / bending during pickup
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.08;
  body.add(torsoPivot);

  const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.46, 0.22)), topMat);
  torso.position.y = 0.23;
  torso.castShadow = isPlayer;
  torso.receiveShadow = true;
  torsoPivot.add(torso);

  // Under-shirt collar trim
  const collar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.105, 0.12, 0.06, 12)), whiteShirtMat);
  collar.position.set(0, 0.46, 0);
  torsoPivot.add(collar);

  // Lanyard / ID badge accent (facing front = -Z in local model so facing matches forward!)
  // Wait: let's define local forward as +Z so lookAt / rotation.y = Math.atan2(dx, dz) works cleanly!
  const lanyard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.18, 0.015)), accentMat);
  lanyard.position.set(0, 0.34, 0.115);
  torsoPivot.add(lanyard);

  const idCard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.085, 0.105, 0.018)), whiteShirtMat);
  idCard.position.set(0, 0.22, 0.118);
  torsoPivot.add(idCard);

  // Optional player backpack (back side = -Z)
  if (isPlayer && palette.backpack) {
    const packMat = trackMat(new THREE.MeshStandardMaterial({ color: palette.backpack, roughness: 0.72, metalness: 0.05 }));
    const pack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.27, 0.32, 0.13)), packMat);
    pack.position.set(0, 0.24, -0.17);
    pack.castShadow = true;
    torsoPivot.add(pack);

    const packZip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.03, 0.145)), accentMat);
    packZip.position.set(0, 0.31, -0.175);
    torsoPivot.add(packZip);
  }

  // Head pivot
  const headPivot = new THREE.Group();
  headPivot.position.y = 0.49;
  torsoPivot.add(headPivot);

  const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.062, 0.072, 0.09, 10)), skinMat);
  neck.position.y = 0.025;
  headPivot.add(neck);

  const head = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.25, 0.23)), skinMat);
  head.position.y = 0.185;
  head.castShadow = isPlayer;
  headPivot.add(head);

  // Hair cap + sculpted top volume
  const hairTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.09, 0.255)), hairMat);
  hairTop.position.set(0, 0.305, -0.005);
  headPivot.add(hairTop);

  const hairBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.255, 0.18, 0.09)), hairMat);
  hairBack.position.set(0, 0.21, -0.095);
  headPivot.add(hairBack);

  const hairFringe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.055, 0.06)), hairMat);
  hairFringe.position.set(0, 0.275, 0.105);
  headPivot.add(hairFringe);

  // Eyes (+Z face)
  const eyeGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.038, 0.015));
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.055, 0.19, 0.118);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.055, 0.19, 0.118);
  headPivot.add(leftEye, rightEye);

  // Subtle nose bridge
  const nose = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.028, 0.045, 0.032)), skinMat);
  nose.position.set(0, 0.16, 0.125);
  headPivot.add(nose);

  // Arms
  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.245, 0.42, 0);
    torsoPivot.add(shoulder);

    const sleeve = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.115, 0.18, 0.12)), topMat);
    sleeve.position.y = -0.08;
    sleeve.castShadow = isPlayer;
    shoulder.add(sleeve);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.y = -0.17;
    shoulder.add(forearmPivot);

    const forearm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.095, 0.21, 0.1)), skinMat);
    forearm.position.y = -0.1;
    forearmPivot.add(forearm);

    const hand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.085, 0.09)), skinMat);
    hand.position.y = -0.22;
    forearmPivot.add(hand);

    return { shoulder, forearmPivot };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Carried supply box mesh (toggled visible when picking up a sample crate)
  const carriedBox = new THREE.Group();
  const boxMat = trackMat(new THREE.MeshStandardMaterial({ color: '#c89b6a', roughness: 0.85, metalness: 0.0 }));
  const tapeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#e5dccb', roughness: 0.45, metalness: 0.05 }));
  const boxMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.24, 0.28)), boxMat);
  boxMesh.castShadow = isPlayer;
  carriedBox.add(boxMesh);
  const tape = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.33, 0.04, 0.07)), tapeMat);
  tape.position.y = 0.12;
  carriedBox.add(tape);
  carriedBox.position.set(0, 0.19, 0.34);
  carriedBox.visible = false;
  torsoPivot.add(carriedBox);

  // Legs
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.095, -0.05, 0);
    body.add(hip);

    const thigh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.135, 0.38, 0.145)), pantsMat);
    thigh.position.y = -0.19;
    thigh.castShadow = isPlayer;
    hip.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.y = -0.37;
    hip.add(kneePivot);

    const calf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.122, 0.36, 0.132)), pantsMat);
    calf.position.y = -0.18;
    calf.castShadow = isPlayer;
    kneePivot.add(calf);

    const shoe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.135, 0.09, 0.22)), shoeMat);
    shoe.position.set(0, -0.39, 0.042);
    kneePivot.add(shoe);

    const sole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.032, 0.228)), soleMat);
    sole.position.set(0, -0.44, 0.042);
    kneePivot.add(sole);

    return { hip, kneePivot };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  let gaitPhase = 0;
  let idleTime = 0;
  let holdingPackage = false;

  const updateAnimation = (
    dt: number,
    speed: number,
    isRunning: boolean,
    animState: CharacterAnimState,
    actionProgress: number,
  ) => {
    idleTime += dt;
    const damp = 1 - Math.exp(-14 * dt);

    // Default neutral pose targets
    let bodyY = 0.88;
    let torsoPitch = 0;
    let torsoRoll = 0;
    let headPitch = 0;
    let lArmX = 0;
    let rArmX = 0;
    let lArmZ = -0.06;
    let rArmZ = 0.06;
    let lElbowX = -0.1;
    let rElbowX = -0.1;
    let lHipX = 0;
    let rHipX = 0;
    let lKneeX = 0;
    let rKneeX = 0;

    if (animState === 'walk' || animState === 'run') {
      // Distance-synced gait so feet never skate during accel/decel
      const strideRate = isRunning ? 1.85 : 2.25;
      gaitPhase += speed * dt * strideRate;
      const swing = Math.sin(gaitPhase);
      const amp = isRunning ? 0.82 : 0.48;
      const armAmp = isRunning ? 0.78 : 0.42;

      bodyY = 0.88 + Math.abs(Math.cos(gaitPhase)) * (isRunning ? 0.075 : 0.038);
      torsoPitch = isRunning ? 0.14 : 0.05;
      torsoRoll = -swing * (isRunning ? 0.045 : 0.025);

      lHipX = -swing * amp;
      rHipX = swing * amp;
      lKneeX = Math.max(0, swing) * (isRunning ? 0.95 : 0.55);
      rKneeX = Math.max(0, -swing) * (isRunning ? 0.95 : 0.55);

      if (holdingPackage) {
        lArmX = -0.95;
        rArmX = -0.95;
        lElbowX = -0.55;
        rElbowX = -0.55;
      } else {
        lArmX = swing * armAmp;
        rArmX = -swing * armAmp;
        lElbowX = isRunning ? -0.95 : -0.25 - Math.max(0, -swing) * 0.25;
        rElbowX = isRunning ? -0.95 : -0.25 - Math.max(0, swing) * 0.25;
      }
    } else if (animState === 'interact') {
      const wave = Math.sin(actionProgress * Math.PI);
      torsoPitch = 0.12 * wave;
      rArmX = -1.35 * wave;
      rElbowX = -0.35 * wave;
      lArmX = -0.25 * wave;
      headPitch = -0.1 * wave;
    } else if (animState === 'pickup') {
      const dip = Math.sin(actionProgress * Math.PI);
      bodyY = 0.88 - 0.18 * dip;
      torsoPitch = 0.48 * dip;
      lHipX = -0.35 * dip;
      rHipX = -0.35 * dip;
      lKneeX = 0.55 * dip;
      rKneeX = 0.55 * dip;
      lArmX = -1.1 * dip;
      rArmX = -1.1 * dip;
      lElbowX = -0.4 * dip;
      rElbowX = -0.4 * dip;
    } else if (animState === 'use') {
      const tap = Math.sin(actionProgress * Math.PI * 3);
      torsoPitch = 0.14;
      rArmX = -1.05 + tap * 0.14;
      lArmX = -0.92;
      rElbowX = -0.55;
      lElbowX = -0.55;
      headPitch = 0.18;
    } else {
      // Natural idle breathing
      const breathe = Math.sin(idleTime * 2.1);
      bodyY = 0.88 + breathe * 0.009;
      headPitch = breathe * 0.02;
      lArmZ = -0.06 - breathe * 0.018;
      rArmZ = 0.06 + breathe * 0.018;
      if (holdingPackage) {
        lArmX = -0.95;
        rArmX = -0.95;
        lElbowX = -0.55;
        rElbowX = -0.55;
      }
    }

    body.position.y = THREE.MathUtils.lerp(body.position.y, bodyY, damp);
    torsoPivot.rotation.x = THREE.MathUtils.lerp(torsoPivot.rotation.x, torsoPitch, damp);
    torsoPivot.rotation.z = THREE.MathUtils.lerp(torsoPivot.rotation.z, torsoRoll, damp);
    headPivot.rotation.x = THREE.MathUtils.lerp(headPivot.rotation.x, headPitch, damp);

    leftArm.shoulder.rotation.x = THREE.MathUtils.lerp(leftArm.shoulder.rotation.x, lArmX, damp);
    rightArm.shoulder.rotation.x = THREE.MathUtils.lerp(rightArm.shoulder.rotation.x, rArmX, damp);
    leftArm.shoulder.rotation.z = THREE.MathUtils.lerp(leftArm.shoulder.rotation.z, lArmZ, damp);
    rightArm.shoulder.rotation.z = THREE.MathUtils.lerp(rightArm.shoulder.rotation.z, rArmZ, damp);
    leftArm.forearmPivot.rotation.x = THREE.MathUtils.lerp(leftArm.forearmPivot.rotation.x, lElbowX, damp);
    rightArm.forearmPivot.rotation.x = THREE.MathUtils.lerp(rightArm.forearmPivot.rotation.x, rElbowX, damp);

    leftLeg.hip.rotation.x = THREE.MathUtils.lerp(leftLeg.hip.rotation.x, lHipX, damp);
    rightLeg.hip.rotation.x = THREE.MathUtils.lerp(rightLeg.hip.rotation.x, rHipX, damp);
    leftLeg.kneePivot.rotation.x = THREE.MathUtils.lerp(leftLeg.kneePivot.rotation.x, lKneeX, damp);
    rightLeg.kneePivot.rotation.x = THREE.MathUtils.lerp(rightLeg.kneePivot.rotation.x, rKneeX, damp);
  };

  return {
    root,
    setHoldingPackage: (holding: boolean) => {
      holdingPackage = holding;
      carriedBox.visible = holding;
    },
    updateAnimation,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
