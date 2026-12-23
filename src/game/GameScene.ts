import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { AudioManager } from './audio';
import { ACTIVE_BUSINESS_BLUEPRINTS, MINIMARKET_BLUEPRINT } from './businessConfig';
import { BuildingManager } from './BuildingManager';
import { BusinessManager } from './BusinessManager';
import {
  exitAppFullscreen,
  isFullscreenActive,
  isFullscreenSupported,
  requestAppFullscreen,
  subscribeFullscreenChange,
} from './fullscreen';
import { createArticulatedCharacter, PLAYER_PALETTE } from './geometry/characterMesh';
import { InteractionManager } from './InteractionManager';
import { PlayerController } from './PlayerController';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import { ThirdPersonCamera } from './ThirdPersonCamera';
import type {
  AABBCollider,
  GamePhase,
  GraphicsQuality,
  HudSnapshot,
  TimeOfDayMode,
  TouchMode,
} from './types';
import { WorldManager } from './WorldManager';

const TIME_PRESET_MINUTES: Record<Exclude<TimeOfDayMode, 'auto'>, number> = {
  morning: 8 * 60 + 30,
  noon: 12 * 60 + 30,
  sunset: 17 * 60 + 25,
  night: 20 * 60 + 45,
};

// Reusable scratch colors/vectors for zero-alloc lighting updates
const _sunDir = new THREE.Vector3();
const _colDaySun = new THREE.Color('#fff2d6');
const _colMorningSun = new THREE.Color('#ffddb0');
const _colSunsetSun = new THREE.Color('#ff8e4b');
const _colMoonSun = new THREE.Color('#7ca6e8');
const _colDayHemiSky = new THREE.Color('#b8dcff');
const _colSunsetHemiSky = new THREE.Color('#f4a67e');
const _colNightHemiSky = new THREE.Color('#273959');
const _colDayHemiGround = new THREE.Color('#5a6850');
const _colNightHemiGround = new THREE.Color('#1d2430');
const _colDayFog = new THREE.Color('#bdd7ec');
const _colSunsetFog = new THREE.Color('#df9b7a');
const _colNightFog = new THREE.Color('#141e2e');
const _colNightSky = new THREE.Color('#0c1524');
const _tmpColor = new THREE.Color();
const _tmpColor2 = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface GameSceneCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onWebGLContextLost?: () => void;
}

export class GameScene {
  private container: HTMLElement;
  private callbacks: GameSceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private thirdPersonCam: ThirdPersonCamera;
  private textures: ProceduralTextureSet;
  private worldManager: WorldManager;
  private buildingManager: BuildingManager;
  private businessManager: BusinessManager;
  private interactionManager: InteractionManager;
  private player: PlayerController;
  private audio = new AudioManager();

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private sky: Sky;
  private fog: THREE.Fog;
  private isSoftwareGl: boolean;
  private phase: GamePhase = 'title';
  private quality: GraphicsQuality = 'medium';
  private touchMode: TouchMode = 'auto';
  private timeMode: TimeOfDayMode = 'auto';
  private showFpsMonitor = false;
  private isFullscreen = false;
  private unsubFullscreen: (() => void) | null = null;
  private elapsedSeconds = 0;

  private colliders: AABBCollider[] = [];
  private timeMinutes = 8 * 60 + 30; // Start at 08:30 Pagi
  private toast: { id: number; message: string; until: number } | null = null;
  private toastSeq = 1;

  private frameId = 0;
  private disposed = false;
  private lastTimestamp = 0;
  private hudTimer = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private fpsValue = 60;
  private frameTimeMs = 16.7;
  private lastIsRunning = false;

  // Mouse drag camera state (no mandatory pointer lock so laptop/iframe/touch stay comfy)
  private draggingCamera = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, callbacks: GameSceneCallbacks, initialPhase: GamePhase = 'title') {
    this.container = container;
    this.callbacks = callbacks;
    this.phase = initialPhase;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(width, height);
    this.applyQualitySettings(this.quality);

    container.appendChild(this.renderer.domElement);

    // Scene, atmospheric Sky dome & horizon-matched Fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#a4cdec');
    this.fog = new THREE.Fog('#bdd7ec', 48, 138);
    this.scene.fog = this.fog;

    // Atmospheric scattering Sky dome (with subtle drifting volumetric clouds)
    this.sky = new Sky();
    this.sky.scale.setScalar(420);
    const skyUniforms = this.sky.material.uniforms;
    skyUniforms['rayleigh'].value = 1.6;
    skyUniforms['mieCoefficient'].value = 0.0055;
    skyUniforms['mieDirectionalG'].value = 0.82;
    skyUniforms['sunSize'].value = 1.1;
    skyUniforms['cloudScale'].value = 0.00022;
    skyUniforms['cloudSpeed'].value = 0.000018;
    skyUniforms['cloudCoverage'].value = 0.36;
    skyUniforms['cloudDensity'].value = 0.32;
    skyUniforms['cloudElevation'].value = 0.45;
    this.scene.add(this.sky);

    // Studio RoomEnvironment reflection map on every device (same brightness on software WebGL)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera (60° FOV gives spacious street & storefront visibility on desktop & mobile portrait)
    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.2, 650);
    this.thirdPersonCam = new ThirdPersonCamera(this.camera);

    // Balanced warm/cool outdoor daylight lighting rig (1 shadow caster only)
    this.hemiLight = new THREE.HemisphereLight('#b8dcff', '#5a6850', 0.62);
    this.hemiLight.position.set(0, 50, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#ffddb0', 1.48);
    this.sunLight.position.set(22, 34, 18);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 110;
    const d = 32;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    // Procedural Textures
    this.textures = createProceduralTextures(this.renderer);

    // Modular World, Buildings, Business & Player
    const castShadow = !this.isSoftwareGl;
    this.worldManager = new WorldManager();
    this.worldManager.buildCity(this.textures, castShadow);
    this.scene.add(this.worldManager.group);

    this.buildingManager = new BuildingManager();
    for (const bp of ACTIVE_BUSINESS_BLUEPRINTS) {
      const built = this.buildingManager.buildBusiness(bp, this.textures, castShadow);
      this.scene.add(built.group);
    }

    this.businessManager = new BusinessManager(MINIMARKET_BLUEPRINT);

    this.colliders = [
      ...this.worldManager.getColliders(),
      ...this.buildingManager.getAllColliders(),
    ];

    this.interactionManager = new InteractionManager();
    this.interactionManager.setInteractables([
      ...this.buildingManager.getAllInteractables(),
      ...this.worldManager.getInteractables(),
    ]);

    const playerMesh = createArticulatedCharacter(PLAYER_PALETTE, this.textures.contactShadowMap, {
      isPlayer: true,
      scale: 1,
    });
    this.scene.add(playerMesh.root);
    this.player = new PlayerController(playerMesh);

    if (this.phase === 'playing') {
      this.thirdPersonCam.resetBehindPlayer(this.player.x, this.player.y, this.player.z);
    } else {
      this.thirdPersonCam.updateTitleTour(0.016);
    }

    // Restore persisted FPS monitor preference
    try {
      const savedFps = window.localStorage.getItem('kota_niaga_show_fps');
      this.showFpsMonitor = savedFps === '1';
    } catch {
      this.showFpsMonitor = false;
    }

    // Apply initial natural day-night lighting state & optional query params
    const params = new URLSearchParams(window.location.search);
    if (params.get('fps') === '1') {
      this.showFpsMonitor = true;
    }
    const timeParam = params.get('time');
    if (
      timeParam === 'morning' ||
      timeParam === 'noon' ||
      timeParam === 'sunset' ||
      timeParam === 'night'
    ) {
      this.timeMode = timeParam;
      this.timeMinutes = TIME_PRESET_MINUTES[timeParam];
    }
    this.isFullscreen = isFullscreenActive();
    this.worldManager.applyQuality(this.quality);
    this.applyDayNightLighting(this.timeMinutes);

    // Optional verification shortcut to inspect interior store products up close
    if (params.get('inside') === '1' && this.phase === 'playing') {
      this.player.x = 0.2;
      this.player.z = -4.2;
      this.player.y = 0.14;
      this.player.yaw = -Math.PI / 2;
      this.thirdPersonCam.yaw = -1.2;
      this.thirdPersonCam.pitch = 0.06;
      this.thirdPersonCam.distance = 2.6;
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.pushHudSnapshot(true);

    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('resize', this.handleWindowResize);
    document.addEventListener('visibilitychange', this.handleVisibility);

    this.unsubFullscreen = subscribeFullscreenChange((active) => {
      this.isFullscreen = active;
      this.handleResize();
      this.pushHudSnapshot(true);
    });

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('wheel', this.handleWheel, { passive: true });
    dom.addEventListener('contextmenu', this.handleContextMenu);
    dom.addEventListener('webglcontextlost', this.handleContextLost);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
  }

  private handleWindowResize = (): void => {
    this.handleResize();
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onWebGLContextLost?.();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();

    if (e.code === 'KeyM' && !e.repeat) {
      this.toggleMute();
      return;
    }

    if (e.code === 'Escape' && !e.repeat) {
      if (this.phase === 'playing') {
        this.setPhase('paused');
      } else if (this.phase === 'paused') {
        this.setPhase('playing');
      }
      return;
    }

    if (this.phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault();
      this.startGame();
      return;
    }

    if (this.phase === 'playing') {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      this.player.setKey(e.code, true);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.player.setKey(e.code, false);
  };

  private handleBlur = (): void => {
    this.player.clearInputs();
    this.draggingCamera = false;
  };

  private handleVisibility = (): void => {
    if (document.hidden) {
      this.player.clearInputs();
      this.draggingCamera = false;
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    if (e.pointerType === 'touch') return; // Touch handled cleanly by TouchControls
    this.audio.unlock();
    this.draggingCamera = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.draggingCamera || this.phase !== 'playing') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.thirdPersonCam.rotate(dx, dy);
  };

  private handlePointerUp = (): void => {
    this.draggingCamera = false;
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing') return;
    this.thirdPersonCam.zoom(e.deltaY);
  };

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  // ---- Public API called by UIManager / TouchControls ----

  startGame(): void {
    this.audio.unlock();
    this.player.clearInputs();
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.thirdPersonCam.resetBehindPlayer(this.player.x, this.player.y, this.player.z);
    this.showToast('Gunakan WASD atau Joystick untuk berjalan menuju NusaMart.');
    this.pushHudSnapshot(true);
  }

  setPhase(next: GamePhase): void {
    this.phase = next;
    document.body.dataset.state = next;
    if (next !== 'playing') {
      this.player.clearInputs();
      this.draggingCamera = false;
    }
    this.pushHudSnapshot(true);
  }

  setQuality(q: GraphicsQuality): void {
    this.quality = q;
    this.applyQualitySettings(q);
    this.worldManager.applyQuality(q);
    this.showToast(
      `Kualitas grafis diubah ke ${q === 'low' ? 'Rendah' : q === 'medium' ? 'Sedang' : 'Tinggi'}.`,
    );
    this.pushHudSnapshot(true);
  }

  setShowFpsMonitor(show: boolean): void {
    this.showFpsMonitor = show;
    try {
      window.localStorage.setItem('kota_niaga_show_fps', show ? '1' : '0');
    } catch {
      // Ignore storage restrictions
    }
    this.pushHudSnapshot(true);
  }

  async toggleFullscreen(): Promise<void> {
    if (isFullscreenActive()) {
      const res = await exitAppFullscreen();
      this.isFullscreen = res.active;
      this.handleResize();
      this.showToast(res.ok ? 'Keluar dari mode layar penuh.' : 'Gagal keluar dari layar penuh.');
    } else {
      const res = await requestAppFullscreen(document.documentElement);
      this.isFullscreen = res.active;
      this.handleResize();
      if (res.ok) {
        const isPortrait = window.innerHeight > window.innerWidth && window.innerWidth <= 900;
        this.showToast(
          isPortrait
            ? 'Layar penuh aktif. Putar perangkat ke landscape untuk kenyamanan terbaik.'
            : 'Mode layar penuh aktif. Tekan Esc untuk keluar.',
        );
      } else {
        this.showToast(
          res.reason === 'unsupported'
            ? 'Mode layar penuh tidak didukung di browser ini.'
            : 'Permintaan layar penuh ditolak oleh browser.',
        );
      }
    }
    this.pushHudSnapshot(true);
  }

  setTouchMode(mode: TouchMode): void {
    this.touchMode = mode;
    this.pushHudSnapshot(true);
  }

  setTimeMode(mode: TimeOfDayMode): void {
    this.timeMode = mode;
    if (mode !== 'auto') {
      this.timeMinutes = TIME_PRESET_MINUTES[mode];
      this.applyDayNightLighting(this.timeMinutes);
    }
    const labelMap: Record<TimeOfDayMode, string> = {
      auto: 'Otomatis',
      morning: 'Pagi (08:30)',
      noon: 'Siang (12:30)',
      sunset: 'Sore (17:25)',
      night: 'Malam (20:45)',
    };
    this.showToast(`Pencahayaan waktu diatur ke ${labelMap[mode]}.`);
    this.pushHudSnapshot(true);
  }

  toggleMute(): boolean {
    const m = this.audio.toggleMute();
    this.pushHudSnapshot(true);
    return m;
  }

  resetPlayerPosition(): void {
    this.player.resetPosition(ACTIVE_BUSINESS_BLUEPRINTS);
    this.thirdPersonCam.resetBehindPlayer(this.player.x, this.player.y, this.player.z);
    this.showToast('Posisi karakter dikembalikan ke trotoar depan NusaMart.');
    this.pushHudSnapshot(true);
  }

  setTouchMove(x: number, y: number): void {
    this.audio.unlock();
    this.player.setTouchMove(x, y);
  }

  setTouchSprint(sprinting: boolean): void {
    this.audio.unlock();
    this.player.setTouchSprint(sprinting);
  }

  rotateCamera(deltaX: number, deltaY: number): void {
    this.thirdPersonCam.rotate(deltaX, deltaY, 0.0082);
  }

  triggerInteract(): void {
    this.audio.unlock();
    this.player.queueInteract();
  }

  private applyQualitySettings(q: GraphicsQuality): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      return;
    }
    const dpr = window.devicePixelRatio || 1;
    if (q === 'low') {
      this.renderer.setPixelRatio(Math.min(dpr, 0.85));
      this.renderer.shadowMap.enabled = false;
      if (this.sunLight) this.sunLight.castShadow = false;
    } else if (q === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.4));
      this.renderer.shadowMap.enabled = true;
      if (this.sunLight) {
        this.sunLight.castShadow = true;
        this.sunLight.shadow.mapSize.set(1024, 1024);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 2));
      this.renderer.shadowMap.enabled = true;
      if (this.sunLight) {
        this.sunLight.castShadow = true;
        this.sunLight.shadow.mapSize.set(2048, 2048);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  private showToast(message: string): void {
    this.toast = {
      id: this.toastSeq++,
      message,
      until: performance.now() + 3400,
    };
  }

  private handleInteractionAction(): void {
    const found = this.interactionManager.findClosest(
      this.player.x,
      this.player.z,
      this.player.yaw,
    );
    if (!found) {
      // Gentle wave / interact animation even in open space
      this.player.triggerAction('interact');
      return;
    }

    const { def } = found;
    this.player.triggerAction(def.anim);

    if (def.kind === 'door' && def.buildingId) {
      const open = this.buildingManager.toggleDoor(def.buildingId);
      if (open !== null) {
        this.audio.playDoorSlide(open);
        this.showToast(open ? 'Pintu minimarket dibuka.' : 'Pintu minimarket ditutup.');
      }
    } else if (def.kind === 'signboard') {
      const nextStatus = this.businessManager.toggleOpen();
      this.audio.playInteract('toggle');
      this.showToast(
        nextStatus === 'open'
          ? 'Status NusaMart diubah: BUKA.'
          : 'Status NusaMart diubah: TUTUP.',
      );
    } else if (def.kind === 'crate') {
      const currentlyHolding = this.businessManager.getHoldingItem();
      if (currentlyHolding) {
        this.businessManager.setHoldingItem(null);
        this.player.character.setHoldingPackage(false);
        this.audio.playInteract('pickup');
        this.showToast('Kardus stok diletakkan kembali di palet.');
      } else {
        this.businessManager.setHoldingItem('Kardus Stok');
        this.player.character.setHoldingPackage(true);
        this.audio.playInteract('pickup');
        this.showToast('Mengangkat Kardus Stok. Tekan E di rak atau palet untuk menaruh.');
      }
    } else if (def.kind === 'shelf') {
      const holding = this.businessManager.getHoldingItem();
      this.audio.playInteract('pickup');
      if (holding) {
        this.businessManager.setHoldingItem(null);
        this.player.character.setHoldingPackage(false);
        this.showToast('Produk ditaruh di Rak Display A (sistem stok penuh hadir di Tahap 2).');
      } else {
        this.showToast('Rak Display A: 72 unit produk awal terpasang rapi.');
      }
    } else {
      this.audio.playInteract('use');
      this.showToast(def.detail ?? `${def.label} berhasil diperiksa.`);
    }

    this.pushHudSnapshot(true);
  }

  private applyDayNightLighting(minutes: number): void {
    const wrapped = ((minutes % 1440) + 1440) % 1440;
    const hours = wrapped / 60;

    // Natural solar arc: sunrise ~06:00, solar noon ~12:00, sunset ~18:00
    const sunAngle = ((hours - 6) / 12) * Math.PI; // 0 at 06:00, PI/2 at 12:00, PI at 18:00
    const elevSin = Math.sin(sunAngle); // >0 daytime, <=0 night
    const elevRad = THREE.MathUtils.clamp(elevSin * 1.05, -0.35, 1.05);
    const azimuth = THREE.MathUtils.lerp(-1.1, 1.15, THREE.MathUtils.clamp((hours - 6) / 12, 0, 1));

    const dayFactor = THREE.MathUtils.smoothstep(elevSin, -0.14, 0.28);
    const nightFactor = 1 - dayFactor;
    // Golden hour peaks around sunrise (~06:00–07:45) and sunset (~16:30–18:30)
    const goldenBand = Math.exp(-Math.pow((elevSin - 0.14) / 0.22, 2)) * (hours >= 5 && hours <= 19.5 ? 1 : 0);
    const isAfternoon = hours >= 12;

    // Keep sun above a soft floor for Sky scattering so sunset/dawn glow smoothly
    const phi = THREE.MathUtils.degToRad(90 - Math.max(elevRad * 56, -4));
    const theta = azimuth + 0.55;
    _sunDir.setFromSphericalCoords(1, phi, theta);

    // Update Sky dome uniforms
    const skyUniforms = this.sky.material.uniforms;
    skyUniforms['sunPosition'].value.copy(_sunDir);
    skyUniforms['rayleigh'].value = THREE.MathUtils.lerp(1.45, 3.2, goldenBand);
    skyUniforms['mieCoefficient'].value = THREE.MathUtils.lerp(0.005, 0.018, goldenBand);
    skyUniforms['showSunDisc'].value = dayFactor > 0.18 ? 1 : 0;
    skyUniforms['time'].value = this.elapsedSeconds;

    // At night, smoothly crossfade out bright Sky box into deep night backdrop
    this.sky.visible = nightFactor < 0.92;

    // Directional sun / moonlight
    if (dayFactor > 0.08) {
      this.sunLight.position.set(_sunDir.x * 46, Math.max(_sunDir.y * 46, 10), _sunDir.z * 46 + 10);
      _tmpColor.copy(isAfternoon ? _colDaySun : _colMorningSun).lerp(_colSunsetSun, goldenBand * 0.92);
      this.sunLight.color.copy(_tmpColor);
      this.sunLight.intensity = THREE.MathUtils.lerp(0.22, 1.56, dayFactor) * (1 - goldenBand * 0.08);
    } else {
      // Soft cool moonlight from opposite quadrant so architecture stays legible at night
      this.sunLight.position.set(-20, 28, 16);
      this.sunLight.color.copy(_colMoonSun);
      this.sunLight.intensity = 0.28;
    }

    // Hemisphere ambient fill
    _tmpColor.copy(_colDayHemiSky).lerp(_colSunsetHemiSky, goldenBand * 0.85).lerp(_colNightHemiSky, nightFactor);
    _tmpColor2.copy(_colDayHemiGround).lerp(_colNightHemiGround, nightFactor);
    this.hemiLight.color.copy(_tmpColor);
    this.hemiLight.groundColor.copy(_tmpColor2);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.14, 0.56, dayFactor);

    // Modulate IBL reflection brightness so Night & Golden Hour are truly moody, not white-washed
    this.scene.environmentIntensity = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(0.82, 0.42, goldenBand * 0.85),
      0.1,
      nightFactor,
    );

    // Fog & background matched cleanly to horizon
    _tmpColor.copy(_colDayFog).lerp(_colSunsetFog, goldenBand * 0.88).lerp(_colNightFog, nightFactor);
    this.fog.color.copy(_tmpColor);
    this.fog.near = THREE.MathUtils.lerp(30, 52, dayFactor);
    this.fog.far = THREE.MathUtils.lerp(105, 146, dayFactor);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(nightFactor > 0.5 ? _colNightSky : _tmpColor);
    }

    // Tone mapping exposure stays balanced across bright noon, golden hour & night
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(0.88, 0.82, goldenBand * 0.55),
      0.96,
      nightFactor * 0.5,
    );

    // Drive emissive streetlamps, sconces, illuminated signage & moving car headlights
    this.worldManager.updateLighting(nightFactor);
    this.buildingManager.updateLighting(nightFactor);
  }

  private getClockInfo(): { text: string; period: 'Pagi' | 'Siang' | 'Sore' | 'Malam' } {
    const wrapped = ((Math.floor(this.timeMinutes) % 1440) + 1440) % 1440;
    const h = Math.floor(wrapped / 60);
    const m = wrapped % 60;
    const text = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    let period: 'Pagi' | 'Siang' | 'Sore' | 'Malam' = 'Pagi';
    if (h >= 11 && h < 15) period = 'Siang';
    else if (h >= 15 && h < 18) period = 'Sore';
    else if (h >= 18 || h < 5) period = 'Malam';
    return { text, period };
  }

  private pushHudSnapshot(force = false): void {
    if (!force && this.hudTimer < 0.14) return;
    this.hudTimer = 0;

    const insideBuilding = this.buildingManager.findInsideBuilding(this.player.x, this.player.z);
    const isInside = insideBuilding !== null;
    const mainBldg = this.buildingManager.getBuildings()[0];
    const doorOpen = mainBldg ? mainBldg.doorOpen : false;
    const nearest =
      this.phase === 'playing'
        ? this.interactionManager.findClosest(this.player.x, this.player.z, this.player.yaw)
        : null;

    if (this.toast && performance.now() > this.toast.until) {
      this.toast = null;
    }

    const clock = this.getClockInfo();
    const locationLabel = isInside
      ? `Di Dalam · ${insideBuilding.blueprint.name}`
      : this.player.z >= 5 && this.player.z <= 15
        ? 'Jl. Niaga · Jalan Raya'
        : this.player.x > 8.2 && this.player.z < 2
          ? 'Area Parkir · NusaMart'
          : 'Trotoar · Jl. Niaga';

    this.callbacks.onHudUpdate({
      phase: this.phase,
      locationLabel,
      isInside,
      playerX: this.player.x,
      playerZ: this.player.z,
      isRunning: this.lastIsRunning,
      clockText: clock.text,
      dayPeriod: clock.period,
      timeMode: this.timeMode,
      business: this.businessManager.getSnapshot(doorOpen, isInside),
      activePrompt: nearest ? nearest.prompt : null,
      toast: this.toast ? { id: this.toast.id, message: this.toast.message } : null,
      quality: this.quality,
      touchMode: this.touchMode,
      muted: this.audio.isMuted(),
      fps: this.fpsValue,
      frameTimeMs: this.frameTimeMs,
      showFpsMonitor: this.showFpsMonitor,
      isFullscreen: this.isFullscreen,
      fullscreenSupported: isFullscreenSupported(),
      stageLabel: 'Tahap 1 · Prototype 3D',
    });
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.frameId = requestAnimationFrame(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    // Authentic real-time FPS & frame-time measurement (updated every ~0.4s, never every frame)
    this.fpsAccum += rawDt;
    this.fpsFrames += 1;
    if (this.fpsAccum >= 0.4) {
      this.fpsValue = Math.max(1, Math.round(this.fpsFrames / this.fpsAccum));
      this.frameTimeMs = Number(((this.fpsAccum / this.fpsFrames) * 1000).toFixed(1));
      this.fpsAccum = 0;
      this.fpsFrames = 0;
      if (this.showFpsMonitor && this.phase === 'playing') {
        this.pushHudSnapshot(true);
      }
    }

    this.elapsedSeconds += dt;

    if (this.phase === 'title') {
      this.sky.material.uniforms['time'].value = this.elapsedSeconds;
      this.worldManager.update(dt, this.camera.position.x, this.camera.position.z);
      this.buildingManager.update(dt, this.player.x, this.player.z);
      this.player.update(
        dt,
        this.thirdPersonCam.yaw,
        this.colliders,
        this.worldManager.bounds,
        ACTIVE_BUSINESS_BLUEPRINTS,
        false,
      );
      this.thirdPersonCam.updateTitleTour(dt);
    } else if (this.phase === 'playing') {
      if (this.timeMode === 'auto') {
        this.timeMinutes += dt * 0.75; // Smooth natural day-night cycle
        this.applyDayNightLighting(this.timeMinutes);
      } else {
        this.sky.material.uniforms['time'].value = this.elapsedSeconds;
      }
      this.worldManager.update(dt, this.camera.position.x, this.camera.position.z);
      this.buildingManager.update(dt, this.player.x, this.player.z, (opening) => {
        this.audio.playDoorSlide(opening);
      });

      const moveRes = this.player.update(
        dt,
        this.thirdPersonCam.yaw,
        this.colliders,
        this.worldManager.bounds,
        ACTIVE_BUSINESS_BLUEPRINTS,
        true,
      );
      this.lastIsRunning = moveRes.isRunning;

      const inside = this.buildingManager.findInsideBuilding(this.player.x, this.player.z);
      if (moveRes.stepped) {
        this.audio.playFootstep(inside !== null, moveRes.isRunning);
      }

      if (this.player.consumeInteract()) {
        this.handleInteractionAction();
      }

      this.thirdPersonCam.updateFollow(
        dt,
        this.player.x,
        this.player.y,
        this.player.z,
        this.colliders,
        inside !== null,
      );

      this.hudTimer += dt;
      this.pushHudSnapshot(false);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('resize', this.handleWindowResize);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.unsubFullscreen?.();
    this.unsubFullscreen = null;

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('wheel', this.handleWheel);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);

    this.resizeObserver?.disconnect();
    this.sky.geometry.dispose();
    this.sky.material.dispose();
    this.player.character.dispose();
    this.buildingManager.dispose();
    this.worldManager.dispose();
    this.textures.disposeAll();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
