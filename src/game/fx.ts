import * as THREE from 'three';
import { makeRingTexture } from './textures';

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

const Y_AXIS = new THREE.Vector3(0, 1, 0);

/** Pooled, allocation-free world effects: particles, shockwave rings, tracers, muzzle light. */
export class WorldFX {
  private scene: THREE.Scene;
  private particleMesh: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private pCursor = 0;
  private readonly P_COUNT = 420;

  private rings: RingFx[] = [];
  private tracers: TracerFx[] = [];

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

  /** Graphics quality: scales particle counts and drops the muzzle point light on low. */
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
