import * as THREE from 'three';

/** Procedural textures generated on canvas — no external assets. */

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d') as CanvasRenderingContext2D];
}

export function makeFloorTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 1024);
  // tile represents 10 x 10 metres
  ctx.fillStyle = '#1b2434';
  ctx.fillRect(0, 0, 1024, 1024);

  // subtle plate variation
  for (let i = 0; i < 90; i++) {
    const x = Math.floor(Math.random() * 8) * 128;
    const y = Math.floor(Math.random() * 8) * 128;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(x, y, 128, 128);
  }

  // minor grid: 1 metre
  for (let i = 0; i <= 10; i++) {
    const p = i * 102.4;
    const major = i === 0 || i === 10;
    ctx.strokeStyle = major ? 'rgba(140,185,255,0.5)' : 'rgba(120,160,225,0.22)';
    ctx.lineWidth = major ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(1024, p);
    ctx.stroke();
  }

  // tiny corner markers
  ctx.fillStyle = 'rgba(150,195,255,0.4)';
  for (let x = 0; x <= 10; x++) {
    for (let y = 0; y <= 10; y++) {
      ctx.fillRect(x * 102.4 - 2.5, y * 102.4 - 2.5, 5, 5);
    }
  }

  // worn scuffs and polishing streaks break up the flat colour
  ctx.strokeStyle = 'rgba(190,215,255,0.07)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const len = 20 + Math.random() * 90;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (Math.random() - 0.5) * 8);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Matching roughness map for the floor: polished plates, rougher seams, smudges and scratches. */
export function makeFloorRoughnessTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#7a7a7a';
  ctx.fillRect(0, 0, 512, 512);

  // plates of 64 px (2x2 per metre cell) with slightly different polish
  for (let x = 0; x < 8; x++) {
    for (let y = 0; y < 8; y++) {
      const v = 82 + Math.floor(Math.random() * 62);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x * 64, y * 64, 64, 64);
    }
  }

  // soft polishing swirls
  for (let i = 0; i < 46; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 20 + Math.random() * 54;
    const grd = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = Math.random() > 0.5;
    grd.addColorStop(0, dark ? 'rgba(40,40,40,0.38)' : 'rgba(205,205,205,0.3)');
    grd.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = grd;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // scratches
  ctx.strokeStyle = 'rgba(215,215,215,0.35)';
  for (let i = 0; i < 110; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const a = Math.random() * Math.PI;
    const len = 6 + Math.random() * 30;
    ctx.lineWidth = Math.random() > 0.7 ? 1.6 : 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }

  // seams between one-metre cells are rougher (darker = glossier, so paint them bright)
  ctx.strokeStyle = 'rgba(225,225,225,0.85)';
  for (let i = 0; i <= 10; i++) {
    const p = i * 51.2;
    ctx.lineWidth = i === 0 || i === 10 ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/** Normal map for the floor: plate seams, rivets and brushed grain give real relief under the arena lights. */
export function makeFloorNormalTexture(): THREE.CanvasTexture {
  const S = 512;
  const [h, hctx] = makeCanvas(S, S);
  // Height field drawn in greys: 128 = flat, darker = groove, lighter = raised.
  hctx.fillStyle = 'rgb(128,128,128)';
  hctx.fillRect(0, 0, S, S);

  // 10 x 10 plates, matching the one-metre cells of the colour map.
  const cells = 10;
  const cell = S / cells;
  for (let x = 0; x < cells; x++) {
    for (let y = 0; y < cells; y++) {
      const v = 128 + Math.floor((Math.random() - 0.5) * 10);
      hctx.fillStyle = `rgb(${v},${v},${v})`;
      hctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }

  // brushed grain streaks
  for (let i = 0; i < 520; i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    const len = 6 + Math.random() * 34;
    const a = Math.random() * Math.PI;
    hctx.strokeStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.05)';
    hctx.lineWidth = 0.7 + Math.random();
    hctx.beginPath();
    hctx.moveTo(x, y);
    hctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    hctx.stroke();
  }

  // grooves on the plate seams
  hctx.strokeStyle = 'rgb(36,36,36)';
  for (let i = 0; i <= cells; i++) {
    const p = Math.round(i * cell) + 0.5;
    hctx.lineWidth = i === 0 || i === cells ? 4 : 2.2;
    hctx.beginPath();
    hctx.moveTo(p, 0);
    hctx.lineTo(p, S);
    hctx.stroke();
    hctx.beginPath();
    hctx.moveTo(0, p);
    hctx.lineTo(S, p);
    hctx.stroke();
  }

  // rivets at plate corners
  hctx.fillStyle = 'rgb(196,196,196)';
  for (let x = 0; x <= cells; x++) {
    for (let y = 0; y <= cells; y++) {
      hctx.beginPath();
      hctx.arc(x * cell, y * cell, 2.2, 0, Math.PI * 2);
      hctx.fill();
    }
  }

  // Sobel height -> tangent-space normal map
  const src = hctx.getImageData(0, 0, S, S).data;
  const [out, octx] = makeCanvas(S, S);
  const img = octx.createImageData(S, S);
  const at = (x: number, y: number) => src[(((y + S) % S) * S + ((x + S) % S)) * 4] / 255;
  const strength = 3.2;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const tl = at(x - 1, y - 1);
      const t = at(x, y - 1);
      const tr = at(x + 1, y - 1);
      const l = at(x - 1, y);
      const r = at(x + 1, y);
      const bl = at(x - 1, y + 1);
      const b = at(x, y + 1);
      const br = at(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * 0.25;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * 0.25;
      let nx = -dx * strength;
      let ny = dy * strength;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;
      const i = (y * S + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(out);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/** Soft glare sprite: bright core, faint halo ring and an anamorphic streak. Used for light halos and the lens flare. */
export function makeGlareTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const cx = 128;
  const cy = 128;
  ctx.clearRect(0, 0, 256, 256);

  // round bloom core
  let g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 122);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.12, 'rgba(255,255,255,0.78)');
  g.addColorStop(0.32, 'rgba(255,255,255,0.3)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.08)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // faint halo ring
  ctx.strokeStyle = 'rgba(255,255,255,0.11)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 76, 0, Math.PI * 2);
  ctx.stroke();

  // horizontal anamorphic streak (soft wide ellipse drawn with a scaled radial gradient)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 0.085);
  g = ctx.createRadialGradient(0, 0, 0, 0, 0, 122);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.32)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-128, -128, 256, 256);
  ctx.restore();

  // shorter vertical spike
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(0.07, 0.62);
  g = ctx.createRadialGradient(0, 0, 0, 0, 0, 122);
  g.addColorStop(0, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-128, -128, 256, 256);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Vertical light-shaft texture: bright at the fixture, fading toward the floor and at both sides. */
export function makeShaftTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 256);
  ctx.clearRect(0, 0, 64, 256);
  const v = ctx.createLinearGradient(0, 0, 0, 256);
  v.addColorStop(0, 'rgba(255,255,255,0.95)');
  v.addColorStop(0.18, 'rgba(255,255,255,0.6)');
  v.addColorStop(0.6, 'rgba(255,255,255,0.22)');
  v.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, 64, 256);
  // fade both sides so the shafts have no hard edges
  ctx.globalCompositeOperation = 'destination-in';
  const h = ctx.createLinearGradient(0, 0, 64, 0);
  h.addColorStop(0, 'rgba(0,0,0,0)');
  h.addColorStop(0.5, 'rgba(0,0,0,1)');
  h.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = h;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Dark bullet-impact scorch mark. */
export function makeScorchTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.clearRect(0, 0, 128, 128);
  const cx = 64;
  const cy = 64;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 56);
  g.addColorStop(0, 'rgba(6,7,10,0.95)');
  g.addColorStop(0.22, 'rgba(10,12,16,0.86)');
  g.addColorStop(0.5, 'rgba(16,18,24,0.42)');
  g.addColorStop(1, 'rgba(16,18,24,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 58, 0, Math.PI * 2);
  ctx.fill();
  // radial soot streaks
  ctx.strokeStyle = 'rgba(8,9,12,0.55)';
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + Math.random() * 0.3;
    const len = 24 + Math.random() * 26;
    ctx.lineWidth = 1.5 + Math.random() * 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6);
    ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    ctx.stroke();
  }
  // tiny hot core
  const hot = ctx.createRadialGradient(cx, cy, 0, cx, cy, 10);
  hot.addColorStop(0, 'rgba(255,190,120,0.55)');
  hot.addColorStop(1, 'rgba(255,140,70,0)');
  ctx.fillStyle = hot;
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft dark blob used as a cheap contact shadow under floating targets and bots. */
export function makeBlobShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.85)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.5)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

/** Stencilled metal crate skin for arena props. */
export function makeCrateTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#2b3648';
  ctx.fillRect(0, 0, 256, 256);
  // panel seams
  ctx.strokeStyle = 'rgba(10,14,20,0.75)';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 236, 236);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();
  // subtle highlights
  const g = ctx.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, 'rgba(140,180,240,0.16)');
  g.addColorStop(0.5, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  // rivets
  ctx.fillStyle = 'rgba(160,185,225,0.5)';
  for (const x of [22, 234]) for (const y of [22, 110, 146, 234]) {
    ctx.beginPath();
    ctx.arc(x, y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // hazard band
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 196, 256, 34);
  ctx.clip();
  for (let i = -2; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#e0a23f' : '#141a24';
    ctx.beginPath();
    ctx.moveTo(i * 32, 230);
    ctx.lineTo(i * 32 + 22, 230);
    ctx.lineTo(i * 32 + 46, 196);
    ctx.lineTo(i * 32 + 24, 196);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // stencil
  ctx.fillStyle = 'rgba(200,220,250,0.78)';
  ctx.font = '800 50px "Arial Black", Arial, sans-serif';
  ctx.fillText('V-01', 28, 84);
  ctx.font = '700 17px ui-monospace, Menlo, monospace';
  ctx.fillStyle = 'rgba(150,180,220,0.7)';
  ctx.fillText('VECTOR RANGE SUPPLY', 28, 110);
  // scuffs
  ctx.strokeStyle = 'rgba(200,220,255,0.12)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 24; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 190;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 12 + Math.random() * 26, y + (Math.random() - 0.5) * 6);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function makeScreenTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(2048, 768);
  const g = ctx.createLinearGradient(0, 0, 0, 768);
  g.addColorStop(0, '#16263f');
  g.addColorStop(1, '#0c1524');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 2048, 768);

  // faint grid
  ctx.strokeStyle = 'rgba(120,170,250,0.16)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 2048; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 768);
    ctx.stroke();
  }
  for (let y = 0; y <= 768; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(2048, y);
    ctx.stroke();
  }

  // diagonal accent band
  ctx.save();
  ctx.globalAlpha = 0.16;
  const bg = ctx.createLinearGradient(0, 0, 900, 0);
  bg.addColorStop(0, '#3f8cff');
  bg.addColorStop(1, 'rgba(63,140,255,0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(0, 190);
  ctx.lineTo(2048, 110);
  ctx.lineTo(2048, 190);
  ctx.lineTo(0, 290);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // header
  ctx.fillStyle = 'rgba(126,180,255,0.85)';
  ctx.font = '600 36px "SF Mono", ui-monospace, Menlo, monospace';
  ctx.fillText('VECTOR TRAINING GRID  //  BAY 01', 120, 130);

  // VECTOR emblem: two-tone chevron with a signal accent
  const ex = 104;
  ctx.fillStyle = '#eef4ff';
  ctx.beginPath();
  ctx.moveTo(ex, 250);
  ctx.lineTo(ex + 60, 250);
  ctx.lineTo(ex + 102, 396);
  ctx.lineTo(ex + 102, 452);
  ctx.lineTo(ex + 84, 452);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4da3ff';
  ctx.beginPath();
  ctx.moveTo(ex + 102, 396);
  ctx.lineTo(ex + 144, 250);
  ctx.lineTo(ex + 204, 250);
  ctx.lineTo(ex + 120, 452);
  ctx.lineTo(ex + 102, 452);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c8ff3a';
  ctx.fillRect(ex + 196, 208, 22, 22);

  // wordmark: wide geometric capitals drawn letter by letter for exact tracking
  ctx.fillStyle = '#eef4ff';
  ctx.font = '900 178px "Arial Black", "Helvetica Neue", "Segoe UI", Arial, sans-serif';
  let wx = ex + 248;
  for (const ch of 'VECTOR') {
    ctx.fillText(ch, wx, 430);
    wx += ctx.measureText(ch).width + 12;
  }

  ctx.fillStyle = '#4da3ff';
  ctx.fillRect(112, 472, 560, 8);
  ctx.fillStyle = '#c8ff3a';
  ctx.fillRect(690, 472, 76, 8);

  ctx.fillStyle = 'rgba(190,210,240,0.72)';
  ctx.font = '600 40px "Helvetica Neue", "Segoe UI", Arial, sans-serif';
  ctx.fillText('READ  ·  REACT  ·  REPEAT', 112, 556);

  // stats blocks on the right
  const blocks = [
    ['06', 'MODES'],
    ['20', 'WEAPONS'],
    ['05', 'LEVELS'],
  ];
  blocks.forEach(([num, label], i) => {
    const x = 1370 + i * 210;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(x, 240, 178, 190);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, 240, 178, 190);
    ctx.fillStyle = '#eef4ff';
    ctx.font = '700 84px "SF Mono", ui-monospace, Menlo, monospace';
    ctx.fillText(num, x + 24, 352);
    ctx.fillStyle = 'rgba(150,175,210,0.85)';
    ctx.font = '600 24px "SF Mono", ui-monospace, Menlo, monospace';
    ctx.fillText(label, x + 26, 400);
  });

  // corner brackets
  ctx.strokeStyle = 'rgba(126,180,255,0.8)';
  ctx.lineWidth = 6;
  const b = 44;
  const corners: [number, number, number, number][] = [
    [30, 30, 1, 1],
    [2018, 30, -1, 1],
    [30, 738, 1, -1],
    [2018, 738, -1, -1],
  ];
  for (const [x, y, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x + sx * b, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * b);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Brushed-metal micro detail: shared roughness + bump map that adds wear, oil smudges and scratches to gun metal. */
export function makeMetalDetailTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = 'rgb(214,214,214)';
  ctx.fillRect(0, 0, 256, 256);
  // oil smudges and worn bright patches
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 14 + Math.random() * 36;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = Math.random() > 0.45;
    g.addColorStop(0, dark ? 'rgba(150,150,150,0.5)' : 'rgba(245,245,245,0.4)');
    g.addColorStop(1, 'rgba(214,214,214,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // brushed streaks along the barrel direction
  for (let i = 0; i < 240; i++) {
    const y = Math.random() * 256;
    const x = Math.random() * 256;
    const len = 20 + Math.random() * 90;
    ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(170,170,170,0.35)' : 'rgba(245,245,245,0.28)';
    ctx.lineWidth = Math.random() > 0.8 ? 1.4 : 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (Math.random() - 0.5) * 1.5);
    ctx.stroke();
  }
  // deeper scratches
  for (let i = 0; i < 20; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const a = Math.random() * Math.PI;
    const len = 8 + Math.random() * 22;
    ctx.strokeStyle = 'rgba(140,140,140,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/** Pebbled polymer texture for grips, stocks, handguards and gloves: shared roughness + bump map. */
export function makePolymerTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = 'rgb(196,196,196)';
  ctx.fillRect(0, 0, 256, 256);
  // moulded mottling
  for (let i = 0; i < 34; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 16 + Math.random() * 44;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const v = 160 + Math.floor(Math.random() * 50);
    g.addColorStop(0, `rgba(${v},${v},${v},0.45)`);
    g.addColorStop(1, 'rgba(196,196,196,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // stipple pebbles
  for (let i = 0; i < 5200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 0.6 + Math.random() * 1.2;
    const v = 110 + Math.floor(Math.random() * 140);
    ctx.fillStyle = `rgba(${v},${v},${v},0.6)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // moulding seam lines
  ctx.strokeStyle = 'rgba(110,110,110,0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const x = 32 + i * 64;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/** Optic lens: coated glass with a faint blue-green tint and a diagonal sky reflection. */
export function makeLensTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.clearRect(0, 0, 128, 128);
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(16,40,66,0.3)');
  g.addColorStop(0.6, 'rgba(34,96,140,0.2)');
  g.addColorStop(0.88, 'rgba(110,190,250,0.34)');
  g.addColorStop(1, 'rgba(170,225,255,0.62)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  // diagonal reflection streak
  ctx.save();
  ctx.translate(64, 64);
  ctx.rotate(-0.62);
  const s = ctx.createLinearGradient(0, -46, 0, 46);
  s.addColorStop(0, 'rgba(255,255,255,0)');
  s.addColorStop(0.4, 'rgba(225,246,255,0.1)');
  s.addColorStop(0.5, 'rgba(235,250,255,0.4)');
  s.addColorStop(0.6, 'rgba(225,246,255,0.1)');
  s.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = s;
  ctx.fillRect(-64, -46, 128, 92);
  ctx.restore();
  // keep it round
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.arc(64, 64, 63, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft radial glow sprite texture (white, tinted by material color). */
export function makeGlowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

/** Thin glowing ring texture. */
export function makeRingTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(255,255,255,1)';
  ctx.lineWidth = 10;
  ctx.shadowColor = 'rgba(255,255,255,0.9)';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(128, 128, 104, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(128, 128, 84, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

/** Muzzle flash textures — white alpha masks, tinted by material color. */
export type FlashKind = 'star4' | 'lance' | 'star6' | 'burst3' | 'cannon';

export function makeFlashTexture(kind: FlashKind): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  const cx = 128;
  const cy = 128;
  ctx.globalCompositeOperation = 'lighter';

  const spike = (angle: number, len: number, width: number, alpha = 1) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const grad = ctx.createLinearGradient(0, 0, len, 0);
    grad.addColorStop(0, `rgba(255,255,255,${alpha})`);
    grad.addColorStop(0.55, `rgba(255,255,255,${alpha * 0.45})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -width);
    ctx.quadraticCurveTo(len * 0.45, -width * 0.35, len, 0);
    ctx.quadraticCurveTo(len * 0.45, width * 0.35, 0, width);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const core = (r: number, alpha = 1) => {
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad.addColorStop(0, `rgba(255,255,255,${alpha})`);
    grad.addColorStop(0.35, `rgba(255,255,255,${alpha * 0.8})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  };

  if (kind === 'star4') {
    core(56);
    for (let i = 0; i < 4; i++) spike((i * Math.PI) / 2 + Math.PI / 4, 118, 20);
    for (let i = 0; i < 4; i++) spike((i * Math.PI) / 2, 70, 10, 0.6);
  } else if (kind === 'star6') {
    core(70);
    for (let i = 0; i < 6; i++) spike((i * Math.PI) / 3, 122, 22);
    core(34, 0.9);
  } else if (kind === 'lance') {
    core(48);
    spike(0, 126, 17, 1);
    spike(Math.PI, 126, 17, 1);
    spike(Math.PI / 2, 54, 11, 0.65);
    spike(-Math.PI / 2, 54, 11, 0.65);
    spike(Math.PI / 4, 62, 8, 0.4);
    spike(-Math.PI / 4, 62, 8, 0.4);
    spike((3 * Math.PI) / 4, 62, 8, 0.4);
    spike((-3 * Math.PI) / 4, 62, 8, 0.4);
  } else if (kind === 'burst3') {
    core(62);
    for (let i = 0; i < 3; i++) spike((i * 2 * Math.PI) / 3 + 0.3, 112, 24);
  } else {
    // cannon: heavy star + outer ring
    core(86);
    for (let i = 0; i < 8; i++) spike((i * Math.PI) / 4 + 0.2, 124, 17, 0.95);
    for (let i = 0; i < 4; i++) spike((i * Math.PI) / 2 + Math.PI / 4, 96, 26, 0.7);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
