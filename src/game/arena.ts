import * as THREE from 'three';
import { makeFloorTexture, makeScreenTexture } from './textures';

export const ARENA = {
  halfWidth: 25,
  backZ: -46,
  frontZ: 13,
  height: 14.5,
  floorY: 0,
};

export interface ArenaHandle {
  group: THREE.Group;
  update(dt: number, time: number): void;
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
    roughness: 0.55,
    metalness: 0.32,
    color: 0xffffff,
  });
  floorMat.map!.repeat.set(6.6, 7.6);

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
  // ceiling light panels
  const lightPanelMat = new THREE.MeshBasicMaterial({ color: 0xbfd6ff, transparent: true, opacity: 0.85, toneMapped: false, depthWrite: false });
  activeStrips.push({ mat: lightPanelMat, base: 0.85, phase: 0.5, speed: 0.3 });
  for (let i = 0; i < 7; i++) {
    const z = -42 + i * 8.5;
    for (const x of [-10.5, 0, 10.5]) {
      group.add(box(6.2, 0.07, 1.3, lightPanelMat, x, ARENA.height - 0.78, z));
    }
  }

  // ---------------- Lights ----------------
  const hemi = new THREE.HemisphereLight(0xa9c6f2, 0x1a2230, 1.2);
  group.add(hemi);

  const sun = new THREE.DirectionalLight(0xe2edff, 2.1);
  sun.position.set(9, 24, 16);
  sun.target.position.set(0, 0, -16);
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

  scene.add(group);

  const update = (dt: number, time: number) => {
    for (const s of activeStrips) {
      s.mat.opacity = s.base + Math.sin(time * s.speed + s.phase) * s.base * 0.18;
    }
    ringMat.opacity = 0.72 + Math.sin(time * 1.4) * 0.14;
    const arr = dustGeo.attributes.position.array as Float32Array;
    for (let i = 0; i < dustCount; i++) {
      arr[i * 3] += Math.sin(time * 0.22 + dustSeed[i]) * dt * 0.16;
      arr[i * 3 + 1] += Math.cos(time * 0.17 + dustSeed[i] * 1.7) * dt * 0.09;
    }
    dustGeo.attributes.position.needsUpdate = true;
  };

  return { group, update };
}
