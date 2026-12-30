import * as THREE from "three";

export type PickupKind = "health" | "ammo";
interface Pickup { kind: PickupKind; group: THREE.Group; baseY: number; phase: number; alive: boolean; }

export class Pickups {
  private items: Pickup[] = [];
  private boxGeo = new THREE.BoxGeometry(0.46, 0.3, 0.34);
  private crossGeo = new THREE.BoxGeometry(0.23, 0.065, 0.035);
  private crossVerticalGeo = new THREE.BoxGeometry(0.065, 0.23, 0.035);
  private bulletGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.24, 8);
  private healthMat = new THREE.MeshStandardMaterial({ color: 0xb9c7b7, roughness: 0.65 });
  private ammoMat = new THREE.MeshStandardMaterial({ color: 0x5b6446, roughness: 0.72, metalness: 0.25 });
  private redMat = new THREE.MeshStandardMaterial({ color: 0xa83a31, emissive: 0x320806, roughness: 0.55 });
  private brassMat = new THREE.MeshStandardMaterial({ color: 0xc1994e, metalness: 0.75, roughness: 0.3 });

  constructor(private scene: THREE.Scene) {}

  drop(position: THREE.Vector3, seed: number, lowHealth: boolean): void {
    const roll = (seed * 37 % 101) / 100;
    if (roll > (lowHealth ? 0.52 : 0.3)) return;
    this.spawn(lowHealth && roll < 0.28 ? "health" : roll < 0.14 ? "health" : "ammo", position);
  }

  spawn(kind: PickupKind, position: THREE.Vector3): void {
    const group = new THREE.Group();
    const box = new THREE.Mesh(this.boxGeo, kind === "health" ? this.healthMat : this.ammoMat);
    box.castShadow = true;
    group.add(box);
    if (kind === "health") {
      const h = new THREE.Mesh(this.crossGeo, this.redMat);
      const v = new THREE.Mesh(this.crossVerticalGeo, this.redMat);
      h.position.z = v.position.z = -0.185;
      group.add(h, v);
    } else {
      for (let i = -1; i <= 1; i++) {
        const bullet = new THREE.Mesh(this.bulletGeo, this.brassMat);
        bullet.position.set(i * 0.1, 0.22, 0);
        group.add(bullet);
      }
    }
    group.position.copy(position);
    group.position.y = 0.42;
    this.scene.add(group);
    this.items.push({ kind, group, baseY: 0.42, phase: this.items.length * 1.7, alive: true });
  }

  update(dt: number, player: THREE.Vector3, collect: (kind: PickupKind) => void): void {
    for (const item of this.items) {
      if (!item.alive) continue;
      item.phase += dt * 2;
      item.group.rotation.y += dt * 1.25;
      item.group.position.y = item.baseY + Math.sin(item.phase) * 0.09;
      const dx = item.group.position.x - player.x;
      const dz = item.group.position.z - player.z;
      if (dx * dx + dz * dz < 1.45) {
        item.alive = false;
        item.group.visible = false;
        collect(item.kind);
      }
    }
  }

  clear(): void {
    for (const item of this.items) this.scene.remove(item.group);
    this.items = [];
  }

  dispose(): void {
    this.clear();
    this.boxGeo.dispose();
    this.crossGeo.dispose();
    this.crossVerticalGeo.dispose();
    this.bulletGeo.dispose();
    this.healthMat.dispose();
    this.ammoMat.dispose();
    this.redMat.dispose();
    this.brassMat.dispose();
  }
}
