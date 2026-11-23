import * as THREE from 'three';
import { APRON, AURA, HAT, TOP, type ChefLook } from './chef-look';
import { C, mesh, toon } from './materials';
import { clear } from './food';

/** Shared geometries: a fresh chef is built for every day, so the shapes are made once. */
const geoCache = new Map<string, THREE.BufferGeometry>();
const G = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let g = geoCache.get(key);
  if (g === undefined) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
};

const BLUSH = new THREE.MeshBasicMaterial({ color: C.blush, transparent: true, opacity: 0.75 });
const SHADOW = new THREE.MeshBasicMaterial({ color: 0x5a3424, transparent: true, opacity: 0.18, depthWrite: false });
const SHINE = new THREE.MeshBasicMaterial({ color: 0xffffff });

/**
 * The Recipely chef in 3D — the "Mochi chef" direction: a big soft cream head, a small bean body in a
 * white coat, tiny arms, an apricot hair tuft and a puffy chef hat.
 *
 * - **Motion:** walks to a target at a steady speed, turning to face it; a squash-and-bob while walking,
 *   a gentle breathing idle, a hop when something good happens, a head-shake when not.
 * - **Hands:** whatever the chef carries sits on an anchor in front of the chest.
 */
export class Chef {
  readonly root = new THREE.Group();
  readonly hands = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly armL: THREE.Object3D;
  private readonly armR: THREE.Object3D;
  private readonly eyes: THREE.Object3D[] = [];
  private target: THREE.Vector3 | null = null;
  private onArrive: (() => void) | null = null;
  private walkT = 0;
  private hopT = 0;
  private shakeT = 0;
  private blinkIn = 2;
  private busyT = 0;
  private readonly wearables: { coat: THREE.Mesh[]; apron: THREE.Mesh; hat: THREE.Group; hatParts: THREE.Mesh[]; sidePuffs: THREE.Mesh[]; aura: THREE.Mesh };
  private readonly playerRing: THREE.Mesh;
  speed = 4.2;

  constructor() {
    this.root.add(this.body);

    const coatMeshes: THREE.Mesh[] = [];
    const coat = mesh(G('c1', () => new THREE.CapsuleGeometry(0.34, 0.28, 6, 16)), C.hat);
    coatMeshes.push(coat);
    coat.position.y = 0.52;
    coat.scale.set(1, 1, 0.92);
    this.body.add(coat);
    const apron = mesh(G('c2', () => new THREE.CapsuleGeometry(0.3, 0.16, 4, 12, )), C.apricot, { outline: false });
    apron.position.set(0, 0.46, 0.09);
    apron.scale.set(0.82, 0.86, 0.72);
    this.body.add(apron);
    for (const x of [-0.13, 0.13]) {
      const foot = mesh(G('c3', () => new THREE.SphereGeometry(0.11, 12, 8)), 0xf6e3cf, { outline: 0.02 });
      foot.position.set(x, 0.08, 0.04);
      foot.scale.set(1, 0.6, 1.25);
      this.body.add(foot);
    }
    const arm = (x: number): THREE.Object3D => {
      const a = new THREE.Group();
      a.position.set(x, 0.66, 0.05);
      const hand = mesh(G('c4', () => new THREE.SphereGeometry(0.1, 12, 8)), C.hat, { outline: 0.02 });
      coatMeshes.push(hand);
      hand.position.set(0, -0.12, 0.08);
      a.add(hand);
      this.body.add(a);
      return a;
    };
    this.armL = arm(-0.36);
    this.armR = arm(0.36);

    this.head.position.y = 1.18;
    this.body.add(this.head);
    const face = mesh(G('c5', () => new THREE.SphereGeometry(0.46, 28, 20)), C.cream, { outline: 0.03 });
    face.scale.set(1.08, 0.94, 1);
    this.head.add(face);
    for (const x of [-0.17, 0.17]) {
      const eye = new THREE.Mesh(G('c6', () => new THREE.SphereGeometry(0.065, 12, 10)), toon(C.eye));
      eye.position.set(x, 0.0, 0.42);
      eye.scale.set(0.85, 1.15, 0.5);
      const shine = new THREE.Mesh(G('c7', () => new THREE.SphereGeometry(0.022, 8, 6)), SHINE);
      shine.position.set(0.025, 0.03, 0.05);
      eye.add(shine);
      this.head.add(eye);
      this.eyes.push(eye);
      const blush = new THREE.Mesh(G('c8', () => new THREE.CircleGeometry(0.075, 16)), BLUSH);
      blush.position.set(x * 1.55, -0.1, 0.405);
      blush.lookAt(blush.position.clone().multiplyScalar(2.2));
      this.head.add(blush);
    }
    const mouth = new THREE.Mesh(G('c9', () => new THREE.TorusGeometry(0.045, 0.014, 6, 12, Math.PI)), toon(C.eye));
    mouth.position.set(0, -0.12, 0.44);
    mouth.rotation.z = Math.PI;
    this.head.add(mouth);
    const tuft = mesh(G('c10', () => new THREE.SphereGeometry(0.11, 10, 8)), C.apricot, { outline: 0.02 });
    tuft.position.set(-0.12, 0.33, 0.33);
    tuft.scale.set(1.4, 0.7, 0.9);
    this.head.add(tuft);

    const hat = new THREE.Group();
    hat.position.y = 0.36;
    const band = mesh(G('c11', () => new THREE.CylinderGeometry(0.33, 0.35, 0.2, 20)), C.hat);
    band.position.y = 0.05;
    hat.add(band);
    const hatParts: THREE.Mesh[] = [band];
    const sidePuffs: THREE.Mesh[] = [];
    const puffs: [number, number, number, number][] = [
      [0, 0.33, 0, 0.27],
      [-0.2, 0.26, 0.06, 0.2],
      [0.2, 0.26, 0.06, 0.2],
      [0, 0.26, -0.18, 0.2],
      [0, 0.27, 0.18, 0.19],
    ];
    for (const [x, y, z, r] of puffs) {
      const p = mesh(G('c12', () => new THREE.SphereGeometry(r, 16, 12)), C.hat, { outline: 0.02 });
      p.position.set(x, y, z);
      hat.add(p);
      hatParts.push(p);
      if (x !== 0 || z !== 0) sidePuffs.push(p);
    }
    this.head.add(hat);

    this.hands.position.set(0, 0.86, 0.42);
    this.body.add(this.hands);

    const shadow = new THREE.Mesh(G('c13', () => new THREE.CircleGeometry(0.42, 24)), SHADOW);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.012;
    this.root.add(shadow);
    // The outfit's aura: a soft coloured ring on the floor (hidden for "none").
    const aura = new THREE.Mesh(G('c14', () => new THREE.RingGeometry(0.44, 0.62, 32)), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }));
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.014;
    aura.visible = false;
    this.root.add(aura);
    // Co-op: the player's colour as a bright ring drawn over everything, so a cook behind a counter
    // or among three others is still easy to find (hidden in solo play).
    this.playerRing = new THREE.Mesh(G('c15', () => new THREE.RingGeometry(0.62, 0.76, 36)), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, depthWrite: false, transparent: true, opacity: 0.95 }));
    this.playerRing.rotation.x = -Math.PI / 2;
    this.playerRing.position.y = 0.02;
    this.playerRing.renderOrder = 10;
    this.playerRing.visible = false;
    this.root.add(this.playerRing);
    this.wearables = { coat: coatMeshes, apron, hat, hatParts, sidePuffs, aura };
    this.root.scale.setScalar(1.02);
  }

  /** Shows the co-op player's colour ring, or hides it (null). */
  setPlayerColor(color: number | null): void {
    this.playerRing.visible = color !== null;
    if (color !== null) (this.playerRing.material as THREE.MeshBasicMaterial).color.setHex(color);
  }

  /** Where the chef is walking to, or null when standing. */
  get goal(): THREE.Vector3 | null {
    return this.target;
  }

  get isWalking(): boolean {
    return this.target !== null;
  }

  get isBusy(): boolean {
    return this.busyT > 0;
  }

  /** Walks to `p` (on the floor) and calls `then` on arrival. A new order replaces the old one. */
  walkTo(p: THREE.Vector3, then: () => void): void {
    this.target = p.clone();
    this.target.y = 0;
    this.onArrive = then;
  }

  /**
   * Dresses the chef in a Recipely outfit (top, apron, hat, aura). Unknown or missing items keep
   * the default chef; "none" removes the hat, apron or aura.
   */
  wear(look: ChefLook): void {
    const w = this.wearables;
    // Materials are shared (cached by colour), so a chef gets its own copy before it is tinted —
    // otherwise one player's hat would repaint every chef and every white plate in the diner.
    const tint = (m: THREE.Mesh, color: number): void => {
      if (m.userData['ownMaterial'] !== true) {
        m.material = (m.material as THREE.Material).clone();
        m.userData['ownMaterial'] = true;
      }
      (m.material as THREE.MeshToonMaterial).color.setHex(color);
    };
    const top = TOP[look.top ?? 'jacket'] ?? C.hat;
    for (const m of w.coat) tint(m, top);
    w.apron.visible = look.apron !== 'none';
    tint(w.apron, look.apron === undefined ? C.apricot : (APRON[look.apron] ?? C.apricot));
    w.hat.visible = look.hat !== 'none';
    const hat = HAT[look.hat ?? 'toque'] ?? C.hat;
    for (const m of w.hatParts) tint(m, hat);
    const tall = look.hat === undefined || look.hat === 'toque';
    for (const m of w.sidePuffs) m.visible = tall;
    const aura = look.aura === undefined ? undefined : AURA[look.aura];
    w.aura.visible = aura !== undefined;
    if (aura !== undefined) (w.aura.material as THREE.MeshBasicMaterial).color.setHex(aura);
  }

  /** Holds an object in front of the chest (or nothing). */
  hold(o: THREE.Object3D | null): void {
    clear(this.hands);
    if (o !== null) this.hands.add(o);
  }

  /** Turns to face a world point. */
  face(p: THREE.Vector3): void {
    const d = p.clone().sub(this.root.position);
    this.root.rotation.y = Math.atan2(d.x, d.z);
  }

  hop(): void {
    this.hopT = 0.45;
  }

  shake(): void {
    this.shakeT = 0.5;
  }

  /** Busy for `sec` (chopping): arms work, no walking. */
  work(sec: number): void {
    this.busyT = sec;
  }

  update(dt: number, t: number): void {
    this.busyT = Math.max(0, this.busyT - dt);
    let moving = false;
    if (this.target !== null && this.busyT === 0) {
      const d = this.target.clone().sub(this.root.position);
      d.y = 0;
      const dist = d.length();
      const step = this.speed * dt;
      if (dist <= step) {
        this.root.position.copy(this.target);
        this.target = null;
        const cb = this.onArrive;
        this.onArrive = null;
        cb?.();
      } else {
        moving = true;
        d.multiplyScalar(1 / dist);
        this.root.position.addScaledVector(d, step);
        const want = Math.atan2(d.x, d.z);
        let diff = want - this.root.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        this.root.rotation.y += diff * Math.min(1, dt * 14);
      }
    }
    this.walkT = moving ? this.walkT + dt * 11 : 0;
    const bob = moving ? Math.abs(Math.sin(this.walkT)) * 0.07 : Math.sin(t * 2.2) * 0.012;
    this.hopT = Math.max(0, this.hopT - dt);
    const hop = this.hopT > 0 ? Math.sin((1 - this.hopT / 0.45) * Math.PI) * 0.35 : 0;
    this.body.position.y = bob + hop;
    const squash = moving ? 1 + Math.sin(this.walkT * 2) * 0.03 : 1 + Math.sin(t * 2.2) * 0.012;
    this.body.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    this.body.rotation.z = moving ? Math.sin(this.walkT) * 0.06 : 0;
    this.shakeT = Math.max(0, this.shakeT - dt);
    this.head.rotation.y = this.shakeT > 0 ? Math.sin(this.shakeT * 40) * 0.25 : Math.sin(t * 0.7) * 0.05;
    const busy = this.busyT > 0;
    const holding = this.hands.children.length > 0;
    const swing = moving ? Math.sin(this.walkT) * 0.6 : 0;
    this.armL.rotation.x = busy ? -1.2 + Math.sin(t * 28) * 0.5 : holding ? -1.1 : swing;
    this.armR.rotation.x = busy ? -1.2 - Math.sin(t * 28) * 0.5 : holding ? -1.1 : -swing;
    this.blinkIn -= dt;
    const closed = this.blinkIn < 0.12;
    if (this.blinkIn < 0) this.blinkIn = 2 + Math.random() * 3;
    for (const e of this.eyes) e.scale.y = closed ? 0.15 : 1.15;
  }
}
