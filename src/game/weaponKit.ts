import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SkinDef } from './types';
import { makeLensTexture, makeMetalDetailTexture, makePolymerTexture } from './textures';

/**
 * Shared building blocks for the first-person weapon models.
 * Every gun is assembled from small beveled parts and merged into one mesh per material,
 * so the viewmodel gets machined edges and lots of detail with only a handful of draw calls.
 */

export type Mat = THREE.Material;

/** Per-weapon material set: skin-driven metal + polymer, plus fixed steel, rubber, brass and optic glass. */
export interface GunMats {
  body: THREE.MeshStandardMaterial;
  secondary: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  accent: THREE.MeshBasicMaterial;
  lens: THREE.MeshBasicMaterial;
}

interface SharedTex {
  metal: THREE.Texture;
  poly: THREE.Texture;
  lens: THREE.Texture;
}
let sharedTex: SharedTex | null = null;
function sharedTextures(): SharedTex {
  if (!sharedTex) {
    sharedTex = { metal: makeMetalDetailTexture(), poly: makePolymerTexture(), lens: makeLensTexture() };
  }
  return sharedTex;
}

/** Receiver / slide: skin-coloured anodised or coated metal with brushed wear. */
function applyBodySkin(mat: THREE.MeshStandardMaterial, skin: SkinDef): void {
  mat.color.setHex(skin.body);
  mat.emissive.setHex(skin.body);
  mat.metalness = THREE.MathUtils.clamp(skin.metalness, 0.2, 1);
  mat.roughness = THREE.MathUtils.clamp(skin.roughness * 1.06, 0.16, 0.9);
}

export function makeGunMats(skin: SkinDef): GunMats {
  const t = sharedTextures();
  const body = new THREE.MeshStandardMaterial({
    roughnessMap: t.metal,
    bumpMap: t.metal,
    bumpScale: 0.3,
    envMapIntensity: 1.7,
    emissiveIntensity: 0.1,
  });
  applyBodySkin(body, skin);
  // Furniture: matte pebbled polymer that takes the secondary skin colour.
  const secondary = new THREE.MeshStandardMaterial({
    color: skin.secondary,
    metalness: 0.12,
    roughness: 0.9,
    roughnessMap: t.poly,
    bumpMap: t.poly,
    bumpScale: 0.6,
    envMapIntensity: 0.65,
    emissive: skin.secondary,
    emissiveIntensity: 0.14,
  });
  // Bright machined steel: barrels, bolts, pins, triggers, cylinders.
  const steel = new THREE.MeshStandardMaterial({
    color: 0x70767f,
    metalness: 1.0,
    roughness: 0.44,
    roughnessMap: t.metal,
    bumpMap: t.metal,
    bumpScale: 0.22,
    envMapIntensity: 2.0,
    emissive: 0x0a0d12,
    emissiveIntensity: 0.16,
  });
  // Black-oxide steel: rails, muzzle devices, scope tubes, bolts carriers.
  const dark = new THREE.MeshStandardMaterial({
    color: 0x282c33,
    metalness: 0.92,
    roughness: 0.52,
    roughnessMap: t.metal,
    bumpMap: t.metal,
    bumpScale: 0.28,
    envMapIntensity: 1.35,
    emissive: 0x090b0f,
    emissiveIntensity: 0.16,
  });
  const rubber = new THREE.MeshStandardMaterial({
    color: 0x090b0e,
    metalness: 0.0,
    roughness: 1.0,
    roughnessMap: t.poly,
    bumpMap: t.poly,
    bumpScale: 0.5,
    envMapIntensity: 0.2,
    emissive: 0x040507,
    emissiveIntensity: 0.06,
  });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xc99a4a,
    metalness: 1.0,
    roughness: 0.3,
    roughnessMap: t.metal,
    envMapIntensity: 2.0,
    emissive: 0x3a2508,
    emissiveIntensity: 0.14,
  });
  const accent = new THREE.MeshBasicMaterial({ color: skin.accent, toneMapped: false });
  const lens = new THREE.MeshBasicMaterial({
    map: t.lens,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  return { body, secondary, steel, dark, rubber, brass, accent, lens };
}

export function applyGunSkin(m: GunMats, skin: SkinDef): void {
  applyBodySkin(m.body, skin);
  m.secondary.color.setHex(skin.secondary);
  m.secondary.emissive.setHex(skin.secondary);
  m.accent.color.setHex(skin.accent);
}

interface GloveMats {
  core: THREE.MeshStandardMaterial;
  pad: THREE.MeshStandardMaterial;
  sleeve: THREE.MeshStandardMaterial;
}
let gloveMats: GloveMats | null = null;
export function getGloveMats(): GloveMats {
  if (!gloveMats) {
    const t = sharedTextures();
    gloveMats = {
      core: new THREE.MeshStandardMaterial({
        color: 0x1b2029,
        roughness: 0.95,
        metalness: 0.02,
        roughnessMap: t.poly,
        bumpMap: t.poly,
        bumpScale: 0.6,
        envMapIntensity: 0.32,
        emissive: 0x0a0c10,
        emissiveIntensity: 0.2,
      }),
      pad: new THREE.MeshStandardMaterial({
        color: 0x262e3a,
        roughness: 0.62,
        metalness: 0.2,
        roughnessMap: t.poly,
        bumpMap: t.poly,
        bumpScale: 0.3,
        envMapIntensity: 0.55,
        emissive: 0x0c0f14,
        emissiveIntensity: 0.2,
      }),
      sleeve: new THREE.MeshStandardMaterial({
        color: 0x0d1116,
        roughness: 1.0,
        metalness: 0.0,
        roughnessMap: t.poly,
        bumpMap: t.poly,
        bumpScale: 0.85,
        envMapIntensity: 0.06,
        emissive: 0x05070a,
        emissiveIntensity: 0.14,
      }),
    };
  }
  return gloveMats;
}

/* ------------------------------------------------------------------ */
/* Cached primitive geometries                                         */
/* ------------------------------------------------------------------ */

const geoCache = new Map<string, THREE.BufferGeometry>();
const gk = (n: number) => n.toFixed(4);

function cachedGeo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
}

function orientAxis(g: THREE.BufferGeometry, axis: 'x' | 'y' | 'z'): THREE.BufferGeometry {
  // Lathe profiles run along +Y with "bottom" at -Y. For 'z', -Y maps to -Z (front of the gun).
  if (axis === 'z') g.rotateX(Math.PI / 2);
  else if (axis === 'x') g.rotateZ(-Math.PI / 2);
  return g;
}

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  const rr = Math.max(0.0001, Math.min(r, w / 2 - 0.0001, h / 2 - 0.0001));
  s.moveTo(x + rr, y);
  s.lineTo(x + w - rr, y);
  s.quadraticCurveTo(x + w, y, x + w, y + rr);
  s.lineTo(x + w, y + h - rr);
  s.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  s.lineTo(x + rr, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - rr);
  s.lineTo(x, y + rr);
  s.quadraticCurveTo(x, y, x + rr, y);
  return s;
}

/** Box with rounded corners and beveled edges (the main reason the guns read as machined parts, not blocks). */
function bevelBoxGeo(w: number, h: number, d: number, r: number, b: number): THREE.BufferGeometry {
  return cachedGeo(`bb:${gk(w)}:${gk(h)}:${gk(d)}:${gk(r)}:${gk(b)}`, () => {
    const bb = Math.min(b, w / 2 - 0.0001, h / 2 - 0.0001, d / 2 - 0.0001);
    const rr = Math.max(0.0001, Math.min(r, w / 2 - bb - 0.0001, h / 2 - bb - 0.0001));
    const shape = roundedRectShape(w - 2 * bb, h - 2 * bb, rr);
    const depth = Math.max(0.0004, d - 2 * bb);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bb > 0.0003,
      bevelThickness: bb,
      bevelSize: bb,
      bevelSegments: 2,
      curveSegments: 2,
      steps: 1,
    });
    geo.translate(0, 0, -depth / 2);
    return geo;
  });
}

/** Lathe cylinder with chamfered ends. r = radius at -axis (front for 'z'), r2 = radius at +axis. */
function makeCylGeo(r: number, r2: number, len: number, seg: number, b: number, axis: 'x' | 'y' | 'z'): THREE.BufferGeometry {
  const h = len / 2;
  const bb = Math.min(b, h * 0.45, r * 0.45, r2 * 0.45);
  const pts = [
    new THREE.Vector2(0, -h),
    new THREE.Vector2(Math.max(0.0001, r - bb), -h),
    new THREE.Vector2(r, -h + bb),
    new THREE.Vector2(r2, h - bb),
    new THREE.Vector2(Math.max(0.0001, r2 - bb), h),
    new THREE.Vector2(0, h),
  ];
  const g = new THREE.LatheGeometry(pts, seg);
  return orientAxis(g, axis);
}
function cylGeo(r: number, r2: number, len: number, seg: number, b: number, axis: 'x' | 'y' | 'z'): THREE.BufferGeometry {
  return cachedGeo(`cy:${gk(r)}:${gk(r2)}:${gk(len)}:${seg}:${gk(b)}:${axis}`, () => makeCylGeo(r, r2, len, seg, b, axis));
}

/** Hollow tube (muzzle devices, suppressors, scope bells) with chamfered edges and a real inner wall. */
function tubeGeo(ro: number, ri: number, len: number, seg: number, b: number, axis: 'x' | 'y' | 'z'): THREE.BufferGeometry {
  return cachedGeo(`tu:${gk(ro)}:${gk(ri)}:${gk(len)}:${seg}:${gk(b)}:${axis}`, () => {
    const h = len / 2;
    const bb = Math.min(b, ro * 0.3, (ro - ri) * 0.45, h * 0.45);
    const pts = [
      new THREE.Vector2(ri, -h),
      new THREE.Vector2(ro - bb, -h),
      new THREE.Vector2(ro, -h + bb),
      new THREE.Vector2(ro, h - bb),
      new THREE.Vector2(ro - bb, h),
      new THREE.Vector2(ri, h),
      new THREE.Vector2(ri, -h),
    ];
    const g = new THREE.LatheGeometry(pts, seg);
    return orientAxis(g, axis);
  });
}

/** Open single-wall shell (scope tubes, bells). Outward faces only, so it is invisible from the inside. */
function shellGeo(rFront: number, rRear: number, len: number, seg: number, axis: 'x' | 'y' | 'z'): THREE.BufferGeometry {
  return cachedGeo(`sh:${gk(rFront)}:${gk(rRear)}:${gk(len)}:${seg}:${axis}`, () => {
    const h = len / 2;
    const pts = [new THREE.Vector2(rFront, -h), new THREE.Vector2(rRear, h)];
    return orientAxis(new THREE.LatheGeometry(pts, seg), axis);
  });
}

/** Side-profile plate: points are [z, y] in gun space, extruded across X with a rounded bevel. */
function plateGeo(pts: [number, number][], thick: number, bevel: number): THREE.BufferGeometry {
  const key = `pl:${pts.map(([z, y]) => `${gk(z)},${gk(y)}`).join(';')}:${gk(thick)}:${gk(bevel)}`;
  return cachedGeo(key, () => {
    const shape = new THREE.Shape();
    pts.forEach(([z, y], i) => {
      if (i === 0) shape.moveTo(z, y);
      else shape.lineTo(z, y);
    });
    shape.closePath();
    const bb = Math.min(bevel, thick / 2 - 0.0002);
    const depth = Math.max(0.0004, thick - 2 * bb);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bb > 0.0004,
      bevelThickness: bb,
      bevelSize: bb,
      bevelSegments: 2,
      curveSegments: 1,
      steps: 1,
    });
    geo.translate(0, 0, -depth / 2);
    geo.rotateY(-Math.PI / 2);
    return geo;
  });
}

/* ------------------------------------------------------------------ */
/* PartSet: collects transformed geometry per material and merges it  */
/* ------------------------------------------------------------------ */

const UP = new THREE.Vector3(0, 1, 0);
const ONE = new THREE.Vector3(1, 1, 1);

export class PartSet {
  private buckets = new Map<Mat, THREE.BufferGeometry[]>();

  addGeo(geo: THREE.BufferGeometry, mat: Mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): this {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz));
    m.setPosition(x, y, z);
    return this.addGeoM(geo, mat, m);
  }

  addGeoM(geo: THREE.BufferGeometry, mat: Mat, m: THREE.Matrix4): this {
    let list = this.buckets.get(mat);
    if (!list) {
      list = [];
      this.buckets.set(mat, list);
    }
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(m);
    list.push(g);
    return this;
  }

  box(mat: Mat, w: number, h: number, d: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, r = 0.004, b = 0.003): this {
    return this.addGeo(bevelBoxGeo(w, h, d, r, b), mat, x, y, z, rx, ry, rz);
  }

  cyl(mat: Mat, r: number, len: number, x = 0, y = 0, z = 0, axis: 'x' | 'y' | 'z' = 'z', seg = 16, r2?: number, b = 0.0025): this {
    return this.addGeo(cylGeo(r, r2 ?? r, len, seg, b, axis), mat, x, y, z);
  }

  tube(mat: Mat, ro: number, ri: number, len: number, x = 0, y = 0, z = 0, axis: 'x' | 'y' | 'z' = 'z', seg = 22, b = 0.002): this {
    return this.addGeo(tubeGeo(ro, ri, len, seg, b, axis), mat, x, y, z);
  }

  /** Single-wall open shell: looks solid from outside, see-through from inside. rFront = radius at -axis. */
  shell(mat: Mat, rFront: number, rRear: number, len: number, x = 0, y = 0, z = 0, axis: 'x' | 'y' | 'z' = 'z', seg = 24): this {
    return this.addGeo(shellGeo(rFront, rRear, len, seg, axis), mat, x, y, z);
  }

  sphere(mat: Mat, r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 12): this {
    const g = cachedGeo(`sp:${gk(r)}:${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(8, seg - 4)));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz));
    return this.addGeoM(g, mat, m);
  }

  capsule(mat: Mat, r: number, len: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, radial = 10): this {
    const g = cachedGeo(`ca:${gk(r)}:${gk(len)}:${radial}`, () => new THREE.CapsuleGeometry(r, len, 3, radial));
    return this.addGeo(g, mat, x, y, z, rx, ry, rz);
  }

  torus(mat: Mat, R: number, t: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2, seg = 24): this {
    const g = cachedGeo(`to:${gk(R)}:${gk(t)}:${gk(arc)}:${seg}`, () => new THREE.TorusGeometry(R, t, 8, seg, arc));
    return this.addGeo(g, mat, x, y, z, rx, ry, rz);
  }

  /** Filled circle (optic glass). forward=true faces -Z, otherwise +Z. */
  disc(mat: Mat, r: number, x: number, y: number, z: number, forward: boolean): this {
    const g = cachedGeo(`di:${gk(r)}`, () => new THREE.CircleGeometry(r, 24));
    return this.addGeo(g, mat, x, y, z, 0, forward ? Math.PI : 0, 0);
  }

  /** Flat rectangular pane facing +Z (rear) — holographic sight windows. */
  window(mat: Mat, w: number, h: number, x: number, y: number, z: number): this {
    const g = cachedGeo(`wi:${gk(w)}:${gk(h)}`, () => new THREE.PlaneGeometry(w, h));
    return this.addGeo(g, mat, x, y, z);
  }

  plate(mat: Mat, pts: [number, number][], thick: number, x = 0, y = 0, z = 0, bevel = 0.003): this {
    return this.addGeo(plateGeo(pts, thick, bevel), mat, x, y, z);
  }

  /** Tapered limb between two points (fingers, forearms, bolt handles). */
  limb(mat: Mat, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r1: number, r2: number, radial = 10): this {
    const a = new THREE.Vector3(ax, ay, az);
    const b = new THREE.Vector3(bx, by, bz);
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 1e-5) return this;
    const g = cylGeo(r1, r2, len, radial, 0.001, 'y');
    const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
    const mid = a.add(b).multiplyScalar(0.5);
    return this.addGeoM(g, mat, new THREE.Matrix4().compose(mid, q, ONE));
  }

  limbV(mat: Mat, from: THREE.Vector3, to: THREE.Vector3, r1: number, r2: number, radial = 10): this {
    return this.limb(mat, from.x, from.y, from.z, to.x, to.y, to.z, r1, r2, radial);
  }

  /** Merge every bucket into one mesh per material and add the group to parent. */
  attach(parent: THREE.Object3D, name = ''): THREE.Group {
    const g = new THREE.Group();
    if (name) g.name = name;
    this.buckets.forEach((list, mat) => {
      if (!list.length) return;
      const merged = list.length === 1 ? list[0] : mergeGeometries(list, false);
      if (!merged) {
        console.error('[weaponKit] geometry merge failed; parts were dropped', mat.type);
        return;
      }
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      g.add(mesh);
    });
    parent.add(g);
    return g;
  }
}
