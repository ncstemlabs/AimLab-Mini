import { PartSet, type GunMats } from './weaponKit';
import {
  addBrake,
  addMlok,
  addPins,
  addRail,
  addScope,
  addSuppressor,
  addTrigger,
  addTriggerGuard,
  type BuiltGun,
} from './weaponParts';

/**
 * Marksman rifle family (AR-10 / DMR pattern): heavy receiver, long M-LOK handguard, folded bipod,
 * low-power variable scope and a 20-round box magazine. Variant 0 = stock, 1 = long barrel, 2 = extended mag, 3 = suppressed.
 */
export function buildTempo(m: GunMats, v: number): BuiltGun {
  const p = new PartSet();
  const { body, secondary, steel, dark, accent, rubber, brass } = m;
  const longBarrel = v === 1;
  const extMag = v === 2;
  const quiet = v === 3;
  const railTop = 0.1375;
  const hgLen = v === 2 ? 0.32 : 0.36;
  const hgFront = -0.18 - hgLen;

  /* ---- lower receiver + magwell ---- */
  p.box(body, 0.068, 0.074, 0.25, 0, 0.014, 0.004, 0, 0, 0, 0.007, 0.004);
  p.box(body, 0.068, 0.096, 0.126, 0, -0.02, -0.136, 0.06, 0, 0, 0.006, 0.004);
  p.box(body, 0.074, 0.03, 0.132, 0, -0.062, -0.14, 0.06, 0, 0, 0.005, 0.003);
  p.box(body, 0.004, 0.042, 0.08, -0.0345, -0.002, -0.146, 0.06, 0, 0, 0.002, 0.001);
  p.box(body, 0.004, 0.042, 0.08, 0.0345, -0.002, -0.146, 0.06, 0, 0, 0.002, 0.001);
  addTriggerGuard(p, m, -0.068, 0.04, -0.088);
  addTrigger(p, m, -0.022, -0.014, -0.062);
  // selector, mag release, long bolt catch paddle, pins
  p.cyl(steel, 0.0095, 0.01, -0.037, 0.038, 0.032, 'x', 14);
  p.box(steel, 0.007, 0.012, 0.036, -0.042, 0.037, 0.05, 0, 0, 0.16, 0.002, 0.0015);
  p.box(accent, 0.004, 0.008, 0.01, -0.0445, 0.041, 0.07, 0, 0, 0.16, 0.001, 0.0006);
  p.cyl(steel, 0.0085, 0.008, -0.038, 0, -0.084, 'x', 12);
  p.box(steel, 0.007, 0.028, 0.068, -0.0375, 0.044, 0.058, 0, 0, 0, 0.002, 0.001);
  addPins(p, m, [
    [0.026, 0.1, 0.008, 0.035],
    [-0.004, -0.094, 0.0085, 0.035],
  ]);

  /* ---- upper receiver ---- */
  p.box(body, 0.066, 0.074, 0.34, 0, 0.088, -0.025, 0, 0, 0, 0.007, 0.004);
  // charging handle raceway on the left
  p.box(dark, 0.004, 0.014, 0.23, -0.034, 0.098, -0.04, 0, 0, 0, 0.005, 0.0015);
  // ejection port, bolt carrier, deflector and forward assist on the right
  p.box(dark, 0.007, 0.036, 0.092, 0.0335, 0.092, -0.05, 0, 0, 0, 0.003, 0.0015);
  p.box(steel, 0.005, 0.016, 0.064, 0.0355, 0.092, -0.05, 0, 0, 0, 0.001, 0.0006);
  p.box(steel, 0.005, 0.026, 0.011, 0.035, 0.066, 0.0, 0, 0, 0, 0.002, 0.001);
  p.box(body, 0.012, 0.028, 0.024, 0.036, 0.08, 0.02, 0.55, -0.35, 0, 0.003, 0.002);
  p.cyl(steel, 0.0095, 0.044, 0.039, 0.108, 0.06, 'z', 12);
  p.cyl(dark, 0.0115, 0.014, 0.039, 0.108, 0.088, 'z', 12);
  // left-side accent trim
  p.box(accent, 0.003, 0.008, 0.06, -0.0335, 0.108, 0.02, 0, 0, 0, 0.001, 0.0006);
  // rail
  addRail(p, body, 0, 0.125, hgFront + 0.004, 0.105);

  // reciprocating charging handle on the left (animated)
  const bolt = new PartSet();
  bolt.box(steel, 0.016, 0.018, 0.026, 0, 0, 0, 0, 0, 0, 0.004, 0.002);
  bolt.box(dark, 0.03, 0.016, 0.03, -0.014, -0.006, 0.004, 0, 0, 0.2, 0.005, 0.002);
  bolt.cyl(rubber, 0.0095, 0.02, -0.03, -0.01, 0.004, 'x', 12);

  /* ---- handguard ---- */
  p.box(secondary, 0.068, 0.07, hgLen, 0, 0.064, -0.18 - hgLen / 2, 0, 0, 0, 0.012, 0.005);
  addMlok(p, rubber, 0.034, 0.064, hgFront + 0.035, -0.2, 4, 0.031);
  p.box(steel, 0.0695, 0.0715, 0.012, 0, 0.064, -0.186, 0, 0, 0, 0.011, 0.004);
  p.box(dark, 0.0695, 0.0715, 0.014, 0, 0.064, hgFront + 0.007, 0, 0, 0, 0.011, 0.004);
  p.box(accent, 0.003, 0.005, 0.08, -0.0348, 0.088, -0.24, 0, 0, 0, 0.0012, 0.0006);
  p.torus(steel, 0.012, 0.003, -0.0335, 0.064, -0.2, 0, Math.PI / 2, 0);

  /* ---- barrel, gas system, muzzle ---- */
  const barrelLen = 0.4 + (longBarrel ? 0.22 : 0);
  const barrelEnd = hgFront - barrelLen;
  p.cyl(steel, 0.0125, barrelLen, 0, 0.056, hgFront - barrelLen / 2, 'z', 20, 0.013);
  p.box(dark, 0.03, 0.046, 0.034, 0, 0.066, hgFront - 0.022, 0, 0, 0, 0.004, 0.002);
  p.cyl(steel, 0.0045, 0.24, 0, 0.088, hgFront + 0.09, 'z', 8);
  let muzzleZ: number;
  if (quiet) {
    p.cyl(steel, 0.016, 0.032, 0, 0.056, barrelEnd + 0.004, 'z', 16);
    muzzleZ = addSuppressor(p, m, 0.056, barrelEnd + 0.03, 0.031, 0.27);
  } else {
    p.cyl(steel, 0.0185, 0.012, 0, 0.056, barrelEnd + 0.002, 'z', 16);
    muzzleZ = addBrake(p, m, 0.056, barrelEnd, 0.022, 0.1, 2);
  }

  /* ---- folded bipod under the handguard ---- */
  p.box(dark, 0.03, 0.024, 0.05, 0, 0.022, hgFront + 0.05, 0, 0, 0, 0.005, 0.003);
  p.cyl(steel, 0.008, 0.26, -0.036, 0.018, hgFront + 0.2, 'z', 12);
  p.cyl(steel, 0.008, 0.26, 0.036, 0.018, hgFront + 0.2, 'z', 12);
  p.box(rubber, 0.022, 0.022, 0.03, -0.036, 0.016, hgFront + 0.345, 0, 0, 0, 0.006, 0.003);
  p.box(rubber, 0.022, 0.022, 0.03, 0.036, 0.016, hgFront + 0.345, 0, 0, 0, 0.006, 0.003);
  p.cyl(steel, 0.006, 0.04, 0, 0.022, hgFront + 0.05, 'x', 10);

  /* ---- precision stock ---- */
  p.cyl(dark, 0.018, 0.17, 0, 0.058, 0.215, 'z', 20);
  p.cyl(steel, 0.025, 0.02, 0, 0.058, 0.126, 'z', 12);
  p.box(steel, 0.048, 0.072, 0.01, 0, 0.052, 0.132, 0, 0, 0, 0.005, 0.002);
  p.box(secondary, 0.058, 0.094, 0.17, 0, 0.046, 0.255, 0, 0, 0, 0.014, 0.006);
  p.box(rubber, 0.05, 0.015, 0.125, 0, 0.098, 0.255, 0, 0, 0, 0.007, 0.004);
  p.box(rubber, 0.06, 0.136, 0.026, 0, 0.032, 0.352, -0.06, 0, 0, 0.011, 0.006);
  p.box(steel, 0.034, 0.011, 0.052, 0, -0.014, 0.255, 0.38, 0, 0, 0.003, 0.002);
  p.cyl(steel, 0.016, 0.03, 0, -0.006, 0.282, 'x', 14);
  p.cyl(accent, 0.006, 0.032, 0, -0.006, 0.282, 'x', 12);
  p.box(accent, 0.004, 0.0035, 0.065, -0.0298, 0.062, 0.265, 0, 0, 0, 0.001, 0.0006);
  p.torus(steel, 0.012, 0.003, -0.031, 0.04, 0.19, 0, Math.PI / 2, 0);
  // rear monopod
  p.box(steel, 0.018, 0.02, 0.04, 0, -0.006, 0.3, 0, 0, 0, 0.004, 0.002);
  p.cyl(steel, 0.008, 0.05, 0, -0.018, 0.3, 'y', 12);
  p.cyl(rubber, 0.012, 0.01, 0, -0.044, 0.3, 'y', 12);

  /* ---- pistol grip ---- */
  p.box(secondary, 0.042, 0.105, 0.052, 0, -0.06, 0.078, -0.3, 0, 0, 0.013, 0.005);
  p.box(secondary, 0.036, 0.082, 0.02, 0, -0.064, 0.11, -0.3, 0, 0, 0.009, 0.004);
  p.box(rubber, 0.043, 0.011, 0.007, 0, -0.086, 0.058, -0.3, 0, 0, 0.004, 0.002);
  p.box(rubber, 0.043, 0.011, 0.007, 0, -0.061, 0.05, -0.3, 0, 0, 0.004, 0.002);
  p.box(rubber, 0.043, 0.011, 0.007, 0, -0.036, 0.042, -0.3, 0, 0, 0.004, 0.002);
  p.box(steel, 0.046, 0.012, 0.056, 0, -0.112, 0.094, -0.3, 0, 0, 0.005, 0.002);

  /* ---- variable scope (axis at y = 0.158) ---- */
  addScope(p, m, {
    cy: 0.158,
    cz: -0.07,
    tubeR: 0.021,
    tubeLen: 0.25,
    objR: 0.033,
    objLen: 0.075,
    eyeR: 0.03,
    eyeLen: 0.06,
    railTop,
    rings: [-0.155, 0.015],
  });
  // throw lever on the left of the eyepiece
  p.box(steel, 0.008, 0.007, 0.038, -0.036, 0.158, 0.105, 0, 0, -0.5, 0.002, 0.001);
  p.sphere(accent, 0.005, -0.055, 0.146, 0.105, 1, 1, 1, 10);

  /* ---- box magazine ---- */
  const mag = new PartSet();
  {
    const magH = extMag ? 0.335 : 0.23;
    const topY = 0.03;
    const outline: [number, number][] = [];
    const n = 6;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      outline.push([0.047, topY - magH * t]);
    }
    for (let i = n; i >= 0; i--) {
      const t = i / n;
      outline.push([-0.05 - 0.018 * t * t, topY - magH * t]);
    }
    mag.plate(secondary, outline, 0.052, 0, 0, 0, 0.006);
    for (let i = 0; i < 4; i++) {
      const y = topY - 0.05 - i * (magH * 0.21);
      mag.box(dark, 0.054, 0.01, 0.006, 0, y, 0.0465, 0, 0, 0, 0.003, 0.0015);
      mag.box(dark, 0.003, 0.01, 0.06, -0.026, y - 0.012, 0.008, 0, 0, 0, 0.002, 0.001);
      mag.box(dark, 0.003, 0.01, 0.06, 0.026, y - 0.012, 0.008, 0, 0, 0, 0.002, 0.001);
    }
    const bottom = topY - magH;
    mag.box(steel, 0.056, 0.014, 0.1, 0, bottom + 0.004, -0.008, 0, 0, 0, 0.004, 0.002);
    mag.box(accent, 0.058, 0.011, 0.102, 0, bottom - 0.009, -0.008, 0, 0, 0, 0.004, 0.002);
    mag.cyl(brass, 0.011, 0.042, 0, topY + 0.004, 0, 'x', 12);
  }

  return {
    ps: p,
    parts: {
      mag: { ps: mag, pos: [0, -0.03, -0.14] },
      bolt: { ps: bolt, pos: [-0.038, 0.098, -0.1] },
    },
    muzzleZ,
    muzzleY: 0.056,
    sightY: 0.158,
    hands: { gy: -0.06, gz: 0.078, fy: 0.064, fz: -0.34, hw: 0.036 },
  };
}
