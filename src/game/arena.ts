import * as THREE from 'three';
import type { QualityLevel } from './types';
import {
  makeBlobShadowTexture,
  makeCrateTexture,
  makeFloorNormalTexture,
  makeFloorRoughnessTexture,
  makeFloorTexture,
  makeGlareTexture,
  makeScreenTexture,
  makeShaftTexture,
} from './textures';

export const ARENA = {
  halfWidth: 25,
  backZ: -46,
  frontZ: 13,
  height: 14.5,
  floorY: 0,
};

/** Ceiling fixture layout shared by the arena meshes, the glare sprites and the camera lens flare. */
export const LIGHT_ROWS = 7;
export const LIGHT_COLS = [-10.5, 0, 10.5];
export const LIGHT_PANEL_Y = ARENA.height - 0.78;
export const lightPanelZ = (i: number) => -42 + i * 8.5;
/** Centre of the large rear screen (main light source for the lens flare). */
export const LIGHT_SCREEN = { x: 0, y: 6.6, z: ARENA.backZ + 0.7 };

export interface ArenaHandle {
  group: THREE.Group;
  update(dt: number, time: number): void;
  /** Toggle the real-time sun shadow map (high tier only). */
  setShadows(on: boolean): void;
  /** Scale light glare sprites to the current graphics tier (low keeps the centre row only). */
  setGlare(tier: QualityLevel): void;
}

function box(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  return m;
}

export function buildArena(scene: THREE.Scene): ArenaHandle {
  const group = new THREE.Group();
  group.name = 'arena';

  const floorMat = new THREE.MeshStandardMaterial({
    map: makeFloorTexture(),
    roughnessMap: makeFloorRoughnessTexture(),
    roughness: 1.0,
    metalness: 0.42,
    color: 0xe8efff,
    envMapIntensity: 0.95,
  });
  floorMat.map!.repeat.set(6.6, 7.6);
  floorMat.roughnessMap!.repeat.set(6.6, 7.6);
  floorMat.map!.anisotropy = 8;
  floorMat.roughnessMap!.anisotropy = 8;
  // Height-based normal map: seams, rivets and grain catch the arena lights so the floor reads as real plates.
  const floorNormal = makeFloorNormalTexture();
  floorNormal.repeat.set(6.6, 7.6);
  floorMat.normalMap = floorNormal;
  floorMat.normalScale.set(0.55, 0.55);
  floorMat.envMapIntensity = 1.08;

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x223048, roughness: 0.86, metalness: 0.14 });
  const wallPanelA = new THREE.MeshStandardMaterial({ color: 0x2b3c56, roughness: 0.68, metalness: 0.28 });
  const wallPanelB = new THREE.MeshStandardMaterial({ color: 0x1e2a3c, roughness: 0.76, metalness: 0.22 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x3a4b66, roughness: 0.52, metalness: 0.45 });
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x202b3d, roughness: 0.78, metalness: 0.26 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x52678a, roughness: 0.38, metalness: 0.6 });

  const activeStrips: { mat: THREE.MeshBasicMaterial; base: number; phase: number; speed: number }[] = [];
  const strip = (color: number, opacity: number, speed = 0.8, phase = 0) => {
    // boost every light strip so the facility reads clearly
    const o = Math.min(1, opacity * 1.4);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, toneMapped: false, depthWrite: false });
    activeStrips.push({ mat, base: o, phase, speed });
    return mat;
  };

  // ---------------- Floor ----------------
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(68, 78), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -12);
  floor.receiveShadow = true;
  group.add(floor);

  // Floor accent lines
  const lineBlue = new THREE.MeshBasicMaterial({ color: 0x5aabff, transparent: true, opacity: 0.9, toneMapped: false, depthWrite: false });
  const lineBlueSoft = new THREE.MeshBasicMaterial({ color: 0x5aabff, transparent: true, opacity: 0.42, toneMapped: false, depthWrite: false });
  const lineWarm = new THREE.MeshBasicMaterial({ color: 0xff9a52, transparent: true, opacity: 0.85, toneMapped: false, depthWrite: false });

  // firing line
  group.add(box(28, 0.015, 0.075, lineBlue, 0, 0.012, -6.5));
  // target zone outline
  group.add(box(0.055, 0.012, 27.5, lineBlueSoft, -13.5, 0.011, -20.25));
  group.add(box(0.055, 0.012, 27.5, lineBlueSoft, 13.5, 0.011, -20.25));
  group.add(box(27.05, 0.012, 0.055, lineBlueSoft, 0, 0.011, -34));
  // corner ticks on the firing line
  for (const x of [-13.5, -6.75, 0, 6.75, 13.5]) {
    group.add(box(0.3, 0.02, 0.3, lineBlue, x, 0.014, -6.5));
  }
  group.add(box(1.1, 0.016, 1.1, lineWarm, 0, 0.013, -6.5));

  // hazard stripe blocks on both ends of the firing line
  const hazardA = new THREE.MeshStandardMaterial({ color: 0xd99a3a, roughness: 0.62, metalness: 0.25 });
  const hazardB = new THREE.MeshStandardMaterial({ color: 0x141a24, roughness: 0.7, metalness: 0.3 });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const mat = i % 2 === 0 ? hazardA : hazardB;
      group.add(box(0.62, 0.012, 0.34, mat, side * (7.8 + i * 0.62), 0.011, -6.5));
      group.add(box(0.62, 0.012, 0.34, mat, side * (7.8 + i * 0.62), 0.011, -5.86));
    }
  }

  // ---------------- Range crates (depth cues beside the firing line) ----------------
  const crateMat = new THREE.MeshStandardMaterial({ map: makeCrateTexture(), roughness: 0.58, metalness: 0.42, envMapIntensity: 0.8 });
  const crateDefs: [number, number, number, number, number][] = [
    [-20.6, 6.4, 0.1, 1.45, 1.3],
    [-20.2, 4.9, 0.05, 1.25, 1.0],
    [20.6, 7.0, -0.12, 1.5, 1.45],
    [20.5, 5.45, 0.08, 1.2, 1.0],
    [-21.0, -1.6, 0.25, 1.4, 1.15],
    [21.0, -2.2, -0.18, 1.45, 1.3],
  ];
  for (const [x, z, ry, size, topSize] of crateDefs) {
    const yaw = ry + Math.PI / 2;
    const base = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), crateMat);
    base.position.set(x, size / 2, z);
    base.rotation.y = yaw;
    group.add(base);
    const top = new THREE.Mesh(new THREE.BoxGeometry(topSize * 0.82, topSize * 0.72, topSize * 0.82), crateMat);
    top.position.set(x + Math.cos(yaw) * 0.12, size + topSize * 0.36, z - Math.sin(yaw) * 0.12);
    top.rotation.y = yaw + 0.22;
    group.add(top);
  }

  // ---------------- Volumetric light shafts under the ceiling panels ----------------
  {
    const shaftTex = makeShaftTexture();
    const cols = [-10.5, 0, 10.5];
    const topY = ARENA.height - 0.82;
    const botY = 0.25;
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    const quad = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number, dx: number, dz: number) => {
      const base = pos.length / 3;
      // top two corners first, then bottom two
      pos.push(ax, topY, az, bx, topY, bz, cx, botY, cz, dx, botY, dz);
      uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    for (let i = 0; i < 7; i++) {
      const z = -42 + i * 8.5;
      for (const x of cols) {
        // plane across X (faces the player) and plane across Z
        quad(x - 3.0, z, x + 3.0, z, x + 5.2, z, x - 5.2, z);
        quad(x, z - 0.85, x, z + 0.85, x, z + 3.1, x, z - 3.1);
      }
    }
    const shaftGeo = new THREE.BufferGeometry();
    shaftGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    shaftGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    shaftGeo.setIndex(idx);
    const shaftMat = new THREE.MeshBasicMaterial({
      map: shaftTex,
      color: 0x9ec4ff,
      transparent: true,
      opacity: 0.065,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const shafts = new THREE.Mesh(shaftGeo, shaftMat);
    shafts.renderOrder = 3;
    shafts.frustumCulled = false;
    activeStrips.push({ mat: shaftMat, base: 0.065, phase: 1.2, speed: 0.25 });
    group.add(shafts);
  }

  // player spawn ring
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x5aabff, transparent: true, opacity: 0.8, toneMapped: false, depthWrite: false, side: THREE.DoubleSide });
  const ring1 = new THREE.Mesh(new THREE.RingGeometry(2.55, 2.62, 72), ringMat);
  ring1.rotation.x = -Math.PI / 2;
  ring1.position.set(0, 0.012, 8.2);
  group.add(ring1);
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(3.15, 3.18, 72), lineBlueSoft);
  ring2.rotation.x = -Math.PI / 2;
  ring2.position.set(0, 0.011, 8.2);
  group.add(ring2);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const tick = box(0.62, 0.014, 0.07, lineBlue, Math.cos(a) * 2.85, 0.013, 8.2 + Math.sin(a) * 2.85);
    tick.rotation.y = -a;
    group.add(tick);
  }

  // ---------------- Shell ----------------
  const W = ARENA.halfWidth;
  group.add(box(1, 17, 80, wallMat, -W - 0.5, 8, -12));
  group.add(box(1, 17, 80, wallMat, W + 0.5, 8, -12));
  group.add(box(52, 17, 1, wallMat, 0, 8, ARENA.backZ - 0.5));
  group.add(box(52, 17, 1, wallMat, 0, 8, ARENA.frontZ + 0.5));
  group.add(box(52, 1, 80, beamMat, 0, ARENA.height + 0.5, -12));
  // dark outer skirt so nothing shows past the edges
  group.add(box(80, 30, 0.5, new THREE.MeshBasicMaterial({ color: 0x05070a }), 0, 8, ARENA.backZ - 1.4));

  // ---------------- Side walls detail ----------------
  const sideStrips: THREE.MeshBasicMaterial[] = [];
  for (let side = -1; side <= 1; side += 2) {
    const x = side * (W - 0.06);
    for (let i = 0; i < 9; i++) {
      const z = -42 + i * 6.4;
      const mat = i % 2 === 0 ? wallPanelA : wallPanelB;
      group.add(box(0.28, 7.2, 5.5, mat, side * (W - 0.14), 6.6, z));
      // vertical light strip between panels
      if (i < 8) {
        const sm = strip(0x3f8cff, 0.62, 0.7 + (i % 3) * 0.13, i * 0.8 + (side > 0 ? 1.3 : 0));
        sideStrips.push(sm);
        group.add(box(0.09, 5.6, 0.11, sm, side * (W - 0.3), 6.4, z + 3.2));
      }
    }
    // horizontal lower strip
    group.add(box(0.08, 0.1, 68, strip(0x3f8cff, 0.34, 0.5, side > 0 ? 2 : 0), side * (W - 0.28), 1.35, -12));
    // upper cove light
    group.add(box(0.5, 0.16, 70, strip(0xbcd6ff, 0.5, 0.4, side > 0 ? 3 : 1), side * (W - 0.45), ARENA.height - 1.15, -12));
    // raised side ledge
    group.add(box(1.5, 0.95, 70, pillarMat, side * (W - 0.78), 0.475, -12));
    group.add(box(0.06, 0.035, 70, strip(0x3f8cff, 0.72, 1.1, side > 0 ? 0.6 : 0.2), side * (W - 1.52), 0.965, -12));
    // ledge panel seams
    for (let i = 0; i < 9; i++) {
      group.add(box(1.52, 0.97, 0.08, wallPanelB, side * (W - 0.78), 0.48, -42 + i * 7.5));
    }
  }

  // ---------------- Pillars ----------------
  const pillarZ = [-40, -29, -18, -7, 4];
  pillarZ.forEach((z, idx) => {
    for (let side = -1; side <= 1; side += 2) {
      const px = side * 22.7;
      group.add(box(1.5, ARENA.height, 1.5, pillarMat, px, ARENA.height / 2, z));
      group.add(box(1.9, 0.55, 1.9, trimMat, px, 0.275, z));
      group.add(box(1.85, 0.4, 1.85, trimMat, px, ARENA.height - 0.5, z));
      // glowing inner face strip
      const sm = strip(0x4d98ff, 0.75, 0.9, idx * 0.9 + (side > 0 ? 0.7 : 0));
      group.add(box(0.07, 9.2, 0.16, sm, px - side * 0.79, 6.2, z));
      group.add(box(0.07, 0.9, 1.0, strip(0xff8a3d, 0.7, 0.6, idx), px - side * 0.78, 1.05, z));
      // side ribs for geometry
      group.add(box(0.24, ARENA.height - 2, 1.62, trimMat, px, ARENA.height / 2, z));
    }
  });

  // ---------------- Back wall feature ----------------
  const screenMat = new THREE.MeshBasicMaterial({ map: makeScreenTexture(), toneMapped: false });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(22, 8.25), screenMat);
  screen.position.set(0, 6.6, ARENA.backZ + 0.06);
  group.add(screen);

  // pillars flanking the screen
  for (let side = -1; side <= 1; side += 2) {
    group.add(box(2.0, ARENA.height, 1.2, pillarMat, side * 13.2, ARENA.height / 2, ARENA.backZ + 0.65));
    group.add(box(0.1, 11, 0.2, strip(0x4d98ff, 0.78, 0.85, side > 0 ? 1 : 0), side * 12.2, 7, ARENA.backZ + 0.92));
    // sloped buttress
    group.add(box(0.5, 9, 3.2, wallPanelA, side * 17.5, 4.5, ARENA.backZ + 2.0, 0.22 * side, 0, 0));
  }
  // screen frame accents
  group.add(box(22.6, 0.1, 0.12, strip(0x6fb2ff, 0.85, 0.55, 0), 0, 10.9, ARENA.backZ + 0.12));
  group.add(box(22.6, 0.1, 0.12, strip(0x6fb2ff, 0.5, 0.55, 1), 0, 2.35, ARENA.backZ + 0.12));
  group.add(box(5.5, 0.08, 0.1, lineWarm, 0, 1.9, ARENA.backZ + 0.14));

  // upper back wall greebles
  for (let i = -2; i <= 2; i++) {
    group.add(box(1.6, 1.4, 0.35, wallPanelA, i * 4.2, 12.6, ARENA.backZ + 0.2));
    if (Math.abs(i) < 2) group.add(box(0.9, 0.08, 0.12, strip(0xff8a3d, 0.6, 0.7, i), i * 4.2, 12.6, ARENA.backZ + 0.4));
  }

  // ---------------- Front wall detail (behind player) ----------------
  group.add(box(50, 8.6, 0.25, wallPanelB, 0, 6.5, ARENA.frontZ - 0.1));
  for (let i = -3; i <= 3; i++) {
    group.add(box(0.08, 6.4, 0.1, strip(0x3f8cff, 0.4, 0.5, i), i * 6.4, 6.6, ARENA.frontZ - 0.25));
  }
  // player-side console pads
  for (const x of [-9, 9]) {
    group.add(box(3.2, 0.8, 1.6, pillarMat, x, 0.4, ARENA.frontZ - 1.6));
    group.add(box(2.6, 0.04, 0.9, strip(0x4d98ff, 0.5, 0.6, x), x, 0.82, ARENA.frontZ - 1.6));
  }

  // ---------------- Grounding shadows ----------------
  // Soft contact shadows under pillars, crates and consoles sit on every tier and make objects feel planted.
  // One InstancedMesh keeps all of them at a single draw call on every tier, phones included.
  const aoSpots: [number, number, number, number][] = [];
  for (const z of pillarZ) {
    for (const side of [-1, 1]) aoSpots.push([side * 22.7 + side * 0.2, z, 2.9, 2.9]);
  }
  for (const [x, z, , size] of crateDefs) aoSpots.push([x, z, size * 1.9, size * 1.9]);
  for (const x of [-9, 9]) aoSpots.push([x, ARENA.frontZ - 1.6, 4.4, 2.7]);
  const aoMat = new THREE.MeshBasicMaterial({ map: makeBlobShadowTexture(), transparent: true, opacity: 0.42, color: 0x000000, depthWrite: false, toneMapped: false });
  const aoMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), aoMat, aoSpots.length);
  aoMesh.renderOrder = 1;
  aoMesh.frustumCulled = false;
  const aoDummy = new THREE.Object3D();
  aoSpots.forEach(([x, z, sx, sz], i) => {
    aoDummy.position.set(x, 0.004, z);
    aoDummy.rotation.set(-Math.PI / 2, 0, 0);
    aoDummy.scale.set(sx, sz, 1);
    aoDummy.updateMatrix();
    aoMesh.setMatrixAt(i, aoDummy.matrix);
  });
  aoMesh.instanceMatrix.needsUpdate = true;
  group.add(aoMesh);

  // ---------------- Ceiling structure ----------------
  for (let i = 0; i < 8; i++) {
    const z = -43 + i * 8;
    group.add(box(52, 0.5, 0.85, beamMat, 0, ARENA.height - 0.25, z));
    group.add(box(52, 0.14, 0.16, trimMat, 0, ARENA.height - 0.55, z + 0.5));
  }
  // truss braces
  for (let i = 0; i < 8; i++) {
    const z = -39 + i * 8;
    for (let side = -1; side <= 1; side += 2) {
      group.add(box(6.2, 0.24, 0.5, beamMat, side * 17.2, ARENA.height - 1.55, z, 0, 0, side * 0.42));
      group.add(box(0.1, 0.1, 6.5, strip(0x8fbaff, 0.35, 0.4, i), side * 14.6, ARENA.height - 0.7, z));
    }
  }
  // ---------------- Ceiling light panels + glare ----------------
  // HDR colour: above 1.0 so the bloom pass on High really blooms the fixtures. Without bloom it clips to white.
  const lightPanelMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.28, 1.5, 1.86), transparent: true, opacity: 0.92, toneMapped: false, depthWrite: false });
  activeStrips.push({ mat: lightPanelMat, base: 0.92, phase: 0.5, speed: 0.3 });

  // Additive glare sprites (halos, anamorphic streaks, screen glow) fake camera glare on every tier and feed the bloom pass on High.
  const glareTex = makeGlareTexture();
  const makeGlareMat = (color: number, opacity: number) =>
    new THREE.SpriteMaterial({ map: glareTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const glareBase = { halo: 0.34, streak: 0.24, screen: 0.2, warm: 0.15 };
  const haloMat = makeGlareMat(0xd6e6ff, glareBase.halo);
  const streakMat = makeGlareMat(0x9cc4ff, glareBase.streak);
  const screenGlareMat = makeGlareMat(0x7fb2ff, glareBase.screen);
  const warmGlareMat = makeGlareMat(0xffab6a, glareBase.warm);
  const glares: { sprite: THREE.Sprite; minTier: number }[] = [];
  const addGlare = (mat: THREE.SpriteMaterial, minTier: number, x: number, y: number, z: number, sx: number, sy: number) => {
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.set(sx, sy, 1);
    sprite.renderOrder = 5;
    group.add(sprite);
    glares.push({ sprite, minTier });
  };
  let glareMul = 1;
  for (let i = 0; i < LIGHT_ROWS; i++) {
    const z = lightPanelZ(i);
    for (const x of LIGHT_COLS) {
      group.add(box(6.2, 0.07, 1.3, lightPanelMat, x, LIGHT_PANEL_Y, z));
      // The centre row is always on; the side columns and streaks arrive from Medium up.
      const center = x === 0;
      addGlare(haloMat, center ? 0 : 1, x, LIGHT_PANEL_Y - 0.14, z, center ? 7.6 : 6.2, center ? 4.8 : 4.0);
    }
    if (i === 1 || i === 3 || i === 5) addGlare(streakMat, 1, 0, LIGHT_PANEL_Y - 0.24, z, 18, 1.1);
  }
  // Glare from the big rear screen and its warm centre accent.
  addGlare(screenGlareMat, 0, LIGHT_SCREEN.x, LIGHT_SCREEN.y, LIGHT_SCREEN.z, 27, 11);
  addGlare(warmGlareMat, 1, 0, 6.2, ARENA.backZ + 0.6, 9.5, 5.5);

  // ---------------- Lights ----------------
  const hemi = new THREE.HemisphereLight(0xa9c6f2, 0x1a2230, 1.2);
  group.add(hemi);

  const sun = new THREE.DirectionalLight(0xe2edff, 2.1);
  sun.position.set(9, 24, 16);
  sun.target.position.set(0, 0, -16);
  sun.castShadow = false;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -38;
  sun.shadow.camera.right = 38;
  sun.shadow.camera.top = 42;
  sun.shadow.camera.bottom = -42;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 95;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.05;
  group.add(sun);
  group.add(sun.target);

  const key = new THREE.DirectionalLight(0x86b6ff, 0.9);
  key.position.set(-12, 10, -30);
  key.target.position.set(0, 2, -6);
  group.add(key);
  group.add(key.target);

  // front fill from behind the player so the firing line, bots and floor stay visible
  const fill = new THREE.DirectionalLight(0xbfd8ff, 0.7);
  fill.position.set(0, 12, 20);
  fill.target.position.set(0, 1.5, -16);
  group.add(fill);
  group.add(fill.target);

  const pBlueL = new THREE.PointLight(0x4d98ff, 420, 62, 2);
  pBlueL.position.set(-17, 9, -22);
  group.add(pBlueL);
  const pBlueR = new THREE.PointLight(0x4d98ff, 360, 62, 2);
  pBlueR.position.set(17, 9, -34);
  group.add(pBlueR);
  const pWarm = new THREE.PointLight(0xff9a52, 220, 44, 2);
  pWarm.position.set(0, 6.5, -41);
  group.add(pWarm);
  const pTop = new THREE.PointLight(0xdbe9ff, 280, 52, 2);
  pTop.position.set(0, 11.5, 0);
  group.add(pTop);

  // ---------------- Dust motes ----------------
  const dustCount = 140;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeed = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 44;
    dustPos[i * 3 + 1] = 0.8 + Math.random() * 11;
    dustPos[i * 3 + 2] = ARENA.frontZ - 3 - Math.random() * 54;
    dustSeed[i] = Math.random() * Math.PI * 2;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0x9fc4ff,
    size: 0.06,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
    toneMapped: false,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  group.add(dust);

  // Shadow flags: the floor and solid structure receive, pillars, trims, crates and ledges cast.
  const castMats = new Set<THREE.Material>([pillarMat, trimMat, crateMat]);
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.every((m) => m instanceof THREE.MeshStandardMaterial)) {
      o.receiveShadow = true;
      if (mats.some((m) => castMats.has(m))) o.castShadow = true;
    }
  });

  scene.add(group);

  const update = (dt: number, time: number) => {
    for (const s of activeStrips) {
      s.mat.opacity = s.base + Math.sin(time * s.speed + s.phase) * s.base * 0.18;
    }
    // Glare breathes gently like practical lamps; the multipliers come from setGlare().
    haloMat.opacity = glareBase.halo * glareMul * (0.9 + 0.1 * Math.sin(time * 0.85));
    streakMat.opacity = glareBase.streak * glareMul * (0.85 + 0.15 * Math.sin(time * 0.6 + 1.4));
    screenGlareMat.opacity = glareBase.screen * glareMul * (0.86 + 0.14 * Math.sin(time * 0.5 + 0.6));
    warmGlareMat.opacity = glareBase.warm * glareMul * (0.8 + 0.2 * Math.sin(time * 1.1));
    ringMat.opacity = 0.72 + Math.sin(time * 1.4) * 0.14;
    const arr = dustGeo.attributes.position.array as Float32Array;
    for (let i = 0; i < dustCount; i++) {
      arr[i * 3] += Math.sin(time * 0.22 + dustSeed[i]) * dt * 0.16;
      arr[i * 3 + 1] += Math.cos(time * 0.17 + dustSeed[i] * 1.7) * dt * 0.09;
    }
    dustGeo.attributes.position.needsUpdate = true;
  };

  return {
    group,
    update,
    setShadows(on: boolean) {
      if (sun.castShadow !== on) sun.castShadow = on;
    },
    setGlare(tier: QualityLevel) {
      const idx = tier === 'low' ? 0 : tier === 'medium' ? 1 : 2;
      for (const g of glares) g.sprite.visible = idx >= g.minTier;
      glareMul = idx === 0 ? 0.78 : 1;
    },
  };
}
