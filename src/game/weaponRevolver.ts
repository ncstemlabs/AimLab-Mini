import { PartSet, type GunMats } from './weaponKit';
import type { BuiltGun } from './weaponParts';

/**
 * Hand cannon family (large-frame double-action magnum revolver): fluted swing-out cylinder with
 * brass cartridge rims, ventilated rib on a full underlug barrel, target sights, spurred hammer
 * and a raked finger-groove grip. Variant 0 = stock, 1 = long barrel, 2 = heavy magnum (ported),
 * 3 = match target (long barrel, ported, adjustable sight).
 */
export function buildEmber(m: GunMats, v: number): BuiltGun {
  const p = new PartSet();
  const { body, secondary, steel, dark, accent, rubber, brass } = m;
  const heavy = v === 1;
  const magnum = v === 2;
  const target = v === 3;
  const bLen = heavy ? 0.44 : target ? 0.39 : magnum ? 0.35 : 0.335;
  const cylR = magnum ? 0.054 : 0.05;
  const cylY = 0.056;
  const frameFront = -0.09;
  const frontZ = frameFront - bLen;
  const bY = 0.06;

  // sight heights follow the cylinder size so bigger cylinders still clear the top strap
  const strapY = cylY + cylR + 0.006;
  const strapTop = strapY + 0.008;
  const ribY = strapTop - 0.007;

  /* ---- frame ---- */
  // front frame block (barrel lug) and rear frame block (recoil shield / hammer housing)
  p.box(body, 0.035, 0.106, 0.042, 0, 0.059, frameFront + 0.017, 0, 0, 0, 0.007, 0.004);
  p.box(body, 0.035, 0.11, 0.03, 0, 0.056, 0.069, 0, 0, 0, 0.007, 0.004);
  // top strap over the cylinder + lower frame rail under it
  p.box(body, 0.03, 0.016, 0.178, 0, strapY, -0.005, 0, 0, 0, 0.004, 0.003);
  p.box(body, 0.03, 0.018, 0.13, 0, 0.0, -0.002, 0, 0, 0, 0.004, 0.002);
  // firing pin bushing on the rear face
  p.cyl(steel, 0.009, 0.008, 0, cylY, 0.085, 'z', 12);
  p.sphere(steel, 0.0035, 0, cylY, 0.09, 1, 1, 1, 8);
  // crane pins across the frame
  p.cyl(steel, 0.0075, 0.038, 0, 0.022, -0.056, 'x', 12);
  p.cyl(steel, 0.0075, 0.038, 0, 0.024, 0.06, 'x', 12);
  // side plate with screws (visible left side)
  p.box(steel, 0.003, 0.042, 0.062, -0.0185, 0.05, 0.018, 0, 0, 0, 0.003, 0.001);
  p.cyl(steel, 0.0045, 0.004, -0.021, 0.062, 0.036, 'x', 10);
  p.cyl(steel, 0.0045, 0.004, -0.021, 0.044, -0.004, 'x', 10);
  // cylinder release latch on the left
  p.box(steel, 0.004, 0.01, 0.03, -0.0188, 0.086, 0.03, 0, 0, 0, 0.002, 0.001);
  p.box(steel, 0.009, 0.009, 0.02, -0.0215, 0.083, 0.042, 0.35, 0, 0, 0.003, 0.0015);

  /* ---- barrel, underlug, rib and muzzle ---- */
  p.cyl(body, 0.019, bLen, 0, bY, frameFront - bLen / 2, 'z', 22, 0.0215);
  p.cyl(body, 0.0215, 0.024, 0, 0.059, -0.055, 'z', 22, 0.026);
  const lugLen = bLen - 0.016;
  p.box(body, 0.026, 0.038, lugLen, 0, 0.032, frameFront - lugLen / 2 - 0.004, 0, 0, 0, 0.008, 0.004);
  p.cyl(steel, 0.008, bLen - 0.07, 0, 0.035, frameFront - bLen / 2 - 0.02, 'z', 12);
  p.cyl(steel, 0.0105, 0.018, 0, 0.035, frontZ + 0.004, 'z', 12);
  // ventilated rib on steel posts
  p.box(body, 0.022, 0.014, bLen - 0.004, 0, ribY, frameFront - bLen / 2, 0, 0, 0, 0.004, 0.003);
  for (let i = 0; i < 4; i++) {
    const z = frameFront - 0.055 - i * ((bLen - 0.1) / 3);
    p.box(steel, 0.014, Math.max(0.012, ribY - 0.007 - 0.078), 0.018, 0, (ribY - 0.007 + 0.0805) / 2, z, 0, 0, 0, 0.002, 0.0015);
  }
  for (let i = 0; i < 5; i++) {
    const z = frameFront - 0.04 - i * ((bLen - 0.07) / 4);
    p.box(rubber, 0.012, 0.003, 0.018, 0, strapTop + 0.0002, z, 0, 0, 0, 0.004, 0.0006);
  }
  // muzzle crown, bore and accent ring
  p.tube(steel, 0.0225, 0.0165, 0.016, 0, bY, frontZ - 0.004, 'z', 22);
  p.cyl(rubber, 0.0155, 0.006, 0, bY, frontZ - 0.002, 'z', 16);
  p.torus(accent, 0.0202, 0.0016, 0, bY, frontZ + 0.013, 0, 0, 0, Math.PI * 2, 24);
  const muzzleZ = frontZ - 0.018;

  // compensated barrels: side ports near the muzzle
  if (magnum || target) {
    const n = magnum ? 4 : 3;
    for (let i = 0; i < n; i++) {
      const z = frameFront - 0.1 - i * 0.05;
      p.box(rubber, 0.005, 0.015, 0.024, -0.0192, 0.064, z, 0, 0, 0, 0.006, 0.0015);
      p.box(rubber, 0.005, 0.015, 0.024, 0.0192, 0.064, z, 0, 0, 0, 0.006, 0.0015);
    }
  }

  /* ---- sights (sight line sits just under y = 0.144) ---- */
  // rear: base + two blade ears + accent dots
  p.box(dark, 0.032, 0.012, 0.034, 0, strapTop + 0.006, 0.05, 0, 0, 0, 0.003, 0.002);
  p.box(dark, 0.006, 0.013, 0.012, -0.012, strapTop + 0.017, 0.045, 0, 0, 0, 0.002, 0.001);
  p.box(dark, 0.006, 0.013, 0.012, 0.012, strapTop + 0.017, 0.045, 0, 0, 0, 0.002, 0.001);
  p.sphere(accent, 0.0022, -0.012, strapTop + 0.017, 0.0388, 1, 1, 1, 8);
  p.sphere(accent, 0.0022, 0.012, strapTop + 0.017, 0.0388, 1, 1, 1, 8);
  if (target) {
    p.cyl(steel, 0.004, 0.005, -0.016, strapTop + 0.004, 0.052, 'x', 8);
    p.cyl(steel, 0.004, 0.005, 0.016, strapTop + 0.004, 0.052, 'x', 8);
  }
  // front: ramp base with accent insert + blade
  const fsZ = frontZ + 0.036;
  p.box(body, 0.016, 0.012, 0.07, 0, strapTop + 0.006, fsZ + 0.012, -0.04, 0, 0, 0.004, 0.002);
  p.box(dark, 0.007, 0.02, 0.03, 0, strapTop + 0.0135, fsZ, 0, 0, 0, 0.002, 0.001);
  p.box(accent, 0.004, 0.017, 0.008, 0, strapTop + 0.0135, fsZ - 0.013, 0.25, 0, 0, 0.001, 0.0006);

  /* ---- trigger guard + trigger ---- */
  const go: [number, number][] = [
    [-0.036, 0.012], [-0.052, -0.004], [-0.05, -0.03], [-0.032, -0.05], [-0.004, -0.054], [0.018, -0.042], [0.028, -0.018],
  ];
  const gi: [number, number][] = [
    [0.021, -0.019], [0.013, -0.034], [-0.005, -0.043], [-0.03, -0.04], [-0.042, -0.026], [-0.042, -0.006], [-0.03, 0.006],
  ];
  p.plate(dark, go.concat(gi), 0.016, 0, 0, 0, 0.003);
  p.plate(steel, [
    [-0.018, 0.01], [-0.026, 0.008], [-0.032, -0.008], [-0.032, -0.026], [-0.026, -0.036], [-0.02, -0.038], [-0.022, -0.026], [-0.02, -0.01],
  ], 0.009, 0, 0, 0, 0.002);

  /* ---- fluted cylinder with brass rims (animated) ---- */
  const spin = new PartSet();
  {
    spin.cyl(dark, cylR, 0.1, 0, 0, 0, 'z', 30);
    spin.cyl(steel, cylR + 0.001, 0.009, 0, 0, -0.045, 'z', 30);
    spin.cyl(steel, cylR + 0.001, 0.009, 0, 0, 0.045, 'z', 30);
    // six scalloped flutes
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + Math.PI / 6;
      spin.box(rubber, 0.01, 0.024, 0.066, Math.sin(a) * (cylR - 0.003), Math.cos(a) * (cylR - 0.003), 0, 0, 0, -a, 0.004, 0.002);
    }
    // chambers (front) and cartridge rims (rear)
    const rc = Math.min(0.0315, cylR * 0.63);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const cx = Math.sin(a) * rc;
      const cy = Math.cos(a) * rc;
      spin.cyl(rubber, 0.0115, 0.01, cx, cy, -0.049, 'z', 14);
      spin.cyl(brass, 0.0115, 0.006, cx, cy, 0.0495, 'z', 14);
      spin.cyl(dark, 0.0045, 0.008, cx, cy, 0.052, 'z', 10);
      spin.torus(steel, 0.0082, 0.0012, cx, cy, 0.0535, 0, 0, 0, Math.PI * 2, 12);
    }
    // extractor star
    spin.cyl(steel, 0.018, 0.008, 0, 0, 0.053, 'z', 18);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + Math.PI / 6;
      spin.box(steel, 0.012, 0.008, 0.008, Math.sin(a) * 0.018, Math.cos(a) * 0.018, 0.053, 0, 0, -a, 0.002, 0.001);
    }
  }

  /* ---- spurred hammer (animated) ---- */
  const hammer = new PartSet();
  hammer.box(steel, 0.012, 0.042, 0.018, 0, 0.012, 0.002, 0, 0, 0, 0.003, 0.002);
  hammer.box(steel, 0.016, 0.01, 0.034, 0, 0.036, 0.014, -0.45, 0, 0, 0.004, 0.002);
  for (let i = 0; i < 3; i++) hammer.box(dark, 0.0165, 0.002, 0.004, 0, 0.0395 - i * 0.003, 0.022 + i * 0.006, -0.45, 0, 0, 0.0008, 0.0005);

  /* ---- grip ---- */
  const grip: [number, number][] = [
    [0.07, 0.006], [0.083, -0.022], [0.094, -0.055], [0.108, -0.09], [0.125, -0.125], [0.143, -0.154],
    [0.13, -0.168], [0.104, -0.171], [0.084, -0.16], [0.072, -0.128], [0.061, -0.092], [0.052, -0.055],
    [0.042, -0.02], [0.034, 0.004],
  ];
  p.plate(secondary, grip, 0.038, 0, 0, 0, 0.008);
  // steel backstrap cap
  p.box(steel, 0.038, 0.03, 0.016, 0, 0.006, 0.066, -0.45, 0, 0, 0.004, 0.002);
  // finger swells on the front strap
  const groove: [number, number][] = [
    [-0.035, 0.046], [-0.075, 0.058], [-0.115, 0.07],
  ];
  for (const [y, z] of groove) {
    p.box(rubber, 0.04, 0.026, 0.014, 0, y, z + 0.001, -0.296, 0, 0, 0.007, 0.003);
  }
  // grip medallion on both sides
  for (const sx of [-1, 1]) {
    p.cyl(steel, 0.011, 0.004, sx * 0.0195, -0.07, 0.088, 'x', 16);
    p.cyl(accent, 0.0065, 0.002, sx * 0.022, -0.07, 0.088, 'x', 12);
  }
  // lanyard ring at the butt
  p.torus(steel, 0.011, 0.003, 0, -0.18, 0.114, 0.25, 0, 0, Math.PI * 2, 18);

  return {
    ps: p,
    parts: {
      spin: { ps: spin, pos: [0, cylY, 0.004] },
      hammer: { ps: hammer, pos: [0, 0.104, 0.084] },
    },
    muzzleZ,
    muzzleY: bY,
    // rear ears and front blade top out at the same height, which moves with the cylinder size
    sightY: strapTop + 0.0235,
    hands: { gy: -0.068, gz: 0.088, fy: -0.068, fz: 0.088, hw: 0.03 },
  };
}
