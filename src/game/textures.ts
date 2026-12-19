import * as THREE from 'three';

export interface MaterialLibrary {
  wood: THREE.MeshStandardMaterial;
  woodFloor: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  wallpaper: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  raincoat: THREE.MeshPhysicalMaterial;
  skinShadow: THREE.MeshStandardMaterial;
  porcelain: THREE.MeshPhysicalMaterial;
  glass: THREE.MeshPhysicalMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  fleshNormal: THREE.CanvasTexture;
  fleshAlbedo: THREE.CanvasTexture;
  residentCoatAlbedo: THREE.CanvasTexture;
  crackedPorcelain: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number, draw: (ctx: CanvasRenderingContext2D, size: number) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, size);
  }
  return canvas;
}

function canvasToTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 2,
  repeatY = 2,
  srgb = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function heightCanvasToNormalMap(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  maxAnisotropy: number,
  repeatX: number,
  repeatY: number
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d');
  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d');

  if (srcCtx && outCtx) {
    const src = srcCtx.getImageData(0, 0, w, h).data;
    const dstImg = outCtx.createImageData(w, h);
    const dst = dstImg.data;

    const sample = (x: number, y: number): number => {
      const wx = ((x % w) + w) % w;
      const wy = ((y % h) + h) % h;
      return src[(wy * w + wx) * 4] / 255;
    };

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const tl = sample(x - 1, y - 1);
        const t = sample(x, y - 1);
        const tr = sample(x + 1, y - 1);
        const l = sample(x - 1, y);
        const r = sample(x + 1, y);
        const bl = sample(x - 1, y + 1);
        const b = sample(x, y + 1);
        const br = sample(x + 1, y + 1);

        const dX = tr + 2 * r + br - (tl + 2 * l + bl);
        const dY = bl + 2 * b + br - (tl + 2 * t + tr);

        let nx = -dX * strength;
        let ny = -dY * strength;
        let nz = 1.0;
        const invLen = 1 / Math.hypot(nx, ny, nz);
        nx *= invLen;
        ny *= invLen;
        nz *= invLen;

        const idx = (y * w + x) * 4;
        dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
        dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        dst[idx + 3] = 255;
      }
    }
    outCtx.putImageData(dstImg, 0, 0);
  }

  return canvasToTexture(outCanvas, maxAnisotropy, repeatX, repeatY, false);
}

export function createMaterialLibrary(renderer: THREE.WebGLRenderer): MaterialLibrary {
  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Aged Oak Floorboards (512px Albedo + Sobel Tangent Normal + Damp Roughness)
  const woodAlbedoCanvas = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#241812';
    ctx.fillRect(0, 0, s, s);
    const planks = 8;
    const pw = s / planks;
    for (let i = 0; i < planks; i++) {
      const base = 32 + ((i * 23) % 18);
      ctx.fillStyle = `rgb(${base + 16}, ${base + 3}, ${Math.max(10, base - 7)})`;
      ctx.fillRect(i * pw + 2, 0, pw - 4, s);

      // Bevel shading along plank edges
      const edgeGrad = ctx.createLinearGradient(i * pw, 0, (i + 1) * pw, 0);
      edgeGrad.addColorStop(0, 'rgba(6,4,3,0.45)');
      edgeGrad.addColorStop(0.1, 'rgba(0,0,0,0)');
      edgeGrad.addColorStop(0.9, 'rgba(0,0,0,0)');
      edgeGrad.addColorStop(1, 'rgba(6,4,3,0.45)');
      ctx.fillStyle = edgeGrad;
      ctx.fillRect(i * pw, 0, pw, s);

      const jointY = ((i * 173 + 80) % (s - 60)) + 30;
      ctx.fillStyle = '#070504';
      ctx.fillRect(i * pw, jointY - 2, pw, 4);

      for (let g = 0; g < 24; g++) {
        ctx.strokeStyle = g % 3 === 0 ? 'rgba(10, 6, 4, 0.4)' : 'rgba(84, 56, 38, 0.2)';
        ctx.lineWidth = 1 + (g % 2);
        ctx.beginPath();
        const gx = i * pw + 4 + ((g * 13) % Math.max(4, pw - 8));
        ctx.moveTo(gx, 0);
        ctx.bezierCurveTo(gx + 5, s * 0.32, gx - 5, s * 0.68, gx + 1, s);
        ctx.stroke();
      }

      // Wood knot
      const ky = (jointY + s * 0.45) % s;
      ctx.strokeStyle = 'rgba(12, 8, 5, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(i * pw + pw * 0.5, ky, 4, 11, 0.1, 0, Math.PI * 2);
      ctx.stroke();

      // Iron nails
      ctx.fillStyle = '#121316';
      [jointY - 12, jointY + 12].forEach((ny) => {
        ctx.beginPath();
        ctx.arc(i * pw + 10, ny, 2.2, 0, Math.PI * 2);
        ctx.arc((i + 1) * pw - 10, ny, 2.2, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    for (let k = 0; k < 40; k++) {
      ctx.fillStyle = k % 2 === 0 ? 'rgba(4, 3, 2, 0.24)' : 'rgba(68, 58, 48, 0.09)';
      ctx.beginPath();
      ctx.arc(Math.random() * s, Math.random() * s, 8 + Math.random() * 24, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const woodHeightCanvas = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#a8a8a8';
    ctx.fillRect(0, 0, s, s);
    const planks = 8;
    const pw = s / planks;
    for (let i = 0; i < planks; i++) {
      ctx.fillStyle = '#121212';
      ctx.fillRect(i * pw - 2, 0, 4, s);
      const jointY = ((i * 173 + 80) % (s - 60)) + 30;
      ctx.fillRect(i * pw, jointY - 2, pw, 4);
      for (let g = 0; g < 22; g++) {
        ctx.strokeStyle = g % 2 === 0 ? 'rgba(60,60,60,0.45)' : 'rgba(205,205,205,0.35)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        const gx = i * pw + 4 + ((g * 13) % Math.max(4, pw - 8));
        ctx.moveTo(gx, 0);
        ctx.bezierCurveTo(gx + 5, s * 0.32, gx - 5, s * 0.68, gx, s);
        ctx.stroke();
      }
    }
  });

  const woodRoughCanvas = makeCanvas(256, (ctx, s) => {
    ctx.fillStyle = '#c8c8c8';
    ctx.fillRect(0, 0, s, s);
    for (let k = 0; k < 20; k++) {
      const rx = Math.random() * s;
      const ry = Math.random() * s;
      const grad = ctx.createRadialGradient(rx, ry, 3, rx, ry, 34);
      grad.addColorStop(0, 'rgba(42, 42, 42, 0.78)');
      grad.addColorStop(1, 'rgba(200, 200, 200, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);
    }
  });

  const woodAlbedo = canvasToTexture(woodAlbedoCanvas, maxAnisotropy, 5, 2, true);
  const woodNormal = heightCanvasToNormalMap(woodHeightCanvas, 2.2, maxAnisotropy, 5, 2);
  const woodRough = canvasToTexture(woodRoughCanvas, maxAnisotropy, 5, 2, false);
  disposables.push(woodAlbedo, woodNormal, woodRough);

  // 2. Chiseled Ashlar Stone (Albedo + Sobel Tangent Normal)
  const stoneAlbedoCanvas = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#181e26';
    ctx.fillRect(0, 0, s, s);
    const rows = 8;
    const rh = s / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 4;
      const cw = s / cols;
      const offset = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const v = 30 + ((r * 13 + c * 17) % 18);
        ctx.fillStyle = `rgb(${v}, ${v + 5}, ${v + 11})`;
        ctx.fillRect(c * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);

        ctx.fillStyle = 'rgba(200, 215, 235, 0.06)';
        ctx.fillRect(c * cw + offset + 3, r * rh + 2, cw - 6, 3);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.fillRect(c * cw + offset + 3, (r + 1) * rh - 5, cw - 6, 3);
      }
    }
    for (let n = 0; n < 450; n++) {
      ctx.fillStyle = n % 3 === 0 ? 'rgba(0,0,0,0.28)' : n % 3 === 1 ? 'rgba(215,225,240,0.05)' : 'rgba(28, 46, 36, 0.14)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 3, 3);
    }
  });

  const stoneHeightCanvas = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#bcbcbc';
    ctx.fillRect(0, 0, s, s);
    const rows = 8;
    const rh = s / rows;
    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = '#141414';
      ctx.fillRect(0, r * rh - 2, s, 4);
      const cols = 4;
      const cw = s / cols;
      const offset = (r % 2) * (cw * 0.5);
      for (let c = 0; c <= cols; c++) {
        ctx.fillRect(c * cw + offset - 2, r * rh, 4, rh);
      }
    }
    for (let n = 0; n < 450; n++) {
      ctx.fillStyle = n % 2 === 0 ? 'rgba(28,28,28,0.38)' : 'rgba(235,235,235,0.26)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 3, 3);
    }
  });

  const stoneAlbedo = canvasToTexture(stoneAlbedoCanvas, maxAnisotropy, 5, 2, true);
  const stoneNormal = heightCanvasToNormalMap(stoneHeightCanvas, 2.6, maxAnisotropy, 5, 2);
  disposables.push(stoneAlbedo, stoneNormal);

  // 3. Peeling Victorian Damask Wallpaper (Albedo + Relief Normal)
  const wallpaperAlbedoCanvas = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#131922';
    ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 24) {
      ctx.fillStyle = x % 48 === 0 ? '#18202c' : '#10161e';
      ctx.fillRect(x, 0, 12, s);
    }
    ctx.strokeStyle = 'rgba(155, 170, 190, 0.1)';
    ctx.lineWidth = 1.6;
    for (let y = 24; y < s; y += 48) {
      for (let x = 24; x < s; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, y - 14);
        ctx.bezierCurveTo(x + 10, y - 4, x + 10, y + 4, x, y + 14);
        ctx.bezierCurveTo(x - 10, y + 4, x - 10, y - 4, x, y - 14);
        ctx.stroke();
      }
    }
    for (let p = 0; p < 8; p++) {
      ctx.fillStyle = 'rgba(22, 23, 26, 0.72)';
      ctx.beginPath();
      ctx.ellipse(
        Math.random() * s,
        Math.random() * s,
        10 + Math.random() * 20,
        16 + Math.random() * 34,
        Math.random(),
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    const grad = ctx.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0, 'rgba(3, 5, 8, 0.68)');
    grad.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, 'rgba(3, 5, 8, 0.8)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
  });

  const wallpaperHeightCanvas = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#909090';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#d8d8d8';
    ctx.lineWidth = 2;
    for (let y = 24; y < s; y += 48) {
      for (let x = 24; x < s; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, y - 14);
        ctx.bezierCurveTo(x + 10, y - 4, x + 10, y + 4, x, y + 14);
        ctx.bezierCurveTo(x - 10, y + 4, x - 10, y - 4, x, y - 14);
        ctx.stroke();
      }
    }
  });

  const wallpaperTex = canvasToTexture(wallpaperAlbedoCanvas, maxAnisotropy, 10, 2, true);
  const wallpaperNormal = heightCanvasToNormalMap(wallpaperHeightCanvas, 1.5, maxAnisotropy, 10, 2);
  disposables.push(wallpaperTex, wallpaperNormal);

  // 4. Rusted Riveted Iron (Albedo + Sobel Tangent Normal)
  const ironAlbedoCanvas = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#242a32';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 140; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(112, 56, 26, 0.28)' : 'rgba(9, 11, 15, 0.36)';
      ctx.beginPath();
      ctx.arc(Math.random() * s, Math.random() * s, 4 + Math.random() * 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#4c5560';
    for (let y = 32; y < s; y += 64) {
      for (let x = 32; x < s; x += 64) {
        ctx.beginPath();
        ctx.arc(x, y, 5.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });

  const ironHeightCanvas = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#848484';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#f8f8f8';
    for (let y = 32; y < s; y += 64) {
      for (let x = 32; x < s; x += 64) {
        ctx.beginPath();
        ctx.arc(x, y, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = 'rgba(35,35,35,0.32)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 4, 4);
    }
  });

  const ironAlbedo = canvasToTexture(ironAlbedoCanvas, maxAnisotropy, 3, 2, true);
  const ironNormal = heightCanvasToNormalMap(ironHeightCanvas, 2.4, maxAnisotropy, 3, 2);
  disposables.push(ironAlbedo, ironNormal);

  // 5. Oilskin Coat Micro-Weave Normal Map
  const clothHeightCanvas = makeCanvas(256, (ctx, s) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(220,220,220,0.22)' : 'rgba(40,40,40,0.22)';
      ctx.fillRect(0, y, s, 2);
    }
    for (let x = 0; x < s; x += 4) {
      ctx.fillStyle = x % 8 === 0 ? 'rgba(220,220,220,0.18)' : 'rgba(40,40,40,0.18)';
      ctx.fillRect(x, 0, 2, s);
    }
  });
  const clothNormal = heightCanvasToNormalMap(clothHeightCanvas, 0.85, maxAnisotropy, 4, 4);
  disposables.push(clothNormal);

  // 5b. Organic Wrinkled Skin Normal Map & Cracked Porcelain Mask Texture
  const fleshHeightCanvas = makeCanvas(256, (ctx, s) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 60; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(30,30,30,0.42)' : 'rgba(220,220,220,0.28)';
      ctx.lineWidth = 1.2 + (i % 3) * 0.6;
      const y = (i / 60) * s;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(s * 0.33, y + Math.sin(i) * 8, s * 0.66, y - Math.cos(i) * 8, s, y);
      ctx.stroke();
    }
    for (let p = 0; p < 180; p++) {
      ctx.fillStyle = 'rgba(45,45,45,0.28)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
    }
  });
  const fleshNormal = heightCanvasToNormalMap(fleshHeightCanvas, 1.55, maxAnisotropy, 2, 2);

  // 5c. Organic Mottled & Veined Skin Albedo
  const fleshAlbedoCanvas = makeCanvas(512, (ctx, s) => {
    const base = ctx.createLinearGradient(0, 0, 0, s);
    base.addColorStop(0, '#a89282');
    base.addColorStop(0.55, '#967d6e');
    base.addColorStop(1, '#7a6256');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, s, s);

    // Subtle pore & blood-mottling patches
    for (let i = 0; i < 420; i++) {
      const px = Math.random() * s;
      const py = Math.random() * s;
      const r = 6 + Math.random() * 24;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(110, 62, 58, 0.12)' : i % 3 === 1 ? 'rgba(65, 50, 44, 0.1)' : 'rgba(205, 182, 166, 0.08)';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine bluish capillary veins
    ctx.lineWidth = 1.1;
    for (let v = 0; v < 26; v++) {
      let vx = Math.random() * s;
      let vy = Math.random() * s;
      ctx.strokeStyle = 'rgba(68, 76, 98, 0.22)';
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      for (let seg = 0; seg < 6; seg++) {
        vx += (Math.random() - 0.5) * 34;
        vy += (Math.random() - 0.5) * 34;
        ctx.lineTo(vx, vy);
      }
      ctx.stroke();
    }

    // Fine skin grain
    for (let g = 0; g < 1400; g++) {
      ctx.fillStyle = g % 2 === 0 ? 'rgba(40,25,20,0.08)' : 'rgba(235,215,200,0.06)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
    }
  });
  const fleshAlbedo = canvasToTexture(fleshAlbedoCanvas, maxAnisotropy, 1, 1, true);

  // 5d. Weathered Oilskin Raincoat Albedo (mustard yellow + damp creases + soot/mud hem)
  const raincoatAlbedoCanvas = makeCanvas(512, (ctx, s) => {
    const grad = ctx.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0, '#dfa02c');
    grad.addColorStop(0.55, '#c9861d');
    grad.addColorStop(0.84, '#9a5f17');
    grad.addColorStop(1, '#583713');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);

    // Subtle fabric fold streaks & damp water stains
    for (let i = 0; i < 42; i++) {
      const fx = Math.random() * s;
      const w = 8 + Math.random() * 22;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(65, 38, 12, 0.14)' : 'rgba(255, 222, 130, 0.08)';
      ctx.fillRect(fx, 0, w, s);
    }

    // Fine canvas weave & soot mottling
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(35, 22, 10, 0.12)' : 'rgba(255, 214, 120, 0.07)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 3, 2);
    }

    // Vertical double-stitched seam lines
    [s * 0.25, s * 0.75].forEach((sx) => {
      ctx.strokeStyle = 'rgba(72, 42, 12, 0.42)';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, s);
      ctx.stroke();
    });
    ctx.setLineDash([]);
  });
  const raincoatAlbedo = canvasToTexture(raincoatAlbedoCanvas, maxAnisotropy, 1, 1, true);

  // 5e. Resident Heavy Wool Coat Albedo (greasy wool tweed, damp stains, frayed threads)
  const residentCoatCanvas = makeCanvas(512, (ctx, s) => {
    const grad = ctx.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0, '#b5b0ac');
    grad.addColorStop(0.7, '#968f8b');
    grad.addColorStop(1, '#4c433e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);

    for (let y = 0; y < s; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(0, y, s, 2);
    }
    for (let x = 0; x < s; x += 6) {
      ctx.fillStyle = 'rgba(25, 20, 18, 0.12)';
      ctx.fillRect(x, 0, 2, s);
    }
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = 'rgba(28, 20, 16, 0.18)';
      ctx.beginPath();
      ctx.arc(Math.random() * s, Math.random() * s, 8 + Math.random() * 24, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const residentCoatAlbedo = canvasToTexture(residentCoatCanvas, maxAnisotropy, 2, 2, true);

  const crackCanvas = makeCanvas(256, (ctx, s) => {
    ctx.fillStyle = '#dcd5ca';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(22, 16, 18, 0.78)';
    ctx.lineWidth = 1.6;
    for (let c = 0; c < 18; c++) {
      let cx = Math.random() * s;
      let cy = Math.random() * s;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let seg = 0; seg < 6; seg++) {
        cx += (Math.random() - 0.5) * 44;
        cy += (Math.random() - 0.5) * 44;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
    for (let m = 0; m < 40; m++) {
      ctx.fillStyle = 'rgba(52, 42, 38, 0.14)';
      ctx.beginPath();
      ctx.arc(Math.random() * s, Math.random() * s, 6 + Math.random() * 14, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const crackedPorcelain = canvasToTexture(crackCanvas, maxAnisotropy, 1, 1, true);
  disposables.push(fleshNormal, fleshAlbedo, raincoatAlbedo, residentCoatAlbedo, crackedPorcelain);

  // 6. Contact Shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sCtx = shadowCanvas.getContext('2d');
  if (sCtx) {
    const grad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
    grad.addColorStop(0.58, 'rgba(0, 0, 0, 0.34)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 128, 128);
  }
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  shadowTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(shadowTex);

  const wood = new THREE.MeshStandardMaterial({
    map: woodAlbedo,
    normalMap: woodNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.86,
    metalness: 0.03,
    envMapIntensity: 0.75,
  });

  const woodFloor = new THREE.MeshStandardMaterial({
    map: woodAlbedo,
    normalMap: woodNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: woodRough,
    roughness: 0.9,
    metalness: 0.04,
    envMapIntensity: 0.8,
  });

  const woodDark = new THREE.MeshStandardMaterial({
    map: woodAlbedo,
    normalMap: woodNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: 0x6b5344,
    roughness: 0.84,
    metalness: 0.04,
  });

  const stone = new THREE.MeshStandardMaterial({
    map: stoneAlbedo,
    normalMap: stoneNormal,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughness: 0.86,
    metalness: 0.06,
    envMapIntensity: 1.0,
  });

  const wallpaper = new THREE.MeshStandardMaterial({
    map: wallpaperTex,
    normalMap: wallpaperNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.9,
    metalness: 0.03,
  });

  const iron = new THREE.MeshStandardMaterial({
    map: ironAlbedo,
    normalMap: ironNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.44,
    metalness: 0.82,
    envMapIntensity: 1.25,
  });

  const brass = new THREE.MeshStandardMaterial({
    color: 0xb5893e,
    roughness: 0.42,
    metalness: 0.86,
    envMapIntensity: 0.95,
  });

  const raincoat = new THREE.MeshPhysicalMaterial({
    map: raincoatAlbedo,
    normalMap: clothNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.66,
    metalness: 0.03,
    clearcoat: 0.04,
    clearcoatRoughness: 0.72,
    sheen: 0.65,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0xe6b45c),
    envMapIntensity: 0.85,
  });

  const skinShadow = new THREE.MeshStandardMaterial({
    color: 0x131116,
    roughness: 0.88,
    metalness: 0.04,
  });

  const porcelain = new THREE.MeshPhysicalMaterial({
    color: 0xded7ca,
    roughness: 0.18,
    metalness: 0.04,
    clearcoat: 0.95,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.3,
  });

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x8fb2d6,
    roughness: 0.14,
    metalness: 0.06,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    clearcoat: 0.85,
    envMapIntensity: 1.25,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.78,
  });

  disposables.push(
    wood,
    woodFloor,
    woodDark,
    stone,
    wallpaper,
    iron,
    brass,
    raincoat,
    skinShadow,
    porcelain,
    glass,
    contactShadow
  );

  return {
    wood,
    woodFloor,
    woodDark,
    stone,
    wallpaper,
    iron,
    brass,
    raincoat,
    skinShadow,
    porcelain,
    glass,
    contactShadow,
    fleshNormal,
    fleshAlbedo,
    residentCoatAlbedo,
    crackedPorcelain,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
