import * as THREE from 'three';
import { mesh } from '@presentation/world/materials';
import { BENCHES, DINER, FARM, PIZZA, SQUARE, STATION, stationWorld } from '@presentation/world/town-layout';

/** A place in the yard the chef can walk to. */
export type PlaceId = 'diner' | 'shop' | 'mail' | 'pizza' | 'farm' | 'station';

export interface Place {
  readonly id: PlaceId;
  /** Where the chef stands to use it (the walking grid finds the way there). */
  readonly spot: THREE.Vector3;
  /** What the chef faces on arrival. */
  readonly faces: THREE.Vector3;
  /** Where its label floats (world space). */
  readonly label: THREE.Vector3;
}

export interface Yard {
  /** Props: merged like the room. */
  readonly root: THREE.Group;
  /** Invisible tap targets (userData.place = PlaceId), kept out of the merge. */
  readonly hits: THREE.Group;
  readonly places: readonly Place[];
}

const C = { pave: 0xf1e4d0, wood: 0xc98854, woodDark: 0x8a5a3a, cream: 0xfff3dd, red: 0xff6b5a, blue: 0x4f8fd1, gold: 0xffc94a, green: 0x78be4c, tomato: 0xff6b4f, paper: 0xfffaf0 } as const;
const hitMat = new THREE.MeshBasicMaterial({ visible: false });

const box = (w: number, h: number, d: number, color: number, outline: number | false = 0.02): THREE.Mesh => mesh(new THREE.BoxGeometry(w, h, d), color, { outline });

/** A market stall: a wooden counter with produce crates under a striped awning. */
const stall = (): THREE.Group => {
  const g = new THREE.Group();
  const counter = box(1.5, 0.8, 0.75, C.wood);
  counter.position.y = 0.4;
  g.add(counter);
  const top = box(1.6, 0.07, 0.85, C.woodDark);
  top.position.y = 0.83;
  g.add(top);
  for (const sx of [-1, 1]) {
    const post = box(0.08, 1.9, 0.08, C.woodDark, 0.015);
    post.position.set(sx * 0.72, 0.95, -0.32);
    g.add(post);
  }
  for (let i = 0; i < 5; i++) {
    const stripe = box(0.33, 0.06, 1.05, i % 2 === 0 ? C.red : C.cream, 0.012);
    stripe.position.set(-0.66 + i * 0.33, 1.95, 0.05);
    stripe.rotation.x = 0.28;
    g.add(stripe);
  }
  for (const [x, color] of [[-0.45, C.tomato], [0, C.green], [0.45, C.gold]] as const) {
    const crate = box(0.38, 0.16, 0.34, C.wood, 0.012);
    crate.position.set(x, 0.94, 0.05);
    g.add(crate);
    for (const dx of [-0.08, 0.08]) {
      const fruit = mesh(new THREE.SphereGeometry(0.08, 10, 8), color, { outline: 0.012 });
      fruit.position.set(x + dx, 1.06, 0.05);
      g.add(fruit);
    }
  }
  return g;
};

/** A round-topped mailbox on a post, flag up: friends are a letter away. */
const mailbox = (): THREE.Group => {
  const g = new THREE.Group();
  const post = box(0.12, 0.95, 0.12, C.woodDark, 0.015);
  post.position.y = 0.47;
  g.add(post);
  const body = box(0.42, 0.32, 0.62, C.blue);
  body.position.y = 1.08;
  g.add(body);
  const roof = mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.62, 16, 1, false, 0, Math.PI), C.blue, { outline: 0.02 });
  roof.rotation.set(Math.PI / 2, 0, Math.PI / 2);
  roof.position.y = 1.24;
  g.add(roof);
  const flagPole = box(0.04, 0.4, 0.04, C.red, false);
  flagPole.position.set(0.24, 1.3, -0.1);
  const flag = box(0.04, 0.14, 0.22, C.red, 0.01);
  flag.position.set(0.24, 1.44, 0.0);
  g.add(flagPole, flag);
  return g;
};

const v3 = (p: { x: number; z: number }): THREE.Vector3 => new THREE.Vector3(p.x, 0, p.z);

const addHit = (hits: THREE.Group, id: PlaceId, size: [number, number, number], at: THREE.Vector3): void => {
  const h = new THREE.Mesh(new THREE.BoxGeometry(...size), hitMat);
  h.position.copy(at);
  h.userData['place'] = id;
  hits.add(h);
};

/**
 * The yard's places in the town (`town-layout.ts`): the burger place's door on the main street;
 * across it the market square with the market stall and the mailbox (play together) around the
 * fountain; the farm (beds, barn) behind its fence; the pizza place next door.
 *
 * @remarks
 * - **Spots, not routes** (2026-11-27, "walk anywhere"): each place has the spot the chef stands on;
 *   the walking grid (`NAV`) finds the way from wherever the chef is.
 * - The cookbook moved into the burger place (its card); the square's reading stand is gone.
 */
export const buildYard = (): Yard => {
  const root = new THREE.Group();
  const hits = new THREE.Group();
  hits.userData['dynamic'] = true;
  const stallAt = SQUARE.stall;
  const mailAt = SQUARE.mailbox;
  const s = stall();
  s.position.copy(stallAt);
  s.rotation.y = -Math.PI / 2;
  const m = mailbox();
  m.position.copy(mailAt);
  m.rotation.y = Math.PI / 2;
  s.userData['prop'] = 'market stall';
  m.userData['prop'] = 'mailbox';
  root.add(s, m);
  addHit(hits, 'shop', [1.2, 2.2, 1.7], stallAt.clone().setY(1.1));
  addHit(hits, 'mail', [1.0, 1.7, 0.9], mailAt.clone().setY(0.85));
  // Benches: a tap sits the chef down (userData.bench = its index in BENCHES).
  BENCHES.forEach((b, i) => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.0), hitMat);
    h.position.set(b.x, 0.55, b.z);
    h.rotation.y = b.rot;
    h.userData['bench'] = i;
    hits.add(h);
  });
  addHit(hits, 'pizza', [PIZZA.x1 - PIZZA.x0, 3.2, PIZZA.z1 - PIZZA.z0], new THREE.Vector3((PIZZA.x0 + PIZZA.x1) / 2, 1.6, (PIZZA.z0 + PIZZA.z1) / 2));
  addHit(hits, 'farm', [3.0, 3.4, 3.0], FARM.barn.clone().setY(1.6));
  addHit(hits, 'station', [4.2, 3.4, 2.6], v3(stationWorld(STATION.house.x, STATION.house.z)).setY(1.7));
  addHit(hits, 'diner', [DINER.x1 - DINER.x0, 4.4, DINER.z1 - DINER.z0], new THREE.Vector3((DINER.x0 + DINER.x1) / 2, 2.2, (DINER.z0 + DINER.z1) / 2));
  const places: Place[] = [
    { id: 'diner', spot: DINER.door.clone(), faces: new THREE.Vector3(DINER.door.x, 0, 0), label: new THREE.Vector3(DINER.door.x, 5.2, DINER.z1) },
    { id: 'shop', spot: new THREE.Vector3(stallAt.x - 1.05, 0, stallAt.z), faces: stallAt, label: stallAt.clone().setY(2.6) },
    { id: 'mail', spot: new THREE.Vector3(mailAt.x + 0.75, 0, mailAt.z), faces: mailAt, label: mailAt.clone().setY(1.9) },
    { id: 'pizza', spot: PIZZA.spot.clone(), faces: new THREE.Vector3(PIZZA.spot.x, 0, 0), label: new THREE.Vector3(PIZZA.spot.x, 3.8, PIZZA.body.z1) },
    { id: 'farm', spot: new THREE.Vector3(FARM.barn.x + 1.9, 0, FARM.barn.z), faces: FARM.barn, label: FARM.barn.clone().setY(3.6) },
    { id: 'station', spot: v3(stationWorld(0.2, 0.0)), faces: v3(stationWorld(0.2, STATION.rail)), label: v3(stationWorld(STATION.house.x, STATION.house.z)).setY(4.4) },
  ];
  return { root, hits, places };
};
