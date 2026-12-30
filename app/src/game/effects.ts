import * as THREE from "three";
import { GAME_CONFIG } from "./config";

interface Particle { life: number; maxLife: number; velocity: THREE.Vector3; }
interface Tracer { line: THREE.Line; life: number; }

/** Pooled impact particles and short-lived tracers; no allocations in the frame loop. */
export class Effects {
  readonly group = new THREE.Group();
  private particles: Particle[] = [];
  private positions = new Float32Array(GAME_CONFIG.maxParticles * 3);
  private colors = new Float32Array(GAME_CONFIG.maxParticles * 3);
  private geometry = new THREE.BufferGeometry();
  private points: THREE.Points;
  private tracers: Tracer[] = [];
  private cursor = 0;
  private tracerCursor = 0;
  private tempColor = new THREE.Color();

  constructor(scene: THREE.Scene) {
    for (let i = 0; i < GAME_CONFIG.maxParticles; i++) {
      this.particles.push({ life: 0, maxLife: 1, velocity: new THREE.Vector3() });
      this.positions[i * 3 + 1] = -100;
    }
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute("color", new THREE.BufferAttribute(this.colors, 3));
    const material = new THREE.PointsMaterial({ size: 0.065, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true });
    this.points = new THREE.Points(this.geometry, material);
    this.points.frustumCulled = false;
    this.group.add(this.points);
    for (let i = 0; i < 28; i++) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
      const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: 0xffd493, transparent: true, opacity: 0.65, depthWrite: false }));
      line.visible = false;
      line.frustumCulled = false;
      this.group.add(line);
      this.tracers.push({ line, life: 0 });
    }
    scene.add(this.group);
  }

  impact(point: THREE.Vector3, normal: THREE.Vector3, blood = false, amount = 9): void {
    for (let n = 0; n < amount; n++) {
      const i = this.cursor++ % this.particles.length;
      const p = this.particles[i];
      p.life = p.maxLife = blood ? 0.3 + Math.random() * 0.25 : 0.18 + Math.random() * 0.25;
      p.velocity.set((Math.random() - 0.5) * 2.4, Math.random() * 1.7, (Math.random() - 0.5) * 2.4).addScaledVector(normal, blood ? 0.7 : 2.1);
      this.positions[i * 3] = point.x;
      this.positions[i * 3 + 1] = point.y;
      this.positions[i * 3 + 2] = point.z;
      this.tempColor.setHex(blood ? (n % 3 ? 0x761e18 : 0xa13b28) : (n % 2 ? 0xffb24c : 0xd7d4b0));
      this.colors[i * 3] = this.tempColor.r;
      this.colors[i * 3 + 1] = this.tempColor.g;
      this.colors[i * 3 + 2] = this.tempColor.b;
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
  }

  tracer(from: THREE.Vector3, to: THREE.Vector3): void {
    const t = this.tracers[this.tracerCursor++ % this.tracers.length];
    const a = t.line.geometry.attributes.position as THREE.BufferAttribute;
    a.setXYZ(0, from.x, from.y, from.z);
    a.setXYZ(1, to.x, to.y, to.z);
    a.needsUpdate = true;
    t.life = 0.045;
    t.line.visible = true;
  }

  update(dt: number): void {
    let changed = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      changed = true;
      if (p.life <= 0) {
        this.positions[i * 3 + 1] = -100;
        continue;
      }
      p.velocity.y -= 7.5 * dt;
      this.positions[i * 3] += p.velocity.x * dt;
      this.positions[i * 3 + 1] += p.velocity.y * dt;
      this.positions[i * 3 + 2] += p.velocity.z * dt;
      if (this.positions[i * 3 + 1] < 0.025) {
        this.positions[i * 3 + 1] = 0.025;
        p.velocity.multiplyScalar(0.25);
      }
    }
    if (changed) this.geometry.attributes.position.needsUpdate = true;
    for (const t of this.tracers) {
      if (t.life <= 0) continue;
      t.life -= dt;
      if (t.life <= 0) t.line.visible = false;
    }
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.group);
    this.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
    for (const t of this.tracers) {
      t.line.geometry.dispose();
      (t.line.material as THREE.Material).dispose();
    }
  }
}
