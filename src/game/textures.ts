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

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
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
    ['05', 'WEAPONS'],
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
