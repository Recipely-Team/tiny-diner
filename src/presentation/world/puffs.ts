import * as THREE from 'three';

interface Puff {
  readonly m: THREE.Mesh;
  life: number;
  readonly max: number;
  readonly v: THREE.Vector3;
}

const GEO = new THREE.IcosahedronGeometry(1, 0);

/** Tiny pooled particles: steam over the grill, crumbs at the board, confetti when an order is served. */
export class Puffs {
  private readonly live: Puff[] = [];
  private readonly group = new THREE.Group();

  constructor(private readonly scene: THREE.Scene) {
    scene.add(this.group);
  }

  puff(at: THREE.Vector3, color: number, size = 0.09): void {
    if (this.live.length > 80) return;
    const m = new THREE.Mesh(GEO, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false }));
    m.position.copy(at);
    m.scale.setScalar(size);
    this.group.add(m);
    this.live.push({ m, life: 0.9, max: 0.9, v: new THREE.Vector3((Math.random() - 0.5) * 0.2, 0.7 + Math.random() * 0.3, (Math.random() - 0.5) * 0.2) });
  }

  burst(at: THREE.Vector3, color: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(GEO, new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xffffff : color, transparent: true, opacity: 1, depthWrite: false }));
      m.position.copy(at);
      m.scale.setScalar(0.07 + Math.random() * 0.05);
      this.group.add(m);
      const a = Math.random() * Math.PI * 2;
      this.live.push({ m, life: 0.8, max: 0.8, v: new THREE.Vector3(Math.cos(a) * 2, 2 + Math.random() * 2, Math.sin(a) * 2) });
    }
  }

  update(dt: number): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i] as Puff;
      p.life -= dt;
      if (p.v.y > 1.2) p.v.y -= 7 * dt;
      p.m.position.addScaledVector(p.v, dt);
      p.m.rotation.x += dt * 3;
      const k = Math.max(0, p.life / p.max);
      (p.m.material as THREE.MeshBasicMaterial).opacity = k * 0.9;
      p.m.scale.multiplyScalar(1 + dt * 0.6);
      if (p.life <= 0) {
        this.group.remove(p.m);
        (p.m.material as THREE.Material).dispose();
        this.live.splice(i, 1);
      }
    }
  }

  dispose(): void {
    this.scene.remove(this.group);
  }
}
