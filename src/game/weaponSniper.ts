import { PartSet, type GunMats } from './weaponKit';
import {
  addMlok,
  addPins,
  addRail,
  addScope,
  addTrigger,
  addTriggerGuard,
  type BuiltGun,
} from './weaponParts';

/**
 * Sniper family (bolt-action chassis rifle): cylindrical action, fluted heavy barrel, big 5x scope
 * with sunshade, folded bipod, adjustable cheek riser and a detachable box magazine.
 * Variant 0 = stock, 1 = long barrel, 2 = extended mag, 3 = long tactical brake.
 */
export function buildZenith(m: GunMats, v: number): BuiltGun {
  const p = new PartSet();
  const { body, secondary, steel, dark, accent, rubber, brass } = m;
  const longBarrel = v === 1;
  const extMag = v === 2;
  const bigBrake = v === 3;
  const railY = 0.116;
  const railTop = railY + 0.0125;

  /* ---- chassis ---- */
  p.box(body, 0.058, 0.068, 0.34, 0, 0.05, -0.06, 0, 0, 0, 0.007, 0.004);
  // lightening cuts on both sides + accent trim
  for (const z of [-0.13, -0.035, 0.06]) {
    p.box(dark, 0.004, 0.022, 0.06, -0.0292, 0.05, z, 0, 0, 0, 0.006, 0.0012);
    p.box(dark, 0.004, 0.022, 0.06, 0.0292, 0.05, z, 0, 0, 0, 0.006, 0.0012);
  }
  p.box(accent, 0.003, 0.005, 0.07, -0.0296, 0.076, -0.01, 0, 0, 0, 0.001, 0.0006);
  // magazine well
  p.box(body, 0.056, 0.06, 0.13, 0, 0.004, -0.09, 0, 0, 0, 0.006, 0.003);
  // trigger guard, trigger, safety, pins
  addTriggerGuard(p, m, -0.058, 0.08, -0.078);
  addTrigger(p, m, -0.014, -0.004, -0.056);
  p.cyl(steel, 0.0085, 0.009, -0.032, 0.062, 0.055, 'x', 14);
  p.box(steel, 0.006, 0.01, 0.03, -0.036, 0.064, 0.07, 0, 0, 0.14, 0.002, 0.001);
  p.box(accent, 0.0035, 0.007, 0.008, -0.038, 0.067, 0.087, 0, 0, 0.14, 0.001, 0.0005);
  addPins(p, m, [
    [0.03, 0.1, 0.007, 0.0295],
    [-0.01, -0.084, 0.008, 0.0305],
  ]);

  /* ---- action, ejection port, rails ---- */
  p.cyl(dark, 0.025, 0.24, 0, 0.088, 0.005, 'z', 24);
  p.box(steel, 0.006, 0.028, 0.085, 0.0235, 0.09, -0.02, 0, 0, 0, 0.003, 0.0015);
  p.box(dark, 0.004, 0.016, 0.066, 0.0262, 0.09, -0.02, 0, 0, 0, 0.002, 0.001);
  p.box(dark, 0.004, 0.012, 0.11, 0.0235, 0.088, 0.05, 0, 0, 0, 0.003, 0.001);
  addRail(p, dark, 0, railY, -0.16, 0.2);
  addRail(p, dark, 0, 0.093, -0.512, -0.22, 0.028);
  // bolt shroud at the rear of the action
  p.cyl(steel, 0.018, 0.042, 0, 0.088, 0.148, 'z', 18);
  p.cyl(dark, 0.0195, 0.012, 0, 0.088, 0.175, 'z', 18);

  // bolt handle (animated: pulls back during reload)
  const bolt = new PartSet();
  bolt.cyl(steel, 0.012, 0.022, 0, 0, 0, 'x', 14);
  bolt.limb(steel, 0.006, 0, 0, 0.026, -0.01, 0.026, 0.01, 0.0085, 12);
  bolt.tube(steel, 0.012, 0.008, 0.008, 0.028, -0.012, 0.03, 'y', 14);
  bolt.sphere(dark, 0.02, 0.031, -0.026, 0.036, 1, 1, 1, 14);
  bolt.sphere(steel, 0.008, 0.031, -0.041, 0.036, 1, 1, 1, 10);

  /* ---- free-float forend ---- */
  p.box(secondary, 0.06, 0.062, 0.31, 0, 0.056, -0.365, 0, 0, 0, 0.011, 0.005);
  addMlok(p, rubber, 0.03, 0.056, -0.49, -0.245, 3, 0.0255);
  // barrel clamp with bolts
  p.box(dark, 0.066, 0.034, 0.024, 0, 0.042, -0.522, 0, 0, 0, 0.005, 0.003);
  p.cyl(steel, 0.006, 0.008, -0.034, 0.042, -0.522, 'x', 10);
  p.cyl(steel, 0.006, 0.008, 0.034, 0.042, -0.522, 'x', 10);
  p.box(accent, 0.003, 0.005, 0.09, -0.0308, 0.076, -0.32, 0, 0, 0, 0.001, 0.0006);

  /* ---- heavy fluted barrel + muzzle brake ---- */
  const frontZ = -0.525;
  const barrelLen = 0.45 + (longBarrel ? 0.24 : 0);
  const barrelEnd = frontZ - barrelLen;
  p.cyl(steel, 0.0125, barrelLen, 0, 0.056, frontZ - barrelLen / 2, 'z', 22, 0.0155);
  // flutes along the rear half of the barrel
  for (const sx of [-1, 1]) {
    p.box(dark, 0.003, 0.005, 0.24, sx * 0.0142, 0.056, frontZ - 0.16, 0, 0, 0, 0.0015, 0.0008);
  }
  p.box(dark, 0.005, 0.003, 0.24, 0, 0.0705, frontZ - 0.16, 0, 0, 0, 0.0015, 0.0008);

  const bLen = bigBrake ? 0.2 : 0.11;
  const bR = bigBrake ? 0.028 : 0.024;
  const zc = barrelEnd - bLen / 2 + 0.014;
  p.cyl(steel, 0.017, 0.016, 0, 0.056, barrelEnd + 0.004, 'z', 16);
  p.box(dark, bR * 2, bR * 1.9, bLen, 0, 0.056, zc, 0, 0, 0, 0.006, 0.003);
  const ports = bigBrake ? 4 : 3;
  for (let i = 0; i < ports; i++) {
    const z = zc - bLen / 2 + 0.026 + i * ((bLen - 0.045) / (ports - 1));
    p.box(rubber, bR * 2 + 0.004, 0.014, 0.018, 0, 0.056, z, 0, 0, 0, 0.004, 0.0015);
    p.box(rubber, 0.013, 0.008, 0.02, 0, 0.056 + bR * 0.95, z, 0, 0, 0, 0.004, 0.0015);
  }
  p.tube(steel, 0.014, 0.008, 0.014, 0, 0.056, zc - bLen / 2 - 0.002, 'z', 16);
  p.box(accent, 0.004, 0.004, 0.022, -bR - 0.001, 0.056, zc + bLen * 0.3, 0, 0, 0, 0.001, 0.0006);
  const muzzleZ = zc - bLen / 2 - 0.01;

  /* ---- big scope (axis at y = 0.188) ---- */
  addScope(p, m, {
    cy: 0.188,
    cz: -0.015,
    tubeR: 0.026,
    tubeLen: 0.3,
    objR: 0.045,
    objLen: 0.1,
    eyeR: 0.038,
    eyeLen: 0.075,
    railTop,
    rings: [-0.105, 0.055],
    sunshade: 0.075,
  });
  // bubble level on the rear ring
  p.cyl(steel, 0.008, 0.03, 0.022, 0.152, 0.055, 'x', 12);
  p.sphere(accent, 0.004, 0.038, 0.152, 0.055, 1, 1, 1, 10);

  /* ---- precision stock ---- */
  // cheek riser on two posts
  p.cyl(steel, 0.008, 0.055, -0.018, 0.092, 0.31, 'y', 12);
  p.cyl(steel, 0.008, 0.055, 0.018, 0.092, 0.31, 'y', 12);
  p.cyl(steel, 0.0095, 0.008, -0.018, 0.1, 0.31, 'y', 12);
  p.cyl(steel, 0.0095, 0.008, 0.018, 0.1, 0.31, 'y', 12);
  p.box(secondary, 0.058, 0.034, 0.17, 0, 0.125, 0.31, 0, 0, 0, 0.014, 0.006);
  p.box(rubber, 0.05, 0.012, 0.135, 0, 0.146, 0.31, 0, 0, 0, 0.005, 0.003);
  // stock spine, butt and recoil pad
  p.box(secondary, 0.054, 0.08, 0.36, 0, 0.064, 0.315, 0.03, 0, 0, 0.013, 0.006);
  p.box(secondary, 0.056, 0.15, 0.045, 0, 0.028, 0.488, -0.08, 0, 0, 0.013, 0.006);
  p.box(rubber, 0.058, 0.156, 0.024, 0, 0.026, 0.516, -0.08, 0, 0, 0.011, 0.006);
  p.box(accent, 0.05, 0.12, 0.008, 0, 0.03, 0.497, -0.08, 0, 0, 0.003, 0.0015);
  p.torus(steel, 0.012, 0.003, -0.029, 0.05, 0.19, 0, Math.PI / 2, 0);
  // monopod under the toe
  p.box(steel, 0.02, 0.022, 0.05, 0, 0.0, 0.43, 0, 0, 0, 0.004, 0.002);
  p.cyl(steel, 0.0085, 0.055, 0, -0.016, 0.445, 'y', 12);
  p.cyl(rubber, 0.013, 0.012, 0, -0.048, 0.445, 'y', 12);

  /* ---- near-vertical precision grip ---- */
  p.box(secondary, 0.044, 0.108, 0.056, 0, -0.055, 0.108, -0.26, 0, 0, 0.013, 0.005);
  p.box(secondary, 0.038, 0.085, 0.02, 0, -0.06, 0.14, -0.26, 0, 0, 0.009, 0.004);
  p.box(rubber, 0.045, 0.011, 0.007, 0, -0.08, 0.088, -0.26, 0, 0, 0.004, 0.002);
  p.box(rubber, 0.045, 0.011, 0.007, 0, -0.055, 0.081, -0.26, 0, 0, 0.004, 0.002);
  p.box(rubber, 0.045, 0.011, 0.007, 0, -0.03, 0.074, -0.26, 0, 0, 0.004, 0.002);
  p.box(steel, 0.048, 0.013, 0.06, 0, -0.107, 0.122, -0.26, 0, 0, 0.005, 0.002);

  /* ---- folded bipod under the forend ---- */
  p.box(dark, 0.03, 0.028, 0.05, 0, 0.01, -0.48, 0, 0, 0, 0.005, 0.003);
  p.cyl(steel, 0.008, 0.27, -0.036, 0.014, -0.335, 'z', 12);
  p.cyl(steel, 0.008, 0.27, 0.036, 0.014, -0.335, 'z', 12);
  p.box(rubber, 0.022, 0.022, 0.03, -0.036, 0.012, -0.194, 0, 0, 0, 0.006, 0.003);
  p.box(rubber, 0.022, 0.022, 0.03, 0.036, 0.012, -0.194, 0, 0, 0, 0.006, 0.003);
  p.cyl(steel, 0.006, 0.04, 0, 0.012, -0.476, 'x', 10);

  /* ---- detachable box magazine ---- */
  const mag = new PartSet();
  {
    const magH = extMag ? 0.19 : 0.11;
    const topY = 0.03;
    mag.box(secondary, 0.048, magH, 0.12, 0, topY - magH / 2, -0.012, 0.03, 0, 0, 0.007, 0.004);
    mag.box(dark, 0.05, 0.008, 0.006, 0, topY - magH * 0.45, 0.048, 0.03, 0, 0, 0.003, 0.0015);
    mag.box(dark, 0.003, 0.008, 0.07, -0.0245, topY - magH * 0.45, -0.012, 0.03, 0, 0, 0.002, 0.001);
    mag.box(dark, 0.003, 0.008, 0.07, 0.0245, topY - magH * 0.45, -0.012, 0.03, 0, 0, 0.002, 0.001);
    const bottom = topY - magH;
    mag.box(steel, 0.054, 0.015, 0.126, 0, bottom - 0.002, -0.012, 0.03, 0, 0, 0.004, 0.002);
    mag.box(accent, 0.056, 0.01, 0.128, 0, bottom - 0.014, -0.012, 0.03, 0, 0, 0.004, 0.002);
    mag.cyl(brass, 0.012, 0.044, 0, topY + 0.004, -0.012, 'x', 12);
  }

  return {
    ps: p,
    parts: {
      mag: { ps: mag, pos: [0, -0.02, -0.095] },
      bolt: { ps: bolt, pos: [0.026, 0.088, 0.112] },
    },
    muzzleZ,
    muzzleY: 0.056,
    sightY: 0.188,
    hands: { gy: -0.055, gz: 0.108, fy: 0.056, fz: -0.335, hw: 0.031 },
  };
}
