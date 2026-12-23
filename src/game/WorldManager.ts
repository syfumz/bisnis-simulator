import * as THREE from 'three';
import { createArticulatedCharacter, type ArticulatedCharacter } from './geometry/characterMesh';
import {
  buildCarGroup,
  buildHouseGroup,
  buildMidRiseBuildingGroup,
  buildNeighborCafeGroup,
  buildParkBenchGroup,
  buildPlanterGroup,
  buildStreetLampGroup,
  buildTreeGroup,
  createResourceTracker,
  type BuiltVehicle,
} from './geometry/worldAssets';
import type { ProceduralTextureSet } from './textures';
import type { AABBCollider, InteractableDef, WorldBounds } from './types';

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

  buildCity(textures: ProceduralTextureSet, castShadow: boolean): void {
    // 1. Expansive terrain grass base extending far into horizon fog (never a floating box)
    const groundMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: textures.grassMap,
        roughness: 0.94,
        metalness: 0,
      }),
    );
    const ground = new THREE.Mesh(this.res.track(new THREE.PlaneGeometry(280, 280)), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    ground.receiveShadow = true;
    this.group.add(ground);

    // 2. Road Network (Jl. Niaga along X + cross streets) at Y=0.02
    const roadMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: textures.asphaltMap,
        bumpMap: textures.asphaltBump,
        bumpScale: 0.03,
        roughness: 0.88,
        metalness: 0.02,
      }),
    );
    const mainRoad = new THREE.Mesh(this.res.track(new THREE.PlaneGeometry(180, 10)), roadMat);
    mainRoad.rotation.x = -Math.PI / 2;
    mainRoad.position.set(0, 0.02, 10);
    mainRoad.receiveShadow = true;
    this.group.add(mainRoad);

    const crossRoadGeo = this.res.track(new THREE.PlaneGeometry(8, 120));
    const westRoad = new THREE.Mesh(crossRoadGeo, roadMat);
    westRoad.rotation.x = -Math.PI / 2;
    westRoad.position.set(-26, 0.022, 0);
    westRoad.receiveShadow = true;
    const eastRoad = new THREE.Mesh(crossRoadGeo, roadMat);
    eastRoad.rotation.x = -Math.PI / 2;
    eastRoad.position.set(28, 0.022, 0);
    eastRoad.receiveShadow = true;
    this.group.add(westRoad, eastRoad);

    // Lane Markings & Crosswalks (InstancedMesh for low draw calls)
    const markingMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#f1f5f9',
        roughness: 0.72,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    const dashGeo = this.res.track(new THREE.PlaneGeometry(2.6, 0.22));
    const dashPositions: number[] = [];
    for (let x = -72; x <= 72; x += 6) {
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

    // Zebra Crosswalks at X = -9.5 and X = 11.5
    const stripeGeo = this.res.track(new THREE.PlaneGeometry(2.2, 0.52));
    for (const cx of [-9.5, 11.5]) {
      for (let z = 6.0; z <= 14.0; z += 1.12) {
        const stripe = new THREE.Mesh(stripeGeo, markingMat);
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(cx, 0.034, z);
        this.group.add(stripe);
      }
    }

    // 3. Sidewalks & Business Plaza (Y >= 0.08 to prevent Z-fighting)
    const sidewalkMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: textures.sidewalkMap,
        bumpMap: textures.sidewalkBump,
        bumpScale: 0.02,
        roughness: 0.84,
      }),
    );
    const plazaMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#d8d5ce',
        map: textures.sidewalkMap,
        roughness: 0.8,
      }),
    );
    const curbMat = this.res.track(new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.88 }));

    // North sidewalk apron
    const swNorth = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(46, 0.1, 3.5)), sidewalkMat);
    swNorth.position.set(1, 0.05, 3.25);
    swNorth.receiveShadow = true;
    this.group.add(swNorth);

    // South sidewalk apron
    const swSouth = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(46, 0.1, 3.5)), sidewalkMat);
    swSouth.position.set(1, 0.05, 16.75);
    swSouth.receiveShadow = true;
    this.group.add(swSouth);

    // Main commercial block plaza beneath NusaMart & Kopi Sudut
    const plaza = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(29.2, 0.08, 17.5)), plazaMat);
    plaza.position.set(-6.4, 0.04, -7.25);
    plaza.receiveShadow = true;
    this.group.add(plaza);

    // 4. Parking Lot East of NusaMart (X = 8.2 to 23.5)
    const lotMat = this.res.track(
      new THREE.MeshStandardMaterial({
        color: '#464d56',
        bumpMap: textures.asphaltBump,
        bumpScale: 0.02,
        roughness: 0.86,
      }),
    );
    const lot = new THREE.Mesh(this.res.track(new THREE.BoxGeometry(15.3, 0.06, 13.5)), lotMat);
    lot.position.set(15.85, 0.03, -5.25);
    lot.receiveShadow = true;
    this.group.add(lot);

    // Painted Parking Bays
    const bayLineGeo = this.res.track(new THREE.PlaneGeometry(0.16, 4.8));
    for (let px = 9.4; px <= 21.8; px += 3.1) {
      const line = new THREE.Mesh(bayLineGeo, markingMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(px, 0.068, -6.4);
      this.group.add(line);
    }

    // Parking Curb & 2 Parked Cars
    const stopGeo = this.res.track(new THREE.BoxGeometry(1.8, 0.14, 0.22));
    for (const sx of [10.95, 14.05, 17.15, 20.25]) {
      const stop = new THREE.Mesh(stopGeo, curbMat);
      stop.position.set(sx, 0.13, -8.3);
      this.group.add(stop);
    }

    const parked1 = buildCarGroup('#dc2626', 'suv', textures, this.res, castShadow);
    parked1.group.position.set(10.95, 0.06, -6.1);
    parked1.group.rotation.y = 0;
    this.group.add(parked1.group);
    this.colliders.push({
      id: 'parked_car_1',
      minX: 9.9,
      maxX: 12.0,
      minZ: -8.3,
      maxZ: -3.9,
      minY: 0,
      maxY: 1.6,
      active: true,
      blocksCamera: false,
      label: 'Mobil Parkir',
    });

    const parked2 = buildCarGroup('#2563eb', 'sedan', textures, this.res, castShadow);
    parked2.group.position.set(17.15, 0.06, -6.1);
    parked2.group.rotation.y = Math.PI;
    this.group.add(parked2.group);
    this.colliders.push({
      id: 'parked_car_2',
      minX: 16.1,
      maxX: 18.2,
      minZ: -8.25,
      maxZ: -3.95,
      minY: 0,
      maxY: 1.5,
      active: true,
      blocksCamera: false,
      label: 'Mobil Parkir',
    });

    // 5. Neighboring Modular Commercial Shop ("Kopi Sudut") West of NusaMart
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
      maxY: 7.4,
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

    // 6. South Block Buildings (Across Jl. Niaga)
    const house1 = buildHouseGroup('#efe9dc', '#8c4b3a', textures, this.res, castShadow);
    house1.position.set(-14.0, 0, 26.5);
    this.group.add(house1);
    this.colliders.push({
      id: 'house_south_1',
      minX: -19.2,
      maxX: -8.8,
      minZ: 22.0,
      maxZ: 31.0,
      minY: 0,
      maxY: 8.5,
      active: true,
      blocksCamera: true,
    });

    const towerSouth = buildMidRiseBuildingGroup(
      14,
      15.5,
      10,
      '#cbd5e1',
      '#93c5fd',
      textures,
      this.res,
      castShadow,
    );
    towerSouth.position.set(1.5, 0, 28.0);
    this.group.add(towerSouth);
    this.colliders.push({
      id: 'tower_south_1',
      minX: -5.6,
      maxX: 8.6,
      minZ: 22.8,
      maxZ: 33.2,
      minY: 0,
      maxY: 16.0,
      active: true,
      blocksCamera: true,
    });

    const house2 = buildHouseGroup('#e4e9ee', '#475569', textures, this.res, castShadow);
    house2.position.set(16.5, 0, 26.5);
    this.group.add(house2);
    this.colliders.push({
      id: 'house_south_2',
      minX: 11.3,
      maxX: 21.7,
      minZ: 22.0,
      maxZ: 31.0,
      minY: 0,
      maxY: 8.5,
      active: true,
      blocksCamera: true,
    });

    // 7. North & Far Skyline Backdrop Buildings (creates deep modern city horizon)
    const skylineSpecs: Array<[number, number, number, number, number, string, string]> = [
      [-18, -32, 13, 18, 10, '#dce2e8', '#7dd3fc'],
      [-2, -35, 16, 23, 11, '#d6d3cb', '#60a5fa'],
      [15, -33, 14, 15, 10, '#cbd5e1', '#93c5fd'],
      [-42, -16, 12, 16, 12, '#e2e8f0', '#7dd3fc'],
      [-43, 28, 13, 14, 11, '#d8d5ce', '#60a5fa'],
      [44, -14, 13, 19, 12, '#cbd5e1', '#93c5fd'],
      [44, 24, 12, 13, 12, '#ece7dc', '#7dd3fc'],
      [-42, 4, 11, 10, 10, '#e6e0d5', '#60a5fa'],
      [43, 4, 11, 12, 10, '#dbe3eb', '#93c5fd'],
    ];
    for (const [bx, bz, bw, bh, bd, bc, gc] of skylineSpecs) {
      const b = buildMidRiseBuildingGroup(bw, bh, bd, bc, gc, textures, this.res, false);
      b.position.set(bx, 0, bz);
      this.group.add(b);
    }

    // 8. Street Furniture: Benches, Planters, Streetlamps
    const benchPositions: Array<[number, number, number]> = [
      [-5.6, 2.25, 0],
      [6.4, 2.25, 0],
    ];
    for (let i = 0; i < benchPositions.length; i++) {
      const [bx, bz, rot] = benchPositions[i];
      const bench = buildParkBenchGroup(this.res, castShadow);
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
        detail: 'Istirahat sejenak untuk mengamati lalu lintas pelanggan.',
      });
    }

    const planterPositions: Array<[number, number]> = [
      [-4.2, -0.35],
      [4.2, -0.35],
      [-9.8, -0.35],
      [7.4, -0.35],
    ];
    for (let i = 0; i < planterPositions.length; i++) {
      const [px, pz] = planterPositions[i];
      const planter = buildPlanterGroup(this.res);
      planter.position.set(px, 0.08, pz);
      this.group.add(planter);
      this.colliders.push({
        id: `planter_${i}`,
        minX: px - 0.52,
        maxX: px + 0.52,
        minZ: pz - 0.52,
        maxZ: pz + 0.52,
        minY: 0,
        maxY: 1.1,
        active: true,
        blocksCamera: false,
      });
    }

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

    // 9. Shade Trees lining streets and natural perimeter hills/tree grove
    const greens = ['#3f7d3a', '#4d8b46', '#366d34', '#58914b'];
    const streetTreeSpots: Array<[number, number, number]> = [
      [-20.5, 2.8, 0.95],
      [22.2, 2.8, 1.0],
      [-19.5, 17.8, 1.05],
      [-6.5, 17.8, 0.9],
      [10.2, 17.8, 1.0],
      [21.8, 17.8, 0.95],
      [21.0, -10.8, 1.08],
      [-20.5, -13.5, 1.15],
      [8.5, -14.5, 1.05],
      [-8.2, -16.5, 1.12],
    ];
    streetTreeSpots.forEach(([tx, tz, sc], idx) => {
      const tree = buildTreeGroup(sc, greens[idx % greens.length], this.res, castShadow);
      tree.position.set(tx, 0, tz);
      this.group.add(tree);
      if (tx >= this.bounds.minX && tx <= this.bounds.maxX && tz >= this.bounds.minZ && tz <= this.bounds.maxZ) {
        this.colliders.push({
          id: `tree_${idx}`,
          minX: tx - 0.38,
          maxX: tx + 0.38,
          minZ: tz - 0.38,
          maxZ: tz + 0.38,
          minY: 0,
          maxY: 4.5,
          active: true,
          blocksCamera: false,
        });
      }
    });

    // Distant perimeter tree ring + low hills so world fades organically into fog
    const hillMat = this.res.track(new THREE.MeshStandardMaterial({ color: '#618f54', roughness: 0.96 }));
    const hillGeo = this.res.track(new THREE.SphereGeometry(26, 12, 8));
    const hillSpots: Array<[number, number, number]> = [
      [-70, -55, 0.38],
      [0, -78, 0.42],
      [72, -52, 0.35],
      [-75, 55, 0.32],
      [70, 56, 0.36],
    ];
    for (const [hx, hz, sy] of hillSpots) {
      const hill = new THREE.Mesh(hillGeo, hillMat);
      hill.position.set(hx, -4, hz);
      hill.scale.set(1.5, sy, 1.2);
      this.group.add(hill);
    }

    // 10. Ambient Moving Vehicles along Jl. Niaga
    const mv1 = buildCarGroup('#f8fafc', 'sedan', textures, this.res, castShadow);
    mv1.group.rotation.y = Math.PI / 2;
    mv1.group.position.set(-36, 0.02, 12.6);
    this.group.add(mv1.group);
    this.movingVehicles.push({ built: mv1, z: 12.6, dir: 1, speed: 6.2 });

    const mv2 = buildCarGroup('#d97706', 'suv', textures, this.res, castShadow);
    mv2.group.rotation.y = -Math.PI / 2;
    mv2.group.position.set(34, 0.02, 7.4);
    this.group.add(mv2.group);
    this.movingVehicles.push({ built: mv2, z: 7.4, dir: -1, speed: 5.4 });

    // 11. Ambient Sidewalk Pedestrians
    const npcConfigs: Array<{ x: number; z: number; dir: 1 | -1; speed: number; top: string; pants: string }> = [
      { x: -16, z: 16.5, dir: 1, speed: 1.35, top: '#b91c1c', pants: '#334155' },
      { x: 14, z: 16.8, dir: -1, speed: 1.25, top: '#1d4ed8', pants: '#1f2937' },
      { x: -18, z: 3.4, dir: 1, speed: 1.18, top: '#c2410c', pants: '#374151' },
      { x: 18, z: 3.6, dir: -1, speed: 1.28, top: '#7c3aed', pants: '#1e293b' },
    ];
    for (const cfg of npcConfigs) {
      const char = createArticulatedCharacter(
        {
          skin: '#d9a47e',
          hair: '#221d1b',
          top: cfg.top,
          accent: '#f8fafc',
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

  update(dt: number): void {
    // Update ambient cars cruising along main street
    for (const mv of this.movingVehicles) {
      mv.built.group.position.x += mv.dir * mv.speed * dt;
      if (mv.dir > 0 && mv.built.group.position.x > 64) {
        mv.built.group.position.x = -64;
      } else if (mv.dir < 0 && mv.built.group.position.x < -64) {
        mv.built.group.position.x = 64;
      }
      const wheelSpin = (mv.speed / 0.34) * dt;
      for (const w of mv.built.wheels) {
        w.rotation.x += wheelSpin;
      }
    }

    // Update ambient pedestrians walking smoothly along sidewalks
    for (const npc of this.npcs) {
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
      npc.character.updateAnimation(dt, npc.speed, false, 'walk', 0);
    }
  }

  dispose(): void {
    this.npcs.forEach((n) => n.character.dispose());
    this.npcs.length = 0;
    this.movingVehicles.length = 0;
    this.res.disposables.forEach((d) => d.dispose());
    this.res.disposables.length = 0;
  }
}
