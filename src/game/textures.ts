import * as THREE from 'three';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface ProceduralTextureSet {
  asphalt: PbrTextureSet;
  sidewalk: PbrTextureSet;
  tileFloor: PbrTextureSet;
  stucco: PbrTextureSet;
  brick: PbrTextureSet;
  wood: PbrTextureSet;
  grass: PbrTextureSet;
  bark: PbrTextureSet;
  metal: PbrTextureSet;
  leafCardMap: THREE.CanvasTexture;
  grassTuftMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  posScreenMap: THREE.CanvasTexture;
  makeSignTexture: (
    title: string,
    subtitle: string,
    bg: string,
    accent: string,
    textColor?: string,
  ) => THREE.CanvasTexture;
  makePosterTexture: (heading: string, sub: string, bg: string, accent: string) => THREE.CanvasTexture;
  makeFacadePbr: (
    cols: number,
    rows: number,
    baseColor: string,
    glassTop: string,
    glassBot: string,
    style?: 'office' | 'apartment' | 'stone',
  ) => PbrTextureSet;
  disposeAll: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
  clamp = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (!clamp) tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Computes a tileable tangent-space Normal Map from a grayscale heightmap canvas.
 */
function heightCanvasToNormal(heightCanvas: HTMLCanvasElement, strength = 2.0): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const [outC, outCtx] = createCanvas(w, h);
  const out = outCtx.createImageData(w, h);
  const dst = out.data;

  const sample = (x: number, y: number): number => {
    const xx = ((x % w) + w) % w;
    const yy = ((y % h) + h) % h;
    return src[(yy * w + xx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const hL = sample(x - 1, y);
      const hR = sample(x + 1, y);
      const hD = sample(x, y + 1);
      const hU = sample(x, y - 1);

      const dx = (hL - hR) * strength;
      const dy = (hU - hD) * strength;
      const dz = 1.0;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);

      const i = (y * w + x) * 4;
      dst[i] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
      dst[i + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      dst[i + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      dst[i + 3] = 255;
    }
  }
  outCtx.putImageData(out, 0, 0);
  return outC;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const created: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    created.push(t);
    return t;
  };

  const makeSet = (
    albedoC: HTMLCanvasElement,
    heightC: HTMLCanvasElement,
    roughC: HTMLCanvasElement,
    rx: number,
    ry: number,
    normalStrength = 2.0,
  ): PbrTextureSet => {
    const normC = heightCanvasToNormal(heightC, normalStrength);
    return {
      map: track(configureTex(albedoC, true, maxAniso, rx, ry)),
      normalMap: track(configureTex(normC, false, maxAniso, rx, ry)),
      roughnessMap: track(configureTex(roughC, false, maxAniso, rx, ry)),
    };
  };

  // 1. REALISTIC ASPHALT (aggregate stone grain, subtle tire wear lanes, micro-cracks)
  const [asC, asCtx] = createCanvas(512, 512);
  const [asHC, asHCtx] = createCanvas(512, 512);
  const [asRC, asRCtx] = createCanvas(512, 512);
  const rngA = seededRand(101);
  asCtx.fillStyle = '#31363d';
  asCtx.fillRect(0, 0, 512, 512);
  asHCtx.fillStyle = '#7c7c7c';
  asHCtx.fillRect(0, 0, 512, 512);
  asRCtx.fillStyle = '#d8d8d8';
  asRCtx.fillRect(0, 0, 512, 512);

  // Subtle dark polished tire track bands
  for (const bandY of [130, 382]) {
    const g = asCtx.createLinearGradient(0, bandY - 56, 0, bandY + 56);
    g.addColorStop(0, 'rgba(18,22,26,0)');
    g.addColorStop(0.5, 'rgba(18,22,26,0.28)');
    g.addColorStop(1, 'rgba(18,22,26,0)');
    asCtx.fillStyle = g;
    asCtx.fillRect(0, bandY - 56, 512, 112);

    const rg = asRCtx.createLinearGradient(0, bandY - 56, 0, bandY + 56);
    rg.addColorStop(0, 'rgba(150,150,150,0)');
    rg.addColorStop(0.5, 'rgba(130,130,130,0.45)');
    rg.addColorStop(1, 'rgba(150,150,150,0)');
    asRCtx.fillStyle = rg;
    asRCtx.fillRect(0, bandY - 56, 512, 112);
  }
  for (let i = 0; i < 24000; i++) {
    const x = rngA() * 512;
    const y = rngA() * 512;
    const sz = rngA() > 0.85 ? 2 : 1.4;
    const v = 34 + Math.floor(rngA() * 44);
    asCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    asCtx.fillRect(x, y, sz, sz);
    const hv = 82 + Math.floor(rngA() * 105);
    asHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    asHCtx.fillRect(x, y, sz, sz);
    const rv = 175 + Math.floor(rngA() * 65);
    asRCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    asRCtx.fillRect(x, y, sz, sz);
  }
  // Fine weathered cracks
  asCtx.strokeStyle = 'rgba(18, 20, 24, 0.52)';
  asHCtx.strokeStyle = '#323232';
  asCtx.lineWidth = 1.4;
  asHCtx.lineWidth = 2.0;
  for (let k = 0; k < 5; k++) {
    let cx = rngA() * 512;
    let cy = rngA() * 512;
    asCtx.beginPath();
    asHCtx.beginPath();
    asCtx.moveTo(cx, cy);
    asHCtx.moveTo(cx, cy);
    for (let s = 0; s < 10; s++) {
      cx += (rngA() - 0.5) * 42;
      cy += (rngA() - 0.5) * 28;
      asCtx.lineTo(cx, cy);
      asHCtx.lineTo(cx, cy);
    }
    asCtx.stroke();
    asHCtx.stroke();
  }
  const asphalt = makeSet(asC, asHC, asRC, 22, 2, 2.2);

  // 2. ARCHITECTURAL SIDEWALK PAVERS (interlocking granite slabs with crevice AO)
  const [swC, swCtx] = createCanvas(512, 512);
  const [swHC, swHCtx] = createCanvas(512, 512);
  const [swRC, swRCtx] = createCanvas(512, 512);
  const rngS = seededRand(202);
  swCtx.fillStyle = '#5f646b';
  swCtx.fillRect(0, 0, 512, 512);
  swHCtx.fillStyle = '#242424';
  swHCtx.fillRect(0, 0, 512, 512);
  swRCtx.fillStyle = '#ececec';
  swRCtx.fillRect(0, 0, 512, 512);

  const pRows = 8;
  const pCols = 4;
  const pw = 512 / pCols;
  const ph = 512 / pRows;
  for (let ry = 0; ry < pRows; ry++) {
    const off = (ry % 2) * (pw / 2);
    for (let cx = -1; cx <= pCols; cx++) {
      const px = cx * pw + off;
      const py = ry * ph;
      const tone = 160 + Math.floor(rngS() * 26);
      const warm = Math.floor(rngS() * 10);
      swCtx.fillStyle = `rgb(${tone + warm},${tone + Math.floor(warm * 0.5)},${tone - 4})`;
      swCtx.fillRect(px + 3, py + 3, pw - 6, ph - 6);
      // Inner subtle bevel highlight
      swCtx.strokeStyle = 'rgba(255,255,255,0.16)';
      swCtx.lineWidth = 2;
      swCtx.strokeRect(px + 4, py + 4, pw - 8, ph - 8);

      const hv = 190 + Math.floor(rngS() * 35);
      swHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      swHCtx.fillRect(px + 4, py + 4, pw - 8, ph - 8);

      const rv = 175 + Math.floor(rngS() * 48);
      swRCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      swRCtx.fillRect(px + 3, py + 3, pw - 6, ph - 6);

      // Granite speckles
      for (let sp = 0; sp < 40; sp++) {
        const sx = px + 5 + rngS() * (pw - 10);
        const sy = py + 5 + rngS() * (ph - 10);
        swCtx.fillStyle = rngS() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(52,58,64,0.16)';
        swCtx.fillRect(sx, sy, 2, 2);
      }
    }
  }
  const sidewalk = makeSet(swC, swHC, swRC, 8, 3, 2.8);

  // 3. POLISHED PORCELAIN INTERIOR FLOOR TILES (glossy tiles + matte grout!)
  const [tfC, tfCtx] = createCanvas(512, 512);
  const [tfHC, tfHCtx] = createCanvas(512, 512);
  const [tfRC, tfRCtx] = createCanvas(512, 512);
  const rngT = seededRand(303);
  tfCtx.fillStyle = '#9aa1a4';
  tfCtx.fillRect(0, 0, 512, 512);
  tfHCtx.fillStyle = '#404040';
  tfHCtx.fillRect(0, 0, 512, 512);
  tfRCtx.fillStyle = '#e0e0e0';
  tfRCtx.fillRect(0, 0, 512, 512);

  const tsz = 128;
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const tx = gx * tsz;
      const ty = gy * tsz;
      const alt = (gx + gy) % 2 === 0;
      tfCtx.fillStyle = alt ? '#e9e5dc' : '#ded9cf';
      tfCtx.fillRect(tx + 3, ty + 3, tsz - 6, tsz - 6);
      // Soft marble veining
      tfCtx.strokeStyle = 'rgba(130, 126, 118, 0.14)';
      tfCtx.lineWidth = 2;
      tfCtx.beginPath();
      tfCtx.moveTo(tx + 8, ty + rngT() * tsz);
      tfCtx.bezierCurveTo(
        tx + tsz * 0.35,
        ty + rngT() * tsz,
        tx + tsz * 0.7,
        ty + rngT() * tsz,
        tx + tsz - 8,
        ty + rngT() * tsz,
      );
      tfCtx.stroke();

      tfHCtx.fillStyle = '#e8e8e8';
      tfHCtx.fillRect(tx + 4, ty + 4, tsz - 8, tsz - 8);
      // Low roughness = crisp showroom reflection on tiles!
      tfRCtx.fillStyle = '#383838';
      tfRCtx.fillRect(tx + 4, ty + 4, tsz - 8, tsz - 8);
    }
  }
  const tileFloor = makeSet(tfC, tfHC, tfRC, 5, 4, 2.4);

  // 4. TROWELED MINERAL STUCCO
  const [stC, stCtx] = createCanvas(512, 512);
  const [stHC, stHCtx] = createCanvas(512, 512);
  const [stRC, stRCtx] = createCanvas(512, 512);
  const rngSt = seededRand(404);
  stCtx.fillStyle = '#e7e3da';
  stCtx.fillRect(0, 0, 512, 512);
  stHCtx.fillStyle = '#808080';
  stHCtx.fillRect(0, 0, 512, 512);
  stRCtx.fillStyle = '#d4d4d4';
  stRCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = rngSt() * 512;
    const y = rngSt() * 512;
    const r = 2 + rngSt() * 6;
    const alpha = 0.03 + rngSt() * 0.05;
    stCtx.fillStyle = rngSt() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(110,104,95,${alpha})`;
    stCtx.fillRect(x, y, r, r * 0.7);
    const hv = 100 + Math.floor(rngSt() * 64);
    stHCtx.fillStyle = `rgba(${hv},${hv},${hv},0.45)`;
    stHCtx.fillRect(x, y, r, r * 0.7);
  }
  const stucco = makeSet(stC, stHC, stRC, 2, 1, 1.5);

  // 5. ARCHITECTURAL TERRACOTTA BRICK
  const [brC, brCtx] = createCanvas(512, 512);
  const [brHC, brHCtx] = createCanvas(512, 512);
  const [brRC, brRCtx] = createCanvas(512, 512);
  const rngB = seededRand(505);
  brCtx.fillStyle = '#9b958b';
  brCtx.fillRect(0, 0, 512, 512);
  brHCtx.fillStyle = '#202020';
  brHCtx.fillRect(0, 0, 512, 512);
  brRCtx.fillStyle = '#f0f0f0';
  brRCtx.fillRect(0, 0, 512, 512);
  const bRows = 12;
  const bCols = 6;
  const bw = 512 / bCols;
  const bh = 512 / bRows;
  for (let ry = 0; ry < bRows; ry++) {
    const off = (ry % 2) * (bw / 2);
    for (let cx = -1; cx <= bCols; cx++) {
      const bx = cx * bw + off;
      const by = ry * bh;
      const rr = 148 + Math.floor(rngB() * 38);
      const gg = 78 + Math.floor(rngB() * 28);
      const bb = 58 + Math.floor(rngB() * 22);
      brCtx.fillStyle = `rgb(${rr},${gg},${bb})`;
      brCtx.fillRect(bx + 3, by + 3, bw - 6, bh - 6);
      // Slight weathering blotches
      for (let d = 0; d < 14; d++) {
        brCtx.fillStyle = rngB() > 0.5 ? 'rgba(0,0,0,0.09)' : 'rgba(255,235,215,0.08)';
        brCtx.fillRect(bx + 4 + rngB() * (bw - 12), by + 4 + rngB() * (bh - 10), 8, 5);
      }
      brHCtx.fillStyle = `rgb(${180 + Math.floor(rngB() * 40)},${180 + Math.floor(rngB() * 40)},${180 + Math.floor(rngB() * 40)})`;
      brHCtx.fillRect(bx + 4, by + 4, bw - 8, bh - 8);
      const rv = 185 + Math.floor(rngB() * 45);
      brRCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      brRCtx.fillRect(bx + 3, by + 3, bw - 6, bh - 6);
    }
  }
  const brick = makeSet(brC, brHC, brRC, 2, 1.5, 3.0);

  // 6. WARM CEDAR / WALNUT WOOD PLANKS
  const [wdC, wdCtx] = createCanvas(512, 512);
  const [wdHC, wdHCtx] = createCanvas(512, 512);
  const [wdRC, wdRCtx] = createCanvas(512, 512);
  const rngW = seededRand(606);
  for (let p = 0; p < 8; p++) {
    const py = p * 64;
    const baseR = 138 + Math.floor(rngW() * 26);
    const baseG = 92 + Math.floor(rngW() * 20);
    const baseB = 56 + Math.floor(rngW() * 14);
    wdCtx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
    wdCtx.fillRect(0, py, 512, 62);
    wdCtx.fillStyle = '#3f2818';
    wdCtx.fillRect(0, py + 62, 512, 2);

    wdHCtx.fillStyle = '#c8c8c8';
    wdHCtx.fillRect(0, py, 512, 61);
    wdHCtx.fillStyle = '#202020';
    wdHCtx.fillRect(0, py + 61, 512, 3);

    wdRCtx.fillStyle = '#a0a0a0';
    wdRCtx.fillRect(0, py, 512, 64);

    // Fine wood grain streaks
    for (let s = 0; s < 32; s++) {
      const sy = py + rngW() * 60;
      wdCtx.fillStyle = rngW() > 0.5 ? 'rgba(65,38,18,0.18)' : 'rgba(220,175,128,0.12)';
      wdCtx.fillRect(0, sy, 512, 1.5 + rngW() * 1.5);
      wdHCtx.fillStyle = rngW() > 0.5 ? 'rgba(90,90,90,0.22)' : 'rgba(230,230,230,0.2)';
      wdHCtx.fillRect(0, sy, 512, 1.5);
    }
  }
  const wood = makeSet(wdC, wdHC, wdRC, 2, 1, 1.9);

  // 7. NATURAL PARK GRASS (varied organic patches)
  const [grC, grCtx] = createCanvas(512, 512);
  const [grHC, grHCtx] = createCanvas(512, 512);
  const [grRC, grRCtx] = createCanvas(512, 512);
  const rngG = seededRand(707);
  grCtx.fillStyle = '#4f7a3f';
  grCtx.fillRect(0, 0, 512, 512);
  grHCtx.fillStyle = '#808080';
  grHCtx.fillRect(0, 0, 512, 512);
  grRCtx.fillStyle = '#ececec';
  grRCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 45; i++) {
    const px = rngG() * 512;
    const py = rngG() * 512;
    const rad = 28 + rngG() * 65;
    const g = grCtx.createRadialGradient(px, py, 2, px, py, rad);
    const warm = rngG() > 0.5;
    g.addColorStop(0, warm ? 'rgba(104,142,68,0.28)' : 'rgba(56,92,46,0.28)');
    g.addColorStop(1, 'rgba(79,122,63,0)');
    grCtx.fillStyle = g;
    grCtx.fillRect(0, 0, 512, 512);
  }
  for (let i = 0; i < 16000; i++) {
    const x = rngG() * 512;
    const y = rngG() * 512;
    const r = 56 + Math.floor(rngG() * 44);
    const g = 98 + Math.floor(rngG() * 56);
    const b = 42 + Math.floor(rngG() * 28);
    grCtx.fillStyle = `rgb(${r},${g},${b})`;
    grCtx.fillRect(x, y, 2, 5);
    const hv = 85 + Math.floor(rngG() * 110);
    grHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    grHCtx.fillRect(x, y, 2, 4);
  }
  const grass = makeSet(grC, grHC, grRC, 28, 28, 1.8);

  // 8. TREE BARK
  const [bkC, bkCtx] = createCanvas(256, 256);
  const [bkHC, bkHCtx] = createCanvas(256, 256);
  const [bkRC, bkRCtx] = createCanvas(256, 256);
  const rngK = seededRand(808);
  bkCtx.fillStyle = '#533e2e';
  bkCtx.fillRect(0, 0, 256, 256);
  bkHCtx.fillStyle = '#707070';
  bkHCtx.fillRect(0, 0, 256, 256);
  bkRCtx.fillStyle = '#ececec';
  bkRCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = rngK() * 256;
    const y = rngK() * 256;
    const w = 3 + rngK() * 7;
    const h = 18 + rngK() * 42;
    const shade = 55 + Math.floor(rngK() * 42);
    bkCtx.fillStyle = `rgb(${shade + 22},${shade + 6},${shade - 10})`;
    bkCtx.fillRect(x, y, w, h);
    const hv = 40 + Math.floor(rngK() * 185);
    bkHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    bkHCtx.fillRect(x, y, w, h);
  }
  const bark = makeSet(bkC, bkHC, bkRC, 1, 2, 3.2);

  // 9. BRUSHED ANODIZED METAL
  const [mtC, mtCtx] = createCanvas(256, 256);
  const [mtHC, mtHCtx] = createCanvas(256, 256);
  const [mtRC, mtRCtx] = createCanvas(256, 256);
  const rngM = seededRand(909);
  mtCtx.fillStyle = '#38414e';
  mtCtx.fillRect(0, 0, 256, 256);
  mtHCtx.fillStyle = '#808080';
  mtHCtx.fillRect(0, 0, 256, 256);
  mtRCtx.fillStyle = '#606060';
  mtRCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const d = Math.floor((rngM() - 0.5) * 16);
    mtCtx.fillStyle = `rgb(${56 + d},${65 + d},${78 + d})`;
    mtCtx.fillRect(0, y, 256, 1);
    const rv = 78 + Math.floor(rngM() * 40);
    mtRCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    mtRCtx.fillRect(0, y, 256, 1);
  }
  const metal = makeSet(mtC, mtHC, mtRC, 1, 1, 0.9);

  // 10. BOTANICAL LEAF CLUSTER ALPHA CARD (creates lush airy natural canopies!)
  const [lfC, lfCtx] = createCanvas(256, 256);
  const rngL = seededRand(1111);
  lfCtx.clearRect(0, 0, 256, 256);
  // Delicate twig stems
  lfCtx.strokeStyle = '#4e3b28';
  lfCtx.lineWidth = 4;
  lfCtx.beginPath();
  lfCtx.moveTo(128, 224);
  lfCtx.quadraticCurveTo(120, 148, 128, 60);
  lfCtx.stroke();
  for (let i = 0; i < 42; i++) {
    const angle = (i / 42) * Math.PI * 2 + rngL() * 0.25;
    const dist = 16 + rngL() * 76;
    const lx = 128 + Math.cos(angle) * dist * 1.05;
    const ly = 128 + Math.sin(angle) * dist * 0.92;
    const rw = 16 + rngL() * 14;
    const rh = 26 + rngL() * 18;
    const rot = Math.atan2(ly - 128, lx - 128) + Math.PI / 2 + (rngL() - 0.5) * 0.5;

    lfCtx.save();
    lfCtx.translate(lx, ly);
    lfCtx.rotate(rot);
    const gr = 54 + Math.floor(rngL() * 44);
    const gg = 104 + Math.floor(rngL() * 62);
    const gb = 38 + Math.floor(rngL() * 28);
    const lg = lfCtx.createLinearGradient(0, -rh, 0, rh);
    lg.addColorStop(0, `rgb(${gr + 22},${gg + 26},${gb + 12})`);
    lg.addColorStop(1, `rgb(${gr - 14},${gg - 20},${gb - 10})`);
    lfCtx.fillStyle = lg;
    lfCtx.beginPath();
    lfCtx.moveTo(0, -rh);
    lfCtx.quadraticCurveTo(rw, -rh * 0.2, 0, rh);
    lfCtx.quadraticCurveTo(-rw, -rh * 0.2, 0, -rh);
    lfCtx.closePath();
    lfCtx.fill();
    // Leaf mid-vein highlight
    lfCtx.strokeStyle = `rgba(${gr + 44},${gg + 48},${gb + 24},0.45)`;
    lfCtx.lineWidth = 1.6;
    lfCtx.beginPath();
    lfCtx.moveTo(0, -rh * 0.72);
    lfCtx.lineTo(0, rh * 0.78);
    lfCtx.stroke();
    lfCtx.restore();
  }
  const leafCardMap = track(configureTex(lfC, true, maxAniso, 1, 1, true));

  // 11. GRASS TUFT ALPHA CARD (for instanced lawn detail!)
  const [gtC, gtCtx] = createCanvas(128, 128);
  const rngGT = seededRand(1212);
  gtCtx.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 16; i++) {
    const bx = 24 + rngGT() * 80;
    const h = 58 + rngGT() * 58;
    const lean = (rngGT() - 0.5) * 44;
    const lg = gtCtx.createLinearGradient(bx, 128, bx + lean, 128 - h);
    lg.addColorStop(0, '#365e2d');
    lg.addColorStop(0.65, '#598d44');
    lg.addColorStop(1, '#84b55f');
    gtCtx.fillStyle = lg;
    gtCtx.beginPath();
    gtCtx.moveTo(bx - 4, 128);
    gtCtx.quadraticCurveTo(bx + lean * 0.4, 128 - h * 0.55, bx + lean, 128 - h);
    gtCtx.quadraticCurveTo(bx + lean * 0.4 + 4, 128 - h * 0.55, bx + 4, 128);
    gtCtx.closePath();
    gtCtx.fill();
  }
  const grassTuftMap = track(configureTex(gtC, true, maxAniso, 1, 1, true));

  // 12. Radial Contact Shadow
  const [csC, csCtx] = createCanvas(128, 128);
  const grad = csCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(12, 18, 28, 0.62)');
  grad.addColorStop(0.55, 'rgba(12, 18, 28, 0.28)');
  grad.addColorStop(1, 'rgba(12, 18, 28, 0)');
  csCtx.fillStyle = grad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = track(configureTex(csC, true, maxAniso, 1, 1, true));

  // 13. POS Monitor Live UI Canvas Texture
  const [posC, posCtx] = createCanvas(256, 160);
  posCtx.fillStyle = '#0f172a';
  posCtx.fillRect(0, 0, 256, 160);
  posCtx.fillStyle = '#0f766e';
  posCtx.fillRect(0, 0, 256, 28);
  posCtx.fillStyle = '#f8fafc';
  posCtx.font = 'bold 14px sans-serif';
  posCtx.fillText('POS · NusaMart', 12, 19);
  for (let r = 0; r < 4; r++) {
    posCtx.fillStyle = r % 2 === 0 ? '#1e293b' : '#263449';
    posCtx.fillRect(10, 38 + r * 20, 152, 16);
    posCtx.fillStyle = '#cbd5e1';
    posCtx.fillRect(16, 44 + r * 20, 80, 4);
    posCtx.fillStyle = '#38bdf8';
    posCtx.fillRect(128, 44 + r * 20, 26, 4);
  }
  posCtx.fillStyle = '#f59e0b';
  posCtx.fillRect(172, 38, 74, 48);
  posCtx.fillStyle = '#0f172a';
  posCtx.font = 'bold 13px monospace';
  posCtx.fillText('SIAP', 192, 66);
  posCtx.fillStyle = '#10b981';
  posCtx.fillRect(172, 94, 74, 52);
  posCtx.fillStyle = '#0f172a';
  posCtx.font = 'bold 12px monospace';
  posCtx.fillText('BAYAR', 186, 124);
  const posScreenMap = track(configureTex(posC, true, maxAniso, 1, 1, true));

  const makeSignTexture = (
    title: string,
    subtitle: string,
    bg: string,
    accent: string,
    textColor = '#ffffff',
  ) => {
    const [c, ctx] = createCanvas(1024, 256);
    const bgGrad = ctx.createLinearGradient(0, 0, 0, 256);
    bgGrad.addColorStop(0, bg);
    bgGrad.addColorStop(1, '#092d2a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1024, 256);

    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 1024, 20);
    ctx.fillRect(0, 236, 1024, 20);

    // Subtle metallic trim bevel
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, 20, 1024, 4);

    // Emblem
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(46, 58, 138, 138, 22);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 7;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(80, 104, 70, 62, 8);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(115, 104, 19, Math.PI, 0, false);
    ctx.stroke();
    ctx.fillStyle = bg;
    ctx.fillRect(96, 124, 38, 10);

    ctx.fillStyle = textColor;
    ctx.font = '800 104px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 214, 114);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.font = '600 30px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(subtitle, 218, 182);

    return track(configureTex(c, true, maxAniso, 1, 1, true));
  };

  const makePosterTexture = (heading: string, sub: string, bg: string, accent: string) => {
    const [c, ctx] = createCanvas(256, 384);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 384);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 256, 110);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 36px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(heading, 20, 68);
    ctx.fillStyle = '#1e293b';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(sub, 20, 168);
    ctx.fillStyle = accent;
    ctx.fillRect(20, 200, 120, 10);
    ctx.fillStyle = 'rgba(30,41,59,0.22)';
    ctx.beginPath();
    ctx.arc(128, 300, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 28px monospace';
    ctx.fillText('%', 118, 310);
    return track(configureTex(c, true, maxAniso, 1, 1, true));
  };

  const makeFacadePbr = (
    cols: number,
    rows: number,
    baseColor: string,
    glassTop: string,
    glassBot: string,
    style: 'office' | 'apartment' | 'stone' = 'office',
  ): PbrTextureSet => {
    const [c, ctx] = createCanvas(512, 512);
    const [hc, hctx] = createCanvas(512, 512);
    const [rc, rctx] = createCanvas(512, 512);

    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 512, 512);
    hctx.fillStyle = '#d8d8d8';
    hctx.fillRect(0, 0, 512, 512);
    rctx.fillStyle = style === 'office' ? '#8c8c8c' : '#d8d8d8';
    rctx.fillRect(0, 0, 512, 512);

    const padX = 512 / cols;
    const padY = 512 / rows;
    const rngF = seededRand(cols * 97 + rows * 31);

    for (let r = 0; r < rows; r++) {
      // Concrete spandrel slab band
      ctx.fillStyle = style === 'office' ? 'rgba(20,30,44,0.22)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, r * padY, 512, 10);
      hctx.fillStyle = '#f2f2f2';
      hctx.fillRect(0, r * padY, 512, 10);

      for (let col = 0; col < cols; col++) {
        const marginX = style === 'office' ? padX * 0.08 : padX * 0.17;
        const marginY = style === 'office' ? padY * 0.14 : padY * 0.22;
        const wx = col * padX + marginX;
        const wy = r * padY + marginY;
        const ww = padX - marginX * 2;
        const wh = padY - marginY * 2;

        // Recessed stone / metal sill + frame
        ctx.fillStyle = style === 'stone' ? '#475569' : '#263240';
        ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
        hctx.fillStyle = '#383838';
        hctx.fillRect(wx, wy, ww, wh);

        // Reflective glass gradient
        const wg = ctx.createLinearGradient(wx, wy, wx + ww * 0.4, wy + wh);
        wg.addColorStop(0, glassTop);
        wg.addColorStop(0.5, glassBot);
        wg.addColorStop(1, '#1d3345');
        ctx.fillStyle = wg;
        ctx.fillRect(wx, wy, ww, wh);

        // Interior curtains / warm desk glow on scattered rooms
        const roll = rngF();
        if (roll < 0.28) {
          ctx.fillStyle = 'rgba(255, 214, 145, 0.34)';
          ctx.fillRect(wx + ww * 0.12, wy + wh * 0.32, ww * 0.76, wh * 0.62);
        } else if (roll < 0.48) {
          ctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
          ctx.fillRect(wx, wy, ww * 0.3, wh);
        }

        // Glass mirror-smoothness in roughnessMap!
        rctx.fillStyle = '#181818';
        rctx.fillRect(wx, wy, ww, wh);

        // Vertical mullion
        ctx.fillStyle = '#334155';
        ctx.fillRect(wx + ww * 0.49, wy, 3, wh);
        if (style === 'office') {
          ctx.fillRect(wx, wy + wh * 0.62, ww, 2);
        }
        // Bright sill bottom lip
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(wx - 4, wy + wh + 2, ww + 8, 4);
      }
    }

    return makeSet(c, hc, rc, 1, 1, 2.5);
  };

  return {
    asphalt,
    sidewalk,
    tileFloor,
    stucco,
    brick,
    wood,
    grass,
    bark,
    metal,
    leafCardMap,
    grassTuftMap,
    contactShadowMap,
    posScreenMap,
    makeSignTexture,
    makePosterTexture,
    makeFacadePbr,
    disposeAll: () => {
      created.forEach((t) => t.dispose());
      created.length = 0;
    },
  };
}
