import * as THREE from 'three';

export interface TextureBundle {
  cobbleMap: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  stoneWallMap: THREE.CanvasTexture;
  stoneWallBump: THREE.CanvasTexture;
  woodPlankMap: THREE.CanvasTexture;
  plasterMap: THREE.CanvasTexture;
  roofSlateMap: THREE.CanvasTexture;
  cryptFloorMap: THREE.CanvasTexture;
  cryptWallMap: THREE.CanvasTexture;
  grassNightMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  maxAniso: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  // Smooth 2002-2005 bilinear filtering with anisotropic sharpening
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = maxAniso;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function drawStoneBlock(
  ctx: CanvasRenderingContext2D,
  bCtx: CanvasRenderingContext2D | null,
  x: number,
  y: number,
  w: number,
  h: number,
  baseShade: number,
  blueBias: number,
  seed: number
): void {
  // Subtle rounded bevel stone face
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(
    0,
    `rgb(${baseShade + 14}, ${baseShade + 13}, ${baseShade + 12 + blueBias})`
  );
  grad.addColorStop(
    0.55,
    `rgb(${baseShade}, ${baseShade + 1}, ${baseShade + blueBias})`
  );
  grad.addColorStop(
    1,
    `rgb(${Math.max(12, baseShade - 14)}, ${Math.max(12, baseShade - 14)}, ${Math.max(14, baseShade - 10 + blueBias)})`
  );
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // Top & left highlight bevel
  ctx.fillStyle = 'rgba(220, 228, 245, 0.16)';
  ctx.fillRect(x + 1, y + 1, w - 2, 2);
  ctx.fillRect(x + 1, y + 1, 2, h - 2);

  // Bottom & right shadow bevel
  ctx.fillStyle = 'rgba(6, 8, 14, 0.35)';
  ctx.fillRect(x + 1, y + h - 3, w - 2, 2);
  ctx.fillRect(x + w - 3, y + 1, 2, h - 2);

  // Surface grain & micro-cracks
  for (let i = 0; i < 6; i++) {
    const px = x + 3 + hash2d(seed + i, 1.7) * Math.max(2, w - 8);
    const py = y + 3 + hash2d(seed + i, 9.3) * Math.max(2, h - 8);
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(10,12,18,0.18)';
    ctx.fillRect(px, py, 3 + hash2d(i, seed) * 4, 2);
  }

  if (hash2d(seed, 42.1) > 0.72) {
    ctx.strokeStyle = 'rgba(10, 12, 16, 0.38)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.25, y + h * 0.25);
    ctx.lineTo(x + w * 0.55, y + h * 0.52);
    ctx.lineTo(x + w * 0.48, y + h * 0.78);
    ctx.stroke();
  }

  if (bCtx) {
    const bv = Math.min(240, Math.floor(135 + hash2d(seed, 3.1) * 75));
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x + 1, y + 1, w - 2, h - 2);
  }
}

export function createProceduralTextures(
  renderer: THREE.WebGLRenderer
): TextureBundle {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const created: THREE.CanvasTexture[] = [];

  const register = (
    canvas: HTMLCanvasElement,
    isColor: boolean,
    rx: number,
    ry: number
  ) => {
    const t = finalizeTexture(canvas, isColor, rx, ry, maxAniso);
    created.push(t);
    return t;
  };

  // 1. Cobblestone Courtyard (256x256, Color + Bump)
  const [cobbleC, cobbleCtx] = makeCanvas(256);
  const [cobbleBC, cobbleBCtx] = makeCanvas(256);
  cobbleCtx.fillStyle = '#1b1e26';
  cobbleCtx.fillRect(0, 0, 256, 256);
  cobbleBCtx.fillStyle = '#1a1a1a';
  cobbleBCtx.fillRect(0, 0, 256, 256);

  const cRows = 8;
  const cCols = 6;
  const cH = 256 / cRows;
  const cW = 256 / cCols;
  for (let r = 0; r < cRows; r++) {
    const offset = (r % 2) * (cW * 0.5);
    for (let c = -1; c <= cCols; c++) {
      const h = hash2d(c + 10, r + 20);
      const shade = Math.floor(58 + h * 26);
      const x = c * cW + offset + 2;
      const y = r * cH + 2;
      drawStoneBlock(cobbleCtx, cobbleBCtx, x, y, cW - 4, cH - 4, shade, 9, c * 17 + r * 31);
      if (h > 0.78) {
        cobbleCtx.fillStyle = 'rgba(38, 56, 40, 0.35)';
        cobbleCtx.fillRect(x + 2, y + cH - 9, 9, 4);
      }
    }
  }

  // 2. Medieval Town Stone Wall (256x256, Color + Bump)
  const [wallC, wallCtx] = makeCanvas(256);
  const [wallBC, wallBCtx] = makeCanvas(256);
  wallCtx.fillStyle = '#181a21';
  wallCtx.fillRect(0, 0, 256, 256);
  wallBCtx.fillStyle = '#181818';
  wallBCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 6; r++) {
    const bh = 256 / 6;
    const bw = 256 / 4;
    const off = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= 4; c++) {
      const h = hash2d(c * 3, r * 7);
      const base = Math.floor(66 + h * 28);
      const x = c * bw + off + 2;
      const y = r * bh + 2;
      drawStoneBlock(wallCtx, wallBCtx, x, y, bw - 4, bh - 4, base, 6, c * 23 + r * 11);
      if (h > 0.68) {
        wallCtx.fillStyle = 'rgba(42, 62, 42, 0.45)';
        wallCtx.fillRect(x + 5, y + bh - 11, 14, 6);
      }
    }
  }

  // 3. Weathered Wood Planks (256x256)
  const [woodC, woodCtx] = makeCanvas(256);
  woodCtx.fillStyle = '#24150c';
  woodCtx.fillRect(0, 0, 256, 256);
  const plankCount = 6;
  const plankH = 256 / plankCount;
  for (let p = 0; p < plankCount; p++) {
    const py = p * plankH;
    const h = hash2d(p, 91);
    const r = Math.floor(84 + h * 26);
    const g = Math.floor(52 + h * 18);
    const b = Math.floor(30 + h * 10);
    const pGrad = woodCtx.createLinearGradient(0, py, 0, py + plankH);
    pGrad.addColorStop(0, `rgb(${r + 10},${g + 6},${b + 4})`);
    pGrad.addColorStop(0.5, `rgb(${r},${g},${b})`);
    pGrad.addColorStop(1, `rgb(${r - 12},${g - 8},${b - 5})`);
    woodCtx.fillStyle = pGrad;
    woodCtx.fillRect(0, py + 2, 256, plankH - 4);

    // Grain streaks & knots
    woodCtx.fillStyle = 'rgba(26, 13, 6, 0.28)';
    for (let s = 0; s < 10; s++) {
      const sy = py + 5 + s * 3.5;
      const sx = Math.floor(hash2d(s, p) * 140);
      woodCtx.fillRect(sx, sy, 85 + hash2d(p, s) * 60, 1.5);
    }
    // Iron nail heads near plank joints
    const jointX = Math.floor(40 + hash2d(p, 13) * 160);
    woodCtx.fillStyle = 'rgba(18, 10, 6, 0.7)';
    woodCtx.fillRect(jointX, py + 2, 2, plankH - 4);
    woodCtx.fillStyle = '#1b1d22';
    woodCtx.fillRect(jointX - 6, py + 8, 3, 3);
    woodCtx.fillRect(jointX + 5, py + plankH - 12, 3, 3);
  }

  // 4. Tavern Half-Timber Plaster (256x256)
  const [plasterC, plasterCtx] = makeCanvas(256);
  plasterCtx.fillStyle = '#c9bda4';
  plasterCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const h = hash2d(x, y);
      const v = Math.floor(176 + h * 26);
      plasterCtx.fillStyle = `rgb(${v}, ${v - 11}, ${v - 28})`;
      plasterCtx.fillRect(x, y, 4, 4);
    }
  }
  // Darker weathering near lower wall
  const pWeath = plasterCtx.createLinearGradient(0, 0, 0, 256);
  pWeath.addColorStop(0, 'rgba(0,0,0,0)');
  pWeath.addColorStop(0.75, 'rgba(35,28,20,0.08)');
  pWeath.addColorStop(1, 'rgba(25,20,14,0.32)');
  plasterCtx.fillStyle = pWeath;
  plasterCtx.fillRect(0, 0, 256, 256);

  // Dark oak beams + diagonal Tudor cross-bracing
  plasterCtx.fillStyle = '#3b2416';
  plasterCtx.fillRect(0, 0, 256, 18);
  plasterCtx.fillRect(0, 234, 256, 22);
  plasterCtx.fillRect(0, 0, 18, 256);
  plasterCtx.fillRect(238, 0, 18, 256);
  plasterCtx.fillRect(120, 0, 16, 256);
  plasterCtx.strokeStyle = '#3b2416';
  plasterCtx.lineWidth = 12;
  plasterCtx.beginPath();
  plasterCtx.moveTo(14, 240);
  plasterCtx.lineTo(124, 14);
  plasterCtx.moveTo(242, 240);
  plasterCtx.lineTo(132, 14);
  plasterCtx.stroke();

  // 5. Roof Slate Shingles (256x256)
  const [roofC, roofCtx] = makeCanvas(256);
  roofCtx.fillStyle = '#171c26';
  roofCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 10; r++) {
    const sh = 256 / 10;
    const sw = 256 / 8;
    const off = (r % 2) * (sw * 0.5);
    for (let c = -1; c <= 8; c++) {
      const h = hash2d(c + 5, r + 5);
      const s = Math.floor(38 + h * 26);
      const x = c * sw + off + 1;
      const y = r * sh + 1;
      roofCtx.fillStyle = `rgb(${s}, ${s + 7}, ${s + 20})`;
      roofCtx.fillRect(x, y, sw - 2, sh - 3);
      roofCtx.fillStyle = 'rgba(180,200,235,0.12)';
      roofCtx.fillRect(x, y, sw - 2, 2);
    }
  }

  // 6. Crypt Floor (Dark damp dungeon flagstones, 256x256)
  const [cFloorC, cFloorCtx] = makeCanvas(256);
  cFloorCtx.fillStyle = '#101116';
  cFloorCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const h = hash2d(c + 33, r + 44);
      const v = Math.floor(34 + h * 18);
      drawStoneBlock(
        cFloorCtx,
        null,
        c * 64 + 3,
        r * 64 + 3,
        58,
        58,
        v,
        5,
        c * 19 + r * 41
      );
      if (h > 0.7) {
        cFloorCtx.fillStyle = 'rgba(34, 48, 34, 0.45)';
        cFloorCtx.fillRect(c * 64 + 8, r * 64 + 40, 18, 9);
      }
    }
  }

  // 7. Crypt Wall (Dark weathered tomb blocks, 256x256)
  const [cWallC, cWallCtx] = makeCanvas(256);
  cWallCtx.fillStyle = '#0d0e13';
  cWallCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 6; r++) {
    const bh = 256 / 6;
    const bw = 64;
    const off = (r % 2) * 32;
    for (let c = -1; c <= 4; c++) {
      const h = hash2d(c + 71, r + 19);
      const v = Math.floor(32 + h * 22);
      drawStoneBlock(
        cWallCtx,
        null,
        c * bw + off + 2,
        r * bh + 2,
        bw - 4,
        bh - 4,
        v,
        4,
        c * 37 + r * 13
      );
    }
  }

  // 8. Moonlit Night Grass / Outer Ground (256x256)
  const [grassC, grassCtx] = makeCanvas(256);
  grassCtx.fillStyle = '#0e1814';
  grassCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const h = hash2d(x + 9, y + 17);
      const g = Math.floor(22 + h * 20);
      grassCtx.fillStyle = `rgb(${Math.floor(g * 0.52)}, ${g}, ${Math.floor(g * 0.76)})`;
      grassCtx.fillRect(x, y, 4, 4);
    }
  }

  return {
    cobbleMap: register(cobbleC, true, 14, 14),
    cobbleBump: register(cobbleBC, false, 14, 14),
    stoneWallMap: register(wallC, true, 3, 2),
    stoneWallBump: register(wallBC, false, 3, 2),
    woodPlankMap: register(woodC, true, 2, 2),
    plasterMap: register(plasterC, true, 2, 1),
    roofSlateMap: register(roofC, true, 4, 3),
    cryptFloorMap: register(cFloorC, true, 16, 32),
    cryptWallMap: register(cWallC, true, 3, 2),
    grassNightMap: register(grassC, true, 28, 28),
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
