import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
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
  skin: '#d9a47e',
  hair: '#1f1916',
  top: '#0f766e', // Tailored teal smart-retail polo
  accent: '#e89b24', // Warm amber lanyard & trim
  pants: '#253140', // Slim slate chino trousers
  shoes: '#f1f5f9', // Leather low-top sneakers
  backpack: '#334155',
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
    turnRate?: number,
  ) => void;
  dispose: () => void;
}

/**
 * Smooth, anatomically proportioned semi-realistic human character using
 * lathe/capsule/rounded sculpted volumes, natural joint pivots, curved hair,
 * ergonomic backpack, and turning lean kinematics.
 */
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

  // Materials calibrated for natural skin/fabric/leather/metal contrast
  const skinMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: palette.skin,
      roughness: 0.62,
      metalness: 0,
      sheen: 0.25,
      sheenRoughness: 0.7,
    }),
  );
  const hairMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: palette.hair,
      roughness: 0.72,
      metalness: 0.05,
      sheen: 0.4,
      sheenRoughness: 0.55,
    }),
  );
  const topMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: palette.top,
      roughness: 0.84,
      metalness: 0,
      sheen: 0.35,
      sheenRoughness: 0.8,
    }),
  );
  const accentMat = trackMat(new THREE.MeshStandardMaterial({ color: palette.accent, roughness: 0.42, metalness: 0.18 }));
  const pantsMat = trackMat(new THREE.MeshStandardMaterial({ color: palette.pants, roughness: 0.88, metalness: 0 }));
  const shoeMat = trackMat(new THREE.MeshStandardMaterial({ color: palette.shoes, roughness: 0.38, metalness: 0.05 }));
  const soleMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.9, metalness: 0 }));
  const leatherMat = trackMat(new THREE.MeshStandardMaterial({ color: '#2e221b', roughness: 0.5, metalness: 0.08 }));
  const chromeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.2, metalness: 0.88 }));
  const eyeWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.2 }));
  const irisMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1e1b18', roughness: 0.12, metalness: 0.15 }));
  const shirtWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.76 }));

  // Soft ground contact shadow disc
  const shadowDisc = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.46, 24)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: contactShadowMap,
        transparent: true,
        opacity: isPlayer ? 0.58 : 0.44,
        depthWrite: false,
      }),
    ),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  root.add(shadowDisc);

  // Pelvis / Hip Pivot at natural adult human ratio (~0.92m)
  const body = new THREE.Group();
  body.position.y = 0.92;
  root.add(body);

  const pelvis = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.32, 0.16, 0.21, 3, 0.05)),
    pantsMat,
  );
  pelvis.castShadow = isPlayer;
  body.add(pelvis);

  // Leather belt + metallic buckle
  const belt = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.335, 0.042, 0.225, 2, 0.012)),
    leatherMat,
  );
  belt.position.y = 0.065;
  body.add(belt);
  const buckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.045, 0.02)), chromeMat);
  buckle.position.set(0, 0.065, 0.115);
  body.add(buckle);

  // Sculpted Torso Pivot (tapered waist -> broad chest -> sloped shoulders)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.07;
  body.add(torsoPivot);

  const torsoPts = [
    new THREE.Vector2(0.11, 0),
    new THREE.Vector2(0.145, 0.09),
    new THREE.Vector2(0.14, 0.2),
    new THREE.Vector2(0.175, 0.36),
    new THREE.Vector2(0.168, 0.44),
    new THREE.Vector2(0.09, 0.48),
  ];
  const torsoGeo = trackGeo(new THREE.LatheGeometry(torsoPts, 18));
  torsoGeo.scale(1.16, 1, 0.72);
  const torso = new THREE.Mesh(torsoGeo, topMat);
  torso.castShadow = isPlayer;
  torso.receiveShadow = true;
  torsoPivot.add(torso);

  // Polo collar ring + placket
  const collar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.088, 0.022, 8, 18)), shirtWhiteMat);
  collar.rotation.x = Math.PI / 2 + 0.12;
  collar.position.set(0, 0.465, 0.008);
  torsoPivot.add(collar);

  const placket = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.042, 0.14, 0.02, 2, 0.006)), shirtWhiteMat);
  placket.position.set(0, 0.39, 0.118);
  torsoPivot.add(placket);

  // Lanyard strap & ID badge (+Z front)
  const lanyardL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.016, 0.22, 0.012)), accentMat);
  lanyardL.position.set(-0.036, 0.35, 0.122);
  lanyardL.rotation.z = -0.22;
  const lanyardR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.016, 0.22, 0.012)), accentMat);
  lanyardR.position.set(0.036, 0.35, 0.122);
  lanyardR.rotation.z = 0.22;
  const badgeClip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.025, 0.025, 0.02)), chromeMat);
  badgeClip.position.set(0, 0.245, 0.128);
  const idCard = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.075, 0.095, 0.012, 2, 0.004)), shirtWhiteMat);
  idCard.position.set(0, 0.195, 0.13);
  const idStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 0.022, 0.015)), accentMat);
  idStripe.position.set(0, 0.224, 0.131);
  torsoPivot.add(lanyardL, lanyardR, badgeClip, idCard, idStripe);

  // Ergonomic Rounded Backpack on Player (-Z back)
  if (isPlayer && palette.backpack) {
    const packMat = trackMat(new THREE.MeshStandardMaterial({ color: palette.backpack, roughness: 0.72, metalness: 0.06 }));
    const pack = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.28, 0.36, 0.15, 4, 0.048)),
      packMat,
    );
    pack.position.set(0, 0.26, -0.175);
    pack.castShadow = true;
    torsoPivot.add(pack);

    const pocket = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.22, 0.17, 0.055, 3, 0.024)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.76 })),
    );
    pocket.position.set(0, 0.18, -0.255);
    torsoPivot.add(pocket);

    const zipTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.018, 0.02)), accentMat);
    zipTrim.position.set(0, 0.245, -0.278);
    torsoPivot.add(zipTrim);

    // Shoulder straps wrapping torso smoothly
    const strapGeo = trackGeo(new RoundedBoxGeometry(0.045, 0.34, 0.032, 2, 0.012));
    for (const sx of [-0.095, 0.095]) {
      const strap = new THREE.Mesh(strapGeo, packMat);
      strap.position.set(sx, 0.3, 0.105);
      strap.rotation.x = -0.12;
      torsoPivot.add(strap);
    }
  }

  // Sculpted Neck & Head Pivot
  const headPivot = new THREE.Group();
  headPivot.position.y = 0.48;
  torsoPivot.add(headPivot);

  const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.068, 0.11, 14)), skinMat);
  neck.position.y = 0.04;
  headPivot.add(neck);

  // Smooth oval head slightly tapered at chin
  const headGeo = trackGeo(new THREE.SphereGeometry(0.132, 20, 18));
  headGeo.scale(0.9, 1.08, 0.94);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.y = 0.21;
  head.castShadow = isPlayer;
  headPivot.add(head);

  // Ears
  const earGeo = trackGeo(new THREE.SphereGeometry(0.028, 10, 8));
  earGeo.scale(0.55, 1.15, 0.85);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(-0.118, 0.205, -0.008);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(0.118, 0.205, -0.008);
  headPivot.add(earL, earR);

  // Sculpted layered hair volume
  const hairCrownGeo = trackGeo(new THREE.SphereGeometry(0.142, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62));
  hairCrownGeo.scale(0.94, 1.02, 0.98);
  const hairCrown = new THREE.Mesh(hairCrownGeo, hairMat);
  hairCrown.position.set(0, 0.228, -0.012);
  hairCrown.rotation.x = -0.22;
  headPivot.add(hairCrown);

  const hairBack = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.215, 0.14, 0.11, 3, 0.045)),
    hairMat,
  );
  hairBack.position.set(0, 0.185, -0.072);
  headPivot.add(hairBack);

  const fringe = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.19, 0.048, 0.075, 3, 0.022)),
    hairMat,
  );
  fringe.position.set(0.012, 0.295, 0.095);
  fringe.rotation.z = -0.1;
  fringe.rotation.x = 0.2;
  headPivot.add(fringe);

  // Eyes (sclera + dark iris), brows & contoured nose (+Z face)
  const scleraGeo = trackGeo(new THREE.SphereGeometry(0.021, 10, 8));
  const irisGeo = trackGeo(new THREE.SphereGeometry(0.012, 8, 8));
  const browGeo = trackGeo(new RoundedBoxGeometry(0.045, 0.011, 0.012, 1, 0.004));
  for (const sx of [-0.044, 0.044]) {
    const s = new THREE.Mesh(scleraGeo, eyeWhiteMat);
    s.position.set(sx, 0.218, 0.112);
    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(sx, 0.218, 0.125);
    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(sx, 0.246, 0.116);
    brow.rotation.z = sx < 0 ? 0.06 : -0.06;
    headPivot.add(s, iris, brow);
  }
  const nose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.018, 0.046, 8)), skinMat);
  nose.rotation.x = Math.PI / 2 - 0.15;
  nose.position.set(0, 0.188, 0.13);
  headPivot.add(nose);

  // Natural Sculpted Limbs (rounded shoulders, tapered sleeves, forearms, hands)
  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.23, 0.42, 0);
    torsoPivot.add(shoulder);

    // Shoulder cap deltoid
    const cap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.068, 12, 10)), topMat);
    cap.castShadow = isPlayer;
    shoulder.add(cap);

    const upperSleeve = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.062, 0.052, 0.21, 12)), topMat);
    upperSleeve.position.y = -0.105;
    upperSleeve.castShadow = isPlayer;
    shoulder.add(upperSleeve);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.y = -0.215;
    shoulder.add(forearmPivot);

    const elbow = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.046, 10, 8)), skinMat);
    forearmPivot.add(elbow);

    const forearm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.044, 0.036, 0.23, 12)), skinMat);
    forearm.position.y = -0.115;
    forearmPivot.add(forearm);

    const hand = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.068, 0.088, 0.048, 3, 0.018)),
      skinMat,
    );
    hand.position.y = -0.25;
    forearmPivot.add(hand);

    return { shoulder, forearmPivot };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Carried corrugated supply box
  const carriedBox = new THREE.Group();
  const boxMat = trackMat(new THREE.MeshStandardMaterial({ color: '#c49663', roughness: 0.88 }));
  const tapeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#e8e0cf', roughness: 0.42 }));
  const boxMesh = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.34, 0.25, 0.28, 2, 0.015)), boxMat);
  boxMesh.castShadow = isPlayer;
  carriedBox.add(boxMesh);
  const tape = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.35, 0.032, 0.065)), tapeMat);
  tape.position.y = 0.125;
  carriedBox.add(tape);
  carriedBox.position.set(0, 0.19, 0.34);
  carriedBox.visible = false;
  torsoPivot.add(carriedBox);

  // Tapered Natural Legs & Contoured Sneakers
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.095, -0.04, 0);
    body.add(hip);

    const thigh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.082, 0.066, 0.4, 14)), pantsMat);
    thigh.position.y = -0.2;
    thigh.castShadow = isPlayer;
    hip.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.y = -0.4;
    hip.add(kneePivot);

    const knee = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.064, 12, 10)), pantsMat);
    kneePivot.add(knee);

    const calf = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.062, 0.048, 0.38, 14)), pantsMat);
    calf.position.y = -0.19;
    calf.castShadow = isPlayer;
    kneePivot.add(calf);

    // Contoured low-top sneaker
    const shoeUpper = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.112, 0.088, 0.23, 3, 0.032)),
      shoeMat,
    );
    shoeUpper.position.set(0, -0.415, 0.045);
    shoeUpper.castShadow = isPlayer;
    kneePivot.add(shoeUpper);

    const midsole = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.122, 0.032, 0.242, 2, 0.01)),
      soleMat,
    );
    midsole.position.set(0, -0.462, 0.046);
    kneePivot.add(midsole);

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
    turnRate = 0,
  ) => {
    idleTime += dt;
    const damp = 1 - Math.exp(-14 * dt);

    let bodyY = 0.92;
    let torsoPitch = 0;
    let torsoRoll = THREE.MathUtils.clamp(-turnRate * 0.045, -0.12, 0.12);
    let headPitch = 0;
    let headYaw = THREE.MathUtils.clamp(turnRate * 0.08, -0.25, 0.25);
    let lArmX = 0;
    let rArmX = 0;
    let lArmZ = -0.11;
    let rArmZ = 0.11;
    let lElbowX = -0.18;
    let rElbowX = -0.18;
    let lHipX = 0;
    let rHipX = 0;
    let lKneeX = 0.04;
    let rKneeX = 0.04;

    if (animState === 'walk' || animState === 'run') {
      const strideRate = isRunning ? 1.8 : 2.15;
      gaitPhase += speed * dt * strideRate;
      const swing = Math.sin(gaitPhase);
      const amp = isRunning ? 0.78 : 0.45;
      const armAmp = isRunning ? 0.74 : 0.4;

      bodyY = 0.92 + Math.abs(Math.cos(gaitPhase)) * (isRunning ? 0.068 : 0.032);
      torsoPitch = isRunning ? 0.14 : 0.045;
      torsoRoll += -swing * (isRunning ? 0.04 : 0.02);

      lHipX = -swing * amp;
      rHipX = swing * amp;
      lKneeX = Math.max(0, swing) * (isRunning ? 0.92 : 0.54);
      rKneeX = Math.max(0, -swing) * (isRunning ? 0.92 : 0.54);

      if (holdingPackage) {
        lArmX = -0.92;
        rArmX = -0.92;
        lElbowX = -0.58;
        rElbowX = -0.58;
        lArmZ = 0.1;
        rArmZ = -0.1;
      } else {
        lArmX = swing * armAmp;
        rArmX = -swing * armAmp;
        lElbowX = isRunning ? -1.0 : -0.26 - Math.max(0, -swing) * 0.28;
        rElbowX = isRunning ? -1.0 : -0.26 - Math.max(0, swing) * 0.28;
      }
    } else if (animState === 'interact') {
      const wave = Math.sin(actionProgress * Math.PI);
      torsoPitch = 0.12 * wave;
      rArmX = -1.32 * wave;
      rElbowX = -0.32 * wave;
      lArmX = -0.22 * wave;
      headPitch = -0.08 * wave;
    } else if (animState === 'pickup') {
      const dip = Math.sin(actionProgress * Math.PI);
      bodyY = 0.92 - 0.18 * dip;
      torsoPitch = 0.46 * dip;
      lHipX = -0.34 * dip;
      rHipX = -0.34 * dip;
      lKneeX = 0.54 * dip;
      rKneeX = 0.54 * dip;
      lArmX = -1.08 * dip;
      rArmX = -1.08 * dip;
      lElbowX = -0.4 * dip;
      rElbowX = -0.4 * dip;
    } else if (animState === 'use') {
      const tap = Math.sin(actionProgress * Math.PI * 3);
      torsoPitch = 0.12;
      rArmX = -1.02 + tap * 0.12;
      lArmX = -0.9;
      rElbowX = -0.56;
      lElbowX = -0.56;
      headPitch = 0.16;
    } else {
      const breathe = Math.sin(idleTime * 2.0);
      bodyY = 0.92 + breathe * 0.008;
      headPitch = breathe * 0.018;
      lArmZ = -0.11 - breathe * 0.016;
      rArmZ = 0.11 + breathe * 0.016;
      if (holdingPackage) {
        lArmX = -0.92;
        rArmX = -0.92;
        lElbowX = -0.58;
        rElbowX = -0.58;
        lArmZ = 0.1;
        rArmZ = -0.1;
      }
    }

    body.position.y = THREE.MathUtils.lerp(body.position.y, bodyY, damp);
    torsoPivot.rotation.x = THREE.MathUtils.lerp(torsoPivot.rotation.x, torsoPitch, damp);
    torsoPivot.rotation.z = THREE.MathUtils.lerp(torsoPivot.rotation.z, torsoRoll, damp);
    headPivot.rotation.x = THREE.MathUtils.lerp(headPivot.rotation.x, headPitch, damp);
    headPivot.rotation.y = THREE.MathUtils.lerp(headPivot.rotation.y, headYaw, damp);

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
