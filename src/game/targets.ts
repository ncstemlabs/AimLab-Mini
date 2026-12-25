import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/* Shared geometries                                                   */
/* ------------------------------------------------------------------ */

const sphereGeo = new THREE.SphereGeometry(1, 26, 18);
const wireGeo = new THREE.SphereGeometry(1, 14, 9);
const coreGeo = new THREE.SphereGeometry(1, 18, 14);
const octaGeo = new THREE.OctahedronGeometry(1, 0);
const ringGeo = new THREE.TorusGeometry(1, 0.052, 8, 48);
const thinRingGeo = new THREE.TorusGeometry(1, 0.028, 8, 52);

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
      emissiveIntensity: 0.55,
      metalness: 0.65,
      roughness: 0.24,
      flatShading: true,
    }),
  );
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
  grid: { accent: 0x4da3ff, shell: 0x2f7dff, core: 0xdcecff, ring: 0x79baff, diamond: 0x4da3ff },
  precision: { accent: 0x4da3ff, shell: 0x8fb8ef, core: 0xffffff, ring: 0x9cc6ff, diamond: 0x4da3ff },
  tracking: { accent: 0xff8a3d, shell: 0xff7a2a, core: 0xffe6cc, ring: 0xffa25e, diamond: 0xff8a3d },
  reaction: { accent: 0xff9a3d, shell: 0xff8630, core: 0xfff1de, ring: 0xffb066, diamond: 0xff9a3d },
  flick: { accent: 0x5ab4ff, shell: 0x3f97ff, core: 0xe8f4ff, ring: 0x8cc8ff, diamond: 0x5ab4ff },
};

export function createTargetVisual(kind: TargetVisualKind, coreRatio: number): TargetVisual {
  const c = TARGET_COLORS[kind];
  const group = new THREE.Group();

  const core = new THREE.Mesh(coreGeo, coreMat(c.core));
  core.scale.setScalar(coreRatio);

  if (kind === 'grid') {
    const shell = new THREE.Mesh(sphereGeo, shellMat(c.shell, 0.14));
    const wire = new THREE.Mesh(wireGeo, wireMat(c.ring, 0.22));
    const ring = new THREE.Mesh(ringGeo, ringMat(c.ring, 0.95));
    ring.scale.setScalar(1.22);
    const ring2 = new THREE.Mesh(thinRingGeo, ringMat(c.ring, 0.55));
    ring2.scale.setScalar(1.45);
    ring2.rotation.x = 1.05;
    group.add(shell, wire, ring, ring2, core);
    return { kind, group, core, ringA: ring, ringB: ring2 };
  }
  if (kind === 'precision') {
    const outer = new THREE.Mesh(octaGeo, diamondMat(0xdbe6f4, c.diamond));
    const ring = new THREE.Mesh(thinRingGeo, ringMat(c.ring, 0.7));
    ring.scale.setScalar(1.42);
    outer.rotation.z = 0.0;
    group.add(outer, ring, core);
    return { kind, group, core, ringA: ring, outer };
  }
  if (kind === 'tracking') {
    const shell = new THREE.Mesh(sphereGeo, shellMat(c.shell, 0.17));
    const ring = new THREE.Mesh(ringGeo, ringMat(c.ring, 1));
    ring.scale.setScalar(1.17);
    const ring2 = new THREE.Mesh(thinRingGeo, ringMat(c.ring, 0.75));
    ring2.scale.setScalar(1.38);
    ring2.rotation.x = 1.15;
    group.add(shell, ring, ring2, core);
    return { kind, group, core, ringA: ring, ringB: ring2 };
  }
  if (kind === 'reaction') {
    const shell = new THREE.Mesh(sphereGeo, shellMat(c.shell, 0.2));
    const ring = new THREE.Mesh(ringGeo, ringMat(c.ring, 1));
    ring.scale.setScalar(1.2);
    group.add(shell, ring, core);
    return { kind, group, core, ringA: ring };
  }
  // flick
  const shell = new THREE.Mesh(sphereGeo, shellMat(c.shell, 0.16));
  const wire = new THREE.Mesh(wireGeo, wireMat(c.ring, 0.25));
  const ring = new THREE.Mesh(ringGeo, ringMat(c.ring, 0.95));
  ring.scale.setScalar(1.2);
  const timerRing = new THREE.Mesh(thinRingGeo, ringMat(0xffffff, 0.9));
  timerRing.scale.setScalar(2.0);
  group.add(shell, wire, ring, timerRing, core);
  return { kind, group, core, ringA: ring, timerRing };
}

/* ------------------------------------------------------------------ */
/* Bot visuals                                                         */
/* ------------------------------------------------------------------ */

export type BotVariant = 'stationary' | 'strafer' | 'aggressive';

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
}

const BOT_PALETTES: Record<BotVariant, { body: number; dark: number; accent: number }> = {
  stationary: { body: 0x3a4452, dark: 0x171c24, accent: 0x4fd0e8 },
  strafer: { body: 0x434c60, dark: 0x1a1f2a, accent: 0x7db8ff },
  aggressive: { body: 0x4a3b3a, dark: 0x1d1414, accent: 0xff7a45 },
};

const botMatCache = new Map<string, THREE.MeshStandardMaterial>();
function botMat(variant: BotVariant, part: 'body' | 'dark'): THREE.MeshStandardMaterial {
  const key = `${variant}:${part}`;
  let m = botMatCache.get(key);
  if (!m) {
    const p = BOT_PALETTES[variant];
    m = new THREE.MeshStandardMaterial({
      color: part === 'body' ? p.body : p.dark,
      roughness: part === 'body' ? 0.45 : 0.62,
      metalness: part === 'body' ? 0.62 : 0.5,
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

const hpBgGeo = new THREE.PlaneGeometry(0.92, 0.105);
const hpFillGeoRaw = new THREE.PlaneGeometry(0.86, 0.06);
const hpFillGeo = hpFillGeoRaw.clone().translate(0.43, 0, 0);
const hpBgMat = new THREE.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0.78, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });

export function createBotVisual(variant: BotVariant): BotVisual {
  const body = botMat(variant, 'body');
  const dark = botMat(variant, 'dark');
  const palette = BOT_PALETTES[variant];
  const visorMat = new THREE.MeshBasicMaterial({ color: palette.accent, toneMapped: false });
  const coreMatB = new THREE.MeshBasicMaterial({ color: palette.accent, toneMapped: false });

  const group = new THREE.Group();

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
  if (variant === 'aggressive') {
    torso.add(bx(0.12, 0.1, 0.4, body, 0.43, 0.55, 0));
    torso.add(bx(0.12, 0.1, 0.4, body, -0.43, 0.55, 0));
    torso.add(bx(0.05, 0.2, 0.34, dark, 0, 0.62, 0));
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
  const visor = bx(0.3, 0.075, 0.09, visorMat, 0, 0.26, 0.155);
  head.add(visor);
  // brow plate
  head.add(bx(0.34, 0.05, 0.16, dark, 0, 0.35, 0.09));
  if (variant === 'aggressive') {
    head.add(bx(0.035, 0.16, 0.035, dark, 0.06, 0.5, -0.02, 0.1, 0, -0.2));
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), coreMatB);
    tip.position.set(0.08, 0.58, -0.03);
    head.add(tip);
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
  // small training blaster in the right hand for aggressive bots
  if (variant === 'aggressive') {
    armR.add(bx(0.1, 0.14, 0.34, dark, 0, -0.74, 0.2));
    armR.add(bx(0.06, 0.06, 0.16, body, 0, -0.72, 0.38));
  }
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
  hpGroup.position.set(0, 2.32, 0);
  const hpBg = new THREE.Mesh(hpBgGeo, hpBgMat);
  hpBg.renderOrder = 30;
  const hpMat = new THREE.MeshBasicMaterial({ color: palette.accent, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const hpFill = new THREE.Mesh(hpFillGeo, hpMat);
  hpFill.position.set(-0.43, 0, 0.001);
  hpFill.renderOrder = 31;
  hpGroup.add(hpBg, hpFill);
  group.add(hpGroup);

  return { group, legL, legR, armL, armR, torso, head, hpGroup, hpFill, hpMat, visorMat, coreMat: coreMatB };
}
