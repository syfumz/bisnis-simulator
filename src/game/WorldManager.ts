import * as THREE from 'three';
import { createArticulatedCharacter, type ArticulatedCharacter } from './geometry/characterMesh';
import {
  buildApartmentGroup,
  buildCarGroup,
  buildFountainGroup,
  buildHouseGroup,
  buildNeighborCafeGroup,
  buildOfficeTowerGroup,
  buildParkBenchGroup,
  buildPlanterGroup,
  buildStreetLampGroup,
  buildTreeGroup,
  createResourceTracker,
  type BuiltVehicle,
} from './geometry/worldAssets';
import type { ProceduralTextureSet } from './textures';
import type { AABBCollider, GraphicsQuality, InteractableDef, WorldBounds } from './types';

interface MovingVehicle {
  built: BuiltVehicle;
  z: number;
  dir: 1 | -1;
  speed: number;
}

interface AmbientNPC {
  character: ArticulatedCharacter;
  x: number;
  z: number;
  dir: 1 | -1;
  speed: number;
  minX: number;
  maxX: number;
}

export class WorldManager {
  readonly group = new THREE.Group();
  readonly bounds: WorldBounds = { minX: -40, maxX: 40, minZ: -26, maxZ: 24 };
  private res = createResourceTracker();
  private colliders: AABBCollider[] = [];
  private interactables: InteractableDef[] = [];
  private movingVehicles: MovingVehicle[] = [];
  private npcs: AmbientNPC[] = [];
  private grassTuftsMesh: THREE.InstancedMesh | null = null;
  private hillMeshes: THREE.Mesh[] = [];
  private maxActiveNpcs = 4;
  private fountainWater: THREE.Mesh | null = null;
  private animTime = 0;

  buildCity(textures: ProceduralTextureSet, castShadow: boolean): void {
    // 1. Expansive Natural Lawn Terrain with PBR albedo/normal/roughness maps
    const groundMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: textures.grass.map,
        normalMap: textures.grass.normalMap,
        roughnessMap: textures.grass.roughnessMap,
        roughness: 0.96,
        metalness: 0,
      }),
    );
    const ground = new THREE.Mesh(this.res.track(new THREE.PlaneGeometry(300, 300)), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    ground.receiveShadow = true;
    this.group.add(ground);

    // 2. Road Network with realistic weathered asphalt PBR set
    const roadMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: textures.asphalt.map,
        normalMap: textures.asphalt.normalMap,
        roughnessMap: textures.asphalt.roughnessMap,
        roughness: 1.0,
        metalness: 0.04,
      }),
    );
    const mainRoad = new THREE.Mesh(this.res.track(new THREE.PlaneGeometry(200, 10)), roadMat);
    mainRoad.rotation.x = -Math.PI / 2;
    mainRoad.position.set(0, 0.02, 10);
    mainRoad.receiveShadow = true;
    this.group.add(mainRoad);

    const crossRoadGeo = this.res.track(new THREE.PlaneGeometry(8, 140));
    const westRoad = new THREE.Mesh(crossRoadGeo, roadMat);
    westRoad.rotation.x = -Math.PI / 2;
    westRoad.position.set(-26, 0.022, 0);
    westRoad.receiveShadow = true;
    const eastRoad = new THREE.Mesh(crossRoadGeo, roadMat);
    eastRoad.rotation.x = -Math.PI / 2;
    eastRoad.position.set(28, 0.022, 0);
    eastRoad.receiveShadow = true;
    this.group.add(westRoad, eastRoad);

    // Instanced Lane Markings
    const markingMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#e9eef4',
        roughness: 0.72,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    const dashGeo = this.res.track(new THREE.PlaneGeometry(2.6, 0.2));
    const dashPositions: number[] = [];
    for (let x = -84; x <= 84; x += 6) {
      if (Math.abs(x + 26) < 6 || Math.abs(x - 28) < 6) continue;
      dashPositions.push(x);
    }
    const dashInst = new THREE.InstancedMesh(dashGeo, markingMat, dashPositions.length);
    const dummy = new THREE.Object3D();
    dashPositions.forEach((dx, i) => {
      dummy.position.set(dx, 0.032, 10);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      dashInst.setMatrixAt(i, dummy.matrix);
    });
    dashInst.computeBoundingSphere();
    this.group.add(dashInst);

    // Instanced Zebra Crosswalks (reduces 16 draw calls -> 1!)
    const stripeGeo = this.res.track(new THREE.PlaneGeometry(2.2, 0.5));
    const stripeCoords: Array<[number, number]> = [];
    for (const cx of [-9.5, 11.5]) {
      for (let z = 6.0; z <= 14.0; z += 1.1) {
        stripeCoords.push([cx, z]);
      }
    }
    const stripes = new THREE.InstancedMesh(stripeGeo, markingMat, stripeCoords.length);
    stripeCoords.forEach(([sx, sz], i) => {
      dummy.position.set(sx, 0.034, sz);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      stripes.setMatrixAt(i, dummy.matrix);
    });
    stripes.computeBoundingSphere();
    stripes.frustumCulled = true;
    this.group.add(stripes);

    // 3. Architectural Sidewalks & Plaza (interlocking granite paver PBR)
    const sidewalkMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: textures.sidewalk.map,
        normalMap: textures.sidewalk.normalMap,
        roughnessMap: textures.sidewalk.roughnessMap,
        roughness: 1.0,
      }),
    );
    const curbMat = this.res.track(new THREE.MeshStandardMaterial({ color: '#8e959f', roughness: 0.86 }));

    const swNorth = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(46, 0.1, 3.5)), sidewalkMat);
    swNorth.position.set(1, 0.05, 3.25);
    swNorth.receiveShadow = true;
    this.group.add(swNorth);

    const swSouth = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(46, 0.1, 3.5)), sidewalkMat);
    swSouth.position.set(1, 0.05, 16.75);
    swSouth.receiveShadow = true;
    this.group.add(swSouth);

    const plaza = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(29.2, 0.08, 17.5)), sidewalkMat);
    plaza.position.set(-6.4, 0.04, -7.25);
    plaza.receiveShadow = true;
    this.group.add(plaza);

    // Instanced metallic sidewalk bollards along street edge for crisp urban scale
    const bollardGeo = this.res.track(new THREE.CylinderGeometry(0.065, 0.075, 0.72, 10));
    const bollardMat = this.res.track(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.35, metalness: 0.82 }));
    const bollardXs = [-18, -13, -6, 4.5, 7.2, 14.5, 20.5];
    const bollards = new THREE.InstancedMesh(bollardGeo, bollardMat, bollardXs.length);
    bollardXs.forEach((bx, i) => {
      dummy.position.set(bx, 0.46, 4.68);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      bollards.setMatrixAt(i, dummy.matrix);
    });
    bollards.computeBoundingSphere();
    this.group.add(bollards);

    // 4. Parking Lot East of NusaMart + Sleek Sculpted Vehicles
    const lotMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#464e58',
        normalMap: textures.asphalt.normalMap,
        roughnessMap: textures.asphalt.roughnessMap,
        roughness: 0.94,
      }),
    );
    const lot = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(15.3, 0.06, 13.5)), lotMat);
    lot.position.set(15.85, 0.03, -5.25);
    lot.receiveShadow = true;
    this.group.add(lot);

    const bayLineGeo = this.res.track(new THREE.PlaneGeometry(0.16, 4.8));
    for (let px = 9.4; px <= 21.8; px += 3.1) {
      const line = new THREE.Mesh(bayLineGeo, markingMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(px, 0.068, -6.4);
      this.group.add(line);
    }

    const stopGeo = this.res.track(new THREE.BoxGeometry(1.8, 0.14, 0.22));
    for (const sx of [10.95, 14.05, 17.15, 20.25]) {
      const stop = new THREE.Mesh(stopGeo, curbMat);
      stop.position.set(sx, 0.13, -8.3);
      this.group.add(stop);
    }

    const parked1 = buildCarGroup('#b91c1c', 'suv', textures, this.res, castShadow);
    parked1.group.position.set(10.95, 0.06, -6.1);
    this.group.add(parked1.group);
    this.colliders.push({
      id: 'parked_car_1',
      minX: 9.85,
      maxX: 12.05,
      minZ: -8.35,
      maxZ: -3.85,
      minY: 0,
      maxY: 1.85,
      active: true,
      blocksCamera: false,
      label: 'Mobil SUV Parkir',
    });

    const parked2 = buildCarGroup('#1e40af', 'sedan', textures, this.res, castShadow);
    parked2.group.position.set(17.15, 0.06, -6.1);
    parked2.group.rotation.y = Math.PI;
    this.group.add(parked2.group);
    this.colliders.push({
      id: 'parked_car_2',
      minX: 16.05,
      maxX: 18.25,
      minZ: -8.25,
      maxZ: -3.95,
      minY: 0,
      maxY: 1.6,
      active: true,
      blocksCamera: false,
      label: 'Mobil Sedan Parkir',
    });

    // 5. Neighboring Modular Commercial Shop ("Kopi Sudut")
    const cafe = buildNeighborCafeGroup(textures, this.res, castShadow);
    cafe.position.set(-14.6, 0.08, -6.8);
    this.group.add(cafe);
    this.colliders.push({
      id: 'neighbor_cafe',
      minX: -19.5,
      maxX: -9.7,
      minZ: -11.5,
      maxZ: -2.1,
      minY: 0,
      maxY: 7.6,
      active: true,
      blocksCamera: true,
      label: 'Ruko Kopi Sudut',
    });
    this.interactables.push({
      id: 'cafe_info',
      label: 'Ruko Kopi Sudut',
      actionLabel: 'Lihat Info Lokasi',
      kind: 'info',
      x: -14.6,
      y: 1.4,
      z: -1.6,
      radius: 2.6,
      anim: 'interact',
      detail: 'Lahan ekspansi bisnis masa depan (Tahap 4 — Cabang Bisnis).',
    });

    // 6. Distinct Urban Districts — City Park with Fountain (East of Parking / South-East)
    const parkPlaza = new THREE.Mesh(
      this.res.track(new THREE.CircleGeometry(4.6, 28)),
      sidewalkMat,
    );
    parkPlaza.rotation.x = -Math.PI / 2;
    parkPlaza.position.set(16.5, 0.04, 21.8);
    parkPlaza.receiveShadow = true;
    this.group.add(parkPlaza);

    const fountain = buildFountainGroup(textures, this.res, castShadow);
    fountain.group.position.set(16.5, 0.04, 21.8);
    this.group.add(fountain.group);
    this.fountainWater = fountain.waterMesh;
    this.interactables.push({
      id: 'fountain_info',
      label: 'Air Mancur Taman Kota',
      actionLabel: 'Nikmati Suasana Taman',
      kind: 'info',
      x: 16.5,
      y: 1.1,
      z: 18.8,
      radius: 2.8,
      anim: 'interact',
      detail: 'Taman Kota Jl. Niaga · Area rekreasi warga sekitar NusaMart.',
    });

    // 7. South Block: Diverse Modern Architecture (L-House, Balcony Apartment, Office Tower)
    const house1 = buildHouseGroup('#ece6da', '#475569', textures, this.res, castShadow);
    house1.position.set(-14.2, 0, 27.0);
    this.group.add(house1);
    this.colliders.push({
      id: 'house_south_1',
      minX: -19.6,
      maxX: -8.8,
      minZ: 22.4,
      maxZ: 31.6,
      minY: 0,
      maxY: 7.0,
      active: true,
      blocksCamera: true,
    });

    const aptSouth = buildApartmentGroup(14, 15.5, 10, '#dfd8cc', textures, this.res, castShadow);
    aptSouth.position.set(1.5, 0, 29.0);
    this.group.add(aptSouth);
    this.colliders.push({
      id: 'apt_south_1',
      minX: -5.8,
      maxX: 8.8,
      minZ: 23.0,
      maxZ: 35.0,
      minY: 0,
      maxY: 16.2,
      active: true,
      blocksCamera: true,
    });

    // 8. Varied City Skyline Backdrop (mix of Glass Office Towers & Balcony Apartments!)
    const office1 = buildOfficeTowerGroup(16, 26, 11, '#2f3d4e', '#7cc4f0', '#2a587a', textures, this.res, false);
    office1.position.set(-2, 0, -36);
    this.group.add(office1);

    const aptNorthLeft = buildApartmentGroup(13.5, 19, 10, '#dfd6c8', textures, this.res, false);
    aptNorthLeft.position.set(-19, 0, -33);
    this.group.add(aptNorthLeft);

    const officeNorthRight = buildOfficeTowerGroup(14, 18.5, 10, '#445466', '#9dd3f5', '#346387', textures, this.res, false);
    officeNorthRight.position.set(16, 0, -34);
    this.group.add(officeNorthRight);

    const flankSpecs: Array<['office' | 'apt', number, number, number, number, number, string]> = [
      ['office', -44, -17, 13, 22, 12, '#3b4a5e'],
      ['apt', -45, 27, 13, 15, 11, '#e4ddd2'],
      ['office', 46, -15, 13, 24, 12, '#2d3b4d'],
      ['apt', 45, 24, 12.5, 16, 11, '#dbd5c9'],
      ['apt', -43, 5, 11.5, 12.5, 10, '#e6dfd3'],
      ['office', 44, 5, 11.5, 15, 10, '#3e4d60'],
    ];
    for (const [kind, bx, bz, bw, bh, bd, col] of flankSpecs) {
      const m =
        kind === 'office'
          ? buildOfficeTowerGroup(bw, bh, bd, col, '#8ec8f0', '#2d5c82', textures, this.res, false)
          : buildApartmentGroup(bw, bh, bd, col, textures, this.res, false);
      m.position.set(bx, 0, bz);
      this.group.add(m);
    }

    // 9. Street Furniture: Benches, Botanical Planters, Curved Gooseneck Lamps
    const benchPositions: Array<[number, number, number]> = [
      [-5.6, 2.25, 0],
      [6.4, 2.25, 0],
      [12.2, 17.6, Math.PI / 2],
    ];
    benchPositions.forEach(([bx, bz, rot], i) => {
      const bench = buildParkBenchGroup(textures, this.res, castShadow);
      bench.position.set(bx, 0.1, bz);
      bench.rotation.y = rot;
      this.group.add(bench);
      this.colliders.push({
        id: `bench_${i}`,
        minX: bx - 0.95,
        maxX: bx + 0.95,
        minZ: bz - 0.36,
        maxZ: bz + 0.36,
        minY: 0,
        maxY: 0.95,
        active: true,
        blocksCamera: false,
      });
      this.interactables.push({
        id: `bench_interact_${i}`,
        label: 'Bangku Trotoar',
        actionLabel: 'Istirahat Sejenak',
        kind: 'bench',
        x: bx,
        y: 0.65,
        z: bz,
        radius: 1.9,
        anim: 'interact',
        detail: 'Istirahat sejenak menikmati suasana kota.',
      });
    });

    const planterPositions: Array<[number, number]> = [
      [-4.2, -0.35],
      [4.2, -0.35],
      [-9.8, -0.35],
      [7.4, -0.35],
    ];
    planterPositions.forEach(([px, pz], i) => {
      const planter = buildPlanterGroup(textures, this.res);
      planter.position.set(px, 0.08, pz);
      this.group.add(planter);
      this.colliders.push({
        id: `planter_${i}`,
        minX: px - 0.54,
        maxX: px + 0.54,
        minZ: pz - 0.54,
        maxZ: pz + 0.54,
        minY: 0,
        maxY: 1.15,
        active: true,
        blocksCamera: false,
      });
    });

    const lampPositions: Array<[number, number, number]> = [
      [-15.5, 4.4, 0],
      [-8.0, 4.4, 0],
      [8.2, 4.4, 0],
      [18.5, 4.4, 0],
      [-10, 15.6, Math.PI],
      [4, 15.6, Math.PI],
      [16, 15.6, Math.PI],
    ];
    for (const [lx, lz, rot] of lampPositions) {
      const lamp = buildStreetLampGroup(this.res, castShadow);
      lamp.position.set(lx, 0.1, lz);
      lamp.rotation.y = rot;
      this.group.add(lamp);
    }

    // 10. Natural Organic Shade Trees & Ornamental Trees (zero cone/sphere blobs!)
    const greens = ['#7db566', '#6ca456', '#8abf70', '#5e964b'];
    const streetTreeSpots: Array<[number, number, number, 'large' | 'ornamental']> = [
      [-20.8, 2.8, 0.95, 'ornamental'],
      [22.4, 2.8, 1.05, 'large'],
      [-19.5, 17.9, 1.08, 'large'],
      [-6.5, 17.9, 0.92, 'ornamental'],
      [10.2, 17.9, 0.98, 'large'],
      [22.0, 17.9, 1.0, 'ornamental'],
      [21.4, -10.8, 1.15, 'large'],
      [-20.5, -13.8, 1.2, 'large'],
      [8.5, -14.8, 1.1, 'large'],
      [-8.2, -16.8, 1.15, 'large'],
      [20.8, 25.0, 1.0, 'ornamental'],
      [12.2, 25.2, 1.05, 'large'],
    ];
    streetTreeSpots.forEach(([tx, tz, sc, variant], idx) => {
      const tree = buildTreeGroup(sc, greens[idx % greens.length], textures, this.res, castShadow, variant);
      tree.position.set(tx, 0, tz);
      this.group.add(tree);
      if (tx >= this.bounds.minX && tx <= this.bounds.maxX && tz >= this.bounds.minZ && tz <= this.bounds.maxZ) {
        this.colliders.push({
          id: `tree_${idx}`,
          minX: tx - 0.34,
          maxX: tx + 0.34,
          minZ: tz - 0.34,
          maxZ: tz + 0.34,
          minY: 0,
          maxY: 4.8,
          active: true,
          blocksCamera: false,
        });
      }
    });

    // Instanced Natural Grass Tufts around park, curbs, and building edges
    const tuftMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#91c26b',
        map: textures.grassTuftMap,
        alphaTest: 0.4,
        side: THREE.DoubleSide,
        roughness: 0.85,
      }),
    );
    const tuftGeo = this.res.track(new THREE.PlaneGeometry(0.62, 0.48));
    const tuftCoords: Array<[number, number, number]> = [];
    for (let i = 0; i < 90; i++) {
      const angle = (i / 90) * Math.PI * 2;
      const side = i % 2 === 0 ? 1 : -1;
      const tx = 16.5 + Math.cos(angle) * (5.2 + (i % 5) * 1.1);
      const tz = 21.8 + Math.sin(angle) * (4.8 + (i % 4) * 0.9);
      if (tz < 18.8) continue;
      tuftCoords.push([tx, tz, side * 0.4 + (i % 7) * 0.3]);
    }
    for (let i = 0; i < 40; i++) {
      const gx = -32 + (i * 1.85) % 64;
      const gz = i % 2 === 0 ? -17.5 - (i % 4) * 1.1 : 18.9 + (i % 3) * 0.7;
      tuftCoords.push([gx, gz, i * 0.65]);
    }
    const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCoords.length);
    tuftCoords.forEach(([tx, tz, ry], i) => {
      dummy.position.set(tx, 0.22, tz);
      dummy.rotation.set(0, ry, 0);
      const s = 0.8 + (i % 5) * 0.1;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      tufts.setMatrixAt(i, dummy.matrix);
    });
    dummy.scale.set(1, 1, 1);
    tufts.computeBoundingSphere();
    tufts.frustumCulled = true;
    this.grassTuftsMesh = tufts;
    this.group.add(tufts);

    // Distant organic rolling hills blending into horizon fog
    const hillMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#5a834e',
        roughness: 0.96,
      }),
    );
    const hillGeo = this.res.track(new THREE.SphereGeometry(28, 14, 9));
    const hillSpots: Array<[number, number, number]> = [
      [-72, -58, 0.36],
      [0, -82, 0.44],
      [75, -55, 0.35],
      [-78, 58, 0.32],
      [74, 60, 0.38],
    ];
    this.hillMeshes.length = 0;
    for (const [hx, hz, sy] of hillSpots) {
      const hill = new THREE.Mesh(hillGeo, hillMat);
      hill.position.set(hx, -4.5, hz);
      hill.scale.set(1.55, sy, 1.2);
      hill.frustumCulled = true;
      this.hillMeshes.push(hill);
      this.group.add(hill);
    }

    // 11. Ambient Moving Sculpted Vehicles along Jl. Niaga
    const mv1 = buildCarGroup('#e2e8f0', 'sedan', textures, this.res, castShadow);
    mv1.group.rotation.y = Math.PI / 2;
    mv1.group.position.set(-36, 0.02, 12.6);
    this.group.add(mv1.group);
    this.movingVehicles.push({ built: mv1, z: 12.6, dir: 1, speed: 6.2 });

    const mv2 = buildCarGroup('#c26814', 'suv', textures, this.res, castShadow);
    mv2.group.rotation.y = -Math.PI / 2;
    mv2.group.position.set(34, 0.02, 7.4);
    this.group.add(mv2.group);
    this.movingVehicles.push({ built: mv2, z: 7.4, dir: -1, speed: 5.4 });

    // 12. Ambient Sidewalk Pedestrians (sculpted organic characters!)
    const npcConfigs: Array<{ x: number; z: number; dir: 1 | -1; speed: number; top: string; pants: string }> = [
      { x: -16, z: 16.5, dir: 1, speed: 1.35, top: '#9f1239', pants: '#27313d' },
      { x: 14, z: 16.8, dir: -1, speed: 1.25, top: '#1d4ed8', pants: '#1f2937' },
      { x: -18, z: 3.4, dir: 1, speed: 1.18, top: '#b45309', pants: '#374151' },
      { x: 18, z: 3.6, dir: -1, speed: 1.28, top: '#6d28d9', pants: '#1e293b' },
    ];
    for (const cfg of npcConfigs) {
      const char = createArticulatedCharacter(
        {
          skin: '#d39e79',
          hair: '#201a18',
          top: cfg.top,
          accent: '#f1f5f9',
          pants: cfg.pants,
          shoes: '#e2e8f0',
        },
        textures.contactShadowMap,
        { isPlayer: false, scale: 0.98 },
      );
      char.root.position.set(cfg.x, 0.1, cfg.z);
      char.root.rotation.y = cfg.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      this.group.add(char.root);
      this.npcs.push({
        character: char,
        x: cfg.x,
        z: cfg.z,
        dir: cfg.dir,
        speed: cfg.speed,
        minX: -21,
        maxX: 22,
      });
    }
  }

  getColliders(): AABBCollider[] {
    return this.colliders;
  }

  getInteractables(): InteractableDef[] {
    return this.interactables;
  }

  updateLighting(nightFactor: number): void {
    const lampIntensity = 0.12 + nightFactor * 2.2;
    for (const mat of this.res.lampLensMaterials) {
      mat.emissiveIntensity = lampIntensity;
    }
    const carHeadIntensity = 0.35 + nightFactor * 2.0;
    for (const mv of this.movingVehicles) {
      mv.built.headlightMat.emissiveIntensity = carHeadIntensity;
    }
  }

  /**
   * Scales pooled NPC count and distant environmental detail per graphics tier
   * without degrading geometry to a low-poly prototype look.
   */
  applyQuality(quality: GraphicsQuality): void {
    this.maxActiveNpcs = quality === 'low' ? 2 : this.npcs.length;
    for (let i = 0; i < this.npcs.length; i++) {
      this.npcs[i].character.root.visible = i < this.maxActiveNpcs;
    }
    if (this.grassTuftsMesh) {
      this.grassTuftsMesh.visible = quality !== 'low';
    }
    for (const hill of this.hillMeshes) {
      hill.visible = quality !== 'low';
    }
  }

  update(dt: number, camX = 0, camZ = 0): void {
    this.animTime += dt;

    if (this.fountainWater) {
      this.fountainWater.position.y = 0.52 + Math.sin(this.animTime * 2.8) * 0.018;
    }

    for (const mv of this.movingVehicles) {
      mv.built.group.position.x += mv.dir * mv.speed * dt;
      if (mv.dir > 0 && mv.built.group.position.x > 66) mv.built.group.position.x = -66;
      else if (mv.dir < 0 && mv.built.group.position.x < -66) mv.built.group.position.x = 66;
      const wheelSpin = (mv.speed / 0.35) * dt;
      for (const w of mv.built.wheels) w.rotation.x += wheelSpin;
    }

    // Distance-throttled pooled NPC animation updates
    for (let i = 0; i < this.maxActiveNpcs; i++) {
      const npc = this.npcs[i];
      if (!npc) continue;
      npc.x += npc.dir * npc.speed * dt;
      if (npc.x > npc.maxX) {
        npc.x = npc.maxX;
        npc.dir = -1;
        npc.character.root.rotation.y = -Math.PI / 2;
      } else if (npc.x < npc.minX) {
        npc.x = npc.minX;
        npc.dir = 1;
        npc.character.root.rotation.y = Math.PI / 2;
      }
      npc.character.root.position.x = npc.x;
      const distSq = (npc.x - camX) ** 2 + (npc.z - camZ) ** 2;
      if (distSq < 1600) {
        npc.character.updateAnimation(dt, npc.speed, false, 'walk', 0);
      }
    }
  }

  dispose(): void {
    this.npcs.forEach((n) => n.character.dispose());
    this.npcs.length = 0;
    this.movingVehicles.length = 0;
    this.res.disposables.forEach((d) => d.dispose());
    this.res.disposables.length = 0;
    this.res.lampLensMaterials.length = 0;
  }
}
