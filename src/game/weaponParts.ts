import * as THREE from 'three';
import type { WeaponClass } from './types';
import { PartSet, getGloveMats, type GunMats, type Mat } from './weaponKit';

export interface HandAnchors {
  /** Firing-hand grip centre. */
  gy: number;
  gz: number;
  /** Support-hand hold point (handguard centre, or the grip on hand cannons). */
  fy: number;
  fz: number;
  /** Half width of the handguard at the support point. */
  hw?: number;
}

export interface PartSpec {
  ps: PartSet;
  pos: [number, number, number];
}

export interface BuiltGun {
  ps: PartSet;
  parts: Partial<Record<'mag' | 'bolt' | 'spin' | 'hammer', PartSpec>>;
  muzzleZ: number;
  muzzleY: number;
  /** Height of the sight line (optic axis, or top of the iron sights). Drives the ADS pose. */
  sightY: number;
  hands: HandAnchors;
}

/** Picatinny rail: base strip plus evenly spaced lugs. Top of the lugs sits at y + 0.0125. */
export function addRail(p: PartSet, mat: Mat, x: number, y: number, z0: number, z1: number, width = 0.03): void {
  const zMin = Math.min(z0, z1);
  const zMax = Math.max(z0, z1);
  const len = zMax - zMin;
  if (len < 0.02) return;
  p.box(mat, width, 0.01, len, x, y, (zMin + zMax) / 2, 0, 0, 0, 0.002, 0.0015);
  const step = 0.02;
  const n = Math.max(1, Math.floor((len - 0.008) / step));
  for (let i = 0; i < n; i++) {
    const z = zMin + 0.012 + i * step;
    p.box(mat, width, 0.009, 0.012, x, y + 0.008, z, 0, 0, 0, 0.0012, 0.001);
  }
}

/** M-LOK style slots cut into both sides and the underside of a handguard. */
export function addMlok(p: PartSet, mat: Mat, halfW: number, y: number, z0: number, z1: number, n: number, bottomY: number | null = null): void {
  const len = Math.abs(z1 - z0);
  const zMin = Math.min(z0, z1);
  for (let i = 0; i < n; i++) {
    const z = zMin + ((i + 0.5) / n) * len;
    p.box(mat, 0.003, 0.013, 0.044, -halfW + 0.0002, y, z, 0, 0, 0, 0.006, 0.001);
    p.box(mat, 0.003, 0.013, 0.044, halfW - 0.0002, y, z, 0, 0, 0, 0.006, 0.001);
    if (bottomY !== null) p.box(mat, 0.014, 0.003, 0.044, 0, bottomY, z, 0, 0, 0, 0.006, 0.001);
  }
}

/** Holographic sight. cy is the reticle height (caller matches it to the ADS pose). */
export function addHolo(p: PartSet, m: GunMats, cy: number, cz: number): void {
  p.box(m.dark, 0.048, 0.022, 0.08, 0, cy - 0.032, cz, 0, 0, 0, 0.005, 0.003);
  // protective hood
  p.box(m.dark, 0.006, 0.058, 0.05, -0.022, cy + 0.002, cz - 0.012, 0, 0, 0, 0.0025, 0.002);
  p.box(m.dark, 0.006, 0.058, 0.05, 0.022, cy + 0.002, cz - 0.012, 0, 0, 0, 0.0025, 0.002);
  p.box(m.dark, 0.05, 0.006, 0.05, 0, cy + 0.034, cz - 0.012, 0, 0, 0, 0.0025, 0.002);
  p.box(m.dark, 0.044, 0.008, 0.012, 0, cy - 0.024, cz + 0.016, 0, 0, 0, 0.002, 0.0015);
  p.box(m.dark, 0.044, 0.008, 0.01, 0, cy - 0.024, cz - 0.037, 0, 0, 0, 0.002, 0.0015);
  // coated window + lit reticle
  p.window(m.lens, 0.036, 0.048, 0, cy, cz - 0.004);
  p.torus(m.accent, 0.0085, 0.0009, 0, cy, cz - 0.002, 0, 0, 0, Math.PI * 2, 22);
  p.sphere(m.accent, 0.0016, 0, cy, cz - 0.002, 1, 1, 1, 8);
  // clamp + bolts on the visible left side
  p.box(m.steel, 0.009, 0.024, 0.04, -0.027, cy - 0.034, cz, 0, 0, 0, 0.0025, 0.0015);
  p.cyl(m.steel, 0.0045, 0.007, -0.031, cy - 0.041, cz - 0.012, 'x', 8);
  p.cyl(m.steel, 0.0045, 0.007, -0.031, cy - 0.041, cz + 0.012, 'x', 8);
  // brightness button + status LED
  p.box(m.steel, 0.012, 0.006, 0.005, -0.01, cy - 0.02, cz + 0.019, 0, 0, 0, 0.0015, 0.0008);
  p.box(m.accent, 0.004, 0.0025, 0.003, 0.012, cy - 0.02, cz + 0.0185, 0, 0, 0, 0.0008, 0.0005);
  // folded backup iron sights on the rail
  p.box(m.dark, 0.024, 0.012, 0.05, 0, cy - 0.028, cz + 0.128, 0, 0, 0, 0.003, 0.002);
  p.cyl(m.steel, 0.004, 0.027, 0, cy - 0.029, cz + 0.106, 'x', 8);
  p.box(m.dark, 0.021, 0.012, 0.052, 0, cy - 0.028, cz - 0.385, 0, 0, 0, 0.003, 0.002);
  p.cyl(m.steel, 0.004, 0.024, 0, cy - 0.029, cz - 0.362, 'x', 8);
}

/** Tube red-dot sight with coated lenses, turret caps and a rail clamp. */
export function addRedDot(p: PartSet, m: GunMats, cy: number, cz: number, railTop: number, r = 0.022, len = 0.064): void {
  p.tube(m.dark, r, r * 0.84, len, 0, cy, cz, 'z', 26);
  p.tube(m.dark, r + 0.003, r * 0.8, 0.012, 0, cy, cz - len / 2 + 0.004, 'z', 26);
  p.tube(m.dark, r + 0.003, r * 0.8, 0.012, 0, cy, cz + len / 2 - 0.004, 'z', 26);
  p.disc(m.lens, r * 0.8, 0, cy, cz - len / 2 + 0.01, true);
  p.disc(m.lens, r * 0.8, 0, cy, cz + len / 2 - 0.01, false);
  p.sphere(m.accent, 0.0017, 0, cy, cz + 0.004, 1, 1, 1, 8);
  // elevation + windage turrets
  p.cyl(m.steel, r * 0.42, 0.012, 0, cy + r + 0.004, cz, 'y', 14);
  p.cyl(m.dark, r * 0.46, 0.009, 0, cy + r + 0.014, cz, 'y', 14);
  p.cyl(m.steel, r * 0.4, 0.014, r + 0.006, cy, cz, 'x', 14);
  p.cyl(m.dark, r * 0.44, 0.009, r + 0.018, cy, cz, 'x', 14);
  p.box(m.accent, 0.0025, 0.006, 0.008, r + 0.0235, cy, cz, 0, 0, 0, 0.0008, 0.0005);
  // rail mount
  const gap = cy - r - railTop;
  const mh = Math.max(0.014, gap + 0.016);
  p.box(m.dark, 0.032, mh, 0.054, 0, railTop + mh / 2 - 0.004, cz, 0, 0, 0, 0.004, 0.0025);
  p.box(m.steel, 0.008, 0.022, 0.038, -0.021, railTop + 0.008, cz, 0, 0, 0, 0.002, 0.0015);
  p.cyl(m.steel, 0.0045, 0.007, -0.025, railTop + 0.002, cz - 0.012, 'x', 8);
  p.cyl(m.steel, 0.0045, 0.007, -0.025, railTop + 0.002, cz + 0.012, 'x', 8);
}

export interface ScopeOpts {
  cy: number;
  cz: number;
  tubeR: number;
  tubeLen: number;
  objR: number;
  objLen: number;
  eyeR: number;
  eyeLen: number;
  railTop: number;
  rings: [number, number];
  sunshade?: number;
}

/** Rifle scope: main tube, tapered objective bell, eyepiece, coated lenses, three turrets and bolted rings. */
export function addScope(p: PartSet, m: GunMats, o: ScopeOpts): void {
  const front = o.cz - o.tubeLen / 2;
  const rear = o.cz + o.tubeLen / 2;
  // The tube, tapers and bells are single-wall open shells: they look solid from outside but
  // are see-through from inside, so aiming through the scope shows the range instead of a dark bore.
  p.shell(m.dark, o.tubeR, o.tubeR, o.tubeLen, 0, o.cy, o.cz, 'z', 28);
  // objective cone, bell, glass, optional sunshade
  const taperO = 0.045;
  p.shell(m.dark, o.objR * 0.96, o.tubeR, taperO, 0, o.cy, front - taperO / 2, 'z', 28);
  const objRear = front - taperO;
  p.shell(m.dark, o.objR, o.objR, o.objLen, 0, o.cy, objRear - o.objLen / 2, 'z', 28);
  p.tube(m.dark, o.objR + 0.002, o.objR * 0.87, 0.012, 0, o.cy, objRear - 0.006, 'z', 28);
  const objFront = objRear - o.objLen;
  p.tube(m.dark, o.objR + 0.001, o.objR * 0.9, 0.01, 0, o.cy, objFront + 0.005, 'z', 28);
  p.disc(m.lens, o.objR * 0.82, 0, o.cy, objFront + 0.009, true);
  if (o.sunshade) {
    p.shell(m.dark, o.objR + 0.0015, o.objR + 0.0015, o.sunshade, 0, o.cy, objFront - o.sunshade / 2 + 0.004, 'z', 28);
    p.tube(m.steel, o.objR + 0.0006, o.objR * 0.9, 0.008, 0, o.cy, objFront - 0.003, 'z', 28);
  }
  // ocular cone + eyepiece
  const taperE = 0.04;
  p.shell(m.dark, o.tubeR, o.eyeR, taperE, 0, o.cy, rear + taperE / 2, 'z', 28);
  const eyeFront = rear + taperE;
  p.shell(m.dark, o.eyeR, o.eyeR, o.eyeLen, 0, o.cy, eyeFront + o.eyeLen / 2, 'z', 28);
  const eyeRear = eyeFront + o.eyeLen;
  p.tube(m.dark, o.eyeR + 0.0025, o.eyeR * 0.86, 0.022, 0, o.cy, eyeRear - 0.011, 'z', 28);
  p.tube(m.steel, o.eyeR + 0.0002, o.eyeR * 0.8, 0.006, 0, o.cy, eyeRear - 0.002, 'z', 28);
  p.disc(m.lens, o.eyeR * 0.78, 0, o.cy, eyeRear - 0.003, false);
  // turrets: elevation (top), windage (right), parallax (left)
  const tz = o.cz - 0.008;
  p.cyl(m.steel, o.tubeR * 0.58, 0.024, 0, o.cy + o.tubeR + 0.006, tz, 'y', 16);
  p.cyl(m.dark, o.tubeR * 0.66, 0.014, 0, o.cy + o.tubeR + 0.024, tz, 'y', 16);
  p.box(m.accent, 0.003, 0.002, o.tubeR * 0.9, 0, o.cy + o.tubeR + 0.0315, tz, 0, 0, 0, 0.0008, 0.0005);
  p.cyl(m.steel, o.tubeR * 0.52, 0.022, o.tubeR + 0.006, o.cy, tz, 'x', 16);
  p.cyl(m.dark, o.tubeR * 0.6, 0.012, o.tubeR + 0.022, o.cy, tz, 'x', 16);
  p.cyl(m.steel, o.tubeR * 0.5, 0.02, -(o.tubeR + 0.005), o.cy, o.cz + 0.04, 'x', 16);
  p.cyl(m.dark, o.tubeR * 0.57, 0.012, -(o.tubeR + 0.019), o.cy, o.cz + 0.04, 'x', 16);
  // rings + rail mounts
  for (const rz of o.rings) {
    p.tube(m.dark, o.tubeR + 0.007, o.tubeR + 0.0006, 0.03, 0, o.cy, rz, 'z', 24);
    const bottom = o.cy - o.tubeR;
    const h = Math.max(0.012, bottom - o.railTop + 0.01);
    p.box(m.dark, 0.036, h, 0.03, 0, bottom - h / 2 + 0.0015, rz, 0, 0, 0, 0.005, 0.0025);
    p.cyl(m.steel, 0.0048, 0.04, 0, bottom - 0.003, rz, 'x', 8);
    p.cyl(m.steel, 0.005, 0.008, -(o.tubeR + 0.008), o.cy, rz, 'x', 8);
  }
}

/** Suppressor with mount collar, grip rings, accent band and a real bore. Returns the new muzzle z. */
export function addSuppressor(p: PartSet, m: GunMats, y: number, zRear: number, r = 0.028, len = 0.25): number {
  const zFront = zRear - len;
  p.tube(m.dark, r, r * 0.5, len, 0, y, zRear - len / 2, 'z', 24);
  p.tube(m.steel, r + 0.003, r * 0.55, 0.024, 0, y, zRear - 0.012, 'z', 24);
  for (const f of [0.42, 0.56, 0.7]) {
    p.tube(m.dark, r + 0.0018, r * 0.86, 0.012, 0, y, zRear - len * f, 'z', 24);
  }
  p.tube(m.accent, r + 0.0012, r * 0.9, 0.006, 0, y, zFront + 0.034, 'z', 24);
  p.tube(m.dark, r, r * 0.42, 0.014, 0, y, zFront + 0.007, 'z', 24);
  p.cyl(m.rubber, r * 0.44, 0.004, 0, y, zFront + 0.012, 'z', 14);
  return zFront - 0.004;
}

/** Ported muzzle brake / flash hider built around a hollow tube. Returns the new muzzle z. */
export function addBrake(p: PartSet, m: GunMats, y: number, zRear: number, r: number, len: number, chambers = 2): number {
  const zFront = zRear - len;
  p.tube(m.dark, r, r * 0.42, len, 0, y, zRear - len / 2, 'z', 20);
  p.tube(m.steel, r + 0.002, r * 0.5, 0.012, 0, y, zRear - 0.008, 'z', 20);
  for (let i = 0; i < chambers; i++) {
    const zc = zRear - 0.026 - i * ((len - 0.04) / chambers);
    p.box(m.rubber, 0.012, 0.007, 0.018, 0, y + r - 0.002, zc, 0, 0, 0, 0.003, 0.0015);
    p.box(m.rubber, 0.007, 0.012, 0.018, -(r - 0.002), y, zc, 0, 0, 0, 0.003, 0.0015);
    p.box(m.rubber, 0.007, 0.012, 0.018, r - 0.002, y, zc, 0, 0, 0, 0.003, 0.0015);
    if (i < chambers - 1) p.tube(m.dark, r + 0.0015, r * 0.45, 0.01, 0, y, zc - 0.02, 'z', 20);
  }
  p.tube(m.steel, r + 0.001, r * 0.42, 0.01, 0, y, zFront + 0.006, 'z', 20);
  return zFront - 0.002;
}

/** Trigger guard: a beveled strip that follows a curved outline from frontZ to rearZ. */
export function addTriggerGuard(p: PartSet, m: GunMats, frontZ: number, rearZ: number, bottomY: number): void {
  const span = rearZ - frontZ;
  const o: [number, number][] = [
    [frontZ, -0.012],
    [frontZ + 0.002, bottomY + 0.036],
    [frontZ + 0.016, bottomY + 0.016],
    [frontZ + 0.04, bottomY + 0.004],
    [frontZ + span * 0.7, bottomY],
    [rearZ - 0.008, bottomY + 0.01],
    [rearZ, bottomY + 0.034],
  ];
  const cx = (frontZ + rearZ) / 2 + 0.005;
  const cy = -0.02;
  const inner = o
    .slice()
    .reverse()
    .map(([z, y]) => {
      const dz = cx - z;
      const dy = cy - y;
      const d = Math.hypot(dz, dy) || 1;
      return [z + (dz / d) * 0.012, y + (dy / d) * 0.012] as [number, number];
    });
  p.plate(m.dark, o.concat(inner), 0.016, 0, 0, 0, 0.003);
}

/** Curved trigger blade. */
export function addTrigger(p: PartSet, m: GunMats, z: number, topY: number, bottomY: number): void {
  const mid = (topY + bottomY) / 2;
  const pts: [number, number][] = [
    [z + 0.005, topY],
    [z - 0.003, topY - 0.002],
    [z - 0.01, mid],
    [z - 0.008, bottomY + 0.004],
    [z - 0.001, bottomY],
    [z + 0.003, bottomY + 0.001],
    [z, mid],
    [z + 0.006, topY - 0.008],
  ];
  p.plate(m.steel, pts, 0.008, 0, 0, 0, 0.002);
}

/** Pins / bolt heads that show on both sides of a receiver: [y, z, radius, halfWidth]. */
export function addPins(p: PartSet, m: GunMats, items: [number, number, number, number][]): void {
  for (const [y, z, r, hw] of items) {
    p.cyl(m.steel, r, 0.005, -hw, y, z, 'x', 12);
    p.cyl(m.steel, r, 0.005, hw, y, z, 'x', 12);
    p.cyl(m.dark, r * 0.42, 0.006, -hw - 0.0004, y, z, 'x', 6);
    p.cyl(m.dark, r * 0.42, 0.006, hw + 0.0004, y, z, 'x', 6);
  }
}

export function attachAt(ps: PartSet, parent: THREE.Object3D, x: number, y: number, z: number, rx = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.x = rx;
  ps.attach(g);
  parent.add(g);
  return g;
}

/**
 * Tactical gloves for the viewmodel: firing hand wraps the pistol grip and works the trigger,
 * support hand cradles the handguard (or cups the firing hand on hand cannons).
 */
export function attachHands(gun: THREE.Group, cls: WeaponClass, accent: Mat, a: HandAnchors): void {
  const { core, pad, sleeve } = getGloveMats();
  const { gy, gz, fy, fz } = a;
  const hw = a.hw ?? 0.034;
  const p = new PartSet();

  /* ---- firing hand (built in the grip's frame, then raked with the grip) ---- */
  const rh = new PartSet();
  // back of hand on the right side + knuckle guard
  rh.box(core, 0.054, 0.1, 0.088, 0.04, -0.02, 0.014, 0, 0.2, -0.08, 0.02, 0.008);
  rh.box(pad, 0.018, 0.058, 0.06, 0.068, -0.012, 0.004, 0, 0.2, -0.06, 0.008, 0.004);
  rh.box(pad, 0.014, 0.022, 0.032, 0.042, 0.036, 0.05, 0.2, 0, 0, 0.005, 0.002);
  // three fingers wrapped across the front strap
  for (let i = 0; i < 3; i++) {
    const y = 0.02 - i * 0.028;
    rh.capsule(core, 0.0114, 0.046, 0.002, y, -0.041, 0, 0, Math.PI / 2, 8);
    rh.capsule(core, 0.0106, 0.032, -0.034, y, -0.025, Math.PI / 2, 0, 0, 8);
    rh.sphere(core, 0.0116, -0.035, y, -0.008, 1, 1, 1, 8);
  }
  // trigger finger
  rh.limb(core, 0.046, 0.042, 0.004, 0.03, 0.046, -0.042, 0.0128, 0.012);
  rh.limb(core, 0.03, 0.046, -0.042, 0.004, 0.036, -0.078, 0.012, 0.0105);
  rh.sphere(core, 0.0132, 0.03, 0.046, -0.042, 1, 1, 1, 8);
  rh.sphere(core, 0.0108, 0.004, 0.036, -0.08, 1, 1, 1, 8);
  // thumb wraps the backstrap to the left side
  rh.limb(core, 0.034, 0.05, 0.034, -0.012, 0.052, 0.042, 0.0142, 0.0132);
  rh.limb(core, -0.012, 0.052, 0.042, -0.04, 0.036, 0.012, 0.0132, 0.0118);
  rh.limb(core, -0.04, 0.036, 0.012, -0.041, 0.022, -0.016, 0.0118, 0.0105);
  rh.sphere(core, 0.0128, -0.012, 0.052, 0.042, 1, 1, 1, 8);
  rh.sphere(core, 0.0108, -0.041, 0.022, -0.018, 1, 1, 1, 8);
  attachAt(rh, gun, 0, gy, gz, -0.3);

  // right wrist, cuff and fabric sleeve (gun space)
  {
    const wrist = new THREE.Vector3(0.07, gy - 0.078, gz + 0.068);
    const elbow = new THREE.Vector3(0.235, gy - 0.46, gz + 0.26);
    const dir = new THREE.Vector3().subVectors(elbow, wrist).normalize();
    p.limbV(pad, wrist.clone().addScaledVector(dir, -0.024), wrist.clone().addScaledVector(dir, 0.056), 0.036, 0.042, 12);
    p.limbV(sleeve, wrist.clone().addScaledVector(dir, 0.054), elbow, 0.038, 0.05, 12);
    // bunched fabric folds just behind the cuff
    p.limbV(sleeve, wrist.clone().addScaledVector(dir, 0.075), wrist.clone().addScaledVector(dir, 0.102), 0.0435, 0.0445, 12);
    p.limbV(sleeve, wrist.clone().addScaledVector(dir, 0.125), wrist.clone().addScaledVector(dir, 0.15), 0.044, 0.0455, 12);
    // cuff strap + small accent tab
    const cuff = wrist.clone().addScaledVector(dir, 0.032);
    p.torus(pad, 0.0422, 0.005, cuff.x, cuff.y, cuff.z, 0.75, -0.55, 0, Math.PI * 2, 16);
    p.box(accent, 0.016, 0.005, 0.03, wrist.x - 0.022, wrist.y - 0.012, wrist.z + 0.035, 0.5, -0.5, -0.4, 0.002, 0.004);
  }

  if (cls === 'cannon') {
    /* ---- support hand cups the firing hand ---- */
    const lh = new PartSet();
    lh.box(core, 0.066, 0.056, 0.084, -0.036, -0.034, 0.006, 0, 0, 0.2, 0.018, 0.008);
    lh.box(pad, 0.05, 0.014, 0.07, -0.042, -0.064, 0.006, 0, 0, 0.2, 0.006, 0.003);
    lh.box(pad, 0.012, 0.046, 0.06, -0.07, -0.036, 0.006, 0.1, 0, 0.15, 0.005, 0.003);
    for (let i = 0; i < 3; i++) {
      const y = 0.002 - i * 0.026;
      lh.capsule(core, 0.0114, 0.038, -0.008, y, -0.066, 0, 0, Math.PI / 2, 8);
      lh.sphere(core, 0.0114, 0.023, y, -0.066, 1, 1, 1, 8);
    }
    // thumb lies over the back of the firing hand
    lh.limb(core, -0.036, 0.03, 0.036, -0.004, 0.048, 0.012, 0.0142, 0.013);
    lh.limb(core, -0.004, 0.048, 0.012, -0.03, 0.046, -0.028, 0.013, 0.0115);
    lh.sphere(core, 0.013, -0.004, 0.048, 0.012, 1, 1, 1, 8);
    lh.sphere(core, 0.0115, -0.031, 0.046, -0.03, 1, 1, 1, 8);
    attachAt(lh, gun, 0, gy, gz, -0.3);

    const wrist = new THREE.Vector3(-0.082, gy - 0.078, gz + 0.06);
    const elbow = new THREE.Vector3(-0.36, gy - 0.44, gz + 0.02);
    const dir = new THREE.Vector3().subVectors(elbow, wrist).normalize();
    p.limbV(pad, wrist.clone().addScaledVector(dir, -0.024), wrist.clone().addScaledVector(dir, 0.056), 0.035, 0.041, 12);
    p.limbV(sleeve, wrist.clone().addScaledVector(dir, 0.054), elbow, 0.036, 0.048, 12);
    p.limbV(sleeve, wrist.clone().addScaledVector(dir, 0.078), wrist.clone().addScaledVector(dir, 0.104), 0.0415, 0.0425, 12);
    p.limbV(sleeve, wrist.clone().addScaledVector(dir, 0.128), wrist.clone().addScaledVector(dir, 0.152), 0.042, 0.0435, 12);
  } else {
    /* ---- support hand cradles the handguard (C-clamp: fingers wrap the near side) ---- */
    const lh = new PartSet();
    // palm under the handguard, heel toward the shooter
    lh.box(core, 0.078, 0.036, 0.108, -0.012, -0.052, 0.002, 0, 0, 0.14, 0.016, 0.008);
    lh.box(pad, 0.054, 0.012, 0.068, -0.016, -0.071, 0.004, 0, 0, 0.14, 0.006, 0.003);
    // four fingers curl up the near (left) side; the index rides highest
    for (let i = 0; i < 4; i++) {
      const z = 0.04 - i * 0.026;
      const fx = -(hw + 0.0115);
      const top = 0.012 - i * 0.006;
      lh.limb(core, -0.008, -0.05, z, fx + 0.006, -0.03, z + 0.002, 0.0124, 0.0118);
      lh.sphere(core, 0.0126, fx + 0.006, -0.03, z + 0.002, 1, 1, 1, 8);
      lh.limb(core, fx + 0.006, -0.03, z + 0.002, fx, top, z - 0.002, 0.0118, 0.0102);
      lh.sphere(core, 0.0108, fx, top + 0.001, z - 0.002, 1, 1, 1, 8);
      lh.box(pad, 0.011, 0.016, 0.019, fx - 0.0085, 0.001 + i * 0.001, z, 0.1, 0, 0.2, 0.004, 0.003);
    }
    // thumb wraps the far (right) side of the handguard
    lh.limb(core, 0.024, -0.04, 0.05, 0.048, -0.01, 0.022, 0.0142, 0.0128);
    lh.limb(core, 0.048, -0.01, 0.022, 0.047, 0.014, -0.014, 0.0128, 0.011);
    lh.sphere(core, 0.0136, 0.048, -0.01, 0.022, 1, 1, 1, 8);
    lh.sphere(core, 0.011, 0.047, 0.014, -0.016, 1, 1, 1, 8);
    attachAt(lh, gun, -0.004, fy, fz, 0);

    const wrist = new THREE.Vector3(-0.078, fy - 0.082, fz + 0.042);
    const elbow = new THREE.Vector3(-0.38, fy - 0.42, fz - 0.01);
    const dir = new THREE.Vector3().subVectors(elbow, wrist).normalize();
    p.limbV(pad, wrist.clone().addScaledVector(dir, -0.024), wrist.clone().addScaledVector(dir, 0.056), 0.035, 0.041, 12);
    p.limbV(sleeve, wrist.clone().addScaledVector(dir, 0.054), elbow, 0.036, 0.048, 12);
    p.limbV(sleeve, wrist.clone().addScaledVector(dir, 0.078), wrist.clone().addScaledVector(dir, 0.104), 0.0415, 0.0425, 12);
    p.limbV(sleeve, wrist.clone().addScaledVector(dir, 0.128), wrist.clone().addScaledVector(dir, 0.152), 0.042, 0.0435, 12);
  }

  p.attach(gun, 'hands');
}
