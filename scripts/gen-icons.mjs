// Generates the PWA icons (PNG) from simple vector shapes. No dependencies.
// Usage: node scripts/gen-icons.mjs
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
mkdirSync(outDir, { recursive: true });

const BG = [0x07, 0x0b, 0x12];
const WHITE = [0xee, 0xf4, 0xff];
const BLUE = [0x4d, 0xa3, 0xff];
const LIME = [0xc8, 0xff, 0x3a];

// Shapes use the same 64×64 design space as public/vector.svg.
const shapes = [
  { color: WHITE, points: [[12, 14], [23.4, 14], [32, 37.4], [32, 52], [28.4, 52]] },
  { color: BLUE, points: [[32, 37.4], [40.6, 14], [52, 14], [35.6, 52], [32, 52]] },
  { color: LIME, rect: [48.5, 6.5, 53.5, 11.5] },
];

// Small scale keeps the emblem inside the maskable safe zone and gives iOS padding.
const SCALE = 0.8;

function inPoly(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const yi = pts[i][1];
    const xj = pts[j][0];
    const yj = pts[j][1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function sampleColor(x, y) {
  // convert icon-space point (center 32,32) into design space
  const u = 32 + (x - 32) / SCALE;
  const v = 32 + (y - 32) / SCALE;
  for (const s of shapes) {
    if (s.rect) {
      const [x0, y0, x1, y1] = s.rect;
      if (u >= x0 && u <= x1 && v >= y0 && v <= y1) return s.color;
    } else if (inPoly(u, v, s.points)) {
      return s.color;
    }
  }
  // soft centre glow behind the emblem
  const d = Math.hypot(x - 32, y - 32) / 32;
  const glow = Math.max(0, 1 - d) * 10;
  return [BG[0] + glow, BG[1] + glow * 1.3, BG[2] + glow * 2];
}

function render(size) {
  const px = Buffer.alloc(size * size * 4);
  const S = 3; // supersampling per axis
  const n = S * S;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < S; sy++) {
        for (let sx = 0; sx < S; sx++) {
          const ux = ((x + (sx + 0.5) / S) / size) * 64;
          const uy = ((y + (sy + 0.5) / S) / size) * 64;
          const c = sampleColor(ux, uy);
          r += c[0];
          g += c[1];
          b += c[2];
        }
      }
      const o = (y * size + x) * 4;
      px[o] = Math.round(r / n);
      px[o + 1] = Math.round(g / n);
      px[o + 2] = Math.round(b / n);
      px[o + 3] = 255;
    }
  }
  return px;
}

const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function png(size) {
  const px = render(size);
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0;
    px.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const targets = [
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['apple-touch-icon.png', 180],
];
for (const [name, size] of targets) {
  const buf = png(size);
  writeFileSync(join(outDir, name), buf);
  console.log(`${name}: ${size}x${size}, ${buf.length} bytes`);
}
