import * as THREE from 'three';
import { APRON, AURA, HAT, TOP, type ChefLook } from '@presentation/world/chef-look';
import { C, mesh, toon } from '@presentation/world/materials';
import { clear } from '@presentation/world/food';
import { buildChefBody } from '@presentation/world/chef-body';

/** Shared geometries: a fresh chef is built for every day, so the shapes are made once. */
const geoCache = new Map<string, THREE.BufferGeometry>();
const G = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => geoCache.get(key) ?? geoCache.set(key, make()).get(key) ?? make();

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
  /** On the head where the hat sits: work outfits put their own hat here (chefs.ts). */
  readonly headTop = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly head = new THREE.Group();
  /** Where the head looks, relative to the body (radians: yaw left/right, pitch up/down). */
  private look = { yaw: 0, pitch: 0 };
  private readonly armL: THREE.Object3D;
  private readonly armR: THREE.Object3D;
  private readonly eyes: THREE.Object3D[] = [];
  private readonly feet: THREE.Object3D[] = [];
  private target: THREE.Vector3 | null = null;
  private onArrive: (() => void) | null = null;
  private walkT = 0;
  private hopT = 0;
  private shakeT = 0;
  private cheerT = 0;
  private blinkIn = 2;
  private busyT = 0;
  private readonly wearables: { coat: THREE.Mesh[]; apron: THREE.Mesh; hat: THREE.Group; hatParts: THREE.Mesh[]; sidePuffs: THREE.Mesh[]; aura: THREE.Mesh };
  private readonly playerRing: THREE.Mesh;
  private color: number | null = null;
  speed = 4.2;

  constructor() {
    this.root.add(this.body);

    // The body (coat, apron, arms, legs and shoes): `chef-body.ts`.
    const built = buildChefBody(this.body, this.root);
    const coatMeshes = built.coat;
    const apron = built.apron;
    this.armL = built.armL;
    this.armR = built.armR;
    this.feet.push(...built.feet);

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
    this.headTop.position.y = 0.36;
    this.head.add(this.headTop);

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
    // Co-op: the player's colour as a ring drawn over everything (hidden in solo play).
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
    this.color = color;
    this.playerRing.visible = color !== null;
    if (color !== null) (this.playerRing.material as THREE.MeshBasicMaterial).color.setHex(color);
  }

  /** The co-op player's colour (ring and name tag), or null solo. */
  get playerColor(): number | null {
    return this.color;
  }

  /** Where the chef is walking to, or null when standing. */
  get goal(): THREE.Vector3 | null {
    return this.target;
  }

  get isWalking(): boolean { return this.target !== null; }

  get isBusy(): boolean { return this.busyT > 0; }

  /** Walks to `p` (on the floor) and calls `then` on arrival. A new order replaces the old one. */
  walkTo(p: THREE.Vector3, then: () => void): void {
    this.target = p.clone();
    this.target.y = 0;
    this.onArrive = then;
  }

  /** Walks through `points` in turn, then calls `then`; a new order (or `stop`) replaces the walk. */
  walkPath(points: readonly THREE.Vector3[], then: () => void): void {
    const next = (i: number): void => { const p = points[i]; if (p === undefined) then(); else this.walkTo(p, () => next(i + 1)); };
    next(0);
  }

  stop(): void {
    this.target = null;
    this.onArrive = null;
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
  /** Turns the head toward `yaw` / `pitch` (radians from straight ahead; kept to a natural range). */
  lookToward(yaw: number, pitch: number, dt: number): void {
    const k = Math.min(1, dt * 6);
    this.look.yaw += (Math.max(-0.9, Math.min(0.9, yaw)) - this.look.yaw) * k;
    this.look.pitch += (Math.max(-0.35, Math.min(0.3, pitch)) - this.look.pitch) * k;
  }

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

  /** A won day (owner 2026-11-28: "jump and celebrate"): bouncy jumps, both arms up and waving, a twirl. */
  celebrate(sec = 3.2): void {
    this.cheerT = sec;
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
    // A real step (2026-11-27): feet swing and lift in turn, the body bobs and leans, arms swing.
    this.walkT = moving ? this.walkT + dt * this.speed * 2.6 : 0;
    for (const [i, f] of this.feet.entries()) {
      const ph = moving ? Math.sin(this.walkT + i * Math.PI) : 0;
      f.position.set(f.position.x, 0.08 + (moving ? Math.max(0, Math.cos(this.walkT + i * Math.PI)) * 0.09 : 0), 0.04 + ph * 0.16);
      f.rotation.x = -ph * 0.35;
    }
    const bob = moving ? Math.abs(Math.cos(this.walkT)) * 0.06 : Math.sin(t * 2.2) * 0.012;
    this.hopT = Math.max(0, this.hopT - dt);
    const hop = this.hopT > 0 ? Math.sin((1 - this.hopT / 0.45) * Math.PI) * 0.35 : 0;
    this.cheerT = Math.max(0, this.cheerT - dt);
    const cheer = this.cheerT > 0;
    this.body.position.y = bob + hop + (cheer ? Math.abs(Math.sin(this.cheerT * Math.PI * 2.2)) * 0.5 : 0);
    const squash = moving ? 1 + Math.cos(this.walkT * 2) * 0.02 : 1 + Math.sin(t * 2.2) * 0.012;
    this.body.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    this.body.rotation.set(moving ? 0.1 : 0, 0, moving ? Math.sin(this.walkT) * 0.025 : 0);
    this.shakeT = Math.max(0, this.shakeT - dt);
    this.head.rotation.y = this.shakeT > 0 ? Math.sin(this.shakeT * 40) * 0.25 : this.look.yaw + Math.sin(t * 0.7) * 0.05;
    this.head.rotation.x = this.look.pitch;
    const busy = this.busyT > 0;
    const holding = this.hands.children.length > 0;
    const swing = moving ? Math.sin(this.walkT) * 0.75 : 0;
    this.armL.rotation.x = busy ? -1.2 + Math.sin(t * 28) * 0.5 : holding ? -1.1 : swing;
    this.armR.rotation.x = busy ? -1.2 - Math.sin(t * 28) * 0.5 : holding ? -1.1 : -swing;
    const wave = cheer ? Math.sin(t * 16) * 0.3 : 0;
    this.armL.rotation.z = cheer ? -2.6 + wave : 0;
    this.armR.rotation.z = cheer ? 2.6 - wave : 0;
    if (cheer) this.body.rotation.y = this.cheerT < 1 ? (1 - this.cheerT) * Math.PI * 2 : 0;
    this.blinkIn -= dt;
    const closed = this.blinkIn < 0.12;
    if (this.blinkIn < 0) this.blinkIn = 2 + Math.random() * 3;
    for (const e of this.eyes) e.scale.y = closed ? 0.15 : 1.15;
  }
}
