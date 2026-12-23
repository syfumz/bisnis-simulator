import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildBuildingColliders, isPointInsideBlueprint } from './collision';
import { createResourceTracker } from './geometry/worldAssets';
import {
  ProductAssetManager,
  type ProductPlacement,
  type ProductSkuId,
} from './ProductAssetManager';
import type { ProceduralTextureSet } from './textures';
import type { AABBCollider, BusinessBlueprint, InteractableDef } from './types';

export interface ManagedBuilding {
  blueprint: BusinessBlueprint;
  group: THREE.Group;
  colliders: AABBCollider[];
  doorBlocker: AABBCollider;
  doorLeft: THREE.Object3D;
  doorRight: THREE.Object3D;
  doorOpen: boolean;
  doorLockedClosed: boolean;
  doorSlide: number;
  interactables: InteractableDef[];
  interiorLights: THREE.PointLight[];
}

export class BuildingManager {
  private buildings: ManagedBuilding[] = [];
  private res = createResourceTracker();
  readonly productAssets = new ProductAssetManager();
  private productDrawCalls = 0;

  buildBusiness(
    bp: BusinessBlueprint,
    textures: ProceduralTextureSet,
    castShadow: boolean,
  ): ManagedBuilding {
    const group = new THREE.Group();
    group.name = `business_${bp.id}`;

    const hw = bp.width / 2;
    const hd = bp.depth / 2;
    const t = bp.wallThickness;
    const h = bp.wallHeight;
    const dw = bp.doorWidth;
    const dh = bp.doorHeight;
    const floorY = bp.floorY;

    // Rich PBR Materials (albedo + normal + roughness maps)
    const wallExtMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#f2efe7',
        map: textures.stucco.map,
        normalMap: textures.stucco.normalMap,
        roughnessMap: textures.stucco.roughnessMap,
        roughness: 0.9,
        metalness: 0,
      }),
    );
    const wallIntMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#f4f2ec',
        roughness: 0.88,
        metalness: 0,
      }),
    );
    const woodMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: textures.wood.map,
        normalMap: textures.wood.normalMap,
        roughnessMap: textures.wood.roughnessMap,
        roughness: 0.68,
        metalness: 0,
      }),
    );
    const accentMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: bp.accentColor,
        roughness: 0.42,
        metalness: 0.16,
      }),
    );
    const trimMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: bp.trimColor,
        roughness: 0.34,
        metalness: 0.22,
      }),
    );
    const frameMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#2c3643',
        map: textures.metal.map,
        normalMap: textures.metal.normalMap,
        roughnessMap: textures.metal.roughnessMap,
        roughness: 0.52,
        metalness: 0.82,
      }),
    );
    const chromeMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#dce3ea',
        roughness: 0.18,
        metalness: 0.92,
      }),
    );
    const glassMat = this.res.track(
      new THREE.MeshPhysicalMaterial({
        color: '#cbe5f0',
        transparent: true,
        opacity: 0.28,
        roughness: 0.05,
        metalness: 0.1,
        clearcoat: 1.0,
        depthWrite: false,
      }),
    );
    const floorMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: textures.tileFloor.map,
        normalMap: textures.tileFloor.normalMap,
        roughnessMap: textures.tileFloor.roughnessMap,
        roughness: 1.0,
        metalness: 0.05,
      }),
    );
    const roofMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#b8bec7',
        roughness: 0.84,
        metalness: 0.08,
      }),
    );
    const ledMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#fffef5',
        emissive: '#fff4d6',
        emissiveIntensity: 0.95,
        roughness: 0.2,
      }),
    );
    const sconceMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#fef3c7',
        emissive: '#fbbf24',
        emissiveIntensity: 0.35,
        roughness: 0.25,
      }),
    );
    this.res.lampLensMaterials.push(sconceMat);

    group.position.set(bp.centerX, 0, bp.centerZ);

    // 1. Interior Porcelain Floor Slab
    const floorSlab = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(bp.width, floorY, bp.depth)),
      floorMat,
    );
    floorSlab.position.set(0, floorY / 2, 0);
    floorSlab.receiveShadow = true;
    group.add(floorSlab);

    // Beveled Welcome Mat & Stainless Entry Threshold
    const matMesh = new THREE.Mesh(
      this.res.track(new RoundedBoxGeometry(dw + 0.32, 0.028, 1.15, 2, 0.008)),
      this.res.track(new THREE.MeshStandardMaterial({ color: '#1b222c', roughness: 0.96 })),
    );
    matMesh.position.set(0, floorY + 0.014, hd + 0.14);
    matMesh.receiveShadow = true;
    group.add(matMesh);

    const thresholdRamp = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(dw + 0.65, 0.06, 0.55)),
      chromeMat,
    );
    thresholdRamp.position.set(0, 0.08, hd + 0.24);
    thresholdRamp.rotation.x = 0.11;
    group.add(thresholdRamp);

    // 2. Back & Side Walls
    const backWall = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(bp.width, h, t)),
      wallExtMat,
    );
    backWall.position.set(0, h / 2, -hd + t / 2);
    backWall.castShadow = castShadow;
    backWall.receiveShadow = true;
    group.add(backWall);

    const backStripe = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(bp.width - t * 2, 0.18, 0.04)),
      accentMat,
    );
    backStripe.position.set(0, floorY + 0.09, -hd + t + 0.02);
    group.add(backStripe);

    const sideWallGeo = this.res.track(new THREE.BoxGeometry(t, h, bp.depth));
    const leftWall = new THREE.Mesh(sideWallGeo, wallExtMat);
    leftWall.position.set(-hw + t / 2, h / 2, 0);
    leftWall.castShadow = castShadow;
    leftWall.receiveShadow = true;
    const rightWall = new THREE.Mesh(sideWallGeo, wallExtMat);
    rightWall.position.set(hw - t / 2, h / 2, 0);
    rightWall.castShadow = castShadow;
    rightWall.receiveShadow = true;
    group.add(leftWall, rightWall);

    // Exterior architectural fascia bands wrapping sides
    const sideBandGeo = this.res.track(new THREE.BoxGeometry(0.08, 0.42, bp.depth + 0.08));
    const leftBand = new THREE.Mesh(sideBandGeo, accentMat);
    leftBand.position.set(-hw - 0.02, h - 0.65, 0);
    const rightBand = new THREE.Mesh(sideBandGeo, accentMat);
    rightBand.position.set(hw + 0.02, h - 0.65, 0);
    group.add(leftBand, rightBand);

    // Interior wall promo posters (adds genuine retail depth!)
    const poster1 = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(1.15, 1.65, 0.05)),
      this.res.track(
        new THREE.MeshStandardMaterial({
          map: textures.makePosterTexture('HEMAT', 'Promo Mingguan', '#f8fafc', '#0f766e'),
          roughness: 0.42,
        }),
      ),
    );
    poster1.position.set(-hw + t + 0.04, 2.25, -1.6);
    poster1.rotation.y = Math.PI / 2;
    const poster2 = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(1.15, 1.65, 0.05)),
      this.res.track(
        new THREE.MeshStandardMaterial({
          map: textures.makePosterTexture('SEGAR', 'Minuman Dingin', '#f8fafc', '#d97706'),
          roughness: 0.42,
        }),
      ),
    );
    poster2.position.set(hw - t - 0.04, 2.25, -1.8);
    poster2.rotation.y = -Math.PI / 2;
    group.add(poster1, poster2);

    // 3. Front Storefront with wide glazed windows + cedar timber slat pilasters + doorway opening
    const wingW = (bp.width - dw) / 2;
    const lowerBaseH = 0.82;
    const windowH = 2.22;
    const transomH = h - lowerBaseH - windowH;

    for (const side of [-1, 1] as const) {
      const cx = side * (dw / 2 + wingW / 2);

      // Masonry wainscot base with beveled cap
      const kneeWall = new THREE.Mesh(
        this.res.track(new THREE.BoxGeometry(wingW, lowerBaseH, t)),
        wallExtMat,
      );
      kneeWall.position.set(cx, lowerBaseH / 2, hd - t / 2);
      kneeWall.castShadow = castShadow;
      kneeWall.receiveShadow = true;
      group.add(kneeWall);

      const plinth = new THREE.Mesh(
        this.res.track(new THREE.BoxGeometry(wingW + 0.06, 0.28, 0.08)),
        frameMat,
      );
      plinth.position.set(cx, 0.14, hd + 0.02);
      group.add(plinth);

      // Upper header wall above window
      const upper = new THREE.Mesh(
        this.res.track(new THREE.BoxGeometry(wingW, transomH, t)),
        wallExtMat,
      );
      upper.position.set(cx, lowerBaseH + windowH + transomH / 2, hd - t / 2);
      upper.castShadow = castShadow;
      group.add(upper);

      // Outer corner architectural column clad in warm cedar slats!
      const colOuter = new THREE.Mesh(
        this.res.track(new RoundedBoxGeometry(0.68, h, t + 0.16, 2, 0.03)),
        wallExtMat,
      );
      colOuter.position.set(side * (hw - 0.34), h / 2, hd - t / 2 + 0.04);
      group.add(colOuter);

      // Vertical cedar louver accents on corner pilasters
      const slatGeo = this.res.track(new THREE.BoxGeometry(0.08, 3.0, 0.07));
      for (let i = 0; i < 4; i++) {
        const sl = new THREE.Mesh(slatGeo, woodMat);
        sl.position.set(side * (hw - 0.14 - i * 0.13), 1.68, hd + 0.13);
        group.add(sl);
      }

      // Exterior warm wall sconce lighting on each corner column
      const sconceBody = new THREE.Mesh(
        this.res.track(new RoundedBoxGeometry(0.16, 0.32, 0.14, 2, 0.02)),
        frameMat,
      );
      sconceBody.position.set(side * (hw - 0.34), 2.55, hd + 0.18);
      const sconceGlow = new THREE.Mesh(
        this.res.track(new THREE.BoxGeometry(0.11, 0.2, 0.06)),
        sconceMat,
      );
      sconceGlow.position.set(side * (hw - 0.34), 2.55, hd + 0.24);
      group.add(sconceBody, sconceGlow);

      // Inner doorway jamb column
      const colInner = new THREE.Mesh(
        this.res.track(new THREE.BoxGeometry(0.18, dh, t + 0.08)),
        frameMat,
      );
      colInner.position.set(side * (dw / 2 + 0.09), dh / 2, hd - t / 2);
      group.add(colInner);

      // Clear low-iron storefront glass pane
      const glassPane = new THREE.Mesh(
        this.res.track(new THREE.BoxGeometry(wingW - 0.85, windowH, 0.04)),
        glassMat,
      );
      glassPane.position.set(cx - side * 0.2, lowerBaseH + windowH / 2, hd - t / 2);
      glassPane.renderOrder = 2;
      group.add(glassPane);

      // Thin anodized mullions
      const sill = new THREE.Mesh(
        this.res.track(new RoundedBoxGeometry(wingW - 0.8, 0.08, t + 0.08, 1, 0.015)),
        frameMat,
      );
      sill.position.set(cx - side * 0.2, lowerBaseH + 0.02, hd - t / 2);
      const midBar = new THREE.Mesh(
        this.res.track(new THREE.BoxGeometry(0.06, windowH, 0.08)),
        frameMat,
      );
      midBar.position.set(cx - side * 0.2, lowerBaseH + windowH / 2, hd - t / 2);
      group.add(sill, midBar);
    }

    // Header above doorway
    const doorHeaderH = h - dh;
    const doorHeader = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(dw + 0.22, doorHeaderH, t)),
      wallExtMat,
    );
    doorHeader.position.set(0, dh + doorHeaderH / 2, hd - t / 2);
    group.add(doorHeader);

    const doorTopFrame = new THREE.Mesh(
      this.res.track(new RoundedBoxGeometry(dw + 0.34, 0.16, t + 0.14, 2, 0.02)),
      frameMat,
    );
    doorTopFrame.position.set(0, dh + 0.05, hd - t / 2);
    group.add(doorTopFrame);

    // 4. Sliding Automatic Glass Doors with frosted safety decals & stainless handles
    const safetyStripeMat = this.res.track(
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', transparent: true, opacity: 0.72, roughness: 0.4 }),
    );
    const makeDoorLeaf = (side: -1 | 1) => {
      const leaf = new THREE.Group();
      const leafW = dw / 2;
      const pane = new THREE.Mesh(
        this.res.track(new THREE.BoxGeometry(leafW - 0.08, dh - 0.12, 0.045)),
        glassMat,
      );
      pane.position.y = dh / 2;
      pane.renderOrder = 3;
      leaf.add(pane);

      const frameTop = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(leafW, 0.1, 0.085)), frameMat);
      frameTop.position.y = dh - 0.05;
      const frameBot = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(leafW, 0.16, 0.085)), frameMat);
      frameBot.position.y = 0.08;
      const stileL = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(0.08, dh, 0.085)), frameMat);
      stileL.position.set(-leafW / 2 + 0.04, dh / 2, 0);
      const stileR = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(0.08, dh, 0.085)), frameMat);
      stileR.position.set(leafW / 2 - 0.04, dh / 2, 0);
      const pushBar = new THREE.Mesh(
        this.res.track(new THREE.CylinderGeometry(0.022, 0.022, leafW - 0.24, 10)),
        chromeMat,
      );
      pushBar.rotation.z = Math.PI / 2;
      pushBar.position.set(0, 1.08, 0.055);
      const safetyBand = new THREE.Mesh(
        this.res.track(new THREE.BoxGeometry(leafW - 0.16, 0.08, 0.052)),
        safetyStripeMat,
      );
      safetyBand.position.y = 1.24;
      leaf.add(frameTop, frameBot, stileL, stileR, pushBar, safetyBand);

      leaf.position.set(side * (leafW / 2), floorY * 0.25, hd - t / 2);
      return leaf;
    };

    const doorLeft = makeDoorLeaf(-1);
    const doorRight = makeDoorLeaf(1);
    group.add(doorLeft, doorRight);

    // 5. Roof, Parapet Coping, Cantilevered Canopy & Backlit Brand Signboard
    const ceiling = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(bp.width + 0.36, 0.38, bp.depth + 0.36)),
      roofMat,
    );
    ceiling.position.set(0, h + 0.19, 0);
    ceiling.castShadow = castShadow;
    ceiling.receiveShadow = true;
    group.add(ceiling);

    const fascia = new THREE.Mesh(
      this.res.track(new RoundedBoxGeometry(bp.width + 0.56, 0.72, bp.depth + 0.56, 2, 0.04)),
      accentMat,
    );
    fascia.position.set(0, h + 0.65, 0);
    fascia.castShadow = castShadow;
    group.add(fascia);

    const trimStripe = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(bp.width + 0.62, 0.14, bp.depth + 0.62)),
      trimMat,
    );
    trimStripe.position.set(0, h + 0.34, 0);
    group.add(trimStripe);

    // Cantilevered Modern Canopy with wood soffit trim & circular soffit LEDs
    const canopy = new THREE.Mesh(
      this.res.track(new RoundedBoxGeometry(bp.width + 0.48, 0.26, 2.35, 2, 0.03)),
      frameMat,
    );
    canopy.position.set(0, 3.24, hd + 1.08);
    canopy.castShadow = castShadow;
    canopy.receiveShadow = true;
    group.add(canopy);

    const soffitWood = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(bp.width + 0.1, 0.04, 2.1)),
      woodMat,
    );
    soffitWood.position.set(0, 3.1, hd + 1.04);
    group.add(soffitWood);

    const canopyTrim = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(bp.width + 0.52, 0.11, 0.1)),
      trimMat,
    );
    canopyTrim.position.set(0, 3.18, hd + 2.24);
    group.add(canopyTrim);

    // Recessed circular soffit downlights
    const spotGeo = this.res.track(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 14));
    for (const lx of [-4.6, -2.3, 0, 2.3, 4.6]) {
      const sp = new THREE.Mesh(spotGeo, ledMat);
      sp.position.set(lx, 3.075, hd + 1.05);
      group.add(sp);
    }

    // Channel-lit Brand Signboard
    const signTex = textures.makeSignTexture(bp.name, bp.tagline, '#0c443f', bp.trimColor);
    const signMatFace = this.res.track(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissive: '#d8f4ee',
        emissiveMap: signTex,
        emissiveIntensity: 0.04,
        roughness: 0.58,
        metalness: 0.04,
      }),
    );
    this.res.lampLensMaterials.push(signMatFace);
    const signMesh = new THREE.Mesh(
      this.res.track(new RoundedBoxGeometry(7.8, 1.58, 0.26, 2, 0.04)),
      [accentMat, accentMat, accentMat, accentMat, signMatFace, accentMat],
    );
    signMesh.position.set(0, h + 0.68, hd + 0.42);
    group.add(signMesh);

    // Side status stand outside doorway
    const standPost = new THREE.Mesh(
      this.res.track(new THREE.CylinderGeometry(0.055, 0.065, 1.42, 10)),
      frameMat,
    );
    standPost.position.set(dw / 2 + 0.85, 0.71, hd + 1.5);
    const standSignTex = textures.makeSignTexture('STATUS TOKO', 'Tekan E · Kelola Usaha', '#1e293b', '#0f766e');
    const standBoard = new THREE.Mesh(
      this.res.track(new RoundedBoxGeometry(1.18, 0.62, 0.09, 2, 0.02)),
      this.res.track(new THREE.MeshStandardMaterial({ map: standSignTex, roughness: 0.35 })),
    );
    standBoard.position.set(dw / 2 + 0.85, 1.32, hd + 1.52);
    group.add(standPost, standBoard);

    // Exterior brushed steel trash bin left of entrance
    const bin = new THREE.Mesh(
      this.res.track(new THREE.CylinderGeometry(0.24, 0.22, 0.76, 16)),
      chromeMat,
    );
    bin.position.set(-dw / 2 - 0.85, 0.38, hd + 1.45);
    const binRim = new THREE.Mesh(
      this.res.track(new THREE.TorusGeometry(0.22, 0.035, 8, 16)),
      frameMat,
    );
    binRim.rotation.x = Math.PI / 2;
    binRim.position.set(-dw / 2 - 0.85, 0.76, hd + 1.45);
    group.add(bin, binRim);

    // 6. Interior Lighting & Ceiling Linear Troffers
    for (const lz of [-2.4, 1.9]) {
      for (const lx of [-3.6, 0, 3.6]) {
        const panel = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(2.1, 0.06, 0.48)), ledMat);
        panel.position.set(lx, h - 0.03, lz);
        group.add(panel);
      }
    }
    const indoorLight1 = new THREE.PointLight('#fff3dc', 13, 17, 1.7);
    indoorLight1.position.set(-2.6, h - 0.55, 0.6);
    const indoorLight2 = new THREE.PointLight('#e6f4ff', 11, 16, 1.7);
    indoorLight2.position.set(2.8, h - 0.55, -2.0);
    group.add(indoorLight1, indoorLight2);

    // Exterior rooftop/side HVAC condenser units
    const acMat = this.res.track(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.48, metalness: 0.4 }));
    for (const az of [-2.6, -1.1]) {
      const ac = new THREE.Mesh(this.res.track(new RoundedBoxGeometry(0.46, 0.74, 1.02, 2, 0.03)), acMat);
      ac.position.set(hw + 0.25, 2.8, az);
      const fan = new THREE.Mesh(this.res.track(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 14)), frameMat);
      fan.rotation.z = Math.PI / 2;
      fan.position.set(hw + 0.47, 2.8, az);
      group.add(ac, fan);
    }

    // 7. Interior Detailed Fixtures
    const fixturesColliders: AABBCollider[] = [];

    // 7a. Detailed Checkout Counter with wood-slat apron & live POS screen
    const counterGroup = new THREE.Group();
    const counterTopMat = this.res.track(
      new THREE.MeshStandardMaterial({ color: '#e6eaef', roughness: 0.28, metalness: 0.1 }),
    );
    const counterBase = new THREE.Mesh(
      this.res.track(new RoundedBoxGeometry(2.86, 0.92, 0.96, 2, 0.03)),
      accentMat,
    );
    counterBase.position.y = 0.46;
    const frontWood = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(2.6, 0.76, 0.05)), woodMat);
    frontWood.position.set(0, 0.44, 0.49);
    const counterTop = new THREE.Mesh(
      this.res.track(new RoundedBoxGeometry(2.98, 0.08, 1.08, 2, 0.02)),
      counterTopMat,
    );
    counterTop.position.y = 0.96;
    const sideCounter = new THREE.Mesh(
      this.res.track(new RoundedBoxGeometry(0.92, 0.92, 1.75, 2, 0.03)),
      woodMat,
    );
    sideCounter.position.set(-1.02, 0.46, -1.2);
    // Live POS Monitor
    const monitorStand = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(0.14, 0.28, 0.14)), frameMat);
    monitorStand.position.set(0.38, 1.14, 0.05);
    const screenFace = this.res.track(
      new THREE.MeshStandardMaterial({
        map: textures.posScreenMap,
        emissive: '#ffffff',
        emissiveMap: textures.posScreenMap,
        emissiveIntensity: 0.42,
        roughness: 0.18,
      }),
    );
    const monitorScreen = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(0.52, 0.34, 0.045)),
      [frameMat, frameMat, frameMat, frameMat, screenFace, frameMat],
    );
    monitorScreen.position.set(0.38, 1.34, 0.05);
    monitorScreen.rotation.y = 0.28;
    const drawer = new THREE.Mesh(
      this.res.track(new RoundedBoxGeometry(0.55, 0.14, 0.45, 2, 0.015)),
      frameMat,
    );
    drawer.position.set(-0.34, 1.07, 0.08);
    counterGroup.add(counterBase, frontWood, counterTop, sideCounter, monitorStand, monitorScreen, drawer);
    counterGroup.position.set(-4.0, floorY, 2.4);
    group.add(counterGroup);

    fixturesColliders.push({
      id: `${bp.id}_cashier`,
      minX: bp.centerX - 5.45,
      maxX: bp.centerX - 2.55,
      minZ: bp.centerZ + 1.85,
      maxZ: bp.centerZ + 2.95,
      minY: 0,
      maxY: 1.5,
      active: true,
      blocksCamera: false,
      label: 'Meja Kasir',
    });

    // 7b. Gondola Display Shelves stocked with 12 distinct sculpted PBR products (InstancedMesh!)
    const shelf1Products: ProductSkuId[][] = [
      // Bottom deck (heavy household & milk)
      ['sabun_cuci', 'sabun_cuci', 'sabun_cuci', 'susu_uht', 'susu_uht', 'susu_uht', 'tisu_rumah', 'tisu_rumah'],
      // Middle deck (noodle cups, biscuits, bread)
      ['mie_instan', 'mie_instan', 'mie_instan', 'biskuit_cokelat', 'biskuit_cokelat', 'roti_tawar', 'roti_tawar', 'roti_tawar'],
      // Top eye-level deck (snacks & drinks)
      ['keripik_kentang', 'keripik_kentang', 'keripik_kentang', 'jus_jeruk', 'jus_jeruk', 'kaleng_soda', 'kaleng_soda', 'air_mineral'],
    ];
    const shelf2Products: ProductSkuId[][] = [
      // Bottom deck
      ['tisu_rumah', 'tisu_rumah', 'sabun_cuci', 'sabun_cuci', 'susu_uht', 'susu_uht', 'susu_uht', 'sabun_cuci'],
      // Middle deck
      ['roti_tawar', 'roti_tawar', 'biskuit_cokelat', 'biskuit_cokelat', 'mie_instan', 'mie_instan', 'mie_instan', 'biskuit_cokelat'],
      // Top deck
      ['teh_botol', 'teh_botol', 'kopi_kaleng', 'kopi_kaleng', 'kaleng_soda', 'kaleng_soda', 'keripik_kentang', 'keripik_kentang'],
    ];

    const productPlacements: ProductPlacement[] = [];

    const buildShelf = (localX: number, localZ: number, shelfId: string, layout: ProductSkuId[][]) => {
      const shelf = new THREE.Group();
      const spine = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(3.4, 1.82, 0.12)), wallIntMat);
      spine.position.y = 0.91;
      shelf.add(spine);

      const deckYs = [0.22, 0.72, 1.22, 1.7];
      for (const sy of deckYs) {
        const deck = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(3.44, 0.055, 0.9)), counterTopMat);
        deck.position.y = sy;
        shelf.add(deck);
        // Subtle price-rail trim
        const rail = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(3.44, 0.035, 0.02)), trimMat);
        rail.position.set(0, sy - 0.01, 0.455);
        shelf.add(rail);
        const railBack = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(3.44, 0.035, 0.02)), trimMat);
        railBack.position.set(0, sy - 0.01, -0.455);
        shelf.add(railBack);
      }

      // Queue distinct sculpted SKU placements sitting flush on each shelf deck
      for (let tier = 0; tier < 3; tier++) {
        const surfaceY = floorY + deckYs[tier] + 0.0275;
        const row = layout[tier];
        for (let i = 0; i < row.length; i++) {
          const sku = row[i];
          const px = localX - 1.33 + i * 0.38;
          // Front facing (+Z)
          productPlacements.push({
            sku,
            x: px,
            y: surfaceY,
            z: localZ + 0.25,
            rotY: 0,
          });
          // Back facing (-Z)
          productPlacements.push({
            sku,
            x: px,
            y: surfaceY,
            z: localZ - 0.25,
            rotY: Math.PI,
          });
        }
      }

      const header = new THREE.Mesh(this.res.track(new RoundedBoxGeometry(3.48, 0.1, 0.94, 2, 0.02)), accentMat);
      header.position.y = 1.84;
      shelf.add(header);
      shelf.position.set(localX, floorY, localZ);
      group.add(shelf);

      fixturesColliders.push({
        id: shelfId,
        minX: bp.centerX + localX - 1.74,
        maxX: bp.centerX + localX + 1.74,
        minZ: bp.centerZ + localZ - 0.46,
        maxZ: bp.centerZ + localZ + 0.46,
        minY: 0,
        maxY: 1.9,
        active: true,
        blocksCamera: false,
        label: 'Rak Produk',
      });
    };

    buildShelf(2.2, 1.1, `${bp.id}_shelf_1`, shelf1Products);
    buildShelf(2.2, -1.9, `${bp.id}_shelf_2`, shelf2Products);

    // 7c. Illuminated Open-Cavity Beverage Chiller showing chilled bottles, cans & milk behind glass
    const coolerLocalX = -2.4;
    const coolerLocalZ = -hd + t + 0.52;
    const cooler = new THREE.Group();
    // Rear cabinet casing (leaves front cavity open from z = -0.02 to +0.48!)
    const coolerRear = new THREE.Mesh(
      this.res.track(new RoundedBoxGeometry(3.85, 2.38, 0.46, 2, 0.03)),
      frameMat,
    );
    coolerRear.position.set(0, 1.19, -0.25);
    // Left & right side walls + bottom base plinth
    const coolerSideGeo = this.res.track(new THREE.BoxGeometry(0.16, 2.08, 0.52));
    const coolerLeft = new THREE.Mesh(coolerSideGeo, frameMat);
    coolerLeft.position.set(-1.845, 1.14, 0.22);
    const coolerRight = new THREE.Mesh(coolerSideGeo, frameMat);
    coolerRight.position.set(1.845, 1.14, 0.22);
    const coolerBase = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(3.85, 0.28, 0.96)), frameMat);
    coolerBase.position.set(0, 0.14, 0);
    // Glowing sky-blue chilled rear panel clearly visible behind bottles
    const coolerBack = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(3.52, 1.82, 0.04)),
      this.res.track(
        new THREE.MeshStandardMaterial({
          color: '#e0f2fe',
          emissive: '#38bdf8',
          emissiveIntensity: 0.72,
          roughness: 0.18,
        }),
      ),
    );
    coolerBack.position.set(0, 1.18, 0.0);
    cooler.add(coolerRear, coolerLeft, coolerRight, coolerBase, coolerBack);
    const coolerRows: Array<{ y: number; skus: ProductSkuId[] }> = [
      { y: 0.44, skus: ['susu_uht', 'susu_uht', 'susu_uht', 'air_mineral', 'air_mineral', 'air_mineral', 'jus_jeruk', 'jus_jeruk'] },
      { y: 0.94, skus: ['teh_botol', 'teh_botol', 'teh_botol', 'air_mineral', 'air_mineral', 'teh_botol', 'jus_jeruk', 'jus_jeruk'] },
      { y: 1.44, skus: ['kaleng_soda', 'kaleng_soda', 'kaleng_soda', 'kopi_kaleng', 'kopi_kaleng', 'kopi_kaleng', 'kaleng_soda', 'kopi_kaleng'] },
    ];
    for (const row of coolerRows) {
      const rack = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(3.52, 0.03, 0.46)), counterTopMat);
      rack.position.set(0, row.y - 0.015, 0.24);
      cooler.add(rack);
      for (let i = 0; i < row.skus.length; i++) {
        productPlacements.push({
          sku: row.skus[i],
          x: coolerLocalX - 1.32 + i * 0.375,
          y: floorY + row.y,
          z: coolerLocalZ + 0.26,
          rotY: 0,
        });
      }
    }
    const coolerGlass = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(3.54, 1.84, 0.03)), glassMat);
    coolerGlass.position.set(0, 1.18, 0.485);
    const coolerDivider = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(0.055, 1.86, 0.05)), frameMat);
    coolerDivider.position.set(0, 1.18, 0.49);
    const coolerHead = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(3.88, 0.32, 1.0)), accentMat);
    coolerHead.position.y = 2.24;
    cooler.add(coolerGlass, coolerDivider, coolerHead);
    cooler.position.set(coolerLocalX, floorY, coolerLocalZ);
    group.add(cooler);

    // Populate all 120+ distinct sculpted retail items in minimal InstancedMesh draw calls
    this.productDrawCalls = this.productAssets.populateInstanced(group, productPlacements);

    fixturesColliders.push({
      id: `${bp.id}_cooler`,
      minX: bp.centerX - 4.32,
      maxX: bp.centerX - 0.48,
      minZ: bp.centerZ - hd + t,
      maxZ: bp.centerZ - hd + t + 1.05,
      minY: 0,
      maxY: 2.4,
      active: true,
      blocksCamera: false,
      label: 'Chiller Minuman',
    });

    // 7d. Backroom Wooden Pallet & Corrugated Supply Crates
    const crateMat = this.res.track(new THREE.MeshStandardMaterial({ color: '#c49663', roughness: 0.88 }));
    const pallet = new THREE.Group();
    const basePallet = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(1.54, 0.12, 1.24)), woodMat);
    basePallet.position.y = 0.06;
    const c1 = new THREE.Mesh(this.res.track(new RoundedBoxGeometry(0.62, 0.48, 0.54, 2, 0.02)), crateMat);
    c1.position.set(-0.34, 0.36, 0.1);
    const c2 = new THREE.Mesh(this.res.track(new RoundedBoxGeometry(0.58, 0.44, 0.5, 2, 0.02)), crateMat);
    c2.position.set(0.35, 0.34, -0.1);
    const c3 = new THREE.Mesh(this.res.track(new RoundedBoxGeometry(0.52, 0.42, 0.48, 2, 0.02)), crateMat);
    c3.position.set(-0.1, 0.81, 0.02);
    pallet.add(basePallet, c1, c2, c3);
    pallet.position.set(4.8, floorY, -hd + t + 1.05);
    group.add(pallet);

    fixturesColliders.push({
      id: `${bp.id}_pallet`,
      minX: bp.centerX + 4.02,
      maxX: bp.centerX + 5.58,
      minZ: bp.centerZ - hd + t + 0.4,
      maxZ: bp.centerZ - hd + t + 1.7,
      minY: 0,
      maxY: 1.1,
      active: true,
      blocksCamera: false,
      label: 'Palet Stok',
    });

    const wallColliders = buildBuildingColliders(bp);
    const doorBlocker = wallColliders.find((c) => c.id === `${bp.id}_door_blocker`)!;
    const colliders = [...wallColliders, ...fixturesColliders];

    const interactables: InteractableDef[] = [
      {
        id: `${bp.id}_door_interact`,
        label: `Pintu ${bp.name}`,
        actionLabel: 'Buka / Tutup Pintu',
        kind: 'door',
        x: bp.centerX,
        y: 1.5,
        z: bp.centerZ + hd,
        radius: 2.5,
        anim: 'interact',
        buildingId: bp.id,
      },
      {
        id: `${bp.id}_sign_interact`,
        label: `Papan Usaha ${bp.name}`,
        actionLabel: 'Ubah Status Buka/Tutup',
        kind: 'signboard',
        x: bp.centerX + dw / 2 + 0.85,
        y: 1.35,
        z: bp.centerZ + hd + 1.55,
        radius: 2.2,
        anim: 'interact',
        buildingId: bp.id,
      },
      {
        id: `${bp.id}_cashier_interact`,
        label: 'Meja Kasir',
        actionLabel: 'Periksa Mesin Kasir',
        kind: 'cashier',
        x: bp.centerX - 4.0,
        y: 1.2,
        z: bp.centerZ + 2.4,
        radius: 2.4,
        anim: 'use',
        buildingId: bp.id,
        detail: 'Mesin POS & laci kasir siap digunakan.',
      },
      {
        id: `${bp.id}_shelf1_interact`,
        label: 'Rak Display A',
        actionLabel: 'Periksa Produk',
        kind: 'shelf',
        x: bp.centerX + 2.2,
        y: 1.2,
        z: bp.centerZ + 1.1,
        radius: 2.2,
        anim: 'pickup',
        buildingId: bp.id,
      },
      {
        id: `${bp.id}_cooler_interact`,
        label: 'Chiller Minuman',
        actionLabel: 'Cek Suhu Chiller',
        kind: 'cooler',
        x: bp.centerX - 2.4,
        y: 1.3,
        z: bp.centerZ - hd + t + 0.9,
        radius: 2.2,
        anim: 'interact',
        buildingId: bp.id,
        detail: 'Suhu pendingin normal: 4°C.',
      },
      {
        id: `${bp.id}_crate_interact`,
        label: 'Palet Pengiriman',
        actionLabel: 'Angkat / Taruh Kardus',
        kind: 'crate',
        x: bp.centerX + 4.8,
        y: 0.9,
        z: bp.centerZ - hd + t + 1.15,
        radius: 2.3,
        anim: 'pickup',
        buildingId: bp.id,
      },
    ];

    const managed: ManagedBuilding = {
      blueprint: bp,
      group,
      colliders,
      doorBlocker,
      doorLeft,
      doorRight,
      doorOpen: false,
      doorLockedClosed: false,
      doorSlide: 0,
      interactables,
      interiorLights: [indoorLight1, indoorLight2],
    };
    this.buildings.push(managed);
    return managed;
  }

  getBuildings(): ManagedBuilding[] {
    return this.buildings;
  }

  getAllColliders(): AABBCollider[] {
    const out: AABBCollider[] = [];
    for (const b of this.buildings) out.push(...b.colliders);
    return out;
  }

  getAllInteractables(): InteractableDef[] {
    const out: InteractableDef[] = [];
    for (const b of this.buildings) out.push(...b.interactables);
    return out;
  }

  findInsideBuilding(x: number, z: number): ManagedBuilding | null {
    for (const b of this.buildings) {
      if (isPointInsideBlueprint(x, z, b.blueprint)) return b;
    }
    return null;
  }

  toggleDoor(buildingId: string): boolean | null {
    const b = this.buildings.find((item) => item.blueprint.id === buildingId);
    if (!b) return null;
    if (b.doorOpen) {
      b.doorOpen = false;
      b.doorLockedClosed = true;
    } else {
      b.doorOpen = true;
      b.doorLockedClosed = false;
    }
    return b.doorOpen;
  }

  updateLighting(nightFactor: number): void {
    const glow = 0.04 + nightFactor * 1.25;
    for (const mat of this.res.lampLensMaterials) {
      mat.emissiveIntensity = glow;
    }
    for (const b of this.buildings) {
      b.interiorLights[0].intensity = 12 + nightFactor * 26;
      b.interiorLights[1].intensity = 10 + nightFactor * 22;
    }
  }

  update(
    dt: number,
    playerX: number,
    playerZ: number,
    onDoorStateChange?: (opening: boolean) => void,
  ): void {
    const slideSpeed = 1 - Math.exp(-8.5 * dt);

    for (const b of this.buildings) {
      const bp = b.blueprint;
      const doorWorldX = bp.centerX;
      const doorWorldZ = bp.centerZ + bp.depth / 2;
      const dist = Math.hypot(playerX - doorWorldX, playerZ - doorWorldZ);

      if (!b.doorLockedClosed && dist < 2.95 && !b.doorOpen) {
        b.doorOpen = true;
        onDoorStateChange?.(true);
      } else if (dist > 3.9 && b.doorOpen) {
        b.doorOpen = false;
        b.doorLockedClosed = false;
        onDoorStateChange?.(false);
      } else if (dist > 4.2 && b.doorLockedClosed) {
        b.doorLockedClosed = false;
      }

      const target = b.doorOpen ? 1 : 0;
      b.doorSlide = THREE.MathUtils.lerp(b.doorSlide, target, slideSpeed);

      const leafW = bp.doorWidth / 2;
      const offset = leafW * 0.88 * b.doorSlide;
      b.doorLeft.position.x = -leafW / 2 - offset;
      b.doorRight.position.x = leafW / 2 + offset;

      b.doorBlocker.active = b.doorSlide < 0.48;
    }
  }

  getProductDrawCalls(): number {
    return this.productDrawCalls;
  }

  dispose(): void {
    this.productAssets.dispose();
    this.res.disposables.forEach((d) => d.dispose());
    this.res.disposables.length = 0;
    this.res.lampLensMaterials.length = 0;
    this.buildings.length = 0;
  }
}
