import * as THREE from 'three';
import type { WeaponClass, WeaponId } from './types';
import { WEAPONS, getSkin } from './config';
import { makeFlashTexture, type FlashKind } from './textures';
import { applyGunSkin, makeGunMats, type GunMats } from './weaponKit';
import { attachHands, type BuiltGun } from './weaponParts';
import { buildLumen } from './weaponAR';
import { buildDrift } from './weaponSMG';
import { buildTempo } from './weaponMarksman';
import { buildZenith } from './weaponSniper';
import { buildEmber } from './weaponRevolver';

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
  mats: GunMats;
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

const CLASS_BUILDERS: Record<WeaponClass, (mats: GunMats, variant: number) => BuiltGun> = {
  ar: buildLumen,
  smg: buildDrift,
  marksman: buildTempo,
  sniper: buildZenith,
  cannon: buildEmber,
};

/** The engine scales the gun down to this factor while aiming (keep in sync with engine.ts). */
export const ADS_SCALE = 0.86;

const FLASH_DEFS: Record<WeaponClass, { posZ: number; kind: FlashKind; color: number; w: number; h: number; light: number; time: number; double?: boolean }> = {
  ar: { posZ: -0.02, kind: 'star4', color: 0xbfe0ff, w: 0.36, h: 0.36, light: 60, time: 0.055 },
  smg: { posZ: -0.02, kind: 'burst3', color: 0xa8e4ff, w: 0.26, h: 0.26, light: 55, time: 0.045 },
  marksman: { posZ: -0.03, kind: 'lance', color: 0xffd9a8, w: 0.56, h: 0.34, light: 90, time: 0.07 },
  sniper: { posZ: -0.04, kind: 'lance', color: 0xfff1d6, w: 0.95, h: 0.52, light: 180, time: 0.11, double: true },
  cannon: { posZ: -0.03, kind: 'cannon', color: 0xffb066, w: 0.58, h: 0.58, light: 120, time: 0.085 },
};

// Per-class viewmodel poses in camera space: hip [x, y, z, rx, ry, rz], ADS [x, z].
// The ADS height is not stored here: it is -ADS_SCALE x the weapon's sight line, so the reticle
// lands exactly on the screen centre for every gun and variant. ADS z is close enough that the
// stock sits behind the eye, like a shouldered rifle, and never blocks the sight picture.
const POSES: Record<WeaponClass, { hip: [number, number, number, number, number, number]; ads: [number, number] }> = {
  ar: { hip: [0.245, -0.258, -0.62, 0.02, 0.085, 0.0], ads: [0, -0.17] },
  smg: { hip: [0.24, -0.255, -0.56, 0.02, 0.085, 0.0], ads: [0, -0.16] },
  marksman: { hip: [0.25, -0.27, -0.68, 0.02, 0.075, 0.0], ads: [0, -0.26] },
  sniper: { hip: [0.265, -0.28, -0.64, 0.02, 0.065, 0.0], ads: [0, -0.34] },
  cannon: { hip: [0.215, -0.232, -0.5, 0.03, 0.06, 0.0], ads: [0, -0.24] },
};

const RELOAD_PROFILES: Record<WeaponClass, { tiltZ: number; tiltX: number; dip: number }> = {
  ar: { tiltZ: 0.42, tiltX: 0.16, dip: 0.055 },
  smg: { tiltZ: 0.34, tiltX: 0.14, dip: 0.05 },
  marksman: { tiltZ: 0.36, tiltX: 0.14, dip: 0.05 },
  sniper: { tiltZ: 0.5, tiltX: 0.18, dip: 0.06 },
  cannon: { tiltZ: 0.62, tiltX: 0.22, dip: 0.04 },
};

export function buildWeaponModel(id: WeaponId, skinId: string): WeaponModel {
  const def = WEAPONS[id];
  const cls = def.class;
  const variant = def.slot - 1;
  const skin = getSkin(id, skinId);
  const mats = makeGunMats(skin);
  const built = CLASS_BUILDERS[cls](mats, variant);

  const group = new THREE.Group();
  built.ps.attach(group, 'body');

  // animated sub-assemblies
  const parts: WeaponModel['parts'] = {};
  (['mag', 'bolt', 'spin', 'hammer'] as const).forEach((key) => {
    const spec = built.parts[key];
    if (!spec) return;
    const pg = new THREE.Group();
    pg.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    spec.ps.attach(pg, key);
    group.add(pg);
    parts[key] = pg;
  });

  attachHands(group, cls, mats.accent, built.hands);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, built.muzzleY, built.muzzleZ);
  group.add(muzzle);

  const fd = FLASH_DEFS[cls];
  const flash = buildFlash(muzzle, new THREE.Vector3(0, 0, fd.posZ), fd.kind, fd.color, fd.w, fd.h, fd.light, fd.time, fd.double === true);
  const p = POSES[cls];
  const reload = RELOAD_PROFILES[cls];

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
    parts,
    hipPos: new THREE.Vector3(p.hip[0], p.hip[1], p.hip[2]),
    hipRot: new THREE.Euler(p.hip[3], p.hip[4], p.hip[5]),
    adsPos: new THREE.Vector3(p.ads[0], -ADS_SCALE * built.sightY, p.ads[1]),
    adsRot: new THREE.Euler(0, 0, 0),
    reloadTiltZ: reload.tiltZ,
    reloadTiltX: reload.tiltX,
    reloadDip: reload.dip,
    magRestY: parts.mag ? parts.mag.position.y : 0,
    boltRestZ: parts.bolt ? parts.bolt.position.z : 0,
  };
}

export function applySkinToModel(model: WeaponModel, weapon: WeaponId, skinId: string): void {
  applyGunSkin(model.mats, getSkin(weapon, skinId));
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

  // revolver cylinder swings the cylinder through a full turn while it is out
  if (spin) {
    spin.rotation.z = p * Math.PI * 5;
  }
  // hammer cocks back (+X rotation moves the spur toward the shooter)
  if (hammer) {
    const cock = p > 0.82 ? Math.min(1, (p - 0.82) / 0.1) * (1 - Math.max(0, (p - 0.93) / 0.07)) : 0;
    hammer.rotation.x = 0.85 * cock;
  }
}
