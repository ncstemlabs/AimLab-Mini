import { PartSet, type GunMats } from './weaponKit';
import {
  addBrake,
  addHolo,
  addMlok,
  addPins,
  addRail,
  addSuppressor,
  addTrigger,
  addTriggerGuard,
  type BuiltGun,
} from './weaponParts';

/**
 * Assault rifle family (AR-15 / M4 pattern): free-float M-LOK handguard, holographic sight,
 * buffer-tube stock and a curved magazine. Variant 0 = stock, 1 = long barrel, 2 = extended mag, 3 = suppressed.
 */
export function buildLumen(m: GunMats, v: number): BuiltGun {
  const p = new PartSet();
  const { body, secondary, steel, dark, accent, rubber, brass } = m;
  const longBarrel = v === 1;
  const extMag = v === 2;
  const quiet = v === 3;
  const handguardLen = v === 2 ? 0.30 : 0.33;
  const hgFront = -0.19 - handguardLen;

  /* ---- lower receiver + magwell ---- */
  p.box(body, 0.066, 0.072, 0.24, 0, 0.014, -0.012, 0, 0, 0, 0.006, 0.004);
  p.box(body, 0.064, 0.09, 0.112, 0, -0.022, -0.138, 0.05, 0, 0, 0.006, 0.004);
  p.box(body, 0.07, 0.03, 0.118, 0, -0.06, -0.14, 0.05, 0, 0, 0.005, 0.003);
  p.box(body, 0.004, 0.04, 0.07, -0.0325, -0.005, -0.145, 0.05, 0, 0, 0.002, 0.001);
  p.box(body, 0.004, 0.04, 0.07, 0.0325, -0.005, -0.145, 0.05, 0, 0, 0.002, 0.001);
  // trigger group
  addTriggerGuard(p, m, -0.074, 0.028, -0.086);
  addTrigger(p, m, -0.026, -0.014, -0.062);
  // selector, mag release, bolt catch, pins
  p.cyl(steel, 0.009, 0.01, -0.036, 0.036, 0.024, 'x', 14);
  p.box(steel, 0.007, 0.011, 0.034, -0.041, 0.035, 0.042, 0, 0, 0.18, 0.002, 0.0015);
  p.box(accent, 0.004, 0.008, 0.009, -0.0435, 0.039, 0.061, 0, 0, 0.18, 0.001, 0.0006);
  p.cyl(steel, 0.008, 0.007, -0.035, 0.0, -0.086, 'x', 12);
  p.box(steel, 0.006, 0.026, 0.011, -0.0365, 0.036, -0.05, 0, 0, 0, 0.002, 0.001);
  p.box(steel, 0.007, 0.014, 0.006, -0.0375, 0.022, -0.05, 0, 0, 0, 0.002, 0.001);
  addPins(p, m, [
    [0.026, 0.086, 0.0075, 0.0335],
    [-0.006, -0.096, 0.008, 0.0335],
    [0.03, 0.01, 0.0045, 0.0335],
  ]);

  /* ---- upper receiver ---- */
  p.box(body, 0.062, 0.07, 0.3, 0, 0.086, -0.035, 0, 0, 0, 0.006, 0.004);
  p.box(body, 0.003, 0.026, 0.13, -0.032, 0.088, -0.025, 0, 0, 0, 0.0015, 0.001);
  // ejection port + bolt carrier on the right
  p.box(dark, 0.007, 0.036, 0.086, 0.0315, 0.09, -0.058, 0, 0, 0, 0.003, 0.0015);
  p.box(steel, 0.005, 0.016, 0.058, 0.0335, 0.09, -0.058, 0, 0, 0, 0.001, 0.0006);
  p.box(dark, 0.004, 0.01, 0.05, 0.0345, 0.101, -0.058, 0, 0, 0, 0.002, 0.001);
  p.box(steel, 0.005, 0.024, 0.01, 0.033, 0.066, -0.012, 0, 0, 0, 0.002, 0.001);
  p.box(body, 0.011, 0.024, 0.02, 0.034, 0.078, 0.014, 0.55, -0.35, 0, 0.003, 0.002);
  p.cyl(steel, 0.009, 0.042, 0.037, 0.104, 0.052, 'z', 12);
  p.cyl(dark, 0.011, 0.014, 0.037, 0.104, 0.079, 'z', 12);
  // left-side accent plate
  p.box(accent, 0.003, 0.009, 0.05, -0.0318, 0.1, 0.012, 0, 0, 0, 0.001, 0.0006);
  // continuous top rail
  addRail(p, body, 0, 0.124, hgFront + 0.004, 0.088);

  // charging handle (animated)
  const bolt = new PartSet();
  bolt.box(dark, 0.068, 0.011, 0.018, 0, 0, 0, 0, 0, 0, 0.003, 0.002);
  bolt.box(dark, 0.028, 0.012, 0.026, 0, 0, 0.008, 0, 0, 0, 0.003, 0.002);
  bolt.box(steel, 0.022, 0.01, 0.012, -0.026, 0, 0.014, 0, 0, 0, 0.002, 0.001);

  /* ---- handguard ---- */
  p.box(secondary, 0.066, 0.068, handguardLen, 0, 0.062, -0.19 - handguardLen / 2, 0, 0, 0, 0.012, 0.005);
  addMlok(p, rubber, 0.033, 0.062, hgFront + 0.035, -0.21, 4, 0.0285);
  // barrel nut + front cap
  p.cyl(steel, 0.006, 0.008, -0.0295, 0.028, -0.196, 'x', 10);
  p.box(dark, 0.0675, 0.0695, 0.014, 0, 0.062, hgFront + 0.006, 0, 0, 0, 0.011, 0.004);
  p.box(accent, 0.003, 0.005, 0.07, -0.0328, 0.086, -0.245, 0, 0, 0, 0.0012, 0.0006);
  // QD sling socket on the left
  p.torus(steel, 0.011, 0.0028, -0.0315, 0.062, -0.205, 0, Math.PI / 2, 0);

  /* ---- barrel, gas system, muzzle ---- */
  const extra = longBarrel ? 0.2 : 0;
  const barrelLen = 0.24 + extra;
  const barrelEnd = hgFront - barrelLen;
  p.cyl(steel, 0.0105, barrelLen, 0, 0.056, hgFront - barrelLen / 2, 'z', 20);
  p.box(dark, 0.027, 0.04, 0.03, 0, 0.062, hgFront - 0.018, 0, 0, 0, 0.004, 0.002);
  p.cyl(steel, 0.004, 0.2, 0, 0.086, hgFront + 0.08, 'z', 8);
  let muzzleZ: number;
  if (quiet) {
    p.cyl(steel, 0.014, 0.03, 0, 0.056, barrelEnd + 0.004, 'z', 16);
    muzzleZ = addSuppressor(p, m, 0.056, barrelEnd + 0.03, 0.029, 0.255);
  } else {
    p.cyl(steel, 0.017, 0.01, 0, 0.056, barrelEnd + 0.002, 'z', 16);
    muzzleZ = addBrake(p, m, 0.056, barrelEnd, 0.019, 0.095, 3);
  }

  /* ---- stock ---- */
  p.cyl(dark, 0.017, 0.185, 0, 0.056, 0.19, 'z', 20);
  p.cyl(steel, 0.024, 0.02, 0, 0.056, 0.1, 'z', 12);
  p.box(steel, 0.046, 0.07, 0.01, 0, 0.05, 0.107, 0, 0, 0, 0.005, 0.002);
  p.box(secondary, 0.058, 0.09, 0.15, 0, 0.044, 0.228, 0, 0, 0, 0.014, 0.006);
  p.box(rubber, 0.05, 0.014, 0.115, 0, 0.094, 0.228, 0, 0, 0, 0.006, 0.004);
  p.box(rubber, 0.06, 0.13, 0.026, 0, 0.032, 0.318, -0.06, 0, 0, 0.011, 0.006);
  p.box(steel, 0.032, 0.01, 0.05, 0, -0.008, 0.228, 0.38, 0, 0, 0.003, 0.002);
  p.box(accent, 0.004, 0.0035, 0.06, -0.0298, 0.06, 0.238, 0, 0, 0, 0.001, 0.0006);
  p.torus(steel, 0.012, 0.003, -0.031, 0.04, 0.168, 0, Math.PI / 2, 0);
  p.torus(steel, 0.012, 0.003, 0.031, 0.04, 0.168, 0, Math.PI / 2, 0);

  /* ---- pistol grip ---- */
  p.box(secondary, 0.042, 0.105, 0.052, 0, -0.06, 0.062, -0.3, 0, 0, 0.013, 0.005);
  p.box(secondary, 0.036, 0.082, 0.02, 0, -0.064, 0.094, -0.3, 0, 0, 0.009, 0.004);
  p.box(rubber, 0.043, 0.011, 0.007, 0, -0.086, 0.042, -0.3, 0, 0, 0.004, 0.002);
  p.box(rubber, 0.043, 0.011, 0.007, 0, -0.061, 0.034, -0.3, 0, 0, 0.004, 0.002);
  p.box(rubber, 0.043, 0.011, 0.007, 0, -0.036, 0.026, -0.3, 0, 0, 0.004, 0.002);
  p.box(steel, 0.046, 0.012, 0.056, 0, -0.112, 0.078, -0.3, 0, 0, 0.005, 0.002);

  /* ---- holographic sight + folded backup sights ---- */
  addHolo(p, m, 0.168, -0.085);

  /* ---- curved magazine ---- */
  const mag = new PartSet();
  {
    const topY = 0.03;
    const magL = extMag ? 0.335 : 0.225;
    const n = 10;
    const back: [number, number][] = [];
    const frontP: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const y = topY - magL * t;
      const c = -0.052 * t * t;
      back.push([0.028 + c, y]);
      frontP.push([-0.03 + c, y]);
    }
    mag.plate(secondary, back.concat(frontP.slice().reverse()), 0.044, 0, 0, 0, 0.005);
    for (let i = 0; i < 3; i++) {
      const t = 0.26 + i * 0.22;
      const y = topY - magL * t;
      const c = -0.052 * t * t;
      mag.box(dark, 0.046, 0.009, 0.006, 0, y, 0.028 + c, 0, 0, 0, 0.003, 0.0015);
      mag.box(dark, 0.003, 0.008, 0.03, -0.022, y + 0.012, -0.004 + c, 0, 0, 0, 0.002, 0.001);
      mag.box(dark, 0.003, 0.008, 0.03, 0.022, y + 0.012, -0.004 + c, 0, 0, 0, 0.002, 0.001);
    }
    const bottom = topY - magL;
    mag.box(steel, 0.047, 0.014, 0.066, 0, bottom - 0.002, -0.052, 0.22, 0, 0, 0.004, 0.002);
    mag.box(accent, 0.049, 0.01, 0.068, 0, bottom - 0.014, -0.058, 0.22, 0, 0, 0.004, 0.002);
    mag.cyl(brass, 0.0105, 0.038, 0, topY + 0.004, -0.006, 'x', 12);
  }

  return {
    ps: p,
    parts: {
      mag: { ps: mag, pos: [0, -0.03, -0.138] },
      bolt: { ps: bolt, pos: [0, 0.107, 0.106] },
    },
    muzzleZ,
    muzzleY: 0.056,
    sightY: 0.168,
    hands: { gy: -0.06, gz: 0.062, fy: 0.062, fz: -0.315, hw: 0.035 },
  };
}
