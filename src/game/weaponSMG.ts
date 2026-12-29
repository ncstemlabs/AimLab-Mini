import { PartSet, type GunMats } from './weaponKit';
import {
  addBrake,
  addPins,
  addRail,
  addRedDot,
  addSuppressor,
  addTrigger,
  addTriggerGuard,
  type BuiltGun,
} from './weaponParts';

/**
 * SMG family (MP5 / MP7 hybrid): tubular upper receiver, cocking tube, hooded front sight,
 * curved magazine and a tube red-dot sight. Variant 0 = stock, 1 = long barrel, 2 = extended mag, 3 = suppressed.
 */
export function buildDrift(m: GunMats, v: number): BuiltGun {
  const p = new PartSet();
  const { body, secondary, steel, dark, accent, rubber, brass } = m;
  const longBarrel = v === 1;
  const extMag = v === 2;
  const quiet = v === 3;
  const railY = 0.124;
  const rt = railY + 0.0125;
  const hgLen = v === 2 ? 0.19 : 0.215;
  const hgFront = -0.2 - hgLen;

  /* ---- lower receiver + magwell ---- */
  p.box(body, 0.056, 0.06, 0.25, 0, 0.032, -0.02, 0, 0, 0, 0.009, 0.004);
  p.box(body, 0.05, 0.08, 0.085, 0, 0.004, -0.112, 0.1, 0, 0, 0.008, 0.004);
  p.box(body, 0.054, 0.022, 0.09, 0, -0.036, -0.118, 0.1, 0, 0, 0.005, 0.003);
  addTriggerGuard(p, m, -0.064, 0.026, -0.08);
  addTrigger(p, m, -0.02, -0.006, -0.056);
  // selector, mag release, pins
  p.cyl(steel, 0.009, 0.009, -0.03, 0.046, 0.04, 'x', 14);
  p.box(steel, 0.007, 0.011, 0.03, -0.0345, 0.049, 0.056, 0, 0, 0.15, 0.002, 0.0015);
  p.box(accent, 0.004, 0.008, 0.009, -0.037, 0.053, 0.073, 0, 0, 0.15, 0.001, 0.0006);
  p.cyl(steel, 0.008, 0.007, -0.03, 0.012, -0.068, 'x', 12);
  p.box(steel, 0.006, 0.03, 0.014, -0.0315, 0.016, -0.07, 0, 0, 0, 0.003, 0.0015);
  addPins(p, m, [
    [0.03, 0.075, 0.007, 0.0285],
    [0.012, -0.02, 0.0075, 0.0285],
  ]);

  /* ---- tubular upper receiver, top spine + full-length rail ---- */
  p.cyl(body, 0.033, 0.31, 0, 0.088, -0.035, 'z', 24);
  p.box(body, 0.034, 0.022, 0.5, 0, 0.109, -0.17, 0, 0, 0, 0.005, 0.002);
  addRail(p, dark, 0, railY, hgFront + 0.004, 0.08);
  // ejection port + deflector on the right
  p.box(dark, 0.005, 0.024, 0.062, 0.0315, 0.096, -0.025, 0, 0, 0, 0.002, 0.001);
  p.box(steel, 0.003, 0.016, 0.046, 0.0325, 0.096, -0.025, 0, 0, 0, 0.001, 0.0006);
  p.box(body, 0.01, 0.022, 0.018, 0.034, 0.086, 0.022, 0.55, -0.35, 0, 0.003, 0.002);
  // accent plate on the left
  p.box(accent, 0.003, 0.007, 0.05, -0.034, 0.1, 0.0, 0, 0, 0, 0.001, 0.0006);
  // cocking tube on the left
  p.tube(steel, 0.013, 0.009, 0.16, -0.034, 0.098, -0.13, 'z', 16);
  p.box(dark, 0.004, 0.01, 0.13, -0.046, 0.098, -0.13, 0, 0, 0, 0.005, 0.0012);

  // charging handle (animated)
  const bolt = new PartSet();
  bolt.box(steel, 0.018, 0.02, 0.03, 0, 0, 0, 0, 0, 0, 0.004, 0.002);
  bolt.box(dark, 0.028, 0.02, 0.024, -0.018, -0.006, 0.006, 0, 0, 0.2, 0.006, 0.003);
  bolt.cyl(rubber, 0.011, 0.022, -0.034, -0.01, 0.006, 'x', 12);

  /* ---- drum rear sight + hooded front sight ---- */
  p.box(dark, 0.036, 0.018, 0.03, 0, 0.139, 0.062, 0, 0, 0, 0.004, 0.002);
  p.cyl(steel, 0.012, 0.048, 0, 0.15, 0.062, 'x', 18);
  p.cyl(dark, 0.014, 0.006, -0.026, 0.15, 0.062, 'x', 18);
  p.cyl(dark, 0.014, 0.006, 0.026, 0.15, 0.062, 'x', 18);
  p.cyl(rubber, 0.0046, 0.004, -0.009, 0.15, 0.075, 'z', 8);
  p.cyl(rubber, 0.0046, 0.004, 0.009, 0.15, 0.075, 'z', 8);
  const fsZ = -0.398;
  p.box(dark, 0.026, 0.03, 0.036, 0, 0.13, fsZ, 0, 0, 0, 0.004, 0.002);
  p.torus(dark, 0.015, 0.0032, 0, 0.16, fsZ - 0.002, 0, 0, 0, Math.PI * 2, 20);
  p.box(steel, 0.004, 0.028, 0.006, 0, 0.15, fsZ - 0.002, 0, 0, 0, 0.0015, 0.0008);

  /* ---- handguard with vents ---- */
  p.box(secondary, 0.062, 0.088, hgLen, 0, 0.066, -0.2 - hgLen / 2, 0, 0, 0, 0.014, 0.006);
  for (let i = 0; i < 3; i++) {
    const z = -0.245 - i * 0.058;
    p.box(rubber, 0.003, 0.018, 0.04, -0.0305, 0.066, z, 0, 0, 0, 0.007, 0.0012);
    p.box(rubber, 0.003, 0.018, 0.04, 0.0305, 0.066, z, 0, 0, 0, 0.007, 0.0012);
    if (z > hgFront + 0.03) p.box(rubber, 0.018, 0.003, 0.04, 0, 0.0245, z, 0, 0, 0, 0.007, 0.0012);
  }
  p.box(dark, 0.064, 0.09, 0.012, 0, 0.066, hgFront + 0.006, 0, 0, 0, 0.013, 0.004);
  p.box(steel, 0.0635, 0.0895, 0.01, 0, 0.066, -0.204, 0, 0, 0, 0.013, 0.004);
  p.box(accent, 0.003, 0.005, 0.06, -0.0318, 0.092, -0.27, 0, 0, 0, 0.0012, 0.0006);
  p.torus(steel, 0.011, 0.0028, -0.0315, 0.044, -0.214, 0, Math.PI / 2, 0);

  /* ---- barrel + muzzle ---- */
  const barrelLen = 0.09 + (longBarrel ? 0.2 : 0);
  const barrelEnd = hgFront - barrelLen;
  p.cyl(steel, 0.011, barrelLen, 0, 0.056, hgFront - barrelLen / 2, 'z', 18);
  let muzzleZ: number;
  if (quiet) {
    p.cyl(steel, 0.014, 0.03, 0, 0.056, barrelEnd + 0.004, 'z', 16);
    muzzleZ = addSuppressor(p, m, 0.056, barrelEnd + 0.03, 0.028, 0.245);
  } else {
    p.cyl(steel, 0.0165, 0.01, 0, 0.056, barrelEnd + 0.002, 'z', 16);
    muzzleZ = addBrake(p, m, 0.056, barrelEnd, 0.019, 0.09, 2);
  }

  /* ---- retractable stock ---- */
  p.box(dark, 0.05, 0.072, 0.022, 0, 0.07, 0.118, 0, 0, 0, 0.007, 0.003);
  p.cyl(steel, 0.006, 0.18, -0.022, 0.052, 0.205, 'z', 12);
  p.cyl(steel, 0.006, 0.18, 0.022, 0.052, 0.205, 'z', 12);
  p.box(secondary, 0.062, 0.108, 0.028, 0, 0.042, 0.3, -0.04, 0, 0, 0.011, 0.005);
  p.box(rubber, 0.064, 0.114, 0.014, 0, 0.04, 0.317, -0.04, 0, 0, 0.007, 0.004);
  p.box(accent, 0.004, 0.06, 0.006, -0.0318, 0.045, 0.286, -0.04, 0, 0, 0.001, 0.0006);
  p.box(steel, 0.02, 0.012, 0.03, 0, 0.02, 0.22, 0, 0, 0, 0.004, 0.002);

  /* ---- pistol grip ---- */
  p.box(secondary, 0.042, 0.105, 0.052, 0, -0.06, 0.062, -0.3, 0, 0, 0.013, 0.005);
  p.box(secondary, 0.036, 0.08, 0.02, 0, -0.062, 0.094, -0.3, 0, 0, 0.009, 0.004);
  p.box(rubber, 0.043, 0.011, 0.007, 0, -0.086, 0.042, -0.3, 0, 0, 0.004, 0.002);
  p.box(rubber, 0.043, 0.011, 0.007, 0, -0.061, 0.034, -0.3, 0, 0, 0.004, 0.002);
  p.box(rubber, 0.043, 0.011, 0.007, 0, -0.036, 0.026, -0.3, 0, 0, 0.004, 0.002);
  p.box(steel, 0.046, 0.012, 0.056, 0, -0.112, 0.078, -0.3, 0, 0, 0.005, 0.002);

  /* ---- red dot sight (reticle at y = 0.182) ---- */
  addRedDot(p, m, 0.182, -0.07, rt, 0.023, 0.066);

  /* ---- curved magazine ---- */
  const mag = new PartSet();
  {
    const magL = extMag ? 0.315 : 0.225;
    const n = 10;
    const back: [number, number][] = [];
    const frontP: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const y = 0.035 - magL * t;
      const c = -0.115 * t * t;
      back.push([0.031 + c, y]);
      frontP.push([-0.03 + c, y]);
    }
    mag.plate(secondary, back.concat(frontP.slice().reverse()), 0.034, 0, 0, 0, 0.005);
    for (let i = 0; i < 3; i++) {
      const t = 0.25 + i * 0.24;
      const y = 0.035 - magL * t;
      const c = -0.115 * t * t;
      mag.box(dark, 0.036, 0.008, 0.006, 0, y, 0.031 + c, 0.2 * t, 0, 0, 0.003, 0.0012);
    }
    // witness holes on the visible left side
    for (let i = 0; i < 4; i++) {
      const t = 0.3 + i * 0.16;
      const y = 0.035 - magL * t;
      const c = -0.115 * t * t;
      mag.cyl(rubber, 0.0045, 0.004, -0.017, y, c, 'x', 8);
    }
    const tilt = -Math.atan(0.23 / magL);
    const bottom = 0.035 - magL;
    mag.box(steel, 0.036, 0.014, 0.07, 0, bottom - 0.002, -0.112, tilt, 0, 0, 0.004, 0.002);
    mag.box(accent, 0.038, 0.01, 0.072, 0, bottom - 0.014, -0.119, tilt, 0, 0, 0.004, 0.002);
    mag.cyl(brass, 0.0095, 0.03, 0, 0.038, 0, 'x', 12);
  }

  return {
    ps: p,
    parts: {
      mag: { ps: mag, pos: [0, -0.025, -0.112] },
      bolt: { ps: bolt, pos: [-0.052, 0.098, -0.1] },
    },
    muzzleZ,
    muzzleY: 0.056,
    sightY: 0.182,
    hands: { gy: -0.06, gz: 0.062, fy: 0.066, fz: -0.31, hw: 0.033 },
  };
}
