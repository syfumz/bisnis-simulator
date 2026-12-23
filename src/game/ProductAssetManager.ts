import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export type ProductSkuId =
  | 'air_mineral'
  | 'teh_botol'
  | 'jus_jeruk'
  | 'kaleng_soda'
  | 'kopi_kaleng'
  | 'susu_uht'
  | 'keripik_kentang'
  | 'roti_tawar'
  | 'biskuit_cokelat'
  | 'mie_instan'
  | 'sabun_cuci'
  | 'tisu_rumah';

export interface ProductPlacement {
  sku: ProductSkuId;
  x: number;
  y: number;
  z: number;
  rotY?: number;
  scale?: number;
}

export interface ProductCatalogEntry {
  sku: ProductSkuId;
  name: string;
  category: 'Minuman' | 'Dairy' | 'Camilan' | 'Roti' | 'Makanan' | 'Rumah Tangga';
  assetSource: 'procedural-fallback' | 'gltf';
  height: number;
  brand: string;
  subtitle: string;
  accentHex: string;
  bodyHex: string;
}

interface PartTemplate {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  offsetY?: number;
  offsetZ?: number;
  rotX?: number;
  rotY?: number;
}

interface ProductArchetype {
  entry: ProductCatalogEntry;
  parts: PartTemplate[];
}

const _dummy = new THREE.Object3D();
const _partMat = new THREE.Matrix4();
const _itemMat = new THREE.Matrix4();
const _posVec = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scaleVec = new THREE.Vector3();

function makeLabelCanvas(
  brand: string,
  subtitle: string,
  bg: string,
  stripe: string,
  textColor: string,
  variant: 'wrap' | 'box' | 'pouch' | 'jug' = 'wrap',
): HTMLCanvasElement {
  const w = 256;
  const h = variant === 'wrap' ? 128 : 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical paper/foil gradient sheen
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, 'rgba(0,0,0,0.08)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.14)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.02)');
  grad.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Accent graphic bands
  ctx.fillStyle = stripe;
  if (variant === 'wrap') {
    ctx.fillRect(0, 0, w, 16);
    ctx.fillRect(0, h - 18, w, 18);
  } else if (variant === 'box') {
    ctx.fillRect(0, 0, w, 46);
    ctx.fillRect(0, h - 38, w, 38);
    // Decorative emblem circle
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.56, 48, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fill();
  } else if (variant === 'pouch') {
    ctx.fillRect(0, 0, w, 28);
    ctx.fillRect(0, h - 28, w, 28);
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.56, 68, 44, -0.15, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fill();
  } else {
    ctx.fillRect(14, 16, w - 28, 36);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(24, h - 68, w - 48, 42);
  }

  // Crisp brand typography
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = variant === 'wrap' ? 'bold 34px sans-serif' : 'bold 42px sans-serif';
  ctx.fillText(brand, w / 2, variant === 'wrap' ? h * 0.44 : h * 0.34);

  ctx.font = variant === 'wrap' ? '600 16px sans-serif' : '600 20px sans-serif';
  ctx.globalAlpha = 0.92;
  ctx.fillText(subtitle, w / 2, variant === 'wrap' ? h * 0.7 : h * 0.5);
  ctx.globalAlpha = 1;

  // Tiny barcode strip on rear side / bottom corner
  ctx.fillStyle = '#ffffff';
  const bx = variant === 'wrap' ? 18 : w - 76;
  const by = variant === 'wrap' ? h - 42 : h - 32;
  ctx.fillRect(bx, by, 44, 18);
  ctx.fillStyle = '#111827';
  for (let i = 0; i < 12; i++) {
    ctx.fillRect(bx + 3 + i * 3.2, by + 2, i % 3 === 0 ? 2 : 1.1, 14);
  }

  return c;
}

function makeSubtleBumpMap(kind: 'ribbed' | 'matte' | 'foil'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 64, 64);

  if (kind === 'ribbed') {
    for (let y = 0; y < 64; y += 8) {
      ctx.fillStyle = '#c8c8c8';
      ctx.fillRect(0, y, 64, 3);
      ctx.fillStyle = '#404040';
      ctx.fillRect(0, y + 3, 64, 2);
    }
  } else if (kind === 'foil') {
    for (let i = 0; i < 140; i++) {
      const v = 90 + ((i * 53) % 85);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect((i * 19) % 64, (i * 29) % 64, 5, 2);
    }
  } else {
    for (let i = 0; i < 120; i++) {
      const v = 112 + ((i * 37) % 34);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect((i * 13) % 64, (i * 23) % 64, 3, 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * ProductAssetManager — modular registry of semi-realistic 3D retail products.
 *
 * Each SKU has its own distinct sculpted geometry (LatheGeometry bottles/cans/cups,
 * ExtrudeGeometry milk cartons/loaves/detergent jugs with handles, pillow snack bags),
 * custom UV-mapped packaging labels, and physically-based plastic/glass/metal/paper
 * materials. Renders repeated items via InstancedMesh to keep draw calls low.
 *
 * External GLB/GLTF & KTX2 assets are not bundled in this build; all SKUs cleanly
 * report `assetSource: 'procedural-fallback'` while supporting future GLB overrides.
 */
export class ProductAssetManager {
  private archetypes = new Map<ProductSkuId, ProductArchetype>();
  private disposables: Array<{ dispose: () => void }> = [];
  private externalModelUrls = new Map<ProductSkuId, string>();
  readonly ktx2Ready = false; // KTX2 transcoder not bundled in offline build

  constructor() {
    this.buildCatalog();
  }

  private track<T extends { dispose: () => void }>(res: T): T {
    this.disposables.push(res);
    return res;
  }

  private toTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
    const tex = this.track(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 4;
    return tex;
  }

  registerExternalModelUrl(sku: ProductSkuId, url: string): void {
    this.externalModelUrls.set(sku, url);
  }

  getCatalog(): ProductCatalogEntry[] {
    return Array.from(this.archetypes.values()).map((a) => ({ ...a.entry }));
  }

  getStatusSummary(): { totalSkus: number; gltfLoaded: number; proceduralFallback: number; ktx2Ready: boolean } {
    const total = this.archetypes.size;
    return {
      totalSkus: total,
      gltfLoaded: 0,
      proceduralFallback: total,
      ktx2Ready: this.ktx2Ready,
    };
  }

  private buildCatalog(): void {
    const ribbedBump = this.track(makeSubtleBumpMap('ribbed'));
    const matteBump = this.track(makeSubtleBumpMap('matte'));
    const foilBump = this.track(makeSubtleBumpMap('foil'));

    const capBlue = this.track(new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.34, metalness: 0.05 }));
    const capRed = this.track(new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.32, metalness: 0.06 }));
    const capOrange = this.track(new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.34, metalness: 0.05 }));
    const capGreen = this.track(new THREE.MeshStandardMaterial({ color: '#047857', roughness: 0.35, metalness: 0.04 }));
    const capWhite = this.track(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 }));
    const alumMat = this.track(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.24, metalness: 0.88 }));

    // 1. Air Mineral 600ml — Ribbed clear PET bottle + blue cap + wrap label
    const waterProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.052, 0.0),
      new THREE.Vector2(0.058, 0.025),
      new THREE.Vector2(0.054, 0.09),
      new THREE.Vector2(0.058, 0.145),
      new THREE.Vector2(0.054, 0.21),
      new THREE.Vector2(0.026, 0.255),
      new THREE.Vector2(0.022, 0.278),
      new THREE.Vector2(0.024, 0.292),
    ];
    const waterBottleGeo = this.track(new THREE.LatheGeometry(waterProfile, 16));
    const waterPlasticMat = this.track(
      new THREE.MeshStandardMaterial({
        color: '#bae6fd',
        roughness: 0.14,
        metalness: 0.05,
        transparent: true,
        opacity: 0.78,
        bumpMap: ribbedBump,
        bumpScale: 0.004,
      }),
    );
    const waterLabelMat = this.track(
      new THREE.MeshStandardMaterial({
        map: this.toTexture(makeLabelCanvas('BENING', 'Air Mineral 600mL', '#0ea5e9', '#0369a1', '#ffffff', 'wrap')),
        roughness: 0.34,
        metalness: 0.04,
      }),
    );
    const capGeo = this.track(new THREE.CylinderGeometry(0.024, 0.025, 0.024, 12));
    this.archetypes.set('air_mineral', {
      entry: {
        sku: 'air_mineral',
        name: 'Air Mineral 600ml',
        category: 'Minuman',
        assetSource: 'procedural-fallback',
        height: 0.31,
        brand: 'BENING',
        subtitle: '600mL',
        accentHex: '#0284c7',
        bodyHex: '#bae6fd',
      },
      parts: [
        { geometry: waterBottleGeo, material: waterPlasticMat },
        { geometry: this.track(new THREE.CylinderGeometry(0.059, 0.059, 0.088, 16, 1, true)), material: waterLabelMat, offsetY: 0.14 },
        { geometry: capGeo, material: capBlue, offsetY: 0.296 },
      ],
    });

    // 2. Teh Melati — Contoured glass-like tea bottle w/ amber liquid + cream label
    const teaProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.05, 0.0),
      new THREE.Vector2(0.056, 0.05),
      new THREE.Vector2(0.048, 0.13),
      new THREE.Vector2(0.054, 0.195),
      new THREE.Vector2(0.023, 0.255),
      new THREE.Vector2(0.023, 0.29),
    ];
    this.archetypes.set('teh_botol', {
      entry: {
        sku: 'teh_botol',
        name: 'Teh Botol Melati',
        category: 'Minuman',
        assetSource: 'procedural-fallback',
        height: 0.305,
        brand: 'MELATI',
        subtitle: 'Teh Asli',
        accentHex: '#b45309',
        bodyHex: '#78350f',
      },
      parts: [
        {
          geometry: this.track(new THREE.LatheGeometry(teaProfile, 14)),
          material: this.track(new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.12, metalness: 0.08 })),
        },
        {
          geometry: this.track(new THREE.CylinderGeometry(0.055, 0.055, 0.086, 14, 1, true)),
          material: this.track(
            new THREE.MeshStandardMaterial({
              map: this.toTexture(makeLabelCanvas('MELATI', 'Teh Harum 450mL', '#fef3c7', '#b45309', '#451a03', 'wrap')),
              roughness: 0.42,
            }),
          ),
          offsetY: 0.135,
        },
        { geometry: capGeo, material: capRed, offsetY: 0.295 },
      ],
    });

    // 3. Jus Jeruk — Tall bright citrus bottle
    this.archetypes.set('jus_jeruk', {
      entry: {
        sku: 'jus_jeruk',
        name: 'Jus Jeruk Segar',
        category: 'Minuman',
        assetSource: 'procedural-fallback',
        height: 0.305,
        brand: 'CITRUS',
        subtitle: '100% Segar',
        accentHex: '#ea580c',
        bodyHex: '#f59e0b',
      },
      parts: [
        {
          geometry: this.track(new THREE.LatheGeometry(waterProfile, 14)),
          material: this.track(new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.2, metalness: 0.04 })),
        },
        {
          geometry: this.track(new THREE.CylinderGeometry(0.06, 0.06, 0.095, 14, 1, true)),
          material: this.track(
            new THREE.MeshStandardMaterial({
              map: this.toTexture(makeLabelCanvas('CITRUS', 'Jus Jeruk 500mL', '#fff7ed', '#ea580c', '#9a3412', 'wrap')),
              roughness: 0.38,
            }),
          ),
          offsetY: 0.14,
        },
        { geometry: capGeo, material: capOrange, offsetY: 0.296 },
      ],
    });

    // 4. Kaleng Soda — Real crimped aluminum can w/ recessed top rim & metallic body
    const canProfile = [
      new THREE.Vector2(0.0, 0.008),
      new THREE.Vector2(0.042, 0.0),
      new THREE.Vector2(0.052, 0.015),
      new THREE.Vector2(0.052, 0.158),
      new THREE.Vector2(0.046, 0.178),
      new THREE.Vector2(0.047, 0.184),
      new THREE.Vector2(0.04, 0.182),
      new THREE.Vector2(0.0, 0.178),
    ];
    this.archetypes.set('kaleng_soda', {
      entry: {
        sku: 'kaleng_soda',
        name: 'Soda Sparkling',
        category: 'Minuman',
        assetSource: 'procedural-fallback',
        height: 0.185,
        brand: 'FIZZY',
        subtitle: '330mL',
        accentHex: '#dc2626',
        bodyHex: '#ef4444',
      },
      parts: [
        { geometry: this.track(new THREE.LatheGeometry(canProfile, 16)), material: alumMat },
        {
          geometry: this.track(new THREE.CylinderGeometry(0.0532, 0.0532, 0.14, 16, 1, true)),
          material: this.track(
            new THREE.MeshStandardMaterial({
              map: this.toTexture(makeLabelCanvas('FIZZY', 'Soda Segar 330mL', '#dc2626', '#fef2f2', '#ffffff', 'wrap')),
              roughness: 0.22,
              metalness: 0.72,
            }),
          ),
          offsetY: 0.088,
        },
        // Top pull-tab detail
        { geometry: this.track(new THREE.BoxGeometry(0.014, 0.006, 0.028)), material: alumMat, offsetY: 0.185, offsetZ: 0.01 },
      ],
    });

    // 5. Kopi Kaleng — Tall slim espresso aluminum can
    const coffeeCanProfile = [
      new THREE.Vector2(0.0, 0.006),
      new THREE.Vector2(0.036, 0.0),
      new THREE.Vector2(0.044, 0.014),
      new THREE.Vector2(0.044, 0.195),
      new THREE.Vector2(0.038, 0.214),
      new THREE.Vector2(0.0, 0.21),
    ];
    this.archetypes.set('kopi_kaleng', {
      entry: {
        sku: 'kopi_kaleng',
        name: 'Kopi Kaleng Latte',
        category: 'Minuman',
        assetSource: 'procedural-fallback',
        height: 0.215,
        brand: 'KOPINUSA',
        subtitle: 'Latte 240mL',
        accentHex: '#92400e',
        bodyHex: '#292524',
      },
      parts: [
        { geometry: this.track(new THREE.LatheGeometry(coffeeCanProfile, 14)), material: alumMat },
        {
          geometry: this.track(new THREE.CylinderGeometry(0.045, 0.045, 0.175, 14, 1, true)),
          material: this.track(
            new THREE.MeshStandardMaterial({
              map: this.toTexture(makeLabelCanvas('KOPI', 'Nusa Latte 240mL', '#292524', '#d97706', '#fde68a', 'wrap')),
              roughness: 0.28,
              metalness: 0.65,
            }),
          ),
          offsetY: 0.105,
        },
      ],
    });

    // 6. Susu UHT 1L — Sculpted gable-top milk carton + molded cap
    const cartonProfile = new THREE.Shape();
    cartonProfile.moveTo(-0.068, 0);
    cartonProfile.lineTo(0.068, 0);
    cartonProfile.lineTo(0.068, 0.24);
    cartonProfile.lineTo(0.012, 0.305);
    cartonProfile.lineTo(0.012, 0.325);
    cartonProfile.lineTo(-0.012, 0.325);
    cartonProfile.lineTo(-0.012, 0.305);
    cartonProfile.lineTo(-0.068, 0.24);
    cartonProfile.closePath();
    const cartonGeo = this.track(
      new THREE.ExtrudeGeometry(cartonProfile, { depth: 0.12, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 }),
    );
    cartonGeo.translate(0, 0, -0.06);
    cartonGeo.rotateY(Math.PI / 2);
    const milkTex = this.toTexture(makeLabelCanvas('SUSU', 'UHT Full Cream 1L', '#f8fafc', '#1d4ed8', '#1e3a8a', 'box'));
    this.archetypes.set('susu_uht', {
      entry: {
        sku: 'susu_uht',
        name: 'Susu UHT 1 Liter',
        category: 'Dairy',
        assetSource: 'procedural-fallback',
        height: 0.33,
        brand: 'SUSU',
        subtitle: 'Full Cream 1L',
        accentHex: '#1d4ed8',
        bodyHex: '#f8fafc',
      },
      parts: [
        {
          geometry: cartonGeo,
          material: this.track(
            new THREE.MeshStandardMaterial({
              map: milkTex,
              roughness: 0.56,
              bumpMap: matteBump,
              bumpScale: 0.002,
            }),
          ),
        },
        { geometry: this.track(new THREE.CylinderGeometry(0.018, 0.02, 0.022, 10)), material: capWhite, offsetY: 0.295, offsetZ: 0.032, rotX: 0.65 },
      ],
    });

    // 7. Keripik Kentang — Crisp foil pillow snack bag with flat crimped top/bottom seals
    const pouchGeo = this.track(new RoundedBoxGeometry(0.19, 0.255, 0.068, 2, 0.016));
    const sealGeo = this.track(new THREE.BoxGeometry(0.196, 0.022, 0.016));
    const pouchMat = this.track(
      new THREE.MeshStandardMaterial({
        map: this.toTexture(makeLabelCanvas('KRUNCH', 'Keripik Kentang', '#f59e0b', '#b91c1c', '#ffffff', 'pouch')),
        roughness: 0.3,
        metalness: 0.36,
        bumpMap: foilBump,
        bumpScale: 0.004,
      }),
    );
    this.archetypes.set('keripik_kentang', {
      entry: {
        sku: 'keripik_kentang',
        name: 'Keripik Kentang',
        category: 'Camilan',
        assetSource: 'procedural-fallback',
        height: 0.28,
        brand: 'KRUNCH',
        subtitle: 'Kentang Asli',
        accentHex: '#f59e0b',
        bodyHex: '#fbbf24',
      },
      parts: [
        { geometry: pouchGeo, material: pouchMat, offsetY: 0.14 },
        { geometry: sealGeo, material: capRed, offsetY: 0.27 },
        { geometry: sealGeo, material: capRed, offsetY: 0.012 },
      ],
    });

    // 8. Roti Tawar — Rounded dome loaf bread inside glossy bakery sleeve
    const loafShape = new THREE.Shape();
    loafShape.moveTo(-0.085, 0);
    loafShape.lineTo(0.085, 0);
    loafShape.lineTo(0.088, 0.13);
    loafShape.quadraticCurveTo(0.095, 0.21, 0.0, 0.218);
    loafShape.quadraticCurveTo(-0.095, 0.21, -0.088, 0.13);
    loafShape.closePath();
    const loafGeo = this.track(
      new THREE.ExtrudeGeometry(loafShape, { depth: 0.145, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }),
    );
    loafGeo.translate(0, 0, -0.0725);
    this.archetypes.set('roti_tawar', {
      entry: {
        sku: 'roti_tawar',
        name: 'Roti Tawar Lembut',
        category: 'Roti',
        assetSource: 'procedural-fallback',
        height: 0.23,
        brand: 'SARI ROTI',
        subtitle: 'Tawar Kupas',
        accentHex: '#d97706',
        bodyHex: '#eab308',
      },
      parts: [
        {
          geometry: loafGeo,
          material: this.track(
            new THREE.MeshStandardMaterial({
              color: '#d9a462',
              roughness: 0.78,
              bumpMap: matteBump,
              bumpScale: 0.006,
            }),
          ),
        },
        {
          geometry: this.track(new RoundedBoxGeometry(0.19, 0.1, 0.168, 2, 0.012)),
          material: this.track(
            new THREE.MeshStandardMaterial({
              map: this.toTexture(makeLabelCanvas('ROTI', 'Lembut & Segar', '#fffbeb', '#15803d', '#14532d', 'wrap')),
              roughness: 0.28,
            }),
          ),
          offsetY: 0.08,
        },
      ],
    });

    // 9. Biskuit Cokelat — Wide beveled carton box
    this.archetypes.set('biskuit_cokelat', {
      entry: {
        sku: 'biskuit_cokelat',
        name: 'Biskuit Cokelat',
        category: 'Camilan',
        assetSource: 'procedural-fallback',
        height: 0.26,
        brand: 'CHOCO',
        subtitle: 'Krim Cokelat',
        accentHex: '#7c2d12',
        bodyHex: '#451a03',
      },
      parts: [
        {
          geometry: this.track(new RoundedBoxGeometry(0.22, 0.255, 0.085, 2, 0.012)),
          material: this.track(
            new THREE.MeshStandardMaterial({
              map: this.toTexture(makeLabelCanvas('CHOCO', 'Biskuit Cokelat', '#5b2816', '#f59e0b', '#fef3c7', 'box')),
              roughness: 0.45,
              bumpMap: matteBump,
              bumpScale: 0.002,
            }),
          ),
          offsetY: 0.128,
        },
      ],
    });

    // 10. Mi Instan Cup — Flared tapered noodle cup w/ foil lid
    const cupProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.058, 0.0),
      new THREE.Vector2(0.076, 0.168),
      new THREE.Vector2(0.082, 0.175),
      new THREE.Vector2(0.075, 0.18),
      new THREE.Vector2(0.0, 0.178),
    ];
    this.archetypes.set('mie_instan', {
      entry: {
        sku: 'mie_instan',
        name: 'Mi Instan Kuah',
        category: 'Makanan',
        assetSource: 'procedural-fallback',
        height: 0.185,
        brand: 'MINUSA',
        subtitle: 'Rasa Ayam',
        accentHex: '#dc2626',
        bodyHex: '#fef2f2',
      },
      parts: [
        {
          geometry: this.track(new THREE.LatheGeometry(cupProfile, 16)),
          material: this.track(
            new THREE.MeshStandardMaterial({
              map: this.toTexture(makeLabelCanvas('MI NUSA', 'Rasa Ayam Bawang', '#fff7ed', '#dc2626', '#991b1b', 'wrap')),
              roughness: 0.62,
            }),
          ),
        },
        { geometry: this.track(new THREE.CylinderGeometry(0.082, 0.082, 0.008, 16)), material: capRed, offsetY: 0.18 },
      ],
    });

    // 11. Sabun Cuci Cair — Contoured detergent jug with hollow handle cutout + spout cap
    const jugShape = new THREE.Shape();
    jugShape.moveTo(-0.085, 0);
    jugShape.lineTo(0.085, 0);
    jugShape.lineTo(0.09, 0.19);
    jugShape.quadraticCurveTo(0.088, 0.255, 0.035, 0.275);
    jugShape.lineTo(0.035, 0.295);
    jugShape.lineTo(-0.025, 0.295);
    jugShape.lineTo(-0.025, 0.27);
    jugShape.quadraticCurveTo(-0.09, 0.255, -0.09, 0.17);
    jugShape.closePath();
    // Real handle hole cutout!
    const handleHole = new THREE.Path();
    handleHole.moveTo(-0.056, 0.145);
    handleHole.lineTo(-0.028, 0.145);
    handleHole.lineTo(-0.028, 0.228);
    handleHole.lineTo(-0.056, 0.228);
    handleHole.closePath();
    jugShape.holes.push(handleHole);
    const jugGeo = this.track(
      new THREE.ExtrudeGeometry(jugShape, { depth: 0.095, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 }),
    );
    jugGeo.translate(0, 0, -0.0475);
    this.archetypes.set('sabun_cuci', {
      entry: {
        sku: 'sabun_cuci',
        name: 'Sabun Cuci Cair',
        category: 'Rumah Tangga',
        assetSource: 'procedural-fallback',
        height: 0.33,
        brand: 'BERSIH',
        subtitle: 'Cair 800mL',
        accentHex: '#059669',
        bodyHex: '#10b981',
      },
      parts: [
        {
          geometry: jugGeo,
          material: this.track(new THREE.MeshStandardMaterial({ color: '#0d9488', roughness: 0.36, metalness: 0.05 })),
        },
        {
          geometry: this.track(new THREE.PlaneGeometry(0.115, 0.14)),
          material: this.track(
            new THREE.MeshStandardMaterial({
              map: this.toTexture(makeLabelCanvas('BERSIH', 'Deterjen 800mL', '#ecfdf5', '#047857', '#064e3b', 'jug')),
              roughness: 0.42,
              side: THREE.DoubleSide,
            }),
          ),
          offsetY: 0.11,
          offsetZ: 0.059,
        },
        { geometry: this.track(new THREE.CylinderGeometry(0.032, 0.036, 0.042, 12)), material: capGreen, offsetY: 0.315 },
      ],
    });

    // 12. Tisu Wajah — Soft rounded pack with white folded tissue tuft popping out
    this.archetypes.set('tisu_rumah', {
      entry: {
        sku: 'tisu_rumah',
        name: 'Tisu Wajah Lembut',
        category: 'Rumah Tangga',
        assetSource: 'procedural-fallback',
        height: 0.17,
        brand: 'HALUS',
        subtitle: '200 Sheets',
        accentHex: '#2563eb',
        bodyHex: '#dbeafe',
      },
      parts: [
        {
          geometry: this.track(new RoundedBoxGeometry(0.24, 0.115, 0.125, 2, 0.022)),
          material: this.track(
            new THREE.MeshStandardMaterial({
              map: this.toTexture(makeLabelCanvas('HALUS', 'Tisu 200 Lembar', '#eff6ff', '#2563eb', '#1e3a8a', 'box')),
              roughness: 0.65,
              bumpMap: matteBump,
              bumpScale: 0.002,
            }),
          ),
          offsetY: 0.058,
        },
        {
          geometry: this.track(new THREE.ConeGeometry(0.036, 0.055, 6)),
          material: this.track(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88 })),
          offsetY: 0.132,
          rotX: 0.18,
        },
      ],
    });
  }

  /**
   * Batches placements by SKU and sub-part into InstancedMeshes so 100+ sculpted
   * realistic products draw in minimal GPU draw calls while preserving full detail.
   */
  populateInstanced(parent: THREE.Group, placements: readonly ProductPlacement[]): number {
    const bySku = new Map<ProductSkuId, ProductPlacement[]>();
    for (const p of placements) {
      let arr = bySku.get(p.sku);
      if (!arr) {
        arr = [];
        bySku.set(p.sku, arr);
      }
      arr.push(p);
    }

    let instancedDrawCalls = 0;
    for (const [sku, list] of bySku.entries()) {
      const archetype = this.archetypes.get(sku);
      if (!archetype || list.length === 0) continue;

      for (const part of archetype.parts) {
        const inst = new THREE.InstancedMesh(part.geometry, part.material, list.length);
        inst.castShadow = false; // Shelf items don't need expensive shadow maps
        inst.receiveShadow = true;
        inst.frustumCulled = true;

        _dummy.position.set(0, part.offsetY ?? 0, part.offsetZ ?? 0);
        _dummy.rotation.set(part.rotX ?? 0, part.rotY ?? 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        _partMat.copy(_dummy.matrix);

        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          const s = p.scale ?? 1;
          _posVec.set(p.x, p.y, p.z);
          _euler.set(0, p.rotY ?? 0, 0);
          _quat.setFromEuler(_euler);
          _scaleVec.set(s, s, s);
          _itemMat.compose(_posVec, _quat, _scaleVec);
          _itemMat.multiply(_partMat);
          inst.setMatrixAt(i, _itemMat);
        }

        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
        parent.add(inst);
        instancedDrawCalls += 1;
      }
    }

    return instancedDrawCalls;
  }

  dispose(): void {
    this.disposables.forEach((d) => d.dispose());
    this.disposables.length = 0;
    this.archetypes.clear();
  }
}
