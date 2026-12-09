import * as THREE from 'three';
import { toon } from '@presentation/world/materials';
import { type Car, coach, engine, tender } from '@presentation/world/train-cars';
import { modelTrain } from '@presentation/world/train-model';
import { mergeStatic } from '@presentation/world/merge-static';
import { RAIL_CURVE, RAIL_LENGTH, RAIL_TOP } from '@presentation/world/railway';
import { STATION, stationWorld } from '@presentation/world/town-layout';

/**
 * The steam train (owner 2026-11-28: "a train that passes sometimes, like the Hogwarts train — smoke,
 * moving parts and everything"): a crimson-and-gold engine with a tender and three coaches. Every
 * half minute or so it steams along the line from one end to the other, slows into the station south
 * of the town, waits there a few seconds, pulls away, then rests out of sight.
 *
 * @remarks
 * - **Moving parts:** driving wheels turn with the speed, the coupling rods swing round their crank
 *   pins, small wheels spin under the tender and the coaches; smoke puffs pour from the funnel,
 *   swell, drift up and shrink away.
 * - **Cheap:** each car's body is merged into a couple of meshes (`mergeStatic`); the 48 smoke puffs
 *   are one instanced mesh. Hidden (and not updated) while it rests.
 */
/** Top speed out on the line; it brakes and pulls away at `BRAKE` (units/s²). */
const SPEED = 16;
const BRAKE = 2.4;
const DWELL = 7;
const PUFFS = 48;
const PUFF_LIFE = 2.6;

/** The train on its line: rests, then runs end to end (direction alternates). */
export class Train {
  readonly root = new THREE.Group();
  private readonly cars: Car[];
  private readonly funnelTop: THREE.Object3D;
  private readonly rods: THREE.Object3D[];
  private readonly smoke: THREE.InstancedMesh;
  private readonly puffs: { age: number; x: number; y: number; z: number; s: number }[] = [];
  private nextPuff = 0;
  private head = 0;
  private dir = 1;
  private restFor = 4;
  private speed = 0;
  private stopped = false;
  private dwell = 0;
  /** Where the head stands when the first coach is at the platform (arc length along the line). */
  private readonly stopAt: number;
  /** From the head to the middle of the train: it stops with its middle at the platform. */
  private readonly middle: number;
  private crank = 0;
  /** Sound hook (the loop plays it, scaled by the distance): the horn, coming in and pulling away. */
  onHorn: ((at: THREE.Vector3) => void) | null = null;
  private honked = false;


  constructor() {
    // The Kenney Train Kit's steam train when it loaded (owner: "too much like a toy"), else our own.
    const kit = modelTrain();
    if (kit !== null) {
      this.funnelTop = kit.funnelTop;
      this.rods = [];
      this.cars = kit.cars;
      this.middle = kit.middle;
    } else {
      const e = engine();
      this.funnelTop = e.funnelTop;
      this.rods = e.rods;
      this.cars = [e.car, tender(), coach(0), coach(1), coach(2)];
      this.middle = 9.5;
    }
    for (const c of this.cars) {
      mergeStatic(c.root);
      this.root.add(c.root);
    }
    const mat = toon(0xf4f2f7);
    this.smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), mat, PUFFS);
    this.smoke.frustumCulled = false;
    this.smoke.count = 0;
    this.root.add(this.smoke);
    this.root.visible = false;
    const rail = stationWorld(0, STATION.rail);
    let best = { u: 0, d: Infinity };
    for (let i = 0; i <= 2000; i++) {
      const p = RAIL_CURVE.getPointAt(i / 2000);
      const d = Math.hypot(p.x - rail.x, p.z - rail.z);
      if (d < best.d) best = { u: i / 2000, d };
    }
    this.stopAt = best.u * RAIL_LENGTH;
  }

  /** Seconds until the train is at the station (0 while it stands there). */
  nextIn(): number {
    const stop = this.stopAt + this.dir * this.middle;
    if (this.restFor > 0) return this.restFor + Math.abs(stop - (this.dir > 0 ? 0 : RAIL_LENGTH)) / (SPEED * 0.8);
    if (this.dwell > 0) return 0;
    if (this.stopped) return this.restForNext();
    return Math.abs(stop - this.head) / Math.max(4, this.speed * 0.8);
  }

  /** After it has left: the rest of this run plus the next rest and the way in (a rough wait). */
  private restForNext(): number {
    const left = this.dir > 0 ? RAIL_LENGTH + 25 - this.head : this.head + 25;
    return left / SPEED + 45 + (this.stopAt / SPEED);
  }

  /** Whether it is on its way now (tests read it). */
  get running(): boolean {
    return this.restFor <= 0;
  }

  /** Per frame: rest, or run along the line with its wheels, rods and smoke. */
  update(dt: number): void {
    if (this.restFor > 0) {
      this.restFor -= dt;
      if (this.restFor <= 0) {
        this.head = this.dir > 0 ? 0 : RAIL_LENGTH;
        this.stopped = false;
        this.honked = false;
        this.speed = SPEED;
        this.puffs.length = 0;
        this.root.visible = true;
      }
      // Placed on the rails in the same frame it shows (it flashed once in the town's middle).
      if (this.restFor > 0) return;
    }
    // Brakes into the station (first coach at the platform), waits, then pulls away.
    const stop = this.stopAt + this.dir * this.middle;
    if (this.dwell > 0) {
      this.dwell -= dt;
      this.speed = 0;
      if (this.dwell <= 0) this.honk();
    } else {
      const d = Math.abs(stop - this.head);
      if (!this.stopped && !this.honked && d < 45) {
        this.honked = true;
        this.honk();
      }
      this.speed = Math.min(SPEED, Math.max(1.4, Math.sqrt(2 * BRAKE * d)));
      const next = this.head + this.dir * this.speed * dt;
      if (!this.stopped && (this.dir > 0 ? next >= stop : next <= stop)) {
        this.head = stop;
        this.stopped = true;
        this.dwell = DWELL;
        this.speed = 0;
      } else this.head = next;
    }
    const tail = this.head - this.dir * 25;
    // The run is over when the last coach has passed the far end (it starts with its tail behind the near one).
    if (this.dir > 0 ? tail > RAIL_LENGTH + 1 : tail < -1) {
      this.dir = -this.dir;
      this.restFor = 25 + Math.random() * 20;
      this.root.visible = false;
      return;
    }
    this.place();
    this.animate(dt);
  }

  private honk(): void {
    const car = this.cars[0];
    if (car !== undefined) this.onHorn?.(car.root.position);
  }

  /** Sends the train out now (tests, and a first visit). */
  depart(): void {
    this.restFor = 0.01;
  }

  private place(): void {
    for (const c of this.cars) {
      const s = this.head - this.dir * c.back;
      const u = Math.min(1, Math.max(0, s / RAIL_LENGTH));
      const p = RAIL_CURVE.getPointAt(u);
      const t = RAIL_CURVE.getTangentAt(u);
      c.root.position.set(p.x, RAIL_TOP - 0.1, p.z);
      c.root.rotation.y = Math.atan2(t.x * this.dir, t.z * this.dir);
      // Off the line's ends a car waits hidden in the mountain pass.
      c.root.visible = s > 0 && s < RAIL_LENGTH;
    }
  }

  private animate(dt: number): void {
    this.crank += (dt * this.speed) / 0.43;
    for (const c of this.cars) for (const w of c.wheels) w.o.rotation.x = this.crank * (0.43 / w.r);
    for (const rod of this.rods) {
      const side = rod.userData['side'] as number;
      rod.position.set(side * 0.72, 0.45 + Math.sin(this.crank) * 0.2, 0.05 + Math.cos(this.crank) * 0.2);
    }
    // Smoke: a puff every few hundredths of a second from the funnel, swelling up and fading away.
    this.nextPuff -= dt;
    const engineCar = this.cars[0];
    if (this.nextPuff <= 0 && engineCar !== undefined && engineCar.root.visible) {
      this.nextPuff = this.speed < 0.5 ? 0.35 : 0.09;
      const w = this.funnelTop.getWorldPosition(new THREE.Vector3());
      if (this.puffs.length >= PUFFS) this.puffs.shift();
      this.puffs.push({ age: 0, x: w.x, y: w.y, z: w.z, s: 0.6 + Math.random() * 0.5 });
    }
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    let n = 0;
    for (const p of this.puffs) {
      p.age += dt;
      if (p.age > PUFF_LIFE) continue;
      const k = p.age / PUFF_LIFE;
      p.y += dt * (1.6 - k);
      p.x += dt * 0.35;
      const size = p.s * (k < 0.2 ? 0.5 + k * 5 : 1.5 * (1 - (k - 0.2) / 0.8)) + 0.05;
      this.smoke.setMatrixAt(n++, m.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(size, size * 0.85, size)));
    }
    this.smoke.count = n;
    this.smoke.instanceMatrix.needsUpdate = true;
  }
}
