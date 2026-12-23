import * as THREE from 'three';
import type { ProceduralTextureSet } from '../textures';

export interface SharedAssetResources {
  disposables: Array<{ dispose: () => void }>;
  track: <T extends { dispose: () => void }>(res: T) => T;
}

export function createResourceTracker(): SharedAssetResources {
  const disposables: Array<{ dispose: () => void }> = [];
  return {
    disposables,
    track: <T extends { dispose: () => void }>(res: T): T => {
      disposables.push(res);
      return res;
    },
  };
}

/**
 * Multi-part urban shade tree (root flare, tapered trunk, 4 layered foliage puffs).
 */
export function buildTreeGroup(
  scale: number,
  tintHex: string,
  res: SharedAssetResources,
  castShadow: boolean,
): THREE.Group {
  const group = new THREE.Group();
  const barkMat = res.track(new THREE.MeshStandardMaterial({ color: '#6b4f3a', roughness: 0.92, metalness: 0 }));
  const leafDark = res.track(new THREE.MeshStandardMaterial({ color: tintHex, roughness: 0.8, metalness: 0 }));
  const leafLightColor = new THREE.Color(tintHex).offsetHSL(0.02, 0.04, 0.08);
  const leafLight = res.track(new THREE.MeshStandardMaterial({ color: leafLightColor, roughness: 0.72, metalness: 0 }));

  const flare = new THREE.Mesh(res.track(new THREE.CylinderGeometry(0.18, 0.34, 0.45, 7)), barkMat);
  flare.position.y = 0.22;
  group.add(flare);

  const trunk = new THREE.Mesh(res.track(new THREE.CylinderGeometry(0.13, 0.2, 2.5, 8)), barkMat);
  trunk.position.y = 1.5;
  trunk.castShadow = castShadow;
  trunk.receiveShadow = true;
  group.add(trunk);

  const branch = new THREE.Mesh(res.track(new THREE.CylinderGeometry(0.055, 0.09, 1.1, 6)), barkMat);
  branch.position.set(0.32, 2.45, 0.14);
  branch.rotation.z = -0.55;
  group.add(branch);

  const puffGeo = res.track(new THREE.IcosahedronGeometry(1.15, 1));
  const mainCrown = new THREE.Mesh(puffGeo, leafDark);
  mainCrown.position.set(0, 3.6, 0);
  mainCrown.scale.set(1.18, 0.92, 1.12);
  mainCrown.castShadow = castShadow;
  mainCrown.receiveShadow = true;
  group.add(mainCrown);

  const crown2 = new THREE.Mesh(puffGeo, leafLight);
  crown2.position.set(0.75, 3.3, 0.35);
  crown2.scale.set(0.76, 0.68, 0.76);
  crown2.castShadow = castShadow;
  group.add(crown2);

  const crown3 = new THREE.Mesh(puffGeo, leafDark);
  crown3.position.set(-0.7, 3.25, -0.35);
  crown3.scale.set(0.8, 0.64, 0.78);
  crown3.castShadow = castShadow;
  group.add(crown3);

  const crownTop = new THREE.Mesh(puffGeo, leafLight);
  crownTop.position.set(-0.15, 4.45, 0.12);
  crownTop.scale.set(0.7, 0.56, 0.68);
  crownTop.castShadow = castShadow;
  group.add(crownTop);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Modern curved streetlamp with flanged base, luminaire housing, and emissive lens.
 */
export function buildStreetLampGroup(res: SharedAssetResources, castShadow: boolean): THREE.Group {
  const g = new THREE.Group();
  const metalMat = res.track(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.36, metalness: 0.78 }));
  const lensMat = res.track(
    new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: '#fbbf24',
      emissiveIntensity: 0.35,
      roughness: 0.2,
      metalness: 0.1,
    }),
  );

  const plinth = new THREE.Mesh(res.track(new THREE.CylinderGeometry(0.18, 0.24, 0.45, 8)), metalMat);
  plinth.position.y = 0.225;
  g.add(plinth);

  const pole = new THREE.Mesh(res.track(new THREE.CylinderGeometry(0.06, 0.095, 5.2, 8)), metalMat);
  pole.position.y = 3.0;
  pole.castShadow = castShadow;
  g.add(pole);

  const arm = new THREE.Mesh(res.track(new THREE.BoxGeometry(0.08, 0.08, 1.3)), metalMat);
  arm.position.set(0, 5.5, 0.58);
  arm.rotation.x = -0.14;
  g.add(arm);

  const head = new THREE.Mesh(res.track(new THREE.BoxGeometry(0.32, 0.1, 0.52)), metalMat);
  head.position.set(0, 5.58, 1.15);
  g.add(head);

  const lens = new THREE.Mesh(res.track(new THREE.BoxGeometry(0.24, 0.03, 0.4)), lensMat);
  lens.position.set(0, 5.52, 1.15);
  g.add(lens);

  return g;
}

/**
 * Multi-part vehicle (sedan / hatchback) with alloy rims, tinted cabin glass,
 * headlights, taillights, and spinning wheels reference.
 */
export interface BuiltVehicle {
  group: THREE.Group;
  wheels: THREE.Object3D[];
}

export function buildCarGroup(
  bodyColor: string,
  kind: 'sedan' | 'suv',
  textures: ProceduralTextureSet,
  res: SharedAssetResources,
  castShadow: boolean,
): BuiltVehicle {
  const group = new THREE.Group();

  const paintMat = res.track(
    new THREE.MeshPhysicalMaterial({
      color: bodyColor,
      roughness: 0.28,
      metalness: 0.45,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    }),
  );
  const trimMat = res.track(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.72, metalness: 0.15 }));
  const glassMat = res.track(
    new THREE.MeshStandardMaterial({
      color: '#22384c',
      roughness: 0.08,
      metalness: 0.82,
    }),
  );
  const tireMat = res.track(new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.9, metalness: 0.0 }));
  const rimMat = res.track(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.88 }));
  const headLightMat = res.track(
    new THREE.MeshStandardMaterial({
      color: '#fffbeb',
      emissive: '#fef08a',
      emissiveIntensity: 0.6,
      roughness: 0.15,
    }),
  );
  const tailLightMat = res.track(
    new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#dc2626',
      emissiveIntensity: 0.55,
      roughness: 0.2,
    }),
  );

  // Soft contact shadow underneath vehicle
  const shadow = new THREE.Mesh(
    res.track(new THREE.PlaneGeometry(2.3, kind === 'suv' ? 4.6 : 4.35)),
    res.track(
      new THREE.MeshBasicMaterial({
        map: textures.contactShadowMap,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      }),
    ),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  const length = kind === 'suv' ? 4.25 : 4.1;
  const chassisH = kind === 'suv' ? 0.68 : 0.56;
  const chassisY = kind === 'suv' ? 0.68 : 0.58;

  // Lower bumper skirt
  const bumper = new THREE.Mesh(res.track(new THREE.BoxGeometry(1.86, 0.24, length + 0.06)), trimMat);
  bumper.position.y = 0.42;
  group.add(bumper);

  // Main body hull
  const body = new THREE.Mesh(res.track(new THREE.BoxGeometry(1.84, chassisH, length)), paintMat);
  body.position.y = chassisY;
  body.castShadow = castShadow;
  body.receiveShadow = true;
  group.add(body);

  // Cabin upper greenhouse
  const cabinLen = kind === 'suv' ? 2.65 : 2.15;
  const cabinH = kind === 'suv' ? 0.68 : 0.56;
  const cabinZ = kind === 'suv' ? -0.25 : -0.1;
  const cabin = new THREE.Mesh(res.track(new THREE.BoxGeometry(1.64, cabinH, cabinLen)), glassMat);
  cabin.position.set(0, chassisY + chassisH / 2 + cabinH / 2 - 0.04, cabinZ);
  cabin.castShadow = castShadow;
  group.add(cabin);

  // Roof cap painted
  const roof = new THREE.Mesh(res.track(new THREE.BoxGeometry(1.66, 0.09, cabinLen - 0.14)), paintMat);
  roof.position.set(0, chassisY + chassisH / 2 + cabinH - 0.02, cabinZ);
  group.add(roof);

  // Headlights (+Z front)
  const lightGeo = res.track(new THREE.BoxGeometry(0.42, 0.14, 0.08));
  const hlL = new THREE.Mesh(lightGeo, headLightMat);
  hlL.position.set(-0.62, chassisY + 0.06, length / 2 + 0.01);
  const hlR = new THREE.Mesh(lightGeo, headLightMat);
  hlR.position.set(0.62, chassisY + 0.06, length / 2 + 0.01);
  group.add(hlL, hlR);

  // Taillights (-Z rear)
  const tlL = new THREE.Mesh(lightGeo, tailLightMat);
  tlL.position.set(-0.62, chassisY + 0.08, -length / 2 - 0.01);
  const tlR = new THREE.Mesh(lightGeo, tailLightMat);
  tlR.position.set(0.62, chassisY + 0.08, -length / 2 - 0.01);
  group.add(tlL, tlR);

  // Wheels
  const wheelGeo = res.track(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14));
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = res.track(new THREE.CylinderGeometry(0.2, 0.2, 0.255, 8));
  rimGeo.rotateZ(Math.PI / 2);

  const wheels: THREE.Object3D[] = [];
  const wheelPos: Array<[number, number]> = [
    [-0.89, 1.32],
    [0.89, 1.32],
    [-0.89, -1.28],
    [0.89, -1.28],
  ];
  for (const [wx, wz] of wheelPos) {
    const wPivot = new THREE.Group();
    wPivot.position.set(wx, 0.34, wz);
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    wPivot.add(tire, rim);
    group.add(wPivot);
    wheels.push(wPivot);
  }

  return { group, wheels };
}

/**
 * Multi-part wooden slat park bench with cast-iron legs.
 */
export function buildParkBenchGroup(res: SharedAssetResources, castShadow: boolean): THREE.Group {
  const g = new THREE.Group();
  const woodMat = res.track(new THREE.MeshStandardMaterial({ color: '#9c6b43', roughness: 0.78, metalness: 0 }));
  const ironMat = res.track(new THREE.MeshStandardMaterial({ color: '#27303a', roughness: 0.38, metalness: 0.72 }));

  const seatGeo = res.track(new THREE.BoxGeometry(1.75, 0.06, 0.14));
  for (let i = 0; i < 3; i++) {
    const slat = new THREE.Mesh(seatGeo, woodMat);
    slat.position.set(0, 0.44, -0.14 + i * 0.16);
    slat.castShadow = castShadow;
    g.add(slat);
  }
  for (let i = 0; i < 2; i++) {
    const back = new THREE.Mesh(seatGeo, woodMat);
    back.position.set(0, 0.68 + i * 0.16, -0.24 - i * 0.03);
    back.rotation.x = 0.2;
    back.castShadow = castShadow;
    g.add(back);
  }

  const legGeo = res.track(new THREE.BoxGeometry(0.08, 0.44, 0.46));
  const armGeo = res.track(new THREE.BoxGeometry(0.08, 0.46, 0.08));
  for (const sx of [-0.74, 0.74]) {
    const leg = new THREE.Mesh(legGeo, ironMat);
    leg.position.set(sx, 0.22, 0.02);
    g.add(leg);
    const upright = new THREE.Mesh(armGeo, ironMat);
    upright.position.set(sx, 0.64, -0.22);
    upright.rotation.x = 0.2;
    g.add(upright);
  }
  return g;
}

/**
 * Concrete street planter with clipped shrub.
 */
export function buildPlanterGroup(res: SharedAssetResources): THREE.Group {
  const g = new THREE.Group();
  const potMat = res.track(new THREE.MeshStandardMaterial({ color: '#c4c2bc', roughness: 0.88, metalness: 0 }));
  const soilMat = res.track(new THREE.MeshStandardMaterial({ color: '#4d3a2c', roughness: 0.95, metalness: 0 }));
  const shrubMat = res.track(new THREE.MeshStandardMaterial({ color: '#4a7c45', roughness: 0.82, metalness: 0 }));

  const pot = new THREE.Mesh(res.track(new THREE.BoxGeometry(0.92, 0.54, 0.92)), potMat);
  pot.position.y = 0.27;
  pot.receiveShadow = true;
  g.add(pot);

  const rim = new THREE.Mesh(res.track(new THREE.BoxGeometry(1.0, 0.09, 1.0)), potMat);
  rim.position.y = 0.55;
  g.add(rim);

  const soil = new THREE.Mesh(res.track(new THREE.BoxGeometry(0.84, 0.06, 0.84)), soilMat);
  soil.position.y = 0.54;
  g.add(soil);

  const bush = new THREE.Mesh(res.track(new THREE.IcosahedronGeometry(0.4, 1)), shrubMat);
  bush.position.y = 0.82;
  bush.scale.set(1.0, 0.72, 1.0);
  g.add(bush);

  return g;
}

/**
 * Modern 2-story residential house with pitched roof, eaves, porch, and windows.
 */
export function buildHouseGroup(
  wallColor: string,
  roofColor: string,
  textures: ProceduralTextureSet,
  res: SharedAssetResources,
  castShadow: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const wallMat = res.track(
    new THREE.MeshStandardMaterial({
      color: wallColor,
      map: textures.stuccoMap,
      roughness: 0.85,
      metalness: 0,
    }),
  );
  const roofMat = res.track(new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.72, metalness: 0.05 }));
  const woodMat = res.track(new THREE.MeshStandardMaterial({ color: '#8a5a3a', roughness: 0.76, metalness: 0 }));
  const glassMat = res.track(new THREE.MeshStandardMaterial({ color: '#3b6a8c', roughness: 0.14, metalness: 0.7 }));
  const trimMat = res.track(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.4 }));

  const base = new THREE.Mesh(res.track(new THREE.BoxGeometry(10, 6.2, 8.6)), wallMat);
  base.position.y = 3.1;
  base.castShadow = castShadow;
  base.receiveShadow = true;
  g.add(base);

  // Pitched roof pyramid prism
  const roof = new THREE.Mesh(res.track(new THREE.ConeGeometry(7.6, 2.5, 4)), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 7.4;
  roof.scale.set(1.06, 1, 0.94);
  roof.castShadow = castShadow;
  g.add(roof);

  // Front porch canopy facing -Z (toward Jl. Niaga)
  const porch = new THREE.Mesh(res.track(new THREE.BoxGeometry(4.4, 0.25, 1.8)), trimMat);
  porch.position.set(0, 2.95, -5.0);
  g.add(porch);

  const door = new THREE.Mesh(res.track(new THREE.BoxGeometry(1.3, 2.25, 0.12)), woodMat);
  door.position.set(0, 1.125, -4.34);
  g.add(door);

  // Front windows
  const winGeo = res.track(new THREE.BoxGeometry(1.8, 1.3, 0.12));
  const frameGeo = res.track(new THREE.BoxGeometry(2.0, 1.5, 0.08));
  for (const [wx, wy] of [
    [-2.8, 1.75],
    [2.8, 1.75],
    [-2.8, 4.55],
    [0, 4.55],
    [2.8, 4.55],
  ]) {
    const f = new THREE.Mesh(frameGeo, trimMat);
    f.position.set(wx, wy, -4.32);
    const w = new THREE.Mesh(winGeo, glassMat);
    w.position.set(wx, wy, -4.36);
    g.add(f, w);
  }

  return g;
}

/**
 * Multi-story commercial / apartment building for city skyline silhouette.
 */
export function buildMidRiseBuildingGroup(
  width: number,
  height: number,
  depth: number,
  baseColor: string,
  glassColor: string,
  textures: ProceduralTextureSet,
  res: SharedAssetResources,
  castShadow: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const cols = Math.max(3, Math.round(width / 2.8));
  const rows = Math.max(2, Math.round(height / 3.2));
  const facadeTex = textures.makeFacadeWindowsTexture(cols, rows, baseColor, glassColor);

  const sideMat = res.track(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: facadeTex,
      roughness: 0.55,
      metalness: 0.15,
    }),
  );
  const topMat = res.track(new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.88, metalness: 0.1 }));

  const tower = new THREE.Mesh(
    res.track(new THREE.BoxGeometry(width, height, depth)),
    [sideMat, sideMat, topMat, topMat, sideMat, sideMat],
  );
  tower.position.y = height / 2;
  tower.castShadow = castShadow;
  tower.receiveShadow = true;
  g.add(tower);

  // Parapet cornice
  const parapet = new THREE.Mesh(res.track(new THREE.BoxGeometry(width + 0.5, 0.55, depth + 0.5)), topMat);
  parapet.position.y = height + 0.25;
  g.add(parapet);

  // Rooftop mechanical unit
  const hvacMat = res.track(new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.48, metalness: 0.55 }));
  const hvac = new THREE.Mesh(res.track(new THREE.BoxGeometry(width * 0.3, 1.35, depth * 0.28)), hvacMat);
  hvac.position.set(width * 0.16, height + 0.85, -depth * 0.1);
  g.add(hvac);

  return g;
}

/**
 * Neighboring modular commercial shop ("Kopi Sudut") showing future multi-business lot potential.
 */
export function buildNeighborCafeGroup(
  textures: ProceduralTextureSet,
  res: SharedAssetResources,
  castShadow: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const brickMat = res.track(new THREE.MeshStandardMaterial({ color: '#ffffff', map: textures.brickMap, roughness: 0.86 }));
  const stuccoMat = res.track(new THREE.MeshStandardMaterial({ color: '#f3ede2', roughness: 0.84 }));
  const darkTrim = res.track(new THREE.MeshStandardMaterial({ color: '#292524', roughness: 0.42, metalness: 0.35 }));
  const awningMat = res.track(new THREE.MeshStandardMaterial({ color: '#9a3412', roughness: 0.72 }));
  const glassMat = res.track(new THREE.MeshStandardMaterial({ color: '#2b4960', roughness: 0.12, metalness: 0.75 }));

  const groundFloor = new THREE.Mesh(res.track(new THREE.BoxGeometry(9.6, 3.8, 9.2)), brickMat);
  groundFloor.position.y = 1.9;
  groundFloor.castShadow = castShadow;
  groundFloor.receiveShadow = true;
  g.add(groundFloor);

  const upperFloor = new THREE.Mesh(res.track(new THREE.BoxGeometry(9.6, 3.3, 9.2)), stuccoMat);
  upperFloor.position.y = 5.45;
  upperFloor.castShadow = castShadow;
  g.add(upperFloor);

  const cornice = new THREE.Mesh(res.track(new THREE.BoxGeometry(10.0, 0.4, 9.6)), darkTrim);
  cornice.position.y = 7.25;
  g.add(cornice);

  // Storefront window & awning facing +Z
  const glass = new THREE.Mesh(res.track(new THREE.BoxGeometry(6.8, 2.5, 0.12)), glassMat);
  glass.position.set(0, 1.5, 4.62);
  g.add(glass);

  const awning = new THREE.Mesh(res.track(new THREE.BoxGeometry(8.8, 0.18, 1.75)), awningMat);
  awning.position.set(0, 3.2, 5.25);
  awning.rotation.x = 0.22;
  awning.castShadow = castShadow;
  g.add(awning);

  // Cafe signboard
  const signTex = textures.makeSignTexture('Kopi Sudut', 'Ruang Usaha Modular · Segera Hadir', '#451a03', '#d97706');
  const sign = new THREE.Mesh(
    res.track(new THREE.BoxGeometry(5.6, 1.15, 0.18)),
    res.track(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.35 })),
  );
  sign.position.set(0, 4.55, 4.68);
  g.add(sign);

  // Upper floor windows
  for (const wx of [-2.8, 0, 2.8]) {
    const w = new THREE.Mesh(res.track(new THREE.BoxGeometry(1.75, 1.35, 0.1)), glassMat);
    w.position.set(wx, 5.85, 4.64);
    g.add(w);
  }

  return g;
}
