import * as THREE from 'three';
import { buildBuildingColliders, isPointInsideBlueprint } from './collision';
import { createResourceTracker } from './geometry/worldAssets';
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
  doorSlide: number; // 0 = closed, 1 = fully open
  interactables: InteractableDef[];
}

export class BuildingManager {
  private buildings: ManagedBuilding[] = [];
  private res = createResourceTracker();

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

    // Materials with calibrated roughness contrast
    const wallExtMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: bp.primaryColor,
        map: textures.stuccoMap,
        bumpMap: textures.stuccoBump,
        bumpScale: 0.025,
        roughness: 0.84,
        metalness: 0,
      }),
    );
    const wallIntMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#f8f7f2',
        roughness: 0.88,
        metalness: 0,
      }),
    );
    const accentMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: bp.accentColor,
        roughness: 0.45,
        metalness: 0.12,
      }),
    );
    const trimMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: bp.trimColor,
        roughness: 0.38,
        metalness: 0.15,
      }),
    );
    const frameMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#334155',
        roughness: 0.32,
        metalness: 0.78,
      }),
    );
    const glassMat = this.res.track(
      new THREE.MeshPhysicalMaterial({
        color: '#cfe8f3',
        transparent: true,
        opacity: 0.3,
        roughness: 0.06,
        metalness: 0.08,
        depthWrite: false,
      }),
    );
    const floorMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: textures.tileFloorMap,
        bumpMap: textures.tileFloorBump,
        bumpScale: 0.015,
        roughness: 0.36,
        metalness: 0.04,
      }),
    );
    const roofMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#d8dbe0',
        roughness: 0.85,
        metalness: 0.05,
      }),
    );
    const ledMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#fffef5',
        emissive: '#fff4d6',
        emissiveIntensity: 0.95,
        roughness: 0.25,
      }),
    );

    // Offset root group to blueprint center
    group.position.set(bp.centerX, 0, bp.centerZ);

    // 1. Interior Floor Slab (top exactly at floorY)
    const floorSlab = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(bp.width, floorY, bp.depth)),
      floorMat,
    );
    floorSlab.position.set(0, floorY / 2, 0);
    floorSlab.receiveShadow = true;
    group.add(floorSlab);

    // Entry ramp / doormat connecting plaza cleanly into store
    const matMesh = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(dw + 0.3, 0.025, 1.1)),
      this.res.track(new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.95 })),
    );
    matMesh.position.set(0, floorY + 0.012, hd + 0.12);
    matMesh.receiveShadow = true;
    group.add(matMesh);

    const thresholdRamp = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(dw + 0.6, 0.06, 0.6)),
      frameMat,
    );
    thresholdRamp.position.set(0, 0.08, hd + 0.22);
    thresholdRamp.rotation.x = 0.12;
    group.add(thresholdRamp);

    // 2. Back Wall (North)
    const backWall = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(bp.width, h, t)),
      wallExtMat,
    );
    backWall.position.set(0, h / 2, -hd + t / 2);
    backWall.castShadow = castShadow;
    backWall.receiveShadow = true;
    group.add(backWall);

    // Interior accent baseboard stripe on back wall
    const backStripe = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(bp.width - t * 2, 0.16, 0.04)),
      accentMat,
    );
    backStripe.position.set(0, floorY + 0.08, -hd + t + 0.02);
    group.add(backStripe);

    // 3. Left & Right Walls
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

    // Exterior brand stripe wrapping sides
    const sideBandGeo = this.res.track(new THREE.BoxGeometry(0.06, 0.36, bp.depth + 0.06));
    const leftBand = new THREE.Mesh(sideBandGeo, accentMat);
    leftBand.position.set(-hw - 0.01, h - 0.65, 0);
    const rightBand = new THREE.Mesh(sideBandGeo, accentMat);
    rightBand.position.set(hw + 0.01, h - 0.65, 0);
    group.add(leftBand, rightBand);

    // 4. Front Wall (South) with wide glazed storefront windows + center doorway opening
    const wingW = (bp.width - dw) / 2;
    const lowerBaseH = 0.78;
    const windowH = 2.25;
    const transomH = h - lowerBaseH - windowH;

    for (const side of [-1, 1] as const) {
      const cx = side * (dw / 2 + wingW / 2);

      // Lower masonry knee wall
      const kneeWall = new THREE.Mesh(
        this.res.track(new THREE.BoxGeometry(wingW, lowerBaseH, t)),
        wallExtMat,
      );
      kneeWall.position.set(cx, lowerBaseH / 2, hd - t / 2);
      kneeWall.castShadow = castShadow;
      kneeWall.receiveShadow = true;
      group.add(kneeWall);

      // Base accent plinth on exterior
      const plinth = new THREE.Mesh(
        this.res.track(new THREE.BoxGeometry(wingW + 0.04, 0.24, 0.05)),
        accentMat,
      );
      plinth.position.set(cx, 0.16, hd + 0.01);
      group.add(plinth);

      // Upper header wall above window
      const upper = new THREE.Mesh(
        this.res.track(new THREE.BoxGeometry(wingW, transomH, t)),
        wallExtMat,
      );
      upper.position.set(cx, lowerBaseH + windowH + transomH / 2, hd - t / 2);
      upper.castShadow = castShadow;
      group.add(upper);

      // Outer corner column + inner doorway jamb column
      const colOuter = new THREE.Mesh(
        this.res.track(new THREE.BoxGeometry(0.45, h, t + 0.08)),
        wallExtMat,
      );
      colOuter.position.set(side * (hw - 0.225), h / 2, hd - t / 2);
      group.add(colOuter);

      const colInner = new THREE.Mesh(
        this.res.track(new THREE.BoxGeometry(0.18, dh, t + 0.06)),
        frameMat,
      );
      colInner.position.set(side * (dw / 2 + 0.09), dh / 2, hd - t / 2);
      group.add(colInner);

      // Wide clear storefront glass pane
      const glassPane = new THREE.Mesh(
        this.res.track(new THREE.BoxGeometry(wingW - 0.62, windowH, 0.04)),
        glassMat,
      );
      glassPane.position.set(cx - side * 0.12, lowerBaseH + windowH / 2, hd - t / 2);
      glassPane.renderOrder = 2;
      group.add(glassPane);

      // Aluminum mullions
      const sill = new THREE.Mesh(
        this.res.track(new THREE.BoxGeometry(wingW - 0.56, 0.07, t + 0.04)),
        frameMat,
      );
      sill.position.set(cx - side * 0.12, lowerBaseH + 0.02, hd - t / 2);
      const midBar = new THREE.Mesh(
        this.res.track(new THREE.BoxGeometry(0.06, windowH, 0.08)),
        frameMat,
      );
      midBar.position.set(cx - side * 0.12, lowerBaseH + windowH / 2, hd - t / 2);
      group.add(sill, midBar);
    }

    // Header wall directly above doorway
    const doorHeaderH = h - dh;
    const doorHeader = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(dw + 0.2, doorHeaderH, t)),
      wallExtMat,
    );
    doorHeader.position.set(0, dh + doorHeaderH / 2, hd - t / 2);
    group.add(doorHeader);

    const doorTopFrame = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(dw + 0.28, 0.14, t + 0.1)),
      frameMat,
    );
    doorTopFrame.position.set(0, dh + 0.05, hd - t / 2);
    group.add(doorTopFrame);

    // 5. Automatic / Interactive Sliding Glass Doors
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

      const frameTop = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(leafW, 0.1, 0.08)), frameMat);
      frameTop.position.y = dh - 0.05;
      const frameBot = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(leafW, 0.14, 0.08)), frameMat);
      frameBot.position.y = 0.07;
      const stileL = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(0.08, dh, 0.08)), frameMat);
      stileL.position.set(-leafW / 2 + 0.04, dh / 2, 0);
      const stileR = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(0.08, dh, 0.08)), frameMat);
      stileR.position.set(leafW / 2 - 0.04, dh / 2, 0);
      const pushBar = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(leafW - 0.22, 0.055, 0.095)), accentMat);
      pushBar.position.y = 1.08;
      leaf.add(frameTop, frameBot, stileL, stileR, pushBar);

      leaf.position.set(side * (leafW / 2), floorY * 0.25, hd - t / 2);
      return leaf;
    };

    const doorLeft = makeDoorLeaf(-1);
    const doorRight = makeDoorLeaf(1);
    group.add(doorLeft, doorRight);

    // 6. Roof Slab, Parapet Fascia, Awning Canopy & Crisp Brand Signboard
    const ceiling = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(bp.width + 0.35, 0.38, bp.depth + 0.35)),
      roofMat,
    );
    ceiling.position.set(0, h + 0.19, 0);
    ceiling.castShadow = castShadow;
    ceiling.receiveShadow = true;
    group.add(ceiling);

    // Parapet cap wrapping roof
    const fascia = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(bp.width + 0.52, 0.65, bp.depth + 0.52)),
      accentMat,
    );
    fascia.position.set(0, h + 0.62, 0);
    fascia.castShadow = castShadow;
    group.add(fascia);

    // Bright yellow/amber accent stripe along top fascia
    const trimStripe = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(bp.width + 0.58, 0.12, bp.depth + 0.58)),
      trimMat,
    );
    trimStripe.position.set(0, h + 0.35, 0);
    group.add(trimStripe);

    // Front Awning / Canopy overhanging entrance
    const canopy = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(bp.width + 0.4, 0.24, 2.25)),
      frameMat,
    );
    canopy.position.set(0, 3.22, hd + 1.02);
    canopy.castShadow = castShadow;
    canopy.receiveShadow = true;
    group.add(canopy);

    const canopyTrim = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(bp.width + 0.44, 0.12, 0.14)),
      trimMat,
    );
    canopyTrim.position.set(0, 3.16, hd + 2.1);
    group.add(canopyTrim);

    // Canopy LED downlight bars
    for (const lx of [-3.6, 0, 3.6]) {
      const strip = new THREE.Mesh(
        this.res.track(new THREE.BoxGeometry(2.1, 0.04, 0.22)),
        ledMat,
      );
      strip.position.set(lx, 3.09, hd + 0.95);
      group.add(strip);
    }

    // Crisp Brand Signboard mounted on front parapet
    const signTex = textures.makeSignTexture(
      bp.name,
      bp.tagline,
      '#0f4c46',
      bp.trimColor,
    );
    const signMesh = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(7.6, 1.55, 0.22)),
      [
        accentMat,
        accentMat,
        accentMat,
        accentMat,
        this.res.track(
          new THREE.MeshStandardMaterial({
            map: signTex,
            emissive: '#ffffff',
            emissiveMap: signTex,
            emissiveIntensity: 0.22,
            roughness: 0.3,
          }),
        ),
        accentMat,
      ],
    );
    signMesh.position.set(0, h + 0.65, hd + 0.38);
    group.add(signMesh);

    // Side info board / business status stand outside right of doorway (clear of planter)
    const standPost = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(0.12, 1.45, 0.12)),
      frameMat,
    );
    standPost.position.set(dw / 2 + 0.85, 0.725, hd + 1.5);
    const standSignTex = textures.makeSignTexture('STATUS TOKO', 'Tekan E · Kelola Usaha', '#1e293b', '#0f766e');
    const standBoard = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(1.15, 0.62, 0.08)),
      this.res.track(new THREE.MeshStandardMaterial({ map: standSignTex, roughness: 0.38 })),
    );
    standBoard.position.set(dw / 2 + 0.85, 1.32, hd + 1.53);
    group.add(standPost, standBoard);

    // 7. Interior Ceiling LED Panels & Subtle Warm PointLights (2 max for perf)
    for (const lz of [-2.4, 1.9]) {
      for (const lx of [-3.6, 0, 3.6]) {
        const panel = new THREE.Mesh(
          this.res.track(new THREE.BoxGeometry(2.0, 0.06, 0.48)),
          ledMat,
        );
        panel.position.set(lx, h - 0.03, lz);
        group.add(panel);
      }
    }
    const indoorLight1 = new THREE.PointLight('#fff4df', 12, 16, 1.8);
    indoorLight1.position.set(-2.6, h - 0.5, 0.5);
    const indoorLight2 = new THREE.PointLight('#eef7ff', 10, 15, 1.8);
    indoorLight2.position.set(2.8, h - 0.5, -2.0);
    group.add(indoorLight1, indoorLight2);

    // Exterior AC units on right wall for realistic detail
    const acMat = this.res.track(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.52, metalness: 0.35 }));
    for (const az of [-2.6, -1.2]) {
      const ac = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(0.45, 0.72, 1.0)), acMat);
      ac.position.set(hw + 0.24, 2.8, az);
      group.add(ac);
      const fan = new THREE.Mesh(
        this.res.track(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 12)),
        frameMat,
      );
      fan.rotation.z = Math.PI / 2;
      fan.position.set(hw + 0.46, 2.8, az);
      group.add(fan);
    }

    // 8. Interior Preview Fixtures (Modular Stage-1 preview for Stage 2 expansion)
    const fixturesColliders: AABBCollider[] = [];

    // 8a. Meja Kasir (Cashier Counter) on Front-Left
    const counterGroup = new THREE.Group();
    const woodMat = this.res.track(new THREE.MeshStandardMaterial({ color: '#7c5c3e', roughness: 0.76 }));
    const counterTopMat = this.res.track(new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.35, metalness: 0.08 }));
    const counterBase = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(2.8, 0.92, 0.95)), accentMat);
    counterBase.position.y = 0.46;
    const counterTop = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(2.92, 0.08, 1.06)), counterTopMat);
    counterTop.position.y = 0.96;
    const sideCounter = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(0.9, 0.92, 1.75)), woodMat);
    sideCounter.position.set(-1.0, 0.46, -1.2);
    // POS Monitor
    const screenMat = this.res.track(
      new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#0d9488', emissiveIntensity: 0.45, roughness: 0.2 }),
    );
    const monitorStand = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(0.14, 0.28, 0.14)), frameMat);
    monitorStand.position.set(0.35, 1.14, 0.05);
    const monitorScreen = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(0.46, 0.32, 0.05)), screenMat);
    monitorScreen.position.set(0.35, 1.32, 0.05);
    monitorScreen.rotation.y = 0.3;
    const drawer = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(0.55, 0.14, 0.45)), frameMat);
    drawer.position.set(-0.32, 1.07, 0.08);
    counterGroup.add(counterBase, counterTop, sideCounter, monitorStand, monitorScreen, drawer);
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

    // 8b. Two Stocked Gondola Display Shelves
    const productPalette = ['#dc2626', '#ea580c', '#059669', '#2563eb', '#ca8a04', '#be185d'];
    const prodMats = productPalette.map((hex) =>
      this.res.track(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.48, metalness: 0.05 })),
    );
    const buildShelf = (localX: number, localZ: number, shelfId: string) => {
      const shelf = new THREE.Group();
      const spine = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(3.4, 1.8, 0.12)), wallIntMat);
      spine.position.y = 0.9;
      shelf.add(spine);

      for (const sy of [0.22, 0.72, 1.22, 1.7]) {
        const deck = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(3.42, 0.06, 0.88)), counterTopMat);
        deck.position.y = sy;
        shelf.add(deck);
      }

      // Stock colorful boxes/bottles on shelves
      const itemGeo = this.res.track(new THREE.BoxGeometry(0.28, 0.3, 0.24));
      for (const sy of [0.4, 0.9, 1.4]) {
        for (let ix = -1.3; ix <= 1.31; ix += 0.42) {
          for (const sideZ of [-0.24, 0.24]) {
            const m = prodMats[Math.abs(Math.round((ix + sy + sideZ) * 7)) % prodMats.length];
            const item = new THREE.Mesh(itemGeo, m);
            item.position.set(ix, sy, sideZ);
            shelf.add(item);
          }
        }
      }

      const trimRail = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(3.46, 0.09, 0.92)), accentMat);
      trimRail.position.y = 1.82;
      shelf.add(trimRail);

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

    buildShelf(2.2, 1.1, `${bp.id}_shelf_1`);
    buildShelf(2.2, -1.9, `${bp.id}_shelf_2`);

    // 8c. Drink Chiller Cooler along Back Wall
    const cooler = new THREE.Group();
    const coolerBody = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(3.8, 2.35, 0.95)), frameMat);
    coolerBody.position.y = 1.175;
    const coolerGlow = new THREE.Mesh(
      this.res.track(new THREE.BoxGeometry(3.45, 1.75, 0.08)),
      this.res.track(
        new THREE.MeshStandardMaterial({
          color: '#e0f2fe',
          emissive: '#7dd3fc',
          emissiveIntensity: 0.45,
          roughness: 0.15,
        }),
      ),
    );
    coolerGlow.position.set(0, 1.15, 0.45);
    const coolerHead = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(3.8, 0.34, 0.98)), accentMat);
    coolerHead.position.y = 2.25;
    cooler.add(coolerBody, coolerGlow, coolerHead);
    cooler.position.set(-2.4, floorY, -hd + t + 0.52);
    group.add(cooler);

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

    // 8d. Delivery Supply Crates / Pallet near back-right corner
    const crateMat = this.res.track(new THREE.MeshStandardMaterial({ color: '#c89b6a', roughness: 0.86 }));
    const pallet = new THREE.Group();
    const basePallet = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(1.5, 0.12, 1.2)), woodMat);
    basePallet.position.y = 0.06;
    const c1 = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(0.62, 0.48, 0.54)), crateMat);
    c1.position.set(-0.34, 0.36, 0.1);
    const c2 = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(0.58, 0.44, 0.5)), crateMat);
    c2.position.set(0.35, 0.34, -0.1);
    const c3 = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(0.52, 0.42, 0.48)), crateMat);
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

    // Colliders
    const wallColliders = buildBuildingColliders(bp);
    const doorBlocker = wallColliders.find((c) => c.id === `${bp.id}_door_blocker`)!;
    const colliders = [...wallColliders, ...fixturesColliders];

    // Interactables (in world coordinates)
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
        detail: 'Siap digunakan untuk transaksi pelanggan di Tahap 2 & 3.',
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
    };
    this.buildings.push(managed);
    return managed;
  }

  getBuildings(): ManagedBuilding[] {
    return this.buildings;
  }

  getAllColliders(): AABBCollider[] {
    const out: AABBCollider[] = [];
    for (const b of this.buildings) {
      out.push(...b.colliders);
    }
    return out;
  }

  getAllInteractables(): InteractableDef[] {
    const out: InteractableDef[] = [];
    for (const b of this.buildings) {
      out.push(...b.interactables);
    }
    return out;
  }

  findInsideBuilding(x: number, z: number): ManagedBuilding | null {
    for (const b of this.buildings) {
      if (isPointInsideBlueprint(x, z, b.blueprint)) {
        return b;
      }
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

      // Automatic sliding sensor opens door smoothly when player approaches
      if (!b.doorLockedClosed && dist < 2.95 && !b.doorOpen) {
        b.doorOpen = true;
        onDoorStateChange?.(true);
      } else if (dist > 3.9 && b.doorOpen) {
        b.doorOpen = false;
        b.doorLockedClosed = false;
        onDoorStateChange?.(false);
      } else if (dist > 4.2 && b.doorLockedClosed) {
        // Reset manual close lock after stepping away
        b.doorLockedClosed = false;
      }

      const target = b.doorOpen ? 1 : 0;
      b.doorSlide = THREE.MathUtils.lerp(b.doorSlide, target, slideSpeed);

      const leafW = bp.doorWidth / 2;
      const offset = leafW * 0.88 * b.doorSlide;
      b.doorLeft.position.x = -leafW / 2 - offset;
      b.doorRight.position.x = leafW / 2 + offset;

      // Disable doorway collision once doors are mostly open so walking feels seamless
      b.doorBlocker.active = b.doorSlide < 0.48;
    }
  }

  dispose(): void {
    this.res.disposables.forEach((d) => d.dispose());
    this.res.disposables.length = 0;
    this.buildings.length = 0;
  }
}
