import * as THREE from 'three';
import { makeGlowTexture, makeRingTexture, makeScorchTexture } from './textures';

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  grav: number;
  drag: number;
}

interface RingFx {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  from: number;
  to: number;
  active: boolean;
}

interface TracerFx {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  active: boolean;
}

interface CasingFx {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  spin: THREE.Vector3;
  life: number;
  floorHits: number;
}

interface SmokeFx {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  grow: number;
  baseOpacity: number;
  active: boolean;
}

interface DecalFx {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  active: boolean;
}

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);

/** Pooled, allocation-free world effects: particles, shockwave rings, tracers, casings, smoke, decals, muzzle light. */
export class WorldFX {
  private scene: THREE.Scene;
  private particleMesh: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private pCursor = 0;
  private readonly P_COUNT = 420;

  private rings: RingFx[] = [];
  private tracers: TracerFx[] = [];

  // Spent brass casings: small physical cylinders that eject, bounce on the floor and fade.
  private casingMesh: THREE.InstancedMesh;
  private casings: CasingFx[] = [];
  private cCursor = 0;
  private readonly C_COUNT = 40;

  // Soft smoke puffs after shots.
  private smokes: SmokeFx[] = [];
  private sCursor = 0;
  private readonly S_COUNT = 14;

  // Scorch decals on walls and floor from missed shots.
  private decals: DecalFx[] = [];
  private dCursor = 0;
  private readonly D_COUNT = 22;

  private light: THREE.PointLight;
  private lightLife = 0;
  private lightMax = 0;
  private lightBase = 0;

  private fxBudget = 1;
  private lightEnabled = true;

  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();
  private tmpDir = new THREE.Vector3();
  private tmpMid = new THREE.Vector3();
  private ringTex: THREE.Texture;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    const geo = new THREE.IcosahedronGeometry(1, 0);
    const mat = new THREE.MeshBasicMaterial({
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    this.particleMesh = new THREE.InstancedMesh(geo, mat, this.P_COUNT);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.renderOrder = 20;
    this.scene.add(this.particleMesh);

    for (let i = 0; i < this.P_COUNT; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        size: 0.05,
        grav: 4,
        drag: 1.5,
      });
      this.dummy.position.set(0, -999, 0);
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      this.particleMesh.setColorAt(i, this.tmpColor.setRGB(1, 1, 1));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;

    // ---- brass casings ----
    const casingGeo = new THREE.CylinderGeometry(0.0072, 0.0078, 0.03, 7);
    const casingMat = new THREE.MeshStandardMaterial({
      color: 0xdaa64d,
      metalness: 0.92,
      roughness: 0.3,
      emissive: 0x3a2608,
      emissiveIntensity: 0.35,
      envMapIntensity: 1.3,
    });
    this.casingMesh = new THREE.InstancedMesh(casingGeo, casingMat, this.C_COUNT);
    this.casingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.casingMesh.frustumCulled = false;
    this.casingMesh.renderOrder = 12;
    for (let i = 0; i < this.C_COUNT; i++) {
      this.casings.push({ active: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: new THREE.Euler(), spin: new THREE.Vector3(), life: 0, floorHits: 0 });
      this.dummy.position.set(0, -999, 0);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.casingMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.casingMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.casingMesh);

    // ---- smoke puffs ----
    const smokeTex = makeGlowTexture();
    for (let i = 0; i < this.S_COUNT; i++) {
      const sm = new THREE.SpriteMaterial({
        map: smokeTex,
        color: 0xa9b6c9,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(sm);
      sprite.visible = false;
      sprite.renderOrder = 13;
      this.scene.add(sprite);
      this.smokes.push({ sprite, mat: sm, vel: new THREE.Vector3(), life: 0, maxLife: 0.6, startScale: 0.06, grow: 0.32, baseOpacity: 0.2, active: false });
    }

    // ---- impact decals ----
    const scorchTex = makeScorchTexture();
    const decalGeo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < this.D_COUNT; i++) {
      const dm = new THREE.MeshBasicMaterial({
        map: scorchTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      });
      const mesh = new THREE.Mesh(decalGeo, dm);
      mesh.visible = false;
      mesh.renderOrder = 2;
      this.scene.add(mesh);
      this.decals.push({ mesh, mat: dm, life: 0, maxLife: 14, active: false });
    }

    this.ringTex = makeRingTexture();
    const ringGeo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.ringTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        toneMapped: false,
        side: THREE.DoubleSide,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 15;
      this.scene.add(mesh);
      this.rings.push({ mesh, mat, life: 0, maxLife: 1, from: 1, to: 2, active: false });
    }

    const tracerGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshBasicMaterial({
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(tracerGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 14;
      this.scene.add(mesh);
      this.tracers.push({ mesh, mat, life: 0, maxLife: 0.07, active: false });
    }

    this.light = new THREE.PointLight(0xbfe0ff, 0, 14, 2);
    this.scene.add(this.light);
  }

  /** Graphics quality: scales particle counts and drops the muzzle point light and smoke on low. */
  setQuality(q: 'low' | 'medium' | 'high'): void {
    this.fxBudget = q === 'low' ? 0.4 : q === 'medium' ? 0.72 : 1;
    this.lightEnabled = q !== 'low';
    if (!this.lightEnabled) {
      this.lightLife = 0;
      this.light.intensity = 0;
    }
  }

  spawnBurst(pos: THREE.Vector3, color: number, count: number, speed: number, size: number, life: number, opts?: { up?: number; grav?: number; jitter?: number }): void {
    const c = this.tmpColor.setHex(color);
    const up = opts?.up ?? 0.6;
    const grav = opts?.grav ?? 5;
    const jitter = opts?.jitter ?? 0.06;
    const budgeted = Math.max(1, Math.round(count * this.fxBudget));
    for (let n = 0; n < budgeted; n++) {
      const idx = this.pCursor;
      this.pCursor = (this.pCursor + 1) % this.P_COUNT;
      const p = this.particles[idx];
      p.active = true;
      p.pos.set(pos.x + (Math.random() - 0.5) * jitter, pos.y + (Math.random() - 0.5) * jitter, pos.z + (Math.random() - 0.5) * jitter);
      const theta = Math.random() * Math.PI * 2;
      const cosPhi = Math.random() * 2 - 1;
      const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
      const sp = speed * (0.35 + Math.random() * 0.85);
      p.vel.set(Math.cos(theta) * sinPhi * sp, cosPhi * sp * 0.7 + up * speed * 0.5, Math.sin(theta) * sinPhi * sp);
      p.life = life * (0.6 + Math.random() * 0.6);
      p.maxLife = p.life;
      p.size = size * (0.6 + Math.random() * 0.9);
      p.grav = grav;
      p.drag = 1.8;
      this.particleMesh.setColorAt(idx, c);
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  spawnRing(pos: THREE.Vector3, color: number, from: number, to: number, life: number): void {
    let slot = this.rings.find((r) => !r.active);
    if (!slot) slot = this.rings[0];
    slot.active = true;
    slot.life = life;
    slot.maxLife = life;
    slot.from = from;
    slot.to = to;
    slot.mesh.position.copy(pos);
    slot.mat.color.setHex(color);
    slot.mat.opacity = 1;
    slot.mesh.scale.setScalar(from);
    slot.mesh.visible = true;
  }

  spawnTracer(from: THREE.Vector3, to: THREE.Vector3, color: number, radius: number, life = 0.07, opacity = 0.85): void {
    let slot = this.tracers.find((t) => !t.active);
    if (!slot) slot = this.tracers[0];
    const dir = this.tmpDir.subVectors(to, from);
    const len = dir.length();
    if (len < 0.01) return;
    dir.multiplyScalar(1 / len);
    slot.active = true;
    slot.life = life;
    slot.maxLife = life;
    slot.mat.color.setHex(color);
    slot.mat.opacity = opacity;
    this.tmpMid.addVectors(from, to).multiplyScalar(0.5);
    slot.mesh.position.copy(this.tmpMid);
    slot.mesh.quaternion.setFromUnitVectors(Y_AXIS, dir);
    slot.mesh.scale.set(radius, len, radius);
    slot.mesh.visible = true;
  }

  spawnTracerDir(from: THREE.Vector3, dir: THREE.Vector3, len: number, color: number, radius: number, life = 0.07, opacity = 0.85): void {
    let slot = this.tracers.find((t) => !t.active);
    if (!slot) slot = this.tracers[0];
    slot.active = true;
    slot.life = life;
    slot.maxLife = life;
    slot.mat.color.setHex(color);
    slot.mat.opacity = opacity;
    this.tmpMid.copy(from).addScaledVector(dir, len * 0.5);
    slot.mesh.position.copy(this.tmpMid);
    slot.mesh.quaternion.setFromUnitVectors(Y_AXIS, dir);
    slot.mesh.scale.set(radius, len, radius);
    slot.mesh.visible = true;
  }

  /** Ejected brass casing with simple gravity, tumble and floor bounces. */
  spawnCasing(pos: THREE.Vector3, vel: THREE.Vector3): void {
    const idx = this.cCursor;
    this.cCursor = (this.cCursor + 1) % this.C_COUNT;
    const c = this.casings[idx];
    c.active = true;
    c.pos.copy(pos);
    c.vel.copy(vel);
    c.rot.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    c.spin.set((Math.random() - 0.5) * 26, (Math.random() - 0.5) * 22, (Math.random() - 0.5) * 26);
    c.life = 2.2 + Math.random() * 0.5;
    c.floorHits = 0;
  }

  /** Soft powder smoke puff that expands and rises. */
  spawnSmoke(pos: THREE.Vector3, dir: THREE.Vector3, strength = 1): void {
    if (this.fxBudget < 0.5) return;
    const s = this.smokes[this.sCursor];
    this.sCursor = (this.sCursor + 1) % this.S_COUNT;
    s.active = true;
    s.life = 0.5 + Math.random() * 0.28;
    s.maxLife = s.life;
    s.startScale = 0.07 * strength;
    s.grow = (0.34 + Math.random() * 0.14) * strength;
    s.baseOpacity = 0.2 * strength;
    s.sprite.visible = true;
    s.sprite.position.copy(pos).addScaledVector(dir, 0.08);
    s.vel.set(dir.x * 0.5 + (Math.random() - 0.5) * 0.25, 0.28 + Math.random() * 0.25, dir.z * 0.5 + (Math.random() - 0.5) * 0.25);
    s.sprite.scale.setScalar(s.startScale);
    s.mat.opacity = 0;
  }

  /** Dark scorch mark left where a shot lands on a wall or the floor. */
  spawnDecal(pos: THREE.Vector3, normal: THREE.Vector3, size: number): void {
    const d = this.decals[this.dCursor];
    this.dCursor = (this.dCursor + 1) % this.D_COUNT;
    d.active = true;
    d.life = d.maxLife;
    d.mesh.visible = true;
    d.mesh.position.copy(pos).addScaledVector(normal, 0.02);
    d.mesh.quaternion.setFromUnitVectors(Z_AXIS, normal);
    d.mesh.rotateZ(Math.random() * Math.PI * 2);
    d.mesh.scale.setScalar(size * (0.85 + Math.random() * 0.3));
    d.mat.opacity = 0.92;
  }

  flashLight(pos: THREE.Vector3, color: number, intensity: number, life: number): void {
    if (!this.lightEnabled) return;
    this.light.position.copy(pos);
    this.light.color.setHex(color);
    this.light.intensity = intensity;
    this.lightBase = intensity;
    this.lightLife = life;
    this.lightMax = life;
  }

  update(dt: number, camera: THREE.Camera): void {
    let anyChanged = false;
    for (let i = 0; i < this.P_COUNT; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.dummy.position.set(0, -999, 0);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.vel.y -= p.grav * dt;
      const damp = Math.exp(-p.drag * dt);
      p.vel.x *= damp;
      p.vel.z *= damp;
      p.pos.addScaledVector(p.vel, dt);
      const k = p.life / p.maxLife;
      const sc = p.size * Math.pow(k, 0.55);
      this.dummy.position.copy(p.pos);
      this.dummy.rotation.set(p.life * 5 + i, p.life * 3, 0);
      this.dummy.scale.setScalar(sc);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (anyChanged) this.particleMesh.instanceMatrix.needsUpdate = true;

    // brass casings
    let casChanged = false;
    for (let i = 0; i < this.C_COUNT; i++) {
      const c = this.casings[i];
      if (!c.active) continue;
      casChanged = true;
      c.life -= dt;
      if (c.life <= 0) {
        c.active = false;
        this.dummy.position.set(0, -999, 0);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.casingMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      c.vel.y -= 13 * dt;
      c.pos.addScaledVector(c.vel, dt);
      if (c.pos.y < 0.022) {
        c.pos.y = 0.022;
        if (c.vel.y < -0.4 && c.floorHits < 2) {
          c.vel.y *= -0.36;
          c.vel.x *= 0.55;
          c.vel.z *= 0.55;
          c.spin.multiplyScalar(0.5);
          c.floorHits += 1;
        } else {
          c.vel.set(0, 0, 0);
          c.spin.set(0, 0, 0);
          // settle flat on the floor
          c.rot.x = Math.PI / 2;
        }
      }
      c.rot.x += c.spin.x * dt;
      c.rot.y += c.spin.y * dt;
      c.rot.z += c.spin.z * dt;
      const sc = Math.min(1, c.life / 0.3);
      this.dummy.position.copy(c.pos);
      this.dummy.rotation.copy(c.rot);
      this.dummy.scale.setScalar(sc);
      this.dummy.updateMatrix();
      this.casingMesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (casChanged) this.casingMesh.instanceMatrix.needsUpdate = true;

    // smoke
    for (const s of this.smokes) {
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        s.sprite.visible = false;
        continue;
      }
      const t = 1 - s.life / s.maxLife;
      const damp = Math.exp(-2.2 * dt);
      s.vel.x *= damp;
      s.vel.z *= damp;
      s.sprite.position.addScaledVector(s.vel, dt);
      s.sprite.scale.setScalar(s.startScale + s.grow * t);
      const fadeIn = Math.min(1, t / 0.12);
      s.mat.opacity = s.baseOpacity * fadeIn * Math.pow(1 - t, 1.4);
    }

    // decals
    for (const d of this.decals) {
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }
      if (d.life < 1.6) d.mat.opacity = 0.92 * (d.life / 1.6);
    }

    for (const r of this.rings) {
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      const e = 1 - Math.pow(1 - t, 3);
      const sc = r.from + (r.to - r.from) * e;
      r.mesh.scale.setScalar(sc);
      r.mat.opacity = (1 - t) * 0.95;
      r.mesh.quaternion.copy(camera.quaternion);
    }

    for (const t of this.tracers) {
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        t.mesh.visible = false;
        continue;
      }
      t.mat.opacity = (t.life / t.maxLife) * 0.85;
    }

    if (this.lightLife > 0) {
      this.lightLife -= dt;
      const k = Math.max(0, this.lightLife / this.lightMax);
      this.light.intensity = this.lightBase * k * k;
      if (this.lightLife <= 0) this.light.intensity = 0;
    }
  }

  /** Clear transient effects between sessions. */
  reset(): void {
    for (let i = 0; i < this.P_COUNT; i++) {
      this.particles[i].active = false;
      this.dummy.position.set(0, -999, 0);
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < this.C_COUNT; i++) {
      this.casings[i].active = false;
      this.dummy.position.set(0, -999, 0);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.casingMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.casingMesh.instanceMatrix.needsUpdate = true;
    for (const s of this.smokes) {
      s.active = false;
      s.sprite.visible = false;
    }
    for (const d of this.decals) {
      d.active = false;
      d.mesh.visible = false;
    }
    for (const r of this.rings) {
      r.active = false;
      r.mesh.visible = false;
    }
    for (const t of this.tracers) {
      t.active = false;
      t.mesh.visible = false;
    }
    this.lightLife = 0;
    this.light.intensity = 0;
  }
}
