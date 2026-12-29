import * as THREE from 'three';
import { makeBlobShadowTexture, makeGlowTexture } from './textures';

/* ------------------------------------------------------------------ */
/* Shared geometries                                                   */
/* ------------------------------------------------------------------ */

const sphereGeo = new THREE.SphereGeometry(1, 26, 18);
const wireGeo = new THREE.SphereGeometry(1, 14, 9);
const coreGeo = new THREE.SphereGeometry(1, 18, 14);
const octaGeo = new THREE.OctahedronGeometry(1, 0);
const ringGeo = new THREE.TorusGeometry(1, 0.072, 8, 48);
const thinRingGeo = new THREE.TorusGeometry(1, 0.042, 8, 52);

/* ------------------------------------------------------------------ */
/* Material cache                                                      */
/* ------------------------------------------------------------------ */

const matCache = new Map<string, THREE.Material>();
function cached<T extends THREE.Material>(key: string, make: () => T): T {
  let m = matCache.get(key);
  if (!m) {
    m = make();
    matCache.set(key, m);
  }
  return m as T;
}

function shellMat(color: number, opacity: number): THREE.MeshBasicMaterial {
  return cached(`shell:${color}:${opacity}`, () =>
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    }),
  );
}

function wireMat(color: number, opacity: number): THREE.MeshBasicMaterial {
  return cached(`wire:${color}:${opacity}`, () =>
    new THREE.MeshBasicMaterial({
      color,
      wireframe: true,
      transparent: true,
      opacity,
      depthWrite: false,
      toneMapped: false,
    }),
  );
}

function coreMat(color: number): THREE.MeshBasicMaterial {
  return cached(`core:${color}`, () => new THREE.MeshBasicMaterial({ color, toneMapped: false }));
}

function ringMat(color: number, opacity = 1): THREE.MeshBasicMaterial {
  return cached(`ring:${color}:${opacity}`, () => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, toneMapped: false, depthWrite: false }));
}

function diamondMat(color: number, emissive: number): THREE.MeshStandardMaterial {
  return cached(`diamond:${color}:${emissive}`, () =>
    new THREE.MeshStandardMaterial({
      color,
      emissive,
      emissiveIntensity: 0.8,
      metalness: 0.5,
      roughness: 0.26,
      flatShading: true,
    }),
  );
}

/* Soft additive halo that makes every target readable against the arena. */
const glowTex = makeGlowTexture();
const glowCache = new Map<number, THREE.SpriteMaterial>();
function glowSprite(color: number, opacity: number, scale: number): THREE.Sprite {
  const key = color * 100 + Math.round(opacity * 100);
  let mat = glowCache.get(key);
  if (!mat) {
    mat = new THREE.SpriteMaterial({
      map: glowTex,
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    glowCache.set(key, mat);
  }
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scale, scale, 1);
  sprite.renderOrder = 4;
  return sprite;
}

/** Soft dark contact shadow that sits on the floor under a target or bot at any quality level. */
const blobGeo = new THREE.PlaneGeometry(1, 1);
let blobTex: THREE.Texture | null = null;
// Opacity is quantised to 0.05 steps so every spawn shares one of a few cached materials instead of allocating a new one.
const blobMats = new Map<number, THREE.MeshBasicMaterial>();
export function createGroundShadow(opacity = 0.5): THREE.Mesh {
  if (!blobTex) blobTex = makeBlobShadowTexture();
  const key = Math.round(opacity * 20);
  let mat = blobMats.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: key / 20, depthWrite: false, color: 0x000000, toneMapped: false });
    blobMats.set(key, mat);
  }
  const mesh = new THREE.Mesh(blobGeo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 1;
  return mesh;
}

export function disposeTargetMaterials(colors: { shell?: number; ring?: number; core?: number; diamond?: number }): void {
  // cached materials are shared for the whole app lifetime — target colours are fixed,
  // so nothing to dispose per session. Function kept for API symmetry.
  void colors;
}

/* ------------------------------------------------------------------ */
/* Target visuals                                                      */
/* ------------------------------------------------------------------ */

export type TargetVisualKind = 'grid' | 'precision' | 'tracking' | 'reaction' | 'flick';

export interface TargetVisual {
  kind: TargetVisualKind;
  group: THREE.Group;
  core: THREE.Mesh;
  ringA?: THREE.Mesh;
  ringB?: THREE.Mesh;
  timerRing?: THREE.Mesh;
  outer?: THREE.Mesh;
}

export const TARGET_COLORS: Record<TargetVisualKind, { accent: number; shell: number; core: number; ring: number; diamond: number }> = {
  grid: { accent: 0x62b8ff, shell: 0x3f8dff, core: 0xf4f9ff, ring: 0xa6d2ff, diamond: 0x62b8ff },
  precision: { accent: 0x74c4ff, shell: 0x8fc4ff, core: 0xffffff, ring: 0xbcdcff, diamond: 0x74c4ff },
  tracking: { accent: 0xff9a52, shell: 0xff8a3d, core: 0xfff1de, ring: 0xffb77a, diamond: 0xff9a52 },
  reaction: { accent: 0xffad4f, shell: 0xff9a47, core: 0xffffff, ring: 0xffc58a, diamond: 0xffad4f },
  flick: { accent: 0x7ac8ff, shell: 0x55aaff, core: 0xf5faff, ring: 0xaedcff, diamond: 0x7ac8ff },
};

export function createTargetVisual(kind: TargetVisualKind, coreRatio: number): TargetVisual {
  const c = TARGET_COLORS[kind];
  const group = new THREE.Group();

  const halo = glowSprite(c.accent, 0.5, 3.4);
  group.add(halo);

  const core = new THREE.Mesh(coreGeo, coreMat(c.core));
  core.scale.setScalar(coreRatio);
  core.renderOrder = 6;

  if (kind === 'grid') {
    const shell = new THREE.Mesh(sphereGeo, shellMat(c.shell, 0.3));
    const wire = new THREE.Mesh(wireGeo, wireMat(c.ring, 0.42));
    const ring = new THREE.Mesh(ringGeo, ringMat(c.ring, 1));
    ring.scale.setScalar(1.22);
    const ring2 = new THREE.Mesh(thinRingGeo, ringMat(c.ring, 0.7));
    ring2.scale.setScalar(1.45);
    ring2.rotation.x = 1.05;
    group.add(shell, wire, ring, ring2, core);
    return { kind, group, core, ringA: ring, ringB: ring2 };
  }
  if (kind === 'precision') {
    const outer = new THREE.Mesh(octaGeo, diamondMat(0xf0f6ff, c.diamond));
    const ring = new THREE.Mesh(thinRingGeo, ringMat(c.ring, 0.9));
    ring.scale.setScalar(1.42);
    outer.rotation.z = 0.0;
    group.add(outer, ring, core);
    return { kind, group, core, ringA: ring, outer };
  }
  if (kind === 'tracking') {
    const shell = new THREE.Mesh(sphereGeo, shellMat(c.shell, 0.3));
    const ring = new THREE.Mesh(ringGeo, ringMat(c.ring, 1));
    ring.scale.setScalar(1.17);
    const ring2 = new THREE.Mesh(thinRingGeo, ringMat(c.ring, 0.85));
    ring2.scale.setScalar(1.38);
    ring2.rotation.x = 1.15;
    group.add(shell, ring, ring2, core);
    return { kind, group, core, ringA: ring, ringB: ring2 };
  }
  if (kind === 'reaction') {
    const shell = new THREE.Mesh(sphereGeo, shellMat(c.shell, 0.34));
    const ring = new THREE.Mesh(ringGeo, ringMat(c.ring, 1));
    ring.scale.setScalar(1.2);
    group.add(shell, ring, core);
    return { kind, group, core, ringA: ring };
  }
  // flick
  const shell = new THREE.Mesh(sphereGeo, shellMat(c.shell, 0.28));
  const wire = new THREE.Mesh(wireGeo, wireMat(c.ring, 0.42));
  const ring = new THREE.Mesh(ringGeo, ringMat(c.ring, 1));
  ring.scale.setScalar(1.2);
  const timerRing = new THREE.Mesh(thinRingGeo, ringMat(0xffffff, 0.95));
  timerRing.scale.setScalar(2.0);
  group.add(shell, wire, ring, timerRing, core);
  return { kind, group, core, ringA: ring, timerRing };
}

/* ------------------------------------------------------------------ */
/* Bot visuals                                                         */
/* ------------------------------------------------------------------ */

export type BotVariant = 'stationary' | 'strafer' | 'aggressive' | 'hunter' | 'warden';

export interface BotVisual {
  group: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  hpGroup: THREE.Group;
  hpFill: THREE.Mesh;
  hpMat: THREE.MeshBasicMaterial;
  visorMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  muzzle: THREE.Object3D;
  charge: THREE.Sprite;
  chargeMat: THREE.SpriteMaterial;
}

const BOT_PALETTES: Record<BotVariant, { body: number; dark: number; accent: number }> = {
  stationary: { body: 0x6b7c92, dark: 0x2b3442, accent: 0x66e0ff },
  strafer: { body: 0x6f84ad, dark: 0x2c3547, accent: 0x9ccbff },
  aggressive: { body: 0x9a5548, dark: 0x3a2220, accent: 0xff9466 },
  hunter: { body: 0x7a2f3c, dark: 0x24141b, accent: 0xff5a4a },
  warden: { body: 0x3c2d6e, dark: 0x181229, accent: 0xc28bff },
};

const botMatCache = new Map<string, THREE.MeshStandardMaterial>();
function botMat(variant: BotVariant, part: 'body' | 'dark'): THREE.MeshStandardMaterial {
  const key = `${variant}:${part}`;
  let m = botMatCache.get(key);
  if (!m) {
    const p = BOT_PALETTES[variant];
    const color = part === 'body' ? p.body : p.dark;
    m = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: part === 'body' ? 0.4 : 0.3,
      roughness: part === 'body' ? 0.45 : 0.62,
      metalness: part === 'body' ? 0.35 : 0.3,
    });
    botMatCache.set(key, m);
  }
  return m;
}

function bx(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  return m;
}

/* ------------------------------------------------------------------ */
/* Pickup visuals (health packs and ammo boxes dropped by hunters)     */
/* ------------------------------------------------------------------ */

export type PickupKind = 'health' | 'ammo';

export interface PickupVisual {
  group: THREE.Group;
  /** Floating item that bobs and spins. */
  body: THREE.Group;
  /** Flat ring on the floor that pulses to mark the drop. */
  ring: THREE.Mesh;
  glow: THREE.Sprite;
}

const pickupBoxGeo = new THREE.BoxGeometry(1, 1, 1);
const pickupRingGeo = new THREE.TorusGeometry(0.52, 0.028, 8, 40);
const pickupMats = new Map<string, THREE.Material>();
function pickupMat(key: string, make: () => THREE.Material): THREE.Material {
  let m = pickupMats.get(key);
  if (!m) {
    m = make();
    pickupMats.set(key, m);
  }
  return m;
}

function pickupMesh(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(pickupBoxGeo, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  return m;
}

export function createPickupVisual(kind: PickupKind): PickupVisual {
  const group = new THREE.Group();
  const body = new THREE.Group();
  const accent = kind === 'health' ? 0x54ff9c : 0xffb545;

  const shell = pickupMat(`shell:${kind}`, () =>
    kind === 'health'
      ? new THREE.MeshStandardMaterial({ color: 0xe9efe9, roughness: 0.42, metalness: 0.22, emissive: 0x1c4a2e, emissiveIntensity: 0.5 })
      : new THREE.MeshStandardMaterial({ color: 0x3a4250, roughness: 0.5, metalness: 0.55, emissive: 0x4a2c08, emissiveIntensity: 0.45 }),
  );
  const trim = pickupMat(`trim:${kind}`, () => new THREE.MeshStandardMaterial({ color: 0x161b23, roughness: 0.6, metalness: 0.4 }));
  const glowM = pickupMat(`glow:${kind}`, () => new THREE.MeshBasicMaterial({ color: accent, toneMapped: false }));
  const ringM = pickupMat(`ring:${kind}`, () => new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.9, toneMapped: false, depthWrite: false }));

  if (kind === 'health') {
    // White case with a bright green cross on every side
    body.add(pickupMesh(0.46, 0.34, 0.34, shell));
    body.add(pickupMesh(0.48, 0.08, 0.36, trim, 0, -0.15, 0));
    body.add(pickupMesh(0.24, 0.085, 0.02, glowM, 0, 0.02, 0.176));
    body.add(pickupMesh(0.085, 0.24, 0.02, glowM, 0, 0.02, 0.176));
    body.add(pickupMesh(0.24, 0.085, 0.02, glowM, 0, 0.02, -0.176));
    body.add(pickupMesh(0.085, 0.24, 0.02, glowM, 0, 0.02, -0.176));
    body.add(pickupMesh(0.24, 0.02, 0.085, glowM, 0, 0.176, 0));
    body.add(pickupMesh(0.085, 0.02, 0.24, glowM, 0, 0.176, 0));
    body.add(pickupMesh(0.2, 0.07, 0.08, trim, 0, 0.2, 0));
  } else {
    // Dark ammo can with amber lid, side stripe and three bullet tips
    body.add(pickupMesh(0.52, 0.3, 0.34, shell));
    body.add(pickupMesh(0.54, 0.08, 0.36, glowM, 0, 0.16, 0));
    body.add(pickupMesh(0.54, 0.05, 0.36, trim, 0, -0.12, 0));
    body.add(pickupMesh(0.26, 0.07, 0.02, glowM, 0, 0.0, 0.176));
    body.add(pickupMesh(0.1, 0.08, 0.05, trim, 0, 0.24, 0));
    for (const x of [-0.15, 0, 0.15]) {
      const b = pickupMesh(0.066, 0.12, 0.066, glowM, x, 0.25, 0);
      body.add(b);
    }
  }
  body.position.y = 0.55;
  const glow = glowSprite(accent, 0.5, 1.7);
  body.add(glow);
  group.add(body);

  const ring = new THREE.Mesh(pickupRingGeo, ringM);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.035;
  ring.renderOrder = 2;
  group.add(ring);
  return { group, body, ring, glow };
}

const hpBgGeo = new THREE.PlaneGeometry(1.3, 0.17);
const hpFillGeoRaw = new THREE.PlaneGeometry(1.22, 0.1);
const hpFillGeo = hpFillGeoRaw.clone().translate(0.61, 0, 0);
const hpBgMat = new THREE.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0.92, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });

export function createBotVisual(variant: BotVariant): BotVisual {
  const body = botMat(variant, 'body');
  const dark = botMat(variant, 'dark');
  const palette = BOT_PALETTES[variant];
  const visorMat = new THREE.MeshBasicMaterial({ color: palette.accent, toneMapped: false });
  const coreMatB = new THREE.MeshBasicMaterial({ color: palette.accent, toneMapped: false });

  const group = new THREE.Group();

  // faint halo so bots read clearly at long range
  const halo = glowSprite(palette.accent, 0.42, 2.2);
  halo.position.set(0, 1.35, 0);
  group.add(halo);

  // hips
  group.add(bx(0.36, 0.16, 0.25, dark, 0, 0.86, 0));

  // torso group (bobs while moving)
  const torso = new THREE.Group();
  torso.position.set(0, 1.0, 0);
  torso.add(bx(0.58, 0.56, 0.34, body, 0, 0.28, 0));
  torso.add(bx(0.44, 0.3, 0.05, dark, 0, 0.32, 0.185));
  torso.add(bx(0.24, 0.1, 0.06, body, 0, 0.1, 0.2));
  const chestCore = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), coreMatB);
  chestCore.position.set(0, 0.34, 0.225);
  torso.add(chestCore);
  // shoulder pads
  torso.add(bx(0.22, 0.18, 0.3, dark, 0.39, 0.46, 0));
  torso.add(bx(0.22, 0.18, 0.3, dark, -0.39, 0.46, 0));
  const heavy = variant === 'hunter' || variant === 'warden';
  if (variant === 'aggressive' || heavy) {
    torso.add(bx(0.12, 0.1, 0.4, body, 0.43, 0.55, 0));
    torso.add(bx(0.12, 0.1, 0.4, body, -0.43, 0.55, 0));
    torso.add(bx(0.05, 0.2, 0.34, dark, 0, 0.62, 0));
  }
  if (heavy) {
    // Hunter armour: raised collar, chest plate and glowing shoulder vents
    torso.add(bx(0.6, 0.1, 0.37, dark, 0, 0.56, 0));
    torso.add(bx(0.34, 0.2, 0.04, dark, 0, 0.3, 0.2));
    torso.add(bx(0.1, 0.06, 0.42, visorMat, 0.44, 0.56, 0));
    torso.add(bx(0.1, 0.06, 0.42, visorMat, -0.44, 0.56, 0));
    if (variant === 'warden') {
      torso.add(bx(0.2, 0.34, 0.07, body, 0.3, 0.62, -0.12, 0, 0, -0.28));
      torso.add(bx(0.2, 0.34, 0.07, body, -0.3, 0.62, -0.12, 0, 0, 0.28));
    }
  }
  group.add(torso);

  // neck + head
  const head = new THREE.Group();
  head.position.set(0, 1.62, 0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.14, 10), dark);
  neck.position.set(0, 0.04, 0);
  head.add(neck);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 20, 16), body);
  skull.position.set(0, 0.24, 0);
  skull.scale.set(1, 0.95, 1);
  head.add(skull);
  const visor = bx(0.32, 0.085, 0.09, visorMat, 0, 0.26, 0.155);
  head.add(visor);
  // brow plate
  head.add(bx(0.34, 0.05, 0.16, dark, 0, 0.35, 0.09));
  if (variant === 'aggressive' || heavy) {
    head.add(bx(0.035, 0.16, 0.035, dark, 0.06, 0.5, -0.02, 0.1, 0, -0.2));
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), coreMatB);
    tip.position.set(0.08, 0.58, -0.03);
    head.add(tip);
  }
  if (variant === 'warden') {
    // twin crest blades give the warden a distinct silhouette at range
    head.add(bx(0.05, 0.24, 0.12, body, 0.2, 0.42, -0.02, 0, 0, -0.38));
    head.add(bx(0.05, 0.24, 0.12, body, -0.2, 0.42, -0.02, 0, 0, 0.38));
    head.add(bx(0.38, 0.03, 0.05, visorMat, 0, 0.22, 0.17));
  }
  if (variant === 'hunter') {
    head.add(bx(0.36, 0.05, 0.06, body, 0, 0.14, 0.16));
  }
  if (variant === 'strafer') {
    head.add(bx(0.2, 0.035, 0.05, dark, 0, 0.43, 0.02));
  }
  group.add(head);

  // arms
  const armL = new THREE.Group();
  armL.position.set(-0.42, 1.44, 0);
  armL.add(bx(0.14, 0.4, 0.17, dark, 0, -0.2, 0));
  armL.add(bx(0.13, 0.32, 0.15, body, 0, -0.52, 0.02));
  armL.add(bx(0.15, 0.12, 0.18, dark, 0, -0.72, 0.03));
  group.add(armL);

  const armR = new THREE.Group();
  armR.position.set(0.42, 1.44, 0);
  armR.add(bx(0.14, 0.4, 0.17, dark, 0, -0.2, 0));
  armR.add(bx(0.13, 0.32, 0.15, body, 0, -0.52, 0.02));
  armR.add(bx(0.15, 0.12, 0.18, dark, 0, -0.72, 0.03));
  // every bot carries a compact training blaster in its right hand
  armR.add(bx(0.1, 0.14, 0.34, dark, 0, -0.74, 0.2));
  armR.add(bx(0.06, 0.06, 0.16, body, 0, -0.72, 0.38));
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, -0.72, 0.48);
  armR.add(muzzle);
  const chargeMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: palette.accent,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });
  const charge = new THREE.Sprite(chargeMat);
  charge.position.copy(muzzle.position);
  charge.scale.set(0.4, 0.4, 1);
  charge.visible = false;
  charge.renderOrder = 25;
  armR.add(charge);
  group.add(armR);

  // legs
  const legL = new THREE.Group();
  legL.position.set(-0.17, 0.84, 0);
  legL.add(bx(0.18, 0.42, 0.21, dark, 0, -0.2, 0));
  legL.add(bx(0.15, 0.36, 0.18, body, 0, -0.55, 0));
  legL.add(bx(0.19, 0.1, 0.32, dark, 0, -0.79, 0.05));
  group.add(legL);

  const legR = new THREE.Group();
  legR.position.set(0.17, 0.84, 0);
  legR.add(bx(0.18, 0.42, 0.21, dark, 0, -0.2, 0));
  legR.add(bx(0.15, 0.36, 0.18, body, 0, -0.55, 0));
  legR.add(bx(0.19, 0.1, 0.32, dark, 0, -0.79, 0.05));
  group.add(legR);

  // health bar (billboarded each frame)
  const hpGroup = new THREE.Group();
  hpGroup.position.set(0, 2.55, 0);
  const hpBg = new THREE.Mesh(hpBgGeo, hpBgMat);
  hpBg.renderOrder = 30;
  const hpMat = new THREE.MeshBasicMaterial({ color: palette.accent, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const hpFill = new THREE.Mesh(hpFillGeo, hpMat);
  hpFill.position.set(-0.61, 0, 0.001);
  hpFill.renderOrder = 31;
  hpGroup.add(hpBg, hpFill);
  group.add(hpGroup);

  // Solid armour parts cast real shadows on the high tier; glows and health bars stay out of the shadow pass.
  group.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial) o.castShadow = true;
  });

  return { group, legL, legR, armL, armR, torso, head, hpGroup, hpFill, hpMat, visorMat, coreMat: coreMatB, muzzle, charge, chargeMat };
}
