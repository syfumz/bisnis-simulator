import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { ProceduralTextureSet } from '../textures';

export interface SharedAssetResources {
  disposables: Array<{ dispose: () => void }>;
  lampLensMaterials: THREE.MeshStandardMaterial[];
  track: <T extends { dispose: () => void }>(res: T) => T;
}

export function createResourceTracker(): SharedAssetResources {
  const disposables: Array<{ dispose: () => void }> = [];
  const lampLensMaterials: THREE.MeshStandardMaterial[] = [];
  return {
    disposables,
    lampLensMaterials,
    track: <T extends { dispose: () => void }>(res: T): T => {
      disposables.push(res);
      return res;
    },
  };
}

/**
 * Semi-realistic organic shade tree using curved TubeGeometry trunk & branches
 * crowned by layered alpha-cutout botanical leaf cluster cards (zero cone/sphere blobs!).
 */
export function buildTreeGroup(
  scale: number,
  tintHex: string,
  textures: ProceduralTextureSet,
  res: SharedAssetResources,
  castShadow: boolean,
  variant: 'large' | 'ornamental' = 'large',
): THREE.Group {
  const group = new THREE.Group();

  const barkMat = res.track(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: textures.bark.map,
      normalMap: textures.bark.normalMap,
      roughnessMap: textures.bark.roughnessMap,
      roughness: 0.92,
      metalness: 0,
    }),
  );

  // Curved natural trunk
  const h = variant === 'ornamental' ? 2.6 : 3.6;
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.08, h * 0.35, -0.05),
    new THREE.Vector3(-0.04, h * 0.72, 0.06),
    new THREE.Vector3(0.02, h, 0),
  ]);
  const trunk = new THREE.Mesh(
    res.track(new THREE.TubeGeometry(trunkCurve, 8, variant === 'ornamental' ? 0.11 : 0.17, 7, false)),
    barkMat,
  );
  trunk.castShadow = castShadow;
  trunk.receiveShadow = true;
  group.add(trunk);

  // Flared roots grounding the tree
  const flare = new THREE.Mesh(
    res.track(new THREE.CylinderGeometry(variant === 'ornamental' ? 0.12 : 0.19, variant === 'ornamental' ? 0.2 : 0.34, 0.45, 7)),
    barkMat,
  );
  flare.position.y = 0.22;
  group.add(flare);

  // Forked secondary branches
  const branchDirs: Array<[number, number, number]> = [
    [0.95, h + 0.55, 0.45],
    [-0.88, h + 0.45, -0.4],
    [0.25, h + 0.65, -0.92],
    [-0.3, h + 0.42, 0.85],
  ];
  for (const [bx, by, bz] of branchDirs) {
    const bCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, h * 0.66, 0),
      new THREE.Vector3(bx * 0.55, h * 0.9, bz * 0.55),
      new THREE.Vector3(bx * (variant === 'ornamental' ? 0.68 : 1), by - 0.15, bz * (variant === 'ornamental' ? 0.68 : 1)),
    ]);
    const bMesh = new THREE.Mesh(
      res.track(new THREE.TubeGeometry(bCurve, 5, 0.06, 6, false)),
      barkMat,
    );
    bMesh.castShadow = castShadow;
    group.add(bMesh);
  }

  // Layered crossed botanical leaf cluster cards (airy dappled canopy!)
  const leafMat = res.track(
    new THREE.MeshStandardMaterial({
      color: tintHex,
      map: textures.leafCardMap,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0,
    }),
  );
  const cardSize = variant === 'ornamental' ? 1.55 : 2.15;
  const cardGeo = res.track(new THREE.PlaneGeometry(cardSize, cardSize));

  const clusters: Array<[number, number, number, number]> = [
    [0, h + 0.65, 0, 1.15],
    [0.95, h + 0.35, 0.42, 0.95],
    [-0.88, h + 0.3, -0.38, 0.95],
    [0.2, h + 0.45, -0.88, 0.92],
    [-0.25, h + 0.25, 0.82, 0.9],
    [0.55, h + 1.05, -0.35, 0.88],
    [-0.5, h + 1.0, 0.35, 0.88],
    [0, h + 1.32, 0, 0.85],
  ];

  clusters.forEach(([cx, cy, cz, cs], idx) => {
    const sub = new THREE.Group();
    sub.position.set(cx * (variant === 'ornamental' ? 0.72 : 1), cy, cz * (variant === 'ornamental' ? 0.72 : 1));
    sub.scale.setScalar(cs);

    const p1 = new THREE.Mesh(cardGeo, leafMat);
    p1.rotation.set(0.35, idx * 0.8, 0.15);
    p1.castShadow = castShadow;
    const p2 = new THREE.Mesh(cardGeo, leafMat);
    p2.rotation.set(-0.28, idx * 0.8 + Math.PI * 0.5, -0.18);
    p2.castShadow = castShadow;
    const p3 = new THREE.Mesh(cardGeo, leafMat);
    p3.rotation.set(Math.PI * 0.46, idx * 0.5, 0.22);

    sub.add(p1, p2, p3);
    group.add(sub);
  });

  group.scale.setScalar(scale);
  return group;
}

/**
 * Curved ornamental gooseneck streetlamp with ribbed cast-iron base, cobra-head
 * housing, and emissive lens material registered for dusk/night illumination.
 */
export function buildStreetLampGroup(res: SharedAssetResources, castShadow: boolean): THREE.Group {
  const g = new THREE.Group();
  const metalMat = res.track(new THREE.MeshStandardMaterial({ color: '#27313d', roughness: 0.34, metalness: 0.82 }));
  const lensMat = res.track(
    new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: '#fbbf24',
      emissiveIntensity: 0.15, // Driven dynamically by day/night cycle!
      roughness: 0.2,
      metalness: 0.05,
    }),
  );
  res.lampLensMaterials.push(lensMat);

  // Decorative stepped cast-iron plinth
  const basePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.24, 0),
    new THREE.Vector2(0.24, 0.14),
    new THREE.Vector2(0.18, 0.28),
    new THREE.Vector2(0.16, 0.65),
    new THREE.Vector2(0.11, 0.78),
  ];
  const plinth = new THREE.Mesh(res.track(new THREE.LatheGeometry(basePts, 12)), metalMat);
  g.add(plinth);

  // Gooseneck curved mast pole
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.72, 0),
    new THREE.Vector3(0, 3.8, 0),
    new THREE.Vector3(0, 5.15, 0.18),
    new THREE.Vector3(0, 5.65, 0.72),
    new THREE.Vector3(0, 5.6, 1.25),
  ]);
  const mast = new THREE.Mesh(res.track(new THREE.TubeGeometry(curve, 16, 0.058, 8, false)), metalMat);
  mast.castShadow = castShadow;
  g.add(mast);

  // Sculpted luminaire cobra-head housing
  const head = new THREE.Mesh(res.track(new RoundedBoxGeometry(0.32, 0.11, 0.56, 2, 0.03)), metalMat);
  head.position.set(0, 5.6, 1.32);
  g.add(head);

  const lens = new THREE.Mesh(res.track(new THREE.PlaneGeometry(0.22, 0.42)), lensMat);
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, 5.535, 1.32);
  g.add(lens);

  return g;
}

/**
 * Sleek sculpted modern vehicle built from beveled ExtrudeGeometry side profile
 * (real sloped windshield, curved hood, wheel wells, chrome grille, LED bars, multi-spoke rims).
 */
export interface BuiltVehicle {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  headlightMat: THREE.MeshStandardMaterial;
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
      roughness: 0.22,
      metalness: 0.55,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    }),
  );
  const trimMat = res.track(new THREE.MeshStandardMaterial({ color: '#1b222c', roughness: 0.65, metalness: 0.2 }));
  const chromeMat = res.track(new THREE.MeshStandardMaterial({ color: '#dbe2ea', roughness: 0.16, metalness: 0.92 }));
  const glassMat = res.track(
    new THREE.MeshPhysicalMaterial({
      color: '#1b3145',
      roughness: 0.06,
      metalness: 0.25,
      clearcoat: 1.0,
      reflectivity: 0.9,
    }),
  );
  const tireMat = res.track(new THREE.MeshStandardMaterial({ color: '#17191d', roughness: 0.9, metalness: 0 }));
  const headLightMat = res.track(
    new THREE.MeshStandardMaterial({
      color: '#fffbeb',
      emissive: '#fef3c7',
      emissiveIntensity: 0.45,
      roughness: 0.12,
    }),
  );
  const tailLightMat = res.track(
    new THREE.MeshStandardMaterial({
      color: '#dc2626',
      emissive: '#b91c1c',
      emissiveIntensity: 0.65,
      roughness: 0.18,
    }),
  );

  // Soft contact shadow
  const shadow = new THREE.Mesh(
    res.track(new THREE.PlaneGeometry(2.38, kind === 'suv' ? 4.85 : 4.55)),
    res.track(
      new THREE.MeshBasicMaterial({
        map: textures.contactShadowMap,
        transparent: true,
        opacity: 0.64,
        depthWrite: false,
      }),
    ),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  // Beveled Side Silhouette Profile (extruded along X axis, rotated to face +Z)
  const profile = new THREE.Shape();
  if (kind === 'suv') {
    profile.moveTo(-2.12, 0.34);
    profile.lineTo(2.14, 0.34);
    profile.lineTo(2.14, 0.72);
    profile.quadraticCurveTo(2.12, 0.96, 1.82, 1.02); // Front bumper & hood tip
    profile.lineTo(0.95, 1.12); // Hood
    profile.lineTo(0.32, 1.66); // Sloped windshield
    profile.lineTo(-1.72, 1.68); // Long SUV roof
    profile.quadraticCurveTo(-2.02, 1.62, -2.08, 1.15); // Rear hatch
    profile.lineTo(-2.14, 0.85);
    profile.closePath();
  } else {
    profile.moveTo(-2.06, 0.32);
    profile.lineTo(2.08, 0.32);
    profile.lineTo(2.08, 0.65);
    profile.quadraticCurveTo(2.06, 0.88, 1.72, 0.94); // Front nose
    profile.lineTo(0.88, 1.0); // Sleek hood
    profile.lineTo(0.24, 1.48); // Steep windshield
    profile.lineTo(-0.88, 1.5); // Curved roofline
    profile.lineTo(-1.46, 1.06); // Fastback rear glass
    profile.lineTo(-1.98, 0.98); // Trunk lip
    profile.lineTo(-2.08, 0.78);
    profile.closePath();
  }

  const extrudeWidth = 1.66;
  const bodyGeo = res.track(
    new THREE.ExtrudeGeometry(profile, {
      depth: extrudeWidth,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.1,
      bevelThickness: 0.1,
    }),
  );
  // Center width on X, orient nose along +Z
  bodyGeo.translate(0, 0, -extrudeWidth / 2);
  bodyGeo.rotateY(-Math.PI / 2);

  const hull = new THREE.Mesh(bodyGeo, paintMat);
  hull.castShadow = castShadow;
  hull.receiveShadow = true;
  group.add(hull);

  // Dark rocker skirt along lower sides
  const skirt = new THREE.Mesh(res.track(new RoundedBoxGeometry(1.88, 0.16, kind === 'suv' ? 4.35 : 4.2, 2, 0.03)), trimMat);
  skirt.position.set(0, 0.36, 0);
  group.add(skirt);

  // Solid tinted dark cabin glass (never culled or swallowed by bevel)
  const carGlassMat = res.track(
    new THREE.MeshStandardMaterial({
      color: '#111c29',
      roughness: 0.12,
      metalness: 0.45,
      side: THREE.DoubleSide,
    }),
  );

  const addSlopeGlass = (z1: number, y1: number, z2: number, y2: number, w: number, insetLen: number) => {
    const dz = z2 - z1;
    const dy = y2 - y1;
    const segLen = Math.hypot(dz, dy);
    let nz = dy / segLen;
    let ny = -dz / segLen;
    if (ny < 0) {
      nz = -nz;
      ny = -ny;
    }
    const midZ = (z1 + z2) / 2 + nz * 0.125;
    const midY = (y1 + y2) / 2 + ny * 0.125;
    const pane = new THREE.Mesh(res.track(new THREE.BoxGeometry(w, segLen * insetLen, 0.075)), carGlassMat);
    pane.position.set(0, midY, midZ);
    pane.rotation.x = Math.atan2(dz, dy);
    group.add(pane);
    return pane;
  };

  if (kind === 'suv') {
    addSlopeGlass(0.95, 1.12, 0.32, 1.66, 1.56, 0.86); // Front windshield
    addSlopeGlass(-1.72, 1.68, -2.08, 1.15, 1.52, 0.72); // Rear hatch glass
  } else {
    addSlopeGlass(0.88, 1.0, 0.24, 1.48, 1.54, 0.88); // Front windshield
    addSlopeGlass(-0.88, 1.5, -1.46, 1.06, 1.5, 0.84); // Fastback rear glass
  }

  // Side windows clearly proud of ±0.93m beveled flank + dark B-pillar divider
  const swLen = kind === 'suv' ? 1.98 : 1.5;
  const swH = kind === 'suv' ? 0.39 : 0.32;
  const swGeo = res.track(new RoundedBoxGeometry(0.06, swH, swLen, 1, 0.015));
  const pillarGeo = res.track(new THREE.BoxGeometry(0.072, swH + 0.02, 0.1));
  const winY = kind === 'suv' ? 1.42 : 1.25;
  const winZ = kind === 'suv' ? -0.68 : -0.28;
  for (const sx of [-1, 1]) {
    const sideWin = new THREE.Mesh(swGeo, carGlassMat);
    sideWin.position.set(sx * 0.955, winY, winZ);
    group.add(sideWin);
    const bPillar = new THREE.Mesh(pillarGeo, trimMat);
    bPillar.position.set(sx * 0.958, winY, winZ + 0.08);
    group.add(bPillar);
    // Wing mirrors
    const mirror = new THREE.Mesh(res.track(new RoundedBoxGeometry(0.2, 0.1, 0.13, 2, 0.02)), paintMat);
    mirror.position.set(sx * 1.07, kind === 'suv' ? 1.14 : 1.04, 0.62);
    group.add(mirror);
    // Chrome door handles
    const hGeo = res.track(new THREE.BoxGeometry(0.045, 0.035, 0.18));
    const dh1 = new THREE.Mesh(hGeo, chromeMat);
    dh1.position.set(sx * 0.965, 0.9, 0.06);
    const dh2 = new THREE.Mesh(hGeo, chromeMat);
    dh2.position.set(sx * 0.965, 0.9, -0.78);
    group.add(dh1, dh2);
  }

  // Front chrome grille & LED headlights (+Z front)
  const zFront = kind === 'suv' ? 2.24 : 2.18;
  const grille = new THREE.Mesh(res.track(new RoundedBoxGeometry(0.92, 0.24, 0.06, 2, 0.015)), trimMat);
  grille.position.set(0, 0.64, zFront);
  group.add(grille);
  for (const gy of [0.6, 0.68]) {
    const slat = new THREE.Mesh(res.track(new THREE.BoxGeometry(0.84, 0.02, 0.07)), chromeMat);
    slat.position.set(0, gy, zFront + 0.01);
    group.add(slat);
  }

  const hlGeo = res.track(new RoundedBoxGeometry(0.42, 0.12, 0.08, 2, 0.02));
  for (const sx of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(hlGeo, headLightMat);
    hl.position.set(sx, 0.72, zFront - 0.02);
    group.add(hl);
  }

  // Rear connected LED taillight bar (-Z rear)
  const zRear = kind === 'suv' ? -2.23 : -2.17;
  const tailBar = new THREE.Mesh(res.track(new RoundedBoxGeometry(1.64, 0.11, 0.07, 2, 0.02)), tailLightMat);
  tailBar.position.set(0, 0.84, zRear);
  group.add(tailBar);

  // Roof rails for SUV
  if (kind === 'suv') {
    for (const sx of [-0.68, 0.68]) {
      const rail = new THREE.Mesh(res.track(new THREE.BoxGeometry(0.05, 0.05, 1.95)), chromeMat);
      rail.position.set(sx, 1.81, -0.68);
      group.add(rail);
    }
  }

  // Detailed multi-spoke alloy wheels + dark wheel-well arches
  const tireGeo = res.track(new THREE.CylinderGeometry(0.35, 0.35, 0.25, 20));
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = res.track(new THREE.CylinderGeometry(0.22, 0.22, 0.265, 12));
  rimGeo.rotateZ(Math.PI / 2);
  const hubGeo = res.track(new THREE.CylinderGeometry(0.075, 0.075, 0.28, 8));
  hubGeo.rotateZ(Math.PI / 2);
  const spokeGeo = res.track(new THREE.BoxGeometry(0.275, 0.04, 0.38));

  const wheels: THREE.Object3D[] = [];
  const wheelPos: Array<[number, number]> = [
    [-0.92, 1.32],
    [0.92, 1.32],
    [-0.92, -1.28],
    [0.92, -1.28],
  ];
  for (const [wx, wz] of wheelPos) {
    const wPivot = new THREE.Group();
    wPivot.position.set(wx, 0.35, wz);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    const rim = new THREE.Mesh(rimGeo, chromeMat);
    const hub = new THREE.Mesh(hubGeo, trimMat);
    const s1 = new THREE.Mesh(spokeGeo, chromeMat);
    const s2 = new THREE.Mesh(spokeGeo, chromeMat);
    s2.rotation.x = Math.PI / 2;
    wPivot.add(tire, rim, hub, s1, s2);
    group.add(wPivot);
    wheels.push(wPivot);
  }

  return { group, wheels, headlightMat: headLightMat };
}

/**
 * Refined slatted wood park bench with cast-iron scrolled legs & wood PBR textures.
 */
export function buildParkBenchGroup(
  textures: ProceduralTextureSet,
  res: SharedAssetResources,
  castShadow: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const woodMat = res.track(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: textures.wood.map,
      normalMap: textures.wood.normalMap,
      roughnessMap: textures.wood.roughnessMap,
      roughness: 0.78,
    }),
  );
  const ironMat = res.track(new THREE.MeshStandardMaterial({ color: '#242c35', roughness: 0.36, metalness: 0.8 }));

  const slatGeo = res.track(new RoundedBoxGeometry(1.82, 0.055, 0.13, 2, 0.012));
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(slatGeo, woodMat);
    s.position.set(0, 0.44, -0.14 + i * 0.155);
    s.castShadow = castShadow;
    g.add(s);
  }
  for (let i = 0; i < 2; i++) {
    const b = new THREE.Mesh(slatGeo, woodMat);
    b.position.set(0, 0.69 + i * 0.16, -0.24 - i * 0.032);
    b.rotation.x = 0.2;
    b.castShadow = castShadow;
    g.add(b);
  }
  for (const sx of [-0.74, 0.74]) {
    const leg = new THREE.Mesh(res.track(new RoundedBoxGeometry(0.075, 0.44, 0.46, 2, 0.015)), ironMat);
    leg.position.set(sx, 0.22, 0.02);
    const arm = new THREE.Mesh(res.track(new RoundedBoxGeometry(0.075, 0.48, 0.08, 2, 0.015)), ironMat);
    arm.position.set(sx, 0.64, -0.22);
    arm.rotation.x = 0.2;
    g.add(leg, arm);
  }
  return g;
}

/**
 * Architectural stone planter filled with layered botanical shrubs & subtle blooms.
 */
export function buildPlanterGroup(textures: ProceduralTextureSet, res: SharedAssetResources): THREE.Group {
  const g = new THREE.Group();
  const potMat = res.track(
    new THREE.MeshStandardMaterial({
      color: '#cfccc4',
      map: textures.stucco.map,
      normalMap: textures.stucco.normalMap,
      roughness: 0.86,
    }),
  );
  const soilMat = res.track(new THREE.MeshStandardMaterial({ color: '#3f2e22', roughness: 0.96 }));
  const leafMat = res.track(
    new THREE.MeshStandardMaterial({
      color: '#5a944a',
      map: textures.leafCardMap,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.76,
    }),
  );

  const pot = new THREE.Mesh(res.track(new RoundedBoxGeometry(0.98, 0.56, 0.98, 2, 0.025)), potMat);
  pot.position.y = 0.28;
  pot.receiveShadow = true;
  g.add(pot);

  const lip = new THREE.Mesh(res.track(new RoundedBoxGeometry(1.06, 0.085, 1.06, 2, 0.02)), potMat);
  lip.position.y = 0.56;
  g.add(lip);

  const soil = new THREE.Mesh(res.track(new THREE.BoxGeometry(0.88, 0.04, 0.88)), soilMat);
  soil.position.y = 0.56;
  g.add(soil);

  // Airy crossed botanical shrub leaves instead of sphere blob!
  const cardGeo = res.track(new THREE.PlaneGeometry(0.78, 0.68));
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(cardGeo, leafMat);
    c.position.set(Math.cos(i * 1.1) * 0.14, 0.8, Math.sin(i * 1.1) * 0.14);
    c.rotation.set(0.28, (i * Math.PI) / 3, 0.08);
    g.add(c);
  }
  return g;
}

/**
 * Central City Park Sculpted Stone Tiered Fountain (`LatheGeometry`) with animated water surface.
 */
export function buildFountainGroup(
  textures: ProceduralTextureSet,
  res: SharedAssetResources,
  castShadow: boolean,
): { group: THREE.Group; waterMesh: THREE.Mesh } {
  const g = new THREE.Group();
  const stoneMat = res.track(
    new THREE.MeshStandardMaterial({
      color: '#cbc8c0',
      map: textures.stucco.map,
      normalMap: textures.stucco.normalMap,
      roughness: 0.78,
    }),
  );
  const waterMat = res.track(
    new THREE.MeshPhysicalMaterial({
      color: '#38a0c2',
      roughness: 0.06,
      metalness: 0.1,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.86,
    }),
  );

  // Outer sculpted rim basin
  const basinPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(2.65, 0),
    new THREE.Vector2(2.72, 0.58),
    new THREE.Vector2(2.42, 0.64),
    new THREE.Vector2(2.35, 0.25),
    new THREE.Vector2(0, 0.25),
  ];
  const basin = new THREE.Mesh(res.track(new THREE.LatheGeometry(basinPts, 28)), stoneMat);
  basin.castShadow = castShadow;
  basin.receiveShadow = true;
  g.add(basin);

  // Central sculpted pedestal & upper bowl
  const pedPts = [
    new THREE.Vector2(0, 0.2),
    new THREE.Vector2(0.55, 0.2),
    new THREE.Vector2(0.32, 0.9),
    new THREE.Vector2(1.05, 1.38),
    new THREE.Vector2(1.12, 1.56),
    new THREE.Vector2(0.95, 1.52),
    new THREE.Vector2(0.24, 1.35),
    new THREE.Vector2(0.18, 2.05),
    new THREE.Vector2(0.45, 2.28),
    new THREE.Vector2(0.08, 2.45),
    new THREE.Vector2(0, 2.5),
  ];
  const ped = new THREE.Mesh(res.track(new THREE.LatheGeometry(pedPts, 20)), stoneMat);
  ped.castShadow = castShadow;
  g.add(ped);

  const waterMesh = new THREE.Mesh(res.track(new THREE.CircleGeometry(2.38, 28)), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = 0.52;
  g.add(waterMesh);

  return { group: g, waterMesh };
}

/**
 * Modern 2-story residential house with L-shaped massing, cantilevered wood soffit,
 * standing-seam roof, driveway, framed windows, and porch sconce.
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
      map: textures.stucco.map,
      normalMap: textures.stucco.normalMap,
      roughness: 0.86,
    }),
  );
  const woodMat = res.track(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: textures.wood.map,
      normalMap: textures.wood.normalMap,
      roughness: 0.72,
    }),
  );
  const roofMat = res.track(new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.58, metalness: 0.25 }));
  const glassMat = res.track(
    new THREE.MeshPhysicalMaterial({ color: '#274863', roughness: 0.08, metalness: 0.35, clearcoat: 1 }),
  );
  const trimMat = res.track(new THREE.MeshStandardMaterial({ color: '#2b3440', roughness: 0.42, metalness: 0.5 }));

  // Lower main volume
  const lower = new THREE.Mesh(res.track(new THREE.BoxGeometry(10.6, 3.2, 8.8)), wallMat);
  lower.position.y = 1.6;
  lower.castShadow = castShadow;
  lower.receiveShadow = true;
  g.add(lower);

  // Cantilevered upper floor volume clad in timber accent on one flank
  const upper = new THREE.Mesh(res.track(new THREE.BoxGeometry(9.2, 3.1, 7.6)), wallMat);
  upper.position.set(-0.6, 4.75, 0.4);
  upper.castShadow = castShadow;
  g.add(upper);

  const upperWood = new THREE.Mesh(res.track(new THREE.BoxGeometry(3.2, 3.12, 7.68)), woodMat);
  upperWood.position.set(2.45, 4.75, 0.4);
  g.add(upperWood);

  // Low-slope standing-seam roof overhang
  const roof = new THREE.Mesh(res.track(new THREE.BoxGeometry(11.4, 0.32, 9.2)), roofMat);
  roof.position.set(-0.2, 6.45, 0.2);
  roof.rotation.z = 0.035;
  roof.castShadow = castShadow;
  g.add(roof);

  // Garage / porch facing -Z (Jl. Niaga)
  const garage = new THREE.Mesh(res.track(new THREE.BoxGeometry(3.6, 2.35, 0.14)), woodMat);
  garage.position.set(-2.8, 1.18, -4.44);
  const door = new THREE.Mesh(res.track(new THREE.BoxGeometry(1.2, 2.25, 0.14)), trimMat);
  door.position.set(1.6, 1.125, -4.44);
  const porchSlab = new THREE.Mesh(res.track(new THREE.BoxGeometry(4.2, 0.22, 1.8)), trimMat);
  porchSlab.position.set(1.8, 3.12, -4.8);
  g.add(garage, door, porchSlab);

  // Framed windows
  const fGeo = res.track(new THREE.BoxGeometry(2.1, 1.48, 0.1));
  const wGeo = res.track(new THREE.BoxGeometry(1.9, 1.28, 0.14));
  for (const [wx, wy, wz] of [
    [-2.8, 4.75, -3.45],
    [0.2, 4.75, -3.45],
    [3.0, 1.75, -4.42],
  ]) {
    const f = new THREE.Mesh(fGeo, trimMat);
    f.position.set(wx, wy, wz);
    const w = new THREE.Mesh(wGeo, glassMat);
    w.position.set(wx, wy, wz - 0.02);
    g.add(f, w);
  }

  return g;
}

/**
 * Glass Curtain-Wall Office Tower with vertical architectural fins, lobby colonnade,
 * stepped mechanical penthouse & spire.
 */
export function buildOfficeTowerGroup(
  width: number,
  height: number,
  depth: number,
  baseColor: string,
  glassTop: string,
  glassBot: string,
  textures: ProceduralTextureSet,
  res: SharedAssetResources,
  castShadow: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const cols = Math.max(4, Math.round(width / 2.5));
  const rows = Math.max(3, Math.round(height / 3.0));
  const facade = textures.makeFacadePbr(cols, rows, baseColor, glassTop, glassBot, 'office');

  const sideMat = res.track(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: facade.map,
      normalMap: facade.normalMap,
      roughnessMap: facade.roughnessMap,
      roughness: 1.0,
      metalness: 0.25,
    }),
  );
  const concreteMat = res.track(new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.82, metalness: 0.08 }));
  const finMat = res.track(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.36, metalness: 0.55 }));

  // Lobby base podium
  const podium = new THREE.Mesh(res.track(new THREE.BoxGeometry(width + 0.8, 3.6, depth + 0.8)), concreteMat);
  podium.position.y = 1.8;
  podium.receiveShadow = true;
  g.add(podium);

  // Main tower shaft
  const shaft = new THREE.Mesh(
    res.track(new THREE.BoxGeometry(width, height - 3.6, depth)),
    [sideMat, sideMat, concreteMat, concreteMat, sideMat, sideMat],
  );
  shaft.position.y = 3.6 + (height - 3.6) / 2;
  shaft.castShadow = castShadow;
  shaft.receiveShadow = true;
  g.add(shaft);

  // Architectural vertical accent fins along front/back faces
  const finGeo = res.track(new THREE.BoxGeometry(0.28, height - 3.2, 0.34));
  for (let fx = -width / 2 + 0.6; fx <= width / 2 - 0.5; fx += width / 3) {
    const f1 = new THREE.Mesh(finGeo, finMat);
    f1.position.set(fx, 3.6 + (height - 3.6) / 2, depth / 2 + 0.14);
    const f2 = new THREE.Mesh(finGeo, finMat);
    f2.position.set(fx, 3.6 + (height - 3.6) / 2, -depth / 2 - 0.14);
    g.add(f1, f2);
  }

  // Crown cornice + stepped penthouse + slim antenna
  const cornice = new THREE.Mesh(res.track(new THREE.BoxGeometry(width + 0.7, 0.65, depth + 0.7)), finMat);
  cornice.position.y = height + 0.3;
  const pent = new THREE.Mesh(res.track(new THREE.BoxGeometry(width * 0.58, 2.2, depth * 0.58)), concreteMat);
  pent.position.y = height + 1.4;
  const mast = new THREE.Mesh(res.track(new THREE.CylinderGeometry(0.06, 0.1, 3.6, 8)), finMat);
  mast.position.set(width * 0.18, height + 3.8, 0);
  g.add(cornice, pent, mast);

  return g;
}

/**
 * Warm Residential Mid-Rise Apartment with real projecting 3D balconies & glass railings.
 */
export function buildApartmentGroup(
  width: number,
  height: number,
  depth: number,
  baseColor: string,
  textures: ProceduralTextureSet,
  res: SharedAssetResources,
  castShadow: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const cols = Math.max(4, Math.round(width / 3.0));
  const rows = Math.max(3, Math.round(height / 3.2));
  const facade = textures.makeFacadePbr(cols, rows, baseColor, '#8bbfe0', '#416987', 'apartment');

  const wallMat = res.track(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: facade.map,
      normalMap: facade.normalMap,
      roughnessMap: facade.roughnessMap,
      roughness: 1.0,
    }),
  );
  const slabMat = res.track(new THREE.MeshStandardMaterial({ color: '#d8d3c8', roughness: 0.84 }));
  const railMat = res.track(
    new THREE.MeshPhysicalMaterial({ color: '#9ec5d8', transparent: true, opacity: 0.45, roughness: 0.1 }),
  );

  const body = new THREE.Mesh(
    res.track(new THREE.BoxGeometry(width, height, depth)),
    [wallMat, wallMat, slabMat, slabMat, wallMat, wallMat],
  );
  body.position.y = height / 2;
  body.castShadow = castShadow;
  body.receiveShadow = true;
  g.add(body);

  // Projecting balconies on front & back faces for genuine 3D silhouette depth!
  const bSlabGeo = res.track(new RoundedBoxGeometry(2.8, 0.18, 1.15, 2, 0.03));
  const bRailGeo = res.track(new THREE.BoxGeometry(2.74, 0.82, 0.05));
  for (let fy = 4.2; fy < height - 1.2; fy += 3.2) {
    for (const bx of [-width * 0.28, width * 0.28]) {
      for (const side of [-1, 1] as const) {
        const bz = side * (depth / 2 + 0.52);
        const bs = new THREE.Mesh(bSlabGeo, slabMat);
        bs.position.set(bx, fy, bz);
        bs.castShadow = castShadow;
        const br = new THREE.Mesh(bRailGeo, railMat);
        br.position.set(bx, fy + 0.5, side * (depth / 2 + 1.05));
        g.add(bs, br);
      }
    }
  }

  const parapet = new THREE.Mesh(res.track(new THREE.BoxGeometry(width + 0.5, 0.65, depth + 0.5)), slabMat);
  parapet.position.y = height + 0.3;
  g.add(parapet);

  return g;
}

/**
 * Neighboring modular commercial shop ("Kopi Sudut") with brick ground floor,
 * vertical cedar wood slats, striped canopy, bistro tables & patio umbrella.
 */
export function buildNeighborCafeGroup(
  textures: ProceduralTextureSet,
  res: SharedAssetResources,
  castShadow: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const brickMat = res.track(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: textures.brick.map,
      normalMap: textures.brick.normalMap,
      roughnessMap: textures.brick.roughnessMap,
      roughness: 0.9,
    }),
  );
  const woodMat = res.track(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: textures.wood.map,
      normalMap: textures.wood.normalMap,
      roughnessMap: textures.wood.roughnessMap,
      roughness: 0.72,
    }),
  );
  const stuccoMat = res.track(
    new THREE.MeshStandardMaterial({
      color: '#efe7d9',
      map: textures.stucco.map,
      normalMap: textures.stucco.normalMap,
      roughness: 0.86,
    }),
  );
  const darkTrim = res.track(new THREE.MeshStandardMaterial({ color: '#24201c', roughness: 0.38, metalness: 0.55 }));
  const awningMat = res.track(new THREE.MeshStandardMaterial({ color: '#9a3412', roughness: 0.76 }));
  const glassMat = res.track(
    new THREE.MeshPhysicalMaterial({ color: '#253c4f', roughness: 0.08, metalness: 0.3, clearcoat: 1 }),
  );
  const warmGlow = res.track(
    new THREE.MeshStandardMaterial({ color: '#fde68a', emissive: '#f59e0b', emissiveIntensity: 0.55, roughness: 0.25 }),
  );
  res.lampLensMaterials.push(warmGlow);

  const ground = new THREE.Mesh(res.track(new THREE.BoxGeometry(9.6, 3.85, 9.2)), brickMat);
  ground.position.y = 1.925;
  ground.castShadow = castShadow;
  ground.receiveShadow = true;
  g.add(ground);

  const upper = new THREE.Mesh(res.track(new THREE.BoxGeometry(9.6, 3.45, 9.2)), stuccoMat);
  upper.position.y = 5.58;
  upper.castShadow = castShadow;
  g.add(upper);

  // Vertical cedar slats decorating upper facade
  const slatGeo = res.track(new THREE.BoxGeometry(0.14, 3.15, 0.2));
  for (let sx = -4.4; sx <= 4.41; sx += 0.44) {
    if (Math.abs(sx) < 3.4) continue;
    const sl = new THREE.Mesh(slatGeo, woodMat);
    sl.position.set(sx, 5.55, 4.65);
    g.add(sl);
  }

  const cornice = new THREE.Mesh(res.track(new RoundedBoxGeometry(10.1, 0.42, 9.7, 2, 0.05)), darkTrim);
  cornice.position.y = 7.45;
  g.add(cornice);

  // Storefront glass & wooden entry door
  const glass = new THREE.Mesh(res.track(new THREE.BoxGeometry(6.8, 2.55, 0.14)), glassMat);
  glass.position.set(0, 1.5, 4.62);
  g.add(glass);

  const awning = new THREE.Mesh(res.track(new RoundedBoxGeometry(8.9, 0.16, 1.9, 2, 0.04)), awningMat);
  awning.position.set(0, 3.22, 5.38);
  awning.rotation.x = 0.2;
  awning.castShadow = castShadow;
  g.add(awning);

  // Warm sconce lanterns beside storefront
  for (const lx of [-3.9, 3.9]) {
    const sc = new THREE.Mesh(res.track(new THREE.CylinderGeometry(0.1, 0.1, 0.28, 10)), warmGlow);
    sc.position.set(lx, 2.45, 4.72);
    g.add(sc);
  }

  // Crisp cafe sign
  const signTex = textures.makeSignTexture('Kopi Sudut', 'Roastery & Ruang Usaha Modular', '#3b1808', '#d97706');
  const sign = new THREE.Mesh(
    res.track(new RoundedBoxGeometry(5.8, 1.2, 0.22, 2, 0.04)),
    res.track(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.32 })),
  );
  sign.position.set(0, 4.72, 4.7);
  g.add(sign);

  // Upper floor framed windows
  for (const wx of [-2.4, 0, 2.4]) {
    const wf = new THREE.Mesh(res.track(new THREE.BoxGeometry(1.75, 1.48, 0.14)), darkTrim);
    wf.position.set(wx, 6.08, 4.64);
    const wg = new THREE.Mesh(res.track(new THREE.BoxGeometry(1.55, 1.28, 0.18)), glassMat);
    wg.position.set(wx, 6.08, 4.66);
    g.add(wf, wg);
  }

  // Outdoor sidewalk bistro table + umbrella
  const tableTop = new THREE.Mesh(res.track(new THREE.CylinderGeometry(0.52, 0.52, 0.05, 16)), woodMat);
  tableTop.position.set(-2.5, 0.76, 5.75);
  const pole = new THREE.Mesh(res.track(new THREE.CylinderGeometry(0.035, 0.045, 2.25, 8)), darkTrim);
  pole.position.set(-2.5, 1.12, 5.75);
  const umbrella = new THREE.Mesh(res.track(new THREE.ConeGeometry(1.25, 0.45, 8)), awningMat);
  umbrella.position.set(-2.5, 2.35, 5.75);
  umbrella.castShadow = castShadow;
  g.add(tableTop, pole, umbrella);

  return g;
}
