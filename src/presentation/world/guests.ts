import * as THREE from 'three';
import { DINER } from '@presentation/world/town-layout';
import { mesh, toon, C } from '@presentation/world/materials';
import type { Recipe } from '@domain/rules';
import { nextDish } from '@domain/kitchen/team-order';

/** Shared geometries: a new guest arrives every few seconds, so each one must not build its own. */
const geoCache = new Map<string, THREE.BufferGeometry>();
const G = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let g = geoCache.get(key);
  if (g === undefined) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
};

const BLUSH = new THREE.MeshBasicMaterial({ color: C.blush, transparent: true, opacity: 0.7 });
const SHADOW = new THREE.MeshBasicMaterial({ color: 0x5a3424, transparent: true, opacity: 0.16, depthWrite: false });

const BODY_COLORS = [0x8fb8d9, 0xffb3c7, 0xb9a7e8, 0x9fd8b4, 0xffd38a, 0xf4a28c];
/** Waiting guests turn three-quarters towards the camera so their faces show. */
const FACE = 1.32;
const HATS = ['none', 'beanie', 'bow', 'cap'] as const;

/**
 * A guest: a round, soft creature in a pastel colour, sometimes with a hat. Comes in from the street
 * through the burger place's front door, waits at a seat in the dining room with an order, and
 * leaves the same way, happy (hop) or upset (shake), off down the street.
 */
export class Guest {
  readonly root = new THREE.Group();
  /** What the guest wants: one dish, or two for a team order (`@domain/kitchen/team-order`). */
  readonly dishes: readonly Recipe[];
  /** Dishes already served, as bits (bit i = dish i). */
  got = 0;
  readonly patience: number;
  waited = 0;
  state: 'arriving' | 'waiting' | 'leaving' | 'gone' = 'arriving';
  happy = false;
  readonly seat: number;
  private readonly body = new THREE.Group();
  private readonly mouth: THREE.Mesh;
  private target: THREE.Vector3;
  /** The waypoints still to walk after `target` (door, seat; or door, street). */
  private path: THREE.Vector3[] = [];
  private t = Math.random() * 10;
  private hopT = 0;

  /** Which body colour (index into the palette) — sent to co-op players so the guest matches. */
  readonly colorIndex: number;
  /** The host's number for this guest (co-op), so every player sees the same one. */
  id = 0;

  /** A VIP pays double and waits less; wears a small gold crown. */
  readonly vip: boolean;

  constructor(order: Recipe, patience: number, seat: number, spot: THREE.Vector3, colorIndex?: number, vip = false, pair: Recipe | null = null) {
    this.vip = vip;
    this.dishes = pair === null ? [order] : [order, pair];
    this.patience = patience;
    this.seat = seat;
    this.path = [new THREE.Vector3(DINER.doorX, 0, 3.3), spot.clone()];
    this.target = new THREE.Vector3(DINER.doorX, 0, 5.2);
    this.colorIndex = colorIndex ?? Math.floor(Math.random() * BODY_COLORS.length);
    const color = BODY_COLORS[this.colorIndex] ?? 0x8fb8d9;
    const b = mesh(G('g1', () => new THREE.SphereGeometry(0.42, 22, 16)), color, { outline: 0.03 });
    b.scale.set(1, 1.08, 0.95);
    b.position.y = 0.48;
    this.body.add(b);
    for (const z of [-0.14, 0.14]) {
      const eye = new THREE.Mesh(G('g2', () => new THREE.SphereGeometry(0.055, 10, 8)), toon(C.eye));
      eye.position.set(-0.37, 0.58, z);
      eye.scale.set(0.5, 1.2, 0.85);
      this.body.add(eye);
      const blush = new THREE.Mesh(G('g3', () => new THREE.CircleGeometry(0.06, 14)), BLUSH);
      blush.position.set(-0.385, 0.46, z * 1.6);
      blush.rotation.y = -Math.PI / 2;
      this.body.add(blush);
    }
    this.mouth = new THREE.Mesh(G('g4', () => new THREE.TorusGeometry(0.04, 0.013, 6, 10, Math.PI)), toon(C.eye));
    this.mouth.position.set(-0.4, 0.45, 0);
    this.mouth.rotation.set(0, -Math.PI / 2, Math.PI);
    this.body.add(this.mouth);
    for (const z of [-0.15, 0.15]) {
      const foot = mesh(G('g5', () => new THREE.SphereGeometry(0.09, 10, 8)), color, { outline: 0.02 });
      foot.position.set(-0.05, 0.07, z);
      foot.scale.set(1.3, 0.6, 1);
      this.body.add(foot);
    }
    const hat = pair === null ? HATS[Math.floor(Math.random() * HATS.length)] : 'none';
    if (hat === 'beanie') {
      const h = mesh(G('g6', () => new THREE.SphereGeometry(0.3, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2)), C.red, { outline: 0.02 });
      h.position.y = 0.82;
      const pom = mesh(G('g7', () => new THREE.SphereGeometry(0.08, 8, 6)), 0xfff6ea, { outline: 0.015 });
      pom.position.y = 0.32;
      h.add(pom);
      this.body.add(h);
    } else if (hat === 'bow') {
      for (const z of [-0.1, 0.1]) {
        const w = mesh(G('g8', () => new THREE.ConeGeometry(0.1, 0.18, 8)), 0xff6f91, { outline: 0.015 });
        w.rotation.x = z > 0 ? -Math.PI / 2 : Math.PI / 2;
        w.position.set(0, 0.9, z);
        this.body.add(w);
      }
    } else if (hat === 'cap') {
      const cap = mesh(G('g9', () => new THREE.SphereGeometry(0.33, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2.4)), 0x4f8fd1, { outline: 0.02 });
      cap.position.y = 0.76;
      const brim = new THREE.Mesh(G('g10', () => new THREE.CylinderGeometry(0.2, 0.2, 0.03, 12, 1, false, 0, Math.PI)), toon(0x3b6ea3));
      brim.position.set(-0.22, 0.8, 0);
      brim.rotation.y = Math.PI / 2;
      this.body.add(cap, brim);
    }
    this.root.add(this.body);
    if (vip) {
      const crown = new THREE.Group();
      const ring = mesh(G('v1', () => new THREE.CylinderGeometry(0.17, 0.2, 0.12, 16, 1, true)), 0xffc94a, { outline: 0.015 });
      crown.add(ring);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const tip = mesh(G('v2', () => new THREE.ConeGeometry(0.045, 0.1, 8)), 0xffc94a, { outline: false });
        tip.position.set(Math.cos(a) * 0.17, 0.1, Math.sin(a) * 0.17);
        crown.add(tip);
      }
      crown.position.y = 0.98;
      this.body.add(crown);
    }
    if (pair !== null) {
      const hat = mesh(G('t1', () => new THREE.ConeGeometry(0.19, 0.44, 14)), 0x9b5cff, { outline: 0.015 });
      hat.position.y = 1.12;
      hat.rotation.z = 0.15;
      const pom = mesh(G('t2', () => new THREE.SphereGeometry(0.06, 10, 8)), 0xffd96b, { outline: false });
      pom.position.set(-0.035, 1.35, 0);
      this.body.add(hat, pom);
    }
    const shadow = new THREE.Mesh(G('g11', () => new THREE.CircleGeometry(0.38, 20)), SHADOW);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.012;
    this.root.add(shadow);
    this.root.position.set(DINER.doorX + 2.5 + Math.random() * 2, 0, 6.3 + (Math.random() - 0.5) * 0.6);
    this.root.scale.setScalar(0.85);
  }

  /** The next dish still wanted (the only one for a normal guest). */
  get order(): Recipe {
    return nextDish(this.dishes, this.got) ?? (this.dishes[0] as Recipe);
  }

  /** Whether this guest is a team order (two dishes). */
  get isTeam(): boolean {
    return this.dishes.length > 1;
  }

  /** A small happy hop: one dish of a team order arrived, the other is still wanted. */
  cheer(): void {
    this.hopT = 0.5;
  }

  get patienceLeft(): number {
    return Math.max(0, 1 - this.waited / this.patience);
  }

  leave(happy: boolean): void {
    this.happy = happy;
    this.state = 'leaving';
    this.hopT = happy ? 0.5 : 0;
    this.mouth.rotation.z = happy ? Math.PI : 0;
    this.mouth.position.y = happy ? 0.45 : 0.42;
    this.target = new THREE.Vector3(DINER.doorX, 0, 3.3);
    this.path = [new THREE.Vector3(DINER.doorX, 0, 5.2), new THREE.Vector3(DINER.doorX + 4 + Math.random() * 2, 0, 6.3)];
  }

  /** Returns true while the guest still exists. */
  update(dt: number): boolean {
    this.t += dt;
    if (this.state === 'waiting') {
      this.waited += dt;
      const p = this.patienceLeft;
      this.mouth.rotation.z = p > 0.4 ? Math.PI : 0;
      this.body.rotation.z = p < 0.25 ? Math.sin(this.t * 18) * 0.05 : 0;
    }
    this.hopT = Math.max(0, this.hopT - dt);
    const hop = this.hopT > 0 ? Math.sin((1 - this.hopT / 0.5) * Math.PI) * 0.4 : 0;
    const d = this.target.clone().sub(this.root.position);
    d.y = 0;
    const dist = d.length();
    if (dist <= 0.02 && this.path.length > 0) this.target = this.path.shift() ?? this.target;
    const moving = dist > 0.02 && this.hopT === 0;
    if (moving) {
      const step = Math.min(dist, 2.2 * dt);
      this.root.position.addScaledVector(d.normalize(), step);
      this.root.rotation.y = Math.atan2(d.x, d.z) + Math.PI / 2;
    } else if (this.state === 'arriving' && this.path.length === 0) {
      this.state = 'waiting';
      this.root.rotation.y = FACE;
    } else if (this.state === 'leaving' && this.hopT === 0 && this.path.length === 0) {
      this.state = 'gone';
    }
    if (this.state === 'waiting') this.root.rotation.y = FACE;
    this.body.position.y = hop + (moving ? Math.abs(Math.sin(this.t * 10)) * 0.08 : Math.sin(this.t * 2.5) * 0.015);
    return this.state !== 'gone';
  }
}
