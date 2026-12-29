import * as THREE from 'three';
import type { SkinDef, WeaponClass, WeaponId } from './types';
import { WEAPONS, getSkin } from './config';
import { makeFlashTexture, makeMetalDetailTexture, type FlashKind } from './textures';

let metalDetailTex: THREE.Texture | null = null;
/** Shared brushed-metal detail map (roughness + bump) so every weapon picks up wear and micro-scratches. */
function metalDetail(): THREE.Texture {
  if (!metalDetailTex) metalDetailTex = makeMetalDetailTexture();
  return metalDetailTex;
}

export interface WeaponModel {
  id: WeaponId;
  group: THREE.Group;
  muzzle: THREE.Object3D;
  flash: THREE.Group;
  flashMat: THREE.MeshBasicMaterial;
  flashScale: number;
  flashTime: number;
  flashColor: number;
  flashLight: number;
  mats: { body: THREE.MeshStandardMaterial; secondary: THREE.MeshStandardMaterial; accent: THREE.MeshBasicMaterial };
  parts: { mag?: THREE.Object3D; bolt?: THREE.Object3D; spin?: THREE.Object3D; hammer?: THREE.Object3D };
  hipPos: THREE.Vector3;
  hipRot: THREE.Euler;
  adsPos: THREE.Vector3;
  adsRot: THREE.Euler;
  reloadTiltZ: number;
  reloadTiltX: number;
  reloadDip: number;
  magRestY: number;
  boltRestZ: number;
}

const flashTexCache = new Map<FlashKind, THREE.Texture>();
function getFlashTex(kind: FlashKind): THREE.Texture {
  let t = flashTexCache.get(kind);
  if (!t) {
    t = makeFlashTexture(kind);
    flashTexCache.set(kind, t);
  }
  return t;
}

/* Geometry cache: repeated parts (pins, rails, fingers, cuffs) share one BufferGeometry instead of building hundreds of copies at boot. */
const geoCache = new Map<string, THREE.BufferGeometry>();
function cachedGeo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let geo = geoCache.get(key);
  if (!geo) {
    geo = make();
    geoCache.set(key, geo);
  }
  return geo;
}
const gk = (n: number) => n.toFixed(4);

function mkBox(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const m = new THREE.Mesh(cachedGeo(`box:${gk(w)}:${gk(h)}:${gk(d)}`, () => new THREE.BoxGeometry(w, h, d)), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  return m;
}

function mkCyl(r: number, len: number, mat: THREE.Material, x = 0, y = 0, z = 0, axis: 'x' | 'y' | 'z' = 'z', seg = 14, r2?: number): THREE.Mesh {
  const top = r2 ?? r;
  const geo = cachedGeo(`cyl:${gk(r)}:${gk(top)}:${gk(len)}:${seg}:${axis}`, () => {
    const g = new THREE.CylinderGeometry(top, r, len, seg);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    if (axis === 'x') g.rotateZ(Math.PI / 2);
    return g;
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

function mkSphere(r: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 14): THREE.Mesh {
  const m = new THREE.Mesh(
    cachedGeo(`sph:${gk(r)}:${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(8, seg - 4))),
    mat,
  );
  m.position.set(x, y, z);
  return m;
}

/** Open ring in the XY plane (axis along Z). Used for accent rings so the rear stays see-through. */
function mkTorus(r: number, tube: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 24): THREE.Mesh {
  const m = new THREE.Mesh(cachedGeo(`tor:${gk(r)}:${gk(tube)}:${seg}`, () => new THREE.TorusGeometry(r, tube, 8, seg)), mat);
  m.position.set(x, y, z);
  return m;
}

function makeMats(skin: SkinDef) {
  // Realistic metal: mostly lit by the environment map, with only a faint self-glow so forms stay readable in dark corners.
  // A shared brushed-metal map drives roughness variation and a subtle bump for wear, smudges and scratches.
  const detail = metalDetail();
  const body = new THREE.MeshStandardMaterial({
    color: skin.body,
    metalness: skin.metalness,
    roughness: Math.min(1, skin.roughness * 1.18),
    roughnessMap: detail,
    bumpMap: detail,
    bumpScale: 0.45,
    envMapIntensity: 1.35,
    emissive: skin.body,
    emissiveIntensity: 0.24,
  });
  const secondary = new THREE.MeshStandardMaterial({
    color: skin.secondary,
    metalness: Math.min(0.7, skin.metalness + 0.1),
    roughness: 0.6,
    roughnessMap: detail,
    bumpMap: detail,
    bumpScale: 0.35,
    envMapIntensity: 1.25,
    emissive: skin.secondary,
    emissiveIntensity: 0.34,
  });
  const accent = new THREE.MeshBasicMaterial({ color: skin.accent, toneMapped: false });
  return { body, secondary, accent };
}

/* ------------------------------------------------------------------ */
/* Gloved hands (shared materials, built per weapon)                   */
/* ------------------------------------------------------------------ */

interface GloveMats {
  core: THREE.MeshStandardMaterial;
  pad: THREE.MeshStandardMaterial;
  sleeve: THREE.MeshStandardMaterial;
}
let gloveMats: GloveMats | null = null;
function getGloveMats(): GloveMats {
  if (!gloveMats) {
    gloveMats = {
      core: new THREE.MeshStandardMaterial({ color: 0x0e1219, roughness: 0.9, metalness: 0.04, envMapIntensity: 0.3 }),
      pad: new THREE.MeshStandardMaterial({ color: 0x19212e, roughness: 0.55, metalness: 0.3, envMapIntensity: 0.65 }),
      sleeve: new THREE.MeshStandardMaterial({ color: 0x0f141c, roughness: 1.0, metalness: 0.0, envMapIntensity: 0.12 }),
    };
  }
  return gloveMats;
}

const UP_AXIS = new THREE.Vector3(0, 1, 0);

function mkCapsule(r: number, len: number, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, radial = 10): THREE.Mesh {
  const m = new THREE.Mesh(
    cachedGeo(`cap:${gk(r)}:${gk(len)}:${radial}`, () => new THREE.CapsuleGeometry(r, len, 3, radial)),
    mat,
  );
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  return m;
}

/** Tapered limb between two points (forearm, finger segment). */
function mkLimb(from: THREE.Vector3, to: THREE.Vector3, rStart: number, rEnd: number, mat: THREE.Material, radial = 10): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = dir.length();
  const geo = cachedGeo(`limb:${gk(rStart)}:${gk(rEnd)}:${gk(len)}:${radial}`, () => new THREE.CylinderGeometry(rEnd, rStart, len, radial));
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(from).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(UP_AXIS, dir.normalize());
  return m;
}

/**
 * Adds tactical gloves to a viewmodel: right hand on the grip with the trigger finger,
 * left hand cradling the handguard (or the grip on hand cannons).
 */
function attachHands(gun: THREE.Group, cls: WeaponClass, accent: THREE.Material): void {
  const { core, pad, sleeve } = getGloveMats();
  const cfg: Record<WeaponClass, { gy: number; gz: number; fy: number; fz: number }> = {
    ar: { gy: -0.07, gz: 0.035, fy: -0.012, fz: -0.34 },
    smg: { gy: -0.07, gz: 0.035, fy: -0.024, fz: -0.23 },
    marksman: { gy: -0.075, gz: 0.062, fy: -0.006, fz: -0.32 },
    sniper: { gy: -0.08, gz: 0.088, fy: -0.006, fz: -0.35 },
    cannon: { gy: -0.085, gz: 0.068, fy: -0.1, fz: 0.048 },
  };
  const { gy, gz, fy, fz } = cfg[cls];
  const g = new THREE.Group();
  g.name = 'hands';

  /* ---- right hand (firing hand) ---- */
  const rh = new THREE.Group();
  // back of the hand and knuckle guard on the right side of the grip
  rh.add(mkBox(0.064, 0.1, 0.092, core, 0.048, gy - 0.045, gz + 0.048, 0.26, 0.14, -0.16));
  rh.add(mkBox(0.03, 0.064, 0.066, pad, 0.078, gy - 0.04, gz + 0.05, 0.26, 0.14, -0.16));
  // trigger finger reaching forward
  rh.add(mkLimb(new THREE.Vector3(0.022, gy + 0.04, gz - 0.005), new THREE.Vector3(-0.002, gy + 0.024, gz - 0.082), 0.0135, 0.0115, core, 8));
  // three fingers wrapped across the front of the grip
  for (let i = 0; i < 3; i++) {
    const y = gy - 0.002 - i * 0.026;
    rh.add(mkCyl(0.0118, 0.064, core, -0.008, y, gz - 0.04 + i * 0.003, 'x', 8));
    rh.add(mkSphere(0.0122, core, -0.04, y, gz - 0.04 + i * 0.003, 8));
  }
  // thumb laid along the left side of the grip
  rh.add(mkCapsule(0.0128, 0.05, core, -0.039, gy + 0.036, gz + 0.012, 1.2, 0.18, 0));
  // wrist, cuff and forearm running down and back to the elbow
  const rWrist = new THREE.Vector3(0.086, gy - 0.078, gz + 0.086);
  const rElbow = new THREE.Vector3(0.225, gy - 0.36, gz + 0.36);
  const rDir = new THREE.Vector3().subVectors(rElbow, rWrist).normalize();
  rh.add(mkLimb(rWrist.clone().addScaledVector(rDir, -0.03), rWrist.clone().addScaledVector(rDir, 0.055), 0.038, 0.041, pad, 12));
  rh.add(mkLimb(rWrist.clone().addScaledVector(rDir, 0.05), rElbow, 0.038, 0.044, sleeve, 12));
  // small wrist display strip in the weapon's accent colour
  rh.add(mkBox(0.02, 0.012, 0.05, accent, 0.1, gy - 0.03, gz + 0.096, 0.42, -0.3, -0.35));
  g.add(rh);

  /* ---- left hand (support hand) ---- */
  const lh = new THREE.Group();
  if (cls === 'cannon') {
    // two-handed revolver grip: palm cupping under the firing hand, fingers wrapping the front
    lh.add(mkBox(0.086, 0.05, 0.1, core, -0.012, fy - 0.028, fz + 0.012, 0.3, 0, 0.16));
    lh.add(mkBox(0.06, 0.016, 0.07, pad, -0.02, fy - 0.052, fz + 0.012, 0.3, 0, 0.16));
    lh.add(mkCapsule(0.0135, 0.046, core, -0.056, fy - 0.012, fz + 0.034, 1.15, 0, -0.3, 8));
  } else {
    // palm under the handguard and thumb on the left side
    lh.add(mkBox(0.094, 0.05, 0.118, core, -0.012, fy - 0.042, fz, 0.06, 0, 0.14));
    lh.add(mkBox(0.068, 0.018, 0.074, pad, -0.02, fy - 0.07, fz, 0.06, 0, 0.14));
    lh.add(mkLimb(new THREE.Vector3(-0.06, fy - 0.024, fz + 0.05), new THREE.Vector3(-0.056, fy + 0.014, fz - 0.038), 0.014, 0.012, core, 8));
  }
  // fingers wrapped up the right side of the handguard (shared by both styles)
  for (let i = 0; i < 4; i++) {
    const z = fz + 0.04 - i * 0.026;
    const yBase = cls === 'cannon' ? fy - 0.04 : fy - 0.03;
    lh.add(mkCyl(0.0116, 0.104, core, 0.004, yBase, z, 'x', 8));
    lh.add(mkCapsule(0.0114, 0.034, core, 0.056, yBase + 0.02, z, 0, 0, -0.2, 8));
  }
  // left wrist, cuff and forearm
  const lWrist = cls === 'cannon' ? new THREE.Vector3(-0.092, fy - 0.072, fz + 0.078) : new THREE.Vector3(-0.088, fy - 0.082, fz + 0.034);
  const lElbow = new THREE.Vector3(-0.37, fy - 0.42, fz + 0.19);
  const lDir = new THREE.Vector3().subVectors(lElbow, lWrist).normalize();
  lh.add(mkLimb(lWrist.clone().addScaledVector(lDir, -0.03), lWrist.clone().addScaledVector(lDir, 0.055), 0.036, 0.039, pad, 12));
  lh.add(mkLimb(lWrist.clone().addScaledVector(lDir, 0.05), lElbow, 0.036, 0.042, sleeve, 12));
  g.add(lh);

  gun.add(g);
}

function buildFlash(parent: THREE.Object3D, pos: THREE.Vector3, kind: FlashKind, color: number, w: number, h: number, light: number, time: number, doublePlane = false) {
  const mat = new THREE.MeshBasicMaterial({
    map: getFlashTex(kind),
    color,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const g = new THREE.Group();
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  p1.renderOrder = 990;
  g.add(p1);
  if (doublePlane) {
    const p2 = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.82, h * 0.82), mat);
    p2.rotation.z = Math.PI / 2;
    p2.position.z = -0.03;
    p2.renderOrder = 990;
    g.add(p2);
  }
  g.position.copy(pos);
  g.visible = false;
  parent.add(g);
  return { group: g, mat, color, light, time };
}

/* ------------------------------------------------------------------ */
/* Weapon builders                                                     */
/* ------------------------------------------------------------------ */

function buildLumen(mats: ReturnType<typeof makeMats>): { group: THREE.Group; parts: WeaponModel['parts']; muzzleZ: number } {
  const { body, secondary, accent } = mats;
  const g = new THREE.Group();

  g.add(mkBox(0.075, 0.1, 0.42, body, 0, 0.04, -0.1));
  g.add(mkBox(0.058, 0.035, 0.48, secondary, 0, 0.105, -0.12));
  g.add(mkBox(0.072, 0.088, 0.3, secondary, 0, 0.035, -0.43));
  g.add(mkBox(0.006, 0.014, 0.2, accent, 0.039, 0.058, -0.43));
  g.add(mkBox(0.006, 0.014, 0.2, accent, -0.039, 0.058, -0.43));
  g.add(mkBox(0.078, 0.012, 0.06, accent, 0, 0.088, -0.17));
  // top rail with slot cut-outs and a side ejection port for extra silhouette detail
  g.add(mkBox(0.032, 0.012, 0.34, body, 0, 0.127, -0.25));
  for (let i = 0; i < 5; i++) g.add(mkBox(0.036, 0.008, 0.022, secondary, 0, 0.129, -0.12 - i * 0.055));
  g.add(mkBox(0.01, 0.034, 0.085, body, 0.0385, 0.07, -0.125));
  g.add(mkBox(0.01, 0.012, 0.06, accent, 0.0405, 0.092, -0.125));
  // rear receiver plate and sling loop
  g.add(mkBox(0.066, 0.072, 0.03, secondary, 0, 0.03, 0.115));
  g.add(mkTorus(0.016, 0.004, secondary, 0.045, 0.045, 0.13, 12));
  // angled handguard vent slots
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) g.add(mkBox(0.005, 0.018, 0.052, body, sx * 0.037, 0.024, -0.35 - i * 0.075, 0.0, 0, sx * 0.25));
  }
  g.add(mkCyl(0.016, 0.28, secondary, 0, 0.055, -0.67, 'z', 12));
  g.add(mkCyl(0.026, 0.075, body, 0, 0.055, -0.8, 'z', 12));
  g.add(mkCyl(0.0285, 0.012, accent, 0, 0.055, -0.838, 'z', 12));
  g.add(mkCyl(0.0285, 0.012, accent, 0, 0.055, -0.765, 'z', 12));

  // stock
  g.add(mkBox(0.052, 0.085, 0.24, secondary, 0, 0.02, 0.2));
  g.add(mkBox(0.054, 0.016, 0.15, accent, 0, 0.054, 0.19));
  g.add(mkBox(0.062, 0.125, 0.035, secondary, 0, 0.005, 0.335));

  // grip + trigger
  g.add(mkBox(0.046, 0.135, 0.06, secondary, 0, -0.078, 0.03, 0.3));
  g.add(mkBox(0.016, 0.014, 0.095, secondary, 0, -0.035, -0.04));
  g.add(mkBox(0.012, 0.036, 0.013, body, 0, -0.046, -0.06, -0.3));

  // magazine (animated)
  const mag = new THREE.Group();
  mag.position.set(0, -0.02, -0.145);
  mag.add(mkBox(0.05, 0.19, 0.086, secondary, 0, -0.085, 0, -0.12));
  mag.add(mkBox(0.053, 0.02, 0.088, accent, 0, -0.152, 0.006, -0.12));
  g.add(mag);

  // holo sight
  g.add(mkBox(0.044, 0.03, 0.08, secondary, 0, 0.135, -0.075));
  g.add(mkBox(0.007, 0.058, 0.03, secondary, 0.021, 0.172, -0.075));
  g.add(mkBox(0.007, 0.058, 0.03, secondary, -0.021, 0.172, -0.075));
  g.add(mkBox(0.049, 0.007, 0.03, secondary, 0, 0.203, -0.075));
  g.add(mkSphere(0.0085, accent, 0, 0.174, -0.09, 10));

  // bolt / charging handle
  const bolt = new THREE.Group();
  bolt.position.set(0.048, 0.08, -0.19);
  bolt.add(mkBox(0.022, 0.022, 0.06, body));
  bolt.add(mkBox(0.026, 0.026, 0.02, accent, 0, 0, 0.032));
  g.add(bolt);

  return { group: g, parts: { mag, bolt }, muzzleZ: -0.86 };
}

function buildTempo(mats: ReturnType<typeof makeMats>): { group: THREE.Group; parts: WeaponModel['parts']; muzzleZ: number } {
  const { body, secondary, accent } = mats;
  const g = new THREE.Group();

  g.add(mkBox(0.062, 0.09, 0.46, body, 0, 0.04, -0.12));
  g.add(mkBox(0.05, 0.026, 0.5, secondary, 0, 0.095, -0.14));
  g.add(mkBox(0.06, 0.074, 0.36, secondary, 0, 0.04, -0.48));
  g.add(mkBox(0.006, 0.012, 0.26, accent, 0.032, 0.062, -0.48));
  g.add(mkBox(0.006, 0.012, 0.26, accent, -0.032, 0.062, -0.48));
  g.add(mkCyl(0.0145, 0.46, body, 0, 0.053, -0.73, 'z', 12));
  g.add(mkCyl(0.024, 0.1, secondary, 0, 0.053, -0.95, 'z', 12));
  g.add(mkCyl(0.026, 0.014, accent, 0, 0.053, -0.9, 'z', 12));
  g.add(mkCyl(0.026, 0.014, accent, 0, 0.053, -1.0, 'z', 12));

  // stock — thumbhole style silhouette
  g.add(mkBox(0.048, 0.1, 0.3, secondary, 0, 0.025, 0.27));
  g.add(mkBox(0.054, 0.032, 0.16, secondary, 0, 0.095, 0.24));
  g.add(mkBox(0.052, 0.03, 0.012, accent, 0, 0.095, 0.16));
  g.add(mkBox(0.06, 0.14, 0.035, secondary, 0, 0.005, 0.435));
  g.add(mkBox(0.03, 0.05, 0.08, secondary, 0, -0.015, 0.06));

  // grip
  g.add(mkBox(0.044, 0.135, 0.058, secondary, 0, -0.078, 0.06, 0.32));
  g.add(mkBox(0.016, 0.014, 0.1, secondary, 0, -0.04, -0.02));
  g.add(mkBox(0.012, 0.036, 0.013, body, 0, -0.05, -0.04, -0.3));

  // magazine
  const mag = new THREE.Group();
  mag.position.set(0, -0.02, -0.135);
  mag.add(mkBox(0.046, 0.16, 0.08, secondary, 0, -0.07, 0, -0.08));
  mag.add(mkBox(0.049, 0.018, 0.082, accent, 0, -0.128, 0.004, -0.08));
  g.add(mag);

  // scope
  g.add(mkCyl(0.027, 0.24, body, 0, 0.16, -0.09, 'z', 16));
  g.add(mkCyl(0.036, 0.055, secondary, 0, 0.16, -0.225, 'z', 16));
  g.add(mkCyl(0.031, 0.045, secondary, 0, 0.16, 0.045, 'z', 16));
  g.add(mkCyl(0.0365, 0.012, accent, 0, 0.16, -0.25, 'z', 16));
  g.add(mkTorus(0.032, 0.0055, accent, 0, 0.16, 0.069, 20));
  g.add(mkBox(0.03, 0.04, 0.035, secondary, 0, 0.112, -0.17));
  g.add(mkBox(0.03, 0.04, 0.035, secondary, 0, 0.112, -0.02));
  g.add(mkBox(0.028, 0.026, 0.028, body, 0, 0.197, -0.09));
  // scope lenses (front glint + dark rear eyepiece so ADS never shows a solid disc)
  g.add(mkCyl(0.03, 0.004, accent, 0, 0.16, -0.238, 'z', 16));
  g.add(mkCyl(0.024, 0.004, secondary, 0, 0.16, 0.06, 'z', 16));

  // bolt handle
  const bolt = new THREE.Group();
  bolt.position.set(0.045, 0.062, 0.035);
  bolt.add(mkCyl(0.011, 0.075, body, 0.012, 0, 0, 'x', 8));
  bolt.add(mkSphere(0.021, accent, 0.055, -0.008, 0, 10));
  g.add(bolt);

  return { group: g, parts: { mag, bolt }, muzzleZ: -1.02 };
}

function buildEmber(mats: ReturnType<typeof makeMats>): { group: THREE.Group; parts: WeaponModel['parts']; muzzleZ: number } {
  const { body, secondary, accent } = mats;
  const g = new THREE.Group();

  // frame
  g.add(mkBox(0.055, 0.08, 0.18, body, 0, 0.04, -0.02));
  g.add(mkBox(0.048, 0.03, 0.2, secondary, 0, 0.01, -0.03));
  // grip
  g.add(mkBox(0.052, 0.16, 0.078, secondary, 0, -0.095, 0.065, 0.34));
  g.add(mkBox(0.056, 0.022, 0.082, accent, 0, -0.168, 0.095, 0.34));
  g.add(mkBox(0.02, 0.014, 0.11, secondary, 0, -0.038, -0.035));
  g.add(mkBox(0.013, 0.042, 0.014, body, 0, -0.052, -0.055, -0.32));

  // barrel + underlug
  g.add(mkCyl(0.021, 0.36, body, 0, 0.062, -0.27, 'z', 14));
  g.add(mkBox(0.034, 0.03, 0.28, secondary, 0, 0.028, -0.22));
  g.add(mkBox(0.024, 0.014, 0.34, secondary, 0, 0.089, -0.26));
  g.add(mkBox(0.011, 0.026, 0.028, accent, 0, 0.108, -0.42));
  g.add(mkCyl(0.026, 0.018, accent, 0, 0.062, -0.442, 'z', 14));

  // cylinder (spins during reload)
  const cyl = new THREE.Group();
  cyl.position.set(0, 0.058, 0.0);
  cyl.add(mkCyl(0.054, 0.105, body, 0, 0, 0, 'z', 8));
  cyl.add(mkCyl(0.056, 0.012, secondary, 0, 0, -0.032, 'z', 8));
  cyl.add(mkCyl(0.056, 0.012, secondary, 0, 0, 0.032, 'z', 8));
  cyl.add(mkCyl(0.02, 0.12, accent, 0, 0, 0, 'z', 8));
  g.add(cyl);

  // hammer
  const hammer = new THREE.Group();
  hammer.position.set(0, 0.085, 0.085);
  hammer.add(mkBox(0.018, 0.05, 0.028, body, 0, 0.02, 0.004, -0.25));
  hammer.add(mkBox(0.022, 0.014, 0.03, secondary, 0, 0.045, 0.012, -0.25));
  g.add(hammer);

  return { group: g, parts: { spin: cyl, hammer }, muzzleZ: -0.47 };
}

function buildDrift(mats: ReturnType<typeof makeMats>): { group: THREE.Group; parts: WeaponModel['parts']; muzzleZ: number } {
  const { body, secondary, accent } = mats;
  const g = new THREE.Group();

  g.add(mkBox(0.07, 0.092, 0.3, body, 0, 0.04, -0.06));
  g.add(mkBox(0.056, 0.03, 0.3, secondary, 0, 0.1, -0.07));
  g.add(mkBox(0.078, 0.014, 0.05, accent, 0, 0.088, -0.02));
  // barrel shroud
  g.add(mkCyl(0.036, 0.17, secondary, 0, 0.055, -0.29, 'z', 12));
  g.add(mkCyl(0.039, 0.018, accent, 0, 0.055, -0.3, 'z', 12));
  g.add(mkCyl(0.039, 0.018, accent, 0, 0.055, -0.34, 'z', 12));
  g.add(mkCyl(0.015, 0.11, body, 0, 0.055, -0.42, 'z', 12));
  g.add(mkCyl(0.024, 0.045, body, 0, 0.055, -0.49, 'z', 12));
  // vents on shroud
  g.add(mkBox(0.01, 0.02, 0.05, accent, 0.035, 0.075, -0.28));
  g.add(mkBox(0.01, 0.02, 0.05, accent, -0.035, 0.075, -0.28));
  g.add(mkBox(0.01, 0.02, 0.05, accent, 0.035, 0.035, -0.28));
  g.add(mkBox(0.01, 0.02, 0.05, accent, -0.035, 0.035, -0.28));

  // skeleton stock
  g.add(mkBox(0.016, 0.03, 0.22, secondary, 0.032, 0.075, 0.19));
  g.add(mkBox(0.016, 0.03, 0.22, secondary, -0.032, 0.075, 0.19));
  g.add(mkBox(0.016, 0.02, 0.22, secondary, 0, 0.01, 0.19, 0.0));
  g.add(mkBox(0.076, 0.11, 0.028, secondary, 0, 0.045, 0.305));
  g.add(mkBox(0.078, 0.018, 0.031, accent, 0, 0.07, 0.305));

  // grip, foregrip, trigger
  g.add(mkBox(0.046, 0.13, 0.058, secondary, 0, -0.075, 0.035, 0.3));
  g.add(mkBox(0.036, 0.11, 0.045, secondary, 0, -0.06, -0.27, -0.1));
  g.add(mkBox(0.016, 0.014, 0.09, secondary, 0, -0.035, -0.04));
  g.add(mkBox(0.012, 0.036, 0.013, body, 0, -0.046, -0.06, -0.3));

  // long magazine
  const mag = new THREE.Group();
  mag.position.set(0, -0.02, -0.09);
  mag.add(mkBox(0.04, 0.24, 0.062, secondary, 0, -0.115, 0, 0.06));
  mag.add(mkBox(0.043, 0.02, 0.065, accent, 0, -0.215, -0.006, 0.06));
  g.add(mag);

  // red dot sight
  g.add(mkBox(0.044, 0.028, 0.07, secondary, 0, 0.128, -0.06));
  const ringGeo = new THREE.TorusGeometry(0.03, 0.006, 8, 20);
  const ring = new THREE.Mesh(ringGeo, secondary);
  ring.position.set(0, 0.172, -0.085);
  g.add(ring);
  g.add(mkBox(0.012, 0.03, 0.03, secondary, 0, 0.142, -0.075));
  g.add(mkSphere(0.0075, accent, 0, 0.172, -0.085, 10));

  // charging handle
  const bolt = new THREE.Group();
  bolt.position.set(-0.048, 0.072, -0.15);
  bolt.add(mkBox(0.024, 0.024, 0.05, body));
  bolt.add(mkBox(0.028, 0.028, 0.018, accent, 0, 0, -0.03));
  g.add(bolt);

  return { group: g, parts: { mag, bolt }, muzzleZ: -0.53 };
}

function buildZenith(mats: ReturnType<typeof makeMats>): { group: THREE.Group; parts: WeaponModel['parts']; muzzleZ: number } {
  const { body, secondary, accent } = mats;
  const g = new THREE.Group();

  g.add(mkBox(0.07, 0.095, 0.4, body, 0, 0.04, -0.06));
  g.add(mkBox(0.062, 0.076, 0.32, secondary, 0, 0.037, -0.38));
  g.add(mkBox(0.007, 0.014, 0.24, accent, 0.033, 0.06, -0.38));
  g.add(mkBox(0.007, 0.014, 0.24, accent, -0.033, 0.06, -0.38));
  g.add(mkCyl(0.019, 0.64, body, 0, 0.055, -0.6, 'z', 14));
  // muzzle brake
  g.add(mkBox(0.056, 0.054, 0.13, secondary, 0, 0.055, -0.955));
  g.add(mkBox(0.06, 0.014, 0.03, accent, 0, 0.055, -0.92));
  g.add(mkBox(0.06, 0.014, 0.03, accent, 0, 0.055, -0.97));
  g.add(mkCyl(0.023, 0.02, body, 0, 0.055, -1.03, 'z', 14));

  // folded bipod
  g.add(mkBox(0.018, 0.022, 0.32, secondary, 0.05, 0.018, -0.55, 0, 0.05, 0));
  g.add(mkBox(0.018, 0.022, 0.32, secondary, -0.05, 0.018, -0.55, 0, -0.05, 0));

  // stock
  g.add(mkBox(0.056, 0.11, 0.34, secondary, 0, 0.02, 0.29));
  g.add(mkBox(0.062, 0.036, 0.19, body, 0, 0.098, 0.26));
  g.add(mkBox(0.064, 0.03, 0.012, accent, 0, 0.098, 0.165));
  g.add(mkBox(0.066, 0.14, 0.036, secondary, 0, 0.005, 0.47));
  g.add(mkBox(0.03, 0.055, 0.08, secondary, 0, -0.01, 0.08));

  // grip
  g.add(mkBox(0.048, 0.14, 0.062, secondary, 0, -0.082, 0.085, 0.32));
  g.add(mkBox(0.016, 0.014, 0.1, secondary, 0, -0.04, 0.005));
  g.add(mkBox(0.012, 0.036, 0.013, body, 0, -0.05, -0.015, -0.3));

  // box magazine
  const mag = new THREE.Group();
  mag.position.set(0, -0.03, -0.1);
  mag.add(mkBox(0.054, 0.115, 0.115, secondary, 0, -0.05, 0));
  mag.add(mkBox(0.057, 0.018, 0.118, accent, 0, -0.09, 0));
  g.add(mag);

  // big scope
  g.add(mkCyl(0.04, 0.3, body, 0, 0.178, -0.06, 'z', 18));
  g.add(mkCyl(0.056, 0.075, secondary, 0, 0.178, -0.245, 'z', 18, 0.046));
  g.add(mkCyl(0.042, 0.06, secondary, 0, 0.178, 0.105, 'z', 18, 0.038));
  g.add(mkCyl(0.057, 0.014, accent, 0, 0.178, -0.283, 'z', 18));
  g.add(mkTorus(0.043, 0.006, accent, 0, 0.178, 0.138, 22));
  g.add(mkCyl(0.044, 0.004, accent, 0, 0.178, -0.272, 'z', 18));
  g.add(mkCyl(0.028, 0.004, secondary, 0, 0.178, 0.134, 'z', 18));
  g.add(mkBox(0.03, 0.055, 0.035, secondary, 0, 0.128, -0.155));
  g.add(mkBox(0.03, 0.055, 0.035, secondary, 0, 0.128, 0.025));
  g.add(mkBox(0.034, 0.034, 0.034, body, 0, 0.23, -0.06));
  g.add(mkBox(0.034, 0.026, 0.034, body, 0.045, 0.178, -0.06));

  // bolt handle
  const bolt = new THREE.Group();
  bolt.position.set(0.06, 0.066, 0.045);
  bolt.add(mkCyl(0.011, 0.095, body, 0.03, -0.012, 0, 'x', 8));
  bolt.add(mkSphere(0.024, accent, 0.082, -0.026, 0, 12));
  g.add(bolt);

  return { group: g, parts: { mag, bolt }, muzzleZ: -1.07 };
}

/* ------------------------------------------------------------------ */
/* Public factory                                                      */
/* ------------------------------------------------------------------ */

/** Class base gun builders: every weapon in a class starts from this shape. */
type BuiltGun = { group: THREE.Group; parts: WeaponModel['parts']; muzzleZ: number };
const CLASS_BUILDERS: Record<WeaponClass, (mats: ReturnType<typeof makeMats>) => BuiltGun> = {
  ar: buildLumen,
  smg: buildDrift,
  marksman: buildTempo,
  sniper: buildZenith,
  cannon: buildEmber,
};

/** Add a visual kit per slot so the four weapons in a class look different. 0 = stock, 1 = long barrel, 2 = extended mag, 3 = suppressor/brake. */
function applyVariantKit(built: BuiltGun, mats: ReturnType<typeof makeMats>, cls: WeaponClass, variant: number): void {
  const { body, secondary, accent } = mats;
  const g = built.group;
  if (variant === 1) {
    const r = cls === 'ar' ? 0.016 : cls === 'smg' ? 0.012 : cls === 'marksman' ? 0.014 : 0.02;
    const len = cls === 'sniper' ? 0.25 : 0.18;
    const z = built.muzzleZ;
    g.add(mkCyl(r, len, secondary, 0, 0.055, z - len * 0.5 + 0.02, 'z', 12));
    g.add(mkCyl(r * 1.7, 0.07, body, 0, 0.055, z - len + 0.015, 'z', 12));
    g.add(mkCyl(r * 1.8, 0.012, accent, 0, 0.055, z - len - 0.02, 'z', 12));
    if (cls === 'sniper') g.add(mkBox(0.05, 0.05, 0.1, secondary, 0, 0.055, z - len - 0.06));
    built.muzzleZ = z - len - (cls === 'sniper' ? 0.11 : 0.03);
    return;
  }
  if (variant === 2) {
    const ext: Record<WeaponClass, { y: number; w: number; h: number; d: number } | null> = {
      ar: { y: -0.2, w: 0.048, h: 0.17, d: 0.082 },
      smg: { y: -0.26, w: 0.038, h: 0.19, d: 0.06 },
      marksman: { y: -0.19, w: 0.046, h: 0.14, d: 0.076 },
      sniper: { y: -0.15, w: 0.056, h: 0.12, d: 0.115 },
      cannon: null,
    };
    const e = ext[cls];
    if (built.parts.mag && e) {
      built.parts.mag.add(mkBox(e.w, e.h, e.d, secondary, 0, e.y - e.h * 0.2, 0, cls === 'smg' ? 0.06 : 0));
      built.parts.mag.add(mkBox(e.w + 0.004, 0.02, e.d + 0.004, accent, 0, e.y - e.h * 0.7, 0));
    } else {
      // Hand cannons: under-barrel weight with an accent strip.
      g.add(mkBox(0.04, 0.04, 0.22, secondary, 0, 0.006, -0.26));
      g.add(mkBox(0.046, 0.012, 0.16, accent, 0, -0.012, -0.26));
    }
    return;
  }
  if (variant === 3) {
    const z = built.muzzleZ;
    if (cls === 'sniper') {
      // Long muzzle brake.
      g.add(mkBox(0.062, 0.06, 0.24, secondary, 0, 0.055, z - 0.08));
      g.add(mkBox(0.066, 0.014, 0.03, accent, 0, 0.055, z - 0.02));
      g.add(mkBox(0.066, 0.014, 0.03, accent, 0, 0.055, z - 0.13));
      g.add(mkCyl(0.022, 0.05, body, 0, 0.055, z - 0.23, 'z', 12));
      built.muzzleZ = z - 0.26;
    } else {
      const r = cls === 'smg' ? 0.024 : cls === 'marksman' ? 0.026 : 0.03;
      g.add(mkCyl(r, 0.24, secondary, 0, 0.055, z - 0.1, 'z', 14));
      g.add(mkCyl(r * 1.06, 0.015, accent, 0, 0.055, z - 0.02, 'z', 14));
      g.add(mkCyl(r * 1.06, 0.015, accent, 0, 0.055, z - 0.18, 'z', 14));
      g.add(mkBox(0.034, 0.02, 0.12, secondary, 0, 0.125, cls === 'cannon' ? -0.06 : -0.1));
      g.add(mkBox(0.022, 0.008, 0.09, accent, 0, 0.138, cls === 'cannon' ? -0.06 : -0.1));
      built.muzzleZ = z - 0.23;
    }
  }
}

export function buildWeaponModel(id: WeaponId, skinId: string): WeaponModel {
  const def = WEAPONS[id];
  const cls = def.class;
  const variant = def.slot - 1;
  const skin = getSkin(id, skinId);
  const mats = makeMats(skin);
  const built = CLASS_BUILDERS[cls](mats);
  applyVariantKit(built, mats, cls, variant);
  attachHands(built.group, cls, mats.accent);

  const group = new THREE.Group();
  group.add(built.group);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.055, built.muzzleZ);
  group.add(muzzle);

  const flashDefs: Record<WeaponClass, { posZ: number; kind: FlashKind; color: number; w: number; h: number; light: number; time: number; double?: boolean }> = {
    ar: { posZ: -0.02, kind: 'star4', color: 0xbfe0ff, w: 0.36, h: 0.36, light: 60, time: 0.055 },
    smg: { posZ: -0.02, kind: 'burst3', color: 0xa8e4ff, w: 0.26, h: 0.26, light: 55, time: 0.045 },
    marksman: { posZ: -0.03, kind: 'lance', color: 0xffd9a8, w: 0.56, h: 0.34, light: 90, time: 0.07 },
    sniper: { posZ: -0.04, kind: 'lance', color: 0xfff1d6, w: 0.95, h: 0.52, light: 180, time: 0.11, double: true },
    cannon: { posZ: -0.03, kind: 'cannon', color: 0xffb066, w: 0.58, h: 0.58, light: 120, time: 0.085 },
  };
  const fd = flashDefs[cls];
  const flash = buildFlash(muzzle, new THREE.Vector3(0, 0, fd.posZ), fd.kind, fd.color, fd.w, fd.h, fd.light, fd.time, fd.double === true);

  // per-class viewmodel poses
  const poses: Record<WeaponClass, { hip: [number, number, number, number, number, number]; ads: [number, number, number] }> = {
    ar: { hip: [0.245, -0.258, -0.62, 0.02, 0.085, 0.0], ads: [0, -0.168, -0.66] },
    smg: { hip: [0.24, -0.255, -0.56, 0.02, 0.085, 0.0], ads: [0, -0.182, -0.6] },
    marksman: { hip: [0.25, -0.27, -0.68, 0.02, 0.075, 0.0], ads: [0, -0.158, -0.74] },
    sniper: { hip: [0.265, -0.28, -0.64, 0.02, 0.065, 0.0], ads: [0, -0.188, -0.68] },
    cannon: { hip: [0.225, -0.238, -0.54, 0.03, 0.06, 0.0], ads: [0, -0.122, -0.56] },
  };
  const p = poses[cls];

  const reloadProfiles: Record<WeaponClass, { tiltZ: number; tiltX: number; dip: number }> = {
    ar: { tiltZ: 0.42, tiltX: 0.16, dip: 0.055 },
    smg: { tiltZ: 0.34, tiltX: 0.14, dip: 0.05 },
    marksman: { tiltZ: 0.36, tiltX: 0.14, dip: 0.05 },
    sniper: { tiltZ: 0.5, tiltX: 0.18, dip: 0.06 },
    cannon: { tiltZ: 0.62, tiltX: 0.22, dip: 0.04 },
  };

  return {
    id,
    group,
    muzzle,
    flash: flash.group,
    flashMat: flash.mat,
    flashScale: 1,
    flashTime: flash.time,
    flashColor: flash.color,
    flashLight: flash.light,
    mats,
    parts: built.parts,
    hipPos: new THREE.Vector3(p.hip[0], p.hip[1], p.hip[2]),
    hipRot: new THREE.Euler(p.hip[3], p.hip[4], p.hip[5]),
    adsPos: new THREE.Vector3(p.ads[0], p.ads[1], p.ads[2]),
    adsRot: new THREE.Euler(0, 0, 0),
    reloadTiltZ: reloadProfiles[cls].tiltZ,
    reloadTiltX: reloadProfiles[cls].tiltX,
    reloadDip: reloadProfiles[cls].dip,
    magRestY: built.parts.mag ? built.parts.mag.position.y : 0,
    boltRestZ: built.parts.bolt ? built.parts.bolt.position.z : 0,
  };
}

export function applySkinToModel(model: WeaponModel, weapon: WeaponId, skinId: string): void {
  const skin = getSkin(weapon, skinId);
  model.mats.body.color.setHex(skin.body);
  model.mats.body.emissive.setHex(skin.body);
  model.mats.body.metalness = skin.metalness;
  model.mats.body.roughness = Math.min(1, skin.roughness * 1.18);
  model.mats.secondary.color.setHex(skin.secondary);
  model.mats.secondary.emissive.setHex(skin.secondary);
  model.mats.secondary.metalness = Math.min(0.7, skin.metalness + 0.1);
  model.mats.secondary.roughness = 0.6;
  model.mats.accent.color.setHex(skin.accent);
}

export function buildAllWeaponModels(skins: Record<WeaponId, string>): Record<WeaponId, WeaponModel> {
  const out = {} as Record<WeaponId, WeaponModel>;
  (Object.keys(WEAPONS) as WeaponId[]).forEach((id) => {
    out[id] = buildWeaponModel(id, skins[id] ?? 'standard');
  });
  return out;
}

/** Animated reload pose. Returns part transforms. p in [0,1]. */
export function animateReload(model: WeaponModel, p: number): void {
  const s = Math.sin(Math.PI * Math.min(1, Math.max(0, p)));
  const { mag, bolt, spin, hammer } = model.parts;

  // magazine drop (out early, back mid)
  if (mag) {
    let yOff = 0;
    if (p < 0.16) yOff = -(p / 0.16) * 0.3;
    else if (p < 0.52) yOff = -0.3;
    else if (p < 0.74) yOff = -0.3 * (1 - (p - 0.52) / 0.22);
    mag.position.y = model.magRestY + yOff;
    mag.visible = !(p >= 0.2 && p < 0.5);
  }

  // bolt / charging handle
  if (bolt) {
    let zOff = 0;
    if (p >= 0.76 && p < 0.86) zOff = ((p - 0.76) / 0.1) * 0.07;
    else if (p >= 0.86 && p < 0.95) zOff = 0.07 * (1 - (p - 0.86) / 0.09);
    bolt.position.z = model.boltRestZ + zOff;
  }

  // revolver cylinder
  if (spin) {
    spin.rotation.z = p * Math.PI * 5;
  }
  if (hammer) {
    const cock = p > 0.82 ? Math.min(1, (p - 0.82) / 0.1) * (1 - Math.max(0, (p - 0.93) / 0.07)) : 0;
    hammer.rotation.x = -0.75 * cock;
  }

  void s;
}
