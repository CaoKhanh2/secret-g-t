import * as THREE from 'three';

/**
 * Detects software WebGL renderers (SwiftShader, llvmpipe, WARP) so we can tune
 * rendering cost (DPR, antialiasing, shadow maps) without altering scene content.
 */
let cachedSoftwareGl: boolean | null = null;

export function isSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = false;
    return false;
  }
}

export function isWebGLAvailable(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export interface NoelProceduralTextures {
  woodWall: THREE.CanvasTexture;
  woodFloor: THREE.CanvasTexture;
  brick: THREE.CanvasTexture;
  rug: THREE.CanvasTexture;
  plaid: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  windowSky: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX > 1 || repeatY > 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates warm, Christmas-authentic procedural textures via HTML5 Canvas
 * (zero external image files / zero 404s).
 */
export function createNoelProceduralTextures(maxAnisotropy = 4): NoelProceduralTextures {
  // 1. Warm Chalet Timber Wall Planks
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = 512;
  wallCanvas.height = 512;
  const wCtx = wallCanvas.getContext('2d')!;
  wCtx.fillStyle = '#3B2116';
  wCtx.fillRect(0, 0, 512, 512);
  const plankCount = 8;
  const plankW = 512 / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const x = i * plankW;
    const toneShift = ((i * 37) % 14) - 7;
    wCtx.fillStyle = `rgb(${62 + toneShift}, ${34 + Math.round(toneShift * 0.6)}, ${22 + Math.round(toneShift * 0.4)})`;
    wCtx.fillRect(x + 2, 0, plankW - 4, 512);
    // Fine vertical wood grain streaks
    for (let g = 0; g < 18; g++) {
      const gx = x + 4 + ((g * 19 + i * 7) % (plankW - 8));
      wCtx.strokeStyle = g % 2 === 0 ? 'rgba(20, 9, 5, 0.22)' : 'rgba(130, 74, 42, 0.14)';
      wCtx.lineWidth = 1 + (g % 2);
      wCtx.beginPath();
      wCtx.moveTo(gx, 0);
      wCtx.bezierCurveTo(gx + 2, 170, gx - 2, 340, gx + 1, 512);
      wCtx.stroke();
    }
    // Plank vertical bevel seam
    wCtx.fillStyle = '#1B0D08';
    wCtx.fillRect(x, 0, 2, 512);
  }
  const woodWall = finalizeColorTexture(wallCanvas, 3, 1, maxAnisotropy);

  // 2. Honey-Walnut Hardwood Floorboards
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 512;
  floorCanvas.height = 512;
  const fCtx = floorCanvas.getContext('2d')!;
  fCtx.fillStyle = '#432517';
  fCtx.fillRect(0, 0, 512, 512);
  const rows = 10;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const shift = ((r * 23) % 16) - 8;
    fCtx.fillStyle = `rgb(${76 + shift}, ${43 + Math.round(shift * 0.65)}, ${25 + Math.round(shift * 0.45)})`;
    fCtx.fillRect(0, y + 1.5, 512, rowH - 3);
    // Horizontal grain lines
    for (let g = 0; g < 9; g++) {
      const gy = y + 4 + ((g * 13 + r * 5) % (rowH - 8));
      fCtx.strokeStyle = g % 2 === 0 ? 'rgba(28, 13, 6, 0.2)' : 'rgba(165, 102, 54, 0.14)';
      fCtx.lineWidth = 1;
      fCtx.beginPath();
      fCtx.moveTo(0, gy);
      fCtx.lineTo(512, gy + ((g % 3) - 1) * 1.5);
      fCtx.stroke();
    }
    // Staggered plank cross-joint
    const jointX = ((r * 173 + 90) % 440) + 36;
    fCtx.fillStyle = '#1E0F08';
    fCtx.fillRect(jointX, y, 2, rowH);
    fCtx.fillRect(0, y, 512, 2);
  }
  const woodFloor = finalizeColorTexture(floorCanvas, 3, 3, maxAnisotropy);

  // 3. Warm Rustic Hearth Brick Texture
  const brickCanvas = document.createElement('canvas');
  brickCanvas.width = 512;
  brickCanvas.height = 512;
  const bCtx = brickCanvas.getContext('2d')!;
  bCtx.fillStyle = '#2B1712'; // Dark warm mortar
  bCtx.fillRect(0, 0, 512, 512);
  const brickRows = 12;
  const brickCols = 5;
  const bH = 512 / brickRows;
  const bW = 512 / brickCols;
  for (let r = 0; r < brickRows; r++) {
    const offset = r % 2 === 0 ? 0 : bW * 0.5;
    for (let c = -1; c <= brickCols; c++) {
      const bx = c * bW + offset;
      const by = r * bH;
      const tint = ((r * 17 + c * 31) % 24) - 12;
      bCtx.fillStyle = `rgb(${102 + tint}, ${49 + Math.round(tint * 0.5)}, ${37 + Math.round(tint * 0.4)})`;
      bCtx.fillRect(bx + 3, by + 3, bW - 6, bH - 6);
      // Warm highlight top edge
      bCtx.fillStyle = 'rgba(255, 196, 132, 0.08)';
      bCtx.fillRect(bx + 3, by + 3, bW - 6, 4);
    }
  }
  const brick = finalizeColorTexture(brickCanvas, 1.6, 1.6, maxAnisotropy);

  // 4. Woven Royal Crimson & Gold Circular Christmas Rug
  const rugCanvas = document.createElement('canvas');
  rugCanvas.width = 512;
  rugCanvas.height = 512;
  const rCtx = rugCanvas.getContext('2d')!;
  const rg = rCtx.createRadialGradient(256, 256, 24, 256, 256, 252);
  rg.addColorStop(0, '#8E171E');
  rg.addColorStop(0.65, '#6F1016');
  rg.addColorStop(0.86, '#560B10');
  rg.addColorStop(1, '#3D070A');
  rCtx.fillStyle = rg;
  rCtx.fillRect(0, 0, 512, 512);

  // Subtle woven fabric rings
  for (let rad = 28; rad < 248; rad += 8) {
    rCtx.strokeStyle = rad % 16 === 0 ? 'rgba(253, 230, 138, 0.09)' : 'rgba(0, 0, 0, 0.14)';
    rCtx.lineWidth = 2;
    rCtx.beginPath();
    rCtx.arc(256, 256, rad, 0, Math.PI * 2);
    rCtx.stroke();
  }
  // Ornate Golden Borders
  rCtx.strokeStyle = '#D4AF37';
  rCtx.lineWidth = 9;
  rCtx.beginPath();
  rCtx.arc(256, 256, 232, 0, Math.PI * 2);
  rCtx.stroke();

  rCtx.strokeStyle = '#FEF08A';
  rCtx.lineWidth = 3;
  rCtx.setLineDash([12, 8]);
  rCtx.beginPath();
  rCtx.arc(256, 256, 212, 0, Math.PI * 2);
  rCtx.stroke();
  rCtx.setLineDash([]);

  // Emerald Wreath Accent Ring
  rCtx.strokeStyle = '#14532D';
  rCtx.lineWidth = 10;
  rCtx.beginPath();
  rCtx.arc(256, 256, 194, 0, Math.PI * 2);
  rCtx.stroke();

  // Golden Snowflake Medallions around Border
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const mx = 256 + Math.cos(angle) * 194;
    const my = 256 + Math.sin(angle) * 194;
    rCtx.fillStyle = '#FDE68A';
    rCtx.beginPath();
    rCtx.arc(mx, my, 4.5, 0, Math.PI * 2);
    rCtx.fill();
  }
  const rug = finalizeColorTexture(rugCanvas, 1, 1, maxAnisotropy);

  // 5. Classic Christmas Tartan Plaid Texture (for Throw Pillow & Blanket Stripes)
  const plaidCanvas = document.createElement('canvas');
  plaidCanvas.width = 256;
  plaidCanvas.height = 256;
  const pCtx = plaidCanvas.getContext('2d')!;
  pCtx.fillStyle = '#14532D';
  pCtx.fillRect(0, 0, 256, 256);
  pCtx.fillStyle = 'rgba(185, 28, 28, 0.72)';
  for (let i = 0; i < 256; i += 64) {
    pCtx.fillRect(i, 0, 24, 256);
    pCtx.fillRect(0, i, 256, 24);
  }
  pCtx.fillStyle = 'rgba(253, 224, 71, 0.8)';
  for (let i = 10; i < 256; i += 64) {
    pCtx.fillRect(i, 0, 4, 256);
    pCtx.fillRect(0, i, 256, 4);
  }
  const plaid = finalizeColorTexture(plaidCanvas, 2, 2, maxAnisotropy);

  // 6. Soft Radial Additive Glow Sprite (for natural bloom-like fairy lights, star & flames)
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 128;
  glowCanvas.height = 128;
  const gCtx = glowCanvas.getContext('2d')!;
  const gg = gCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
  gg.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gg.addColorStop(0.24, 'rgba(255, 244, 198, 0.78)');
  gg.addColorStop(0.55, 'rgba(255, 198, 92, 0.25)');
  gg.addColorStop(1, 'rgba(255, 180, 60, 0)');
  gCtx.fillStyle = gg;
  gCtx.fillRect(0, 0, 128, 128);
  const glowSprite = finalizeColorTexture(glowCanvas, 1, 1, 1);

  // 7. Midnight Snowy Window Backdrop Texture (Cool Blue Contrast to Warm Room)
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 512;
  skyCanvas.height = 512;
  const sCtx = skyCanvas.getContext('2d')!;
  const sg = sCtx.createLinearGradient(0, 0, 0, 512);
  sg.addColorStop(0, '#071529');
  sg.addColorStop(0.58, '#0E294B');
  sg.addColorStop(1, '#1E4068');
  sCtx.fillStyle = sg;
  sCtx.fillRect(0, 0, 512, 512);

  // Soft Glowing Winter Moon
  const moonGlow = sCtx.createRadialGradient(380, 118, 16, 380, 118, 110);
  moonGlow.addColorStop(0, 'rgba(254, 249, 195, 0.96)');
  moonGlow.addColorStop(0.28, 'rgba(224, 242, 254, 0.45)');
  moonGlow.addColorStop(1, 'rgba(14, 41, 75, 0)');
  sCtx.fillStyle = moonGlow;
  sCtx.fillRect(240, 0, 272, 260);

  sCtx.fillStyle = '#FFFBEB';
  sCtx.beginPath();
  sCtx.arc(380, 118, 28, 0, Math.PI * 2);
  sCtx.fill();

  // Twinkling Stars in Winter Sky
  sCtx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  const starCoords = [
    [68, 66], [142, 92], [218, 54], [295, 88], [452, 62],
    [95, 160], [188, 142], [272, 168], [440, 178], [58, 232],
  ];
  starCoords.forEach(([sx, sy], i) => {
    sCtx.beginPath();
    sCtx.arc(sx, sy, i % 2 === 0 ? 2.6 : 1.7, 0, Math.PI * 2);
    sCtx.fill();
  });

  // Distant Snow-Covered Pine Forest Silhouettes
  const drawPine = (cx: number, baseY: number, h: number, w: number, fill: string) => {
    sCtx.fillStyle = fill;
    sCtx.beginPath();
    sCtx.moveTo(cx, baseY - h);
    sCtx.lineTo(cx - w * 0.5, baseY);
    sCtx.lineTo(cx + w * 0.5, baseY);
    sCtx.closePath();
    sCtx.fill();
    // Frosty snow cap on peak
    sCtx.fillStyle = 'rgba(224, 242, 254, 0.65)';
    sCtx.beginPath();
    sCtx.moveTo(cx, baseY - h);
    sCtx.lineTo(cx - w * 0.19, baseY - h * 0.64);
    sCtx.lineTo(cx + w * 0.19, baseY - h * 0.64);
    sCtx.closePath();
    sCtx.fill();
  };
  drawPine(74, 495, 195, 120, '#091E36');
  drawPine(178, 495, 235, 145, '#0C2540');
  drawPine(298, 495, 205, 125, '#091E36');
  drawPine(415, 495, 225, 138, '#0C2540');

  // Snowy Ground Bank at Bottom of Window
  sCtx.fillStyle = '#DBEAFE';
  sCtx.beginPath();
  sCtx.moveTo(0, 468);
  sCtx.quadraticCurveTo(130, 444, 260, 464);
  sCtx.quadraticCurveTo(390, 480, 512, 456);
  sCtx.lineTo(512, 512);
  sCtx.lineTo(0, 512);
  sCtx.closePath();
  sCtx.fill();

  const windowSky = finalizeColorTexture(skyCanvas, 1, 1, maxAnisotropy);

  return {
    woodWall,
    woodFloor,
    brick,
    rug,
    plaid,
    glowSprite,
    windowSky,
    dispose: () => {
      woodWall.dispose();
      woodFloor.dispose();
      brick.dispose();
      rug.dispose();
      plaid.dispose();
      glowSprite.dispose();
      windowSky.dispose();
    },
  };
}
