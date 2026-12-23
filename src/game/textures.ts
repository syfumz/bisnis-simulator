import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  sidewalkBump: THREE.CanvasTexture;
  tileFloorMap: THREE.CanvasTexture;
  tileFloorBump: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  stuccoMap: THREE.CanvasTexture;
  stuccoBump: THREE.CanvasTexture;
  brickMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  makeSignTexture: (title: string, subtitle: string, bg: string, accent: string, textColor?: string) => THREE.CanvasTexture;
  makeFacadeWindowsTexture: (cols: number, rows: number, baseColor: string, glassColor: string) => THREE.CanvasTexture;
  disposeAll: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const created: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    created.push(t);
    return t;
  };

  // 1. Asphalt Road + Bump
  const [asphC, asphCtx] = createCanvas(256, 256);
  const [asphBC, asphBCtx] = createCanvas(256, 256);
  const rngA = seededRand(101);
  asphCtx.fillStyle = '#383d45';
  asphCtx.fillRect(0, 0, 256, 256);
  asphBCtx.fillStyle = '#787878';
  asphBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) {
    const x = rngA() * 256;
    const y = rngA() * 256;
    const v = 42 + Math.floor(rngA() * 34);
    asphCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    asphCtx.fillRect(x, y, 2, 2);
    const b = 85 + Math.floor(rngA() * 90);
    asphBCtx.fillStyle = `rgb(${b},${b},${b})`;
    asphBCtx.fillRect(x, y, 2, 2);
  }
  const asphaltMap = track(configureTexture(asphC, true, maxAniso, 24, 4));
  const asphaltBump = track(configureTexture(asphBC, false, maxAniso, 24, 4));

  // 2. Sidewalk Paving Stones + Bump
  const [swC, swCtx] = createCanvas(256, 256);
  const [swBC, swBCtx] = createCanvas(256, 256);
  const rngS = seededRand(202);
  swCtx.fillStyle = '#9aa0a8';
  swCtx.fillRect(0, 0, 256, 256);
  swBCtx.fillStyle = '#c8c8c8';
  swBCtx.fillRect(0, 0, 256, 256);
  const paver = 64;
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const shade = 168 + Math.floor(rngS() * 18);
      swCtx.fillStyle = `rgb(${shade},${shade - 2},${shade - 5})`;
      swCtx.fillRect(gx * paver + 2, gy * paver + 2, paver - 4, paver - 4);
      // subtle speckles
      for (let k = 0; k < 25; k++) {
        const sx = gx * paver + 3 + rngS() * (paver - 6);
        const sy = gy * paver + 3 + rngS() * (paver - 6);
        swCtx.fillStyle = rngS() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(60,60,65,0.12)';
        swCtx.fillRect(sx, sy, 2, 2);
      }
      swBCtx.strokeStyle = '#3c3c3c';
      swBCtx.lineWidth = 3;
      swBCtx.strokeRect(gx * paver + 1.5, gy * paver + 1.5, paver - 3, paver - 3);
    }
  }
  const sidewalkMap = track(configureTexture(swC, true, maxAniso, 6, 3));
  const sidewalkBump = track(configureTexture(swBC, false, maxAniso, 6, 3));

  // 3. Minimarket Interior Ceramic Tile
  const [tfC, tfCtx] = createCanvas(256, 256);
  const [tfBC, tfBCtx] = createCanvas(256, 256);
  tfCtx.fillStyle = '#e7e4dc';
  tfCtx.fillRect(0, 0, 256, 256);
  tfBCtx.fillStyle = '#e5e5e5';
  tfBCtx.fillRect(0, 0, 256, 256);
  const tile = 64;
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const alt = (gx + gy) % 2 === 0;
      tfCtx.fillStyle = alt ? '#f4f2ec' : '#e8e5dc';
      tfCtx.fillRect(gx * tile + 2, gy * tile + 2, tile - 4, tile - 4);
      tfCtx.strokeStyle = '#cbd5d0';
      tfCtx.lineWidth = 2;
      tfCtx.strokeRect(gx * tile + 1, gy * tile + 1, tile - 2, tile - 2);
      tfBCtx.strokeStyle = '#707070';
      tfBCtx.lineWidth = 2;
      tfBCtx.strokeRect(gx * tile + 1, gy * tile + 1, tile - 2, tile - 2);
    }
  }
  const tileFloorMap = track(configureTexture(tfC, true, maxAniso, 5, 4));
  const tileFloorBump = track(configureTexture(tfBC, false, maxAniso, 5, 4));

  // 4. Grass Ground Texture
  const [grC, grCtx] = createCanvas(256, 256);
  const rngG = seededRand(303);
  grCtx.fillStyle = '#5f8f54';
  grCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const x = rngG() * 256;
    const y = rngG() * 256;
    const r = 72 + Math.floor(rngG() * 35);
    const g = 122 + Math.floor(rngG() * 44);
    const b = 60 + Math.floor(rngG() * 28);
    grCtx.fillStyle = `rgb(${r},${g},${b})`;
    grCtx.fillRect(x, y, 3, 5);
  }
  const grassMap = track(configureTexture(grC, true, maxAniso, 28, 28));

  // 5. Building Stucco Wall + Bump
  const [stC, stCtx] = createCanvas(256, 256);
  const [stBC, stBCtx] = createCanvas(256, 256);
  const rngSt = seededRand(404);
  stCtx.fillStyle = '#ece9e1';
  stCtx.fillRect(0, 0, 256, 256);
  stBCtx.fillStyle = '#808080';
  stBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = rngSt() * 256;
    const y = rngSt() * 256;
    const alpha = 0.04 + rngSt() * 0.06;
    stCtx.fillStyle = rngSt() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(110,104,92,${alpha})`;
    stCtx.fillRect(x, y, 3, 3);
    const bv = 105 + Math.floor(rngSt() * 55);
    stBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    stBCtx.fillRect(x, y, 2, 2);
  }
  const stuccoMap = track(configureTexture(stC, true, maxAniso, 2, 1));
  const stuccoBump = track(configureTexture(stBC, false, maxAniso, 2, 1));

  // 6. Warm Architectural Brick Accent
  const [brC, brCtx] = createCanvas(256, 256);
  const rngB = seededRand(505);
  brCtx.fillStyle = '#c8c3ba';
  brCtx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const cols = 4;
  const bw = 256 / cols;
  const bh = 256 / rows;
  for (let ry = 0; ry < rows; ry++) {
    const offset = (ry % 2) * (bw / 2);
    for (let cx = -1; cx <= cols; cx++) {
      const rr = 166 + Math.floor(rngB() * 28);
      const gg = 102 + Math.floor(rngB() * 22);
      const bb = 78 + Math.floor(rngB() * 18);
      brCtx.fillStyle = `rgb(${rr},${gg},${bb})`;
      brCtx.fillRect(cx * bw + offset + 2, ry * bh + 2, bw - 4, bh - 4);
    }
  }
  const brickMap = track(configureTexture(brC, true, maxAniso, 2, 1));

  // 7. Radial Soft Contact Shadow Disc
  const [csC, csCtx] = createCanvas(128, 128);
  const grad = csCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 22, 32, 0.58)');
  grad.addColorStop(0.55, 'rgba(15, 22, 32, 0.25)');
  grad.addColorStop(1, 'rgba(15, 22, 32, 0)');
  csCtx.fillStyle = grad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(csC);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;
  created.push(contactShadowMap);

  const makeSignTexture = (
    title: string,
    subtitle: string,
    bg: string,
    accent: string,
    textColor = '#ffffff',
  ) => {
    const [c, ctx] = createCanvas(1024, 256);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 256);

    // Subtle horizontal trim stripes matching modern convenience store branding
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 1024, 28);
    ctx.fillRect(0, 228, 1024, 28);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(0, 28, 1024, 6);

    // Left geometric emblem badge
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(48, 62, 132, 132, 22);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.stroke();

    // Shopping bag / storefront icon inside badge
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(80, 106, 68, 60, 8);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(114, 106, 18, Math.PI, 0, false);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(96, 124, 36, 10);

    // Wordmark
    ctx.fillStyle = textColor;
    ctx.font = '800 102px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 212, 114);

    // Subtitle
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.font = '600 32px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(subtitle, 216, 182);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, maxAniso);
    tex.needsUpdate = true;
    created.push(tex);
    return tex;
  };

  const makeFacadeWindowsTexture = (
    cols: number,
    rows: number,
    baseColor: string,
    glassColor: string,
  ) => {
    const [c, ctx] = createCanvas(512, 512);
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 512, 512);

    const padX = 512 / cols;
    const padY = 512 / rows;
    for (let r = 0; r < rows; r++) {
      // Subtle floor slab line
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, r * padY, 512, 6);
      for (let col = 0; col < cols; col++) {
        const wx = col * padX + padX * 0.16;
        const wy = r * padY + padY * 0.22;
        const ww = padX * 0.68;
        const wh = padY * 0.56;

        // Frame
        ctx.fillStyle = '#334155';
        ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);

        // Glass gradient reflecting sky
        const wg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        wg.addColorStop(0, glassColor);
        wg.addColorStop(0.55, '#6da3c7');
        wg.addColorStop(1, '#36556e');
        ctx.fillStyle = wg;
        ctx.fillRect(wx, wy, ww, wh);

        // Subtle warm interior highlight on select windows
        if ((r * 3 + col * 5) % 4 === 0) {
          ctx.fillStyle = 'rgba(255, 224, 165, 0.24)';
          ctx.fillRect(wx + ww * 0.15, wy + wh * 0.35, ww * 0.7, wh * 0.55);
        }

        // Mullion divider
        ctx.fillStyle = '#475569';
        ctx.fillRect(wx + ww * 0.48, wy, 3, wh);
      }
    }
    const tex = configureTexture(c, true, maxAniso, 1, 1);
    created.push(tex);
    return tex;
  };

  return {
    asphaltMap,
    asphaltBump,
    sidewalkMap,
    sidewalkBump,
    tileFloorMap,
    tileFloorBump,
    grassMap,
    stuccoMap,
    stuccoBump,
    brickMap,
    contactShadowMap,
    makeSignTexture,
    makeFacadeWindowsTexture,
    disposeAll: () => {
      created.forEach((t) => t.dispose());
      created.length = 0;
    },
  };
}
