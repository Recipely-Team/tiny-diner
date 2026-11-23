import * as THREE from 'three';
import { C, mesh, toon } from './materials';
import { itemModel, plateModel } from './food';
import type { Ing } from '../game/rules';

export type StationKind = 'crate' | 'grill' | 'board' | 'plate' | 'trash';

/** A place the chef can walk to and use. Game state lives in `diner.ts`; this is the 3D side. */
export interface Station {
  readonly id: string;
  readonly kind: StationKind;
  readonly ing?: Ing;
  /** Where items sit (top surface). */
  readonly top: THREE.Vector3;
  /** Where the chef stands to use it. */
  readonly approach: THREE.Vector3;
  /** Group showing what is on the station. */
  readonly slot: THREE.Group;
  /** Invisible, generous tap target. */
  readonly hit: THREE.Mesh;
  /** Optional glow (grill heat). */
  readonly glow?: THREE.Mesh;
}

export interface Kitchen {
  readonly root: THREE.Group;
  readonly stations: Station[];
  /** Customer spots (where guests stand) and the chef's serving spots. */
  readonly seats: { readonly spot: THREE.Vector3; readonly approach: THREE.Vector3 }[];
  /** Floor area the camera must show. */
  readonly bounds: THREE.Box3;
}

const COUNTER_H = 0.9;
const hitMat = new THREE.MeshBasicMaterial({ visible: false });

const box = (w: number, h: number, d: number, color: number, outline: number | false = 0.03): THREE.Mesh => mesh(new THREE.BoxGeometry(w, h, d), color, { outline });

/** A counter block with a wooden top. */
const counter = (w: number, d: number): THREE.Group => {
  const g = new THREE.Group();
  const base = box(w, COUNTER_H - 0.08, d, C.counter);
  base.position.y = (COUNTER_H - 0.08) / 2;
  g.add(base);
  const top = box(w + 0.08, 0.08, d + 0.08, C.counterTop);
  top.position.y = COUNTER_H - 0.04;
  g.add(top);
  const kick = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.1, 0.02), toon(C.woodDark));
  kick.position.set(0, 0.05, d / 2 + 0.005);
  g.add(kick);
  return g;
};

const makeStation = (root: THREE.Group, s: Omit<Station, 'slot' | 'hit'> & { hitSize?: [number, number, number] }): Station => {
  const slot = new THREE.Group();
  slot.position.copy(s.top);
  root.add(slot);
  const [hw, hh, hd] = s.hitSize ?? [1.05, 1.6, 1.05];
  const hit = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, hd), hitMat);
  hit.position.set(s.top.x, s.top.y - 0.2, s.top.z);
  hit.userData['station'] = s.id;
  root.add(hit);
  return { ...s, slot, hit };
};

/** Builds the diner diorama: floor, walls, window, counters, stations, the service counter and the street. */
export const buildKitchen = (): Kitchen => {
  const root = new THREE.Group();
  const stations: Station[] = [];

  // Floor: warm checker tiles.
  // Instanced: two draw calls for 72 tiles (phones care about draw calls more than triangles).
  const tileGeo = new THREE.BoxGeometry(1, 0.1, 1);
  const tilesA = new THREE.InstancedMesh(tileGeo, toon(C.floorA), 36);
  const tilesB = new THREE.InstancedMesh(tileGeo, toon(C.floorB), 36);
  let ia = 0;
  let ib = 0;
  const mtx = new THREE.Matrix4();
  for (let x = -5; x < 4; x++) {
    for (let z = -4; z < 4; z++) {
      mtx.makeTranslation(x + 0.5, -0.05, z + 0.5);
      if ((x + z) % 2 === 0) tilesA.setMatrixAt(ia++, mtx);
      else tilesB.setMatrixAt(ib++, mtx);
    }
  }
  tilesA.count = ia;
  tilesB.count = ib;
  tilesA.receiveShadow = true;
  tilesB.receiveShadow = true;
  root.add(tilesA, tilesB);
  // Street outside the service counter.
  const street = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 8), toon(0xd9d2c5));
  street.position.set(5.3, -0.06, 0);
  street.receiveShadow = true;
  root.add(street);
  for (let z = -3.5; z < 4; z += 1) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.085, 0.04), toon(0xc6bdae));
    line.position.set(5.3, -0.06, z);
    root.add(line);
  }

  // Walls with a coloured trim band.
  const backWall = box(10.2, 2.7, 0.2, C.wall, false);
  backWall.position.set(-0.4, 1.35, -4.1);
  const leftWall = box(0.2, 2.7, 8.2, C.wall, false);
  leftWall.position.set(-5.1, 1.35, 0);
  root.add(backWall, leftWall);
  const trimB = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.9, 0.04), toon(0xbfe6d0));
  trimB.position.set(-0.4, 0.45, -3.98);
  const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 8.2), toon(0xbfe6d0));
  trimL.position.set(-4.98, 0.45, 0);
  const stripeB = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.08, 0.05), toon(C.wallTrim));
  stripeB.position.set(-0.4, 0.92, -3.97);
  const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 8.2), toon(C.wallTrim));
  stripeL.position.set(-4.97, 0.92, 0);
  root.add(trimB, trimL, stripeB, stripeL);

  // Window on the left wall with sky and a plant on the sill.
  const win = new THREE.Group();
  const frame = box(0.12, 1.3, 1.9, C.wood);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.1), new THREE.MeshBasicMaterial({ color: C.sky }));
  sky.rotation.y = Math.PI / 2;
  sky.position.x = 0.07;
  const sun = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), new THREE.MeshBasicMaterial({ color: 0xffe28a }));
  sun.rotation.y = Math.PI / 2;
  sun.position.set(0.08, 0.25, 0.45);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 0.06), toon(C.wood));
  bar.position.x = 0.09;
  const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 1.75), toon(C.wood));
  bar2.position.x = 0.09;
  win.add(frame, sky, sun, bar, bar2);
  win.position.set(-4.98, 1.75, 1.8);
  root.add(win);

  // Chalkboard menu on the back wall.
  const board = box(1.6, 1, 0.08, 0x3b4a3f);
  board.position.set(-0.6, 1.85, -3.97);
  const boardFrame = box(1.72, 1.12, 0.05, C.wood, false);
  boardFrame.position.set(-0.6, 1.85, -4.0);
  root.add(boardFrame, board);
  for (let i = 0; i < 3; i++) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.9 - i * 0.15, 0.05, 0.01), new THREE.MeshBasicMaterial({ color: 0xf2efe6 }));
    line.position.set(-0.6 - i * 0.05, 2.05 - i * 0.22, -3.92);
    root.add(line);
  }
  // Shelf with jars.
  const shelf = box(2.2, 0.08, 0.4, C.wood);
  shelf.position.set(2.3, 1.75, -3.82);
  root.add(shelf);
  [0xe85d4a, 0x7cc96a, 0xffc93c, 0x8fb8d9].forEach((c, i) => {
    const jar = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.36, 14), c, { outline: 0.02 });
    jar.position.set(1.5 + i * 0.52, 1.97, -3.8);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 14), toon(C.woodDark));
    lid.position.y = 0.2;
    jar.add(lid);
    root.add(jar);
  });
  // Back counter: crates and grills.
  const back = counter(8.4, 1);
  back.position.set(-0.3, 0, -3.45);
  root.add(back);
  const topY = COUNTER_H;
  const backZ = -3.45;
  const crate = (x: number, ing: Ing, color: number): void => {
    const c = box(0.86, 0.3, 0.72, color);
    c.position.set(x, topY + 0.15, backZ);
    root.add(c);
    const label = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.02), toon(0xfff6e0));
    label.position.set(x, topY + 0.15, backZ + 0.37);
    root.add(label);
    for (const [dx, dz] of [[-0.18, -0.1], [0.18, 0.08]] as const) {
      const it = itemModel({ ing, state: 'raw' });
      it.position.set(x + dx, topY + 0.34, backZ + dz);
      it.scale.setScalar(0.85);
      root.add(it);
    }
    stations.push(makeStation(root, { id: `crate-${ing}`, kind: 'crate', ing, top: new THREE.Vector3(x, topY + 0.32, backZ), approach: new THREE.Vector3(x, 0, backZ + 1.05) }));
  };
  crate(-3.9, 'bun', C.wood);
  crate(-2.8, 'patty', 0xa9c6dd);
  crate(-1.7, 'cheese', C.wood);
  crate(-0.6, 'lettuce', C.wood);
  crate(0.5, 'tomato', C.wood);

  const grill = (x: number, n: number): void => {
    const body = box(0.95, 0.12, 0.8, C.steelDark);
    body.position.set(x, topY + 0.06, backZ);
    root.add(body);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.02, 0.62), new THREE.MeshBasicMaterial({ color: 0xff6b3d, transparent: true, opacity: 0 }));
    glow.position.set(x, topY + 0.125, backZ);
    root.add(glow);
    for (let i = -3; i <= 3; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.66), toon(0x3a3f45));
      bar.position.set(x + i * 0.11, topY + 0.14, backZ);
      root.add(bar);
    }
    const knob = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), C.red, { outline: 0.015 });
    knob.rotation.x = Math.PI / 2;
    knob.position.set(x, topY + 0.06, backZ + 0.42);
    root.add(knob);
    stations.push(makeStation(root, { id: `grill-${n}`, kind: 'grill', top: new THREE.Vector3(x, topY + 0.2, backZ), approach: new THREE.Vector3(x, 0, backZ + 1.05), glow }));
  };
  grill(1.7, 1);
  grill(2.8, 2);

  // Left counter: cutting board.
  const left = counter(1, 3.2);
  left.position.set(-4.45, 0, -1.1);
  root.add(left);
  const cut = box(0.75, 0.06, 0.9, 0xe3b27a, 0.02);
  cut.position.set(-4.45, topY + 0.03, -1.4);
  root.add(cut);
  const knife = new THREE.Group();
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.4), toon(C.steel));
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.16), toon(C.woodDark));
  handle.position.z = 0.27;
  knife.add(blade, handle);
  knife.position.set(-4.12, topY + 0.08, -1.4);
  root.add(knife);
  stations.push(makeStation(root, { id: 'board', kind: 'board', top: new THREE.Vector3(-4.45, topY + 0.08, -1.4), approach: new THREE.Vector3(-3.45, 0, -1.4) }));
  // A potted plant at the end of the left counter.
  const pot = mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.3, 14), C.wallTrim, { outline: 0.02 });
  pot.position.set(-4.45, topY + 0.15, 0.1);
  const leaves = mesh(new THREE.IcosahedronGeometry(0.3, 1), C.green, { outline: 0.02 });
  leaves.position.set(-4.45, topY + 0.5, 0.1);
  root.add(pot, leaves);

  // Trash bin by the left wall.
  const bin = mesh(new THREE.CylinderGeometry(0.32, 0.27, 0.7, 18), 0x8fb8d9);
  bin.position.set(-4.4, 0.35, 2.2);
  const lid = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 18), 0x6f99bd, { outline: 0.02 });
  lid.position.set(-4.4, 0.73, 2.2);
  root.add(bin, lid);
  stations.push(makeStation(root, { id: 'trash', kind: 'trash', top: new THREE.Vector3(-4.4, 0.8, 2.2), approach: new THREE.Vector3(-3.5, 0, 2.2) }));

  // Centre island with two plates.
  const island = counter(2.6, 0.9);
  island.position.set(0, 0, 0.45);
  root.add(island);
  for (const [i, x] of [-0.6, 0.6].entries()) {
    const st = makeStation(root, { id: `plate-${i + 1}`, kind: 'plate', top: new THREE.Vector3(x, topY + 0.03, 0.45), approach: new THREE.Vector3(x, 0, -0.5), hitSize: [1.1, 1.6, 1.3] });
    st.slot.add(plateModel([]));
    stations.push(st);
  }

  // Service counter on the right with the street behind it.
  const service = counter(0.8, 6.4);
  service.position.set(4.0, 0, -0.1);
  root.add(service);
  // Seats spread along the whole counter so guests (and their order bubbles) never crowd.
  // Seats 3 and 4 are the café tables' outer chairs; only a 3–4 cook co-op day seats guests there.
  const seats = [
    ...[-2.6, 0.0, 2.6].map((z) => ({ spot: new THREE.Vector3(5.05, 0, z), approach: new THREE.Vector3(3.15, 0, z) })),
    ...[-1.92, 1.92].map((z) => ({ spot: new THREE.Vector3(5.85, 0, z), approach: new THREE.Vector3(3.15, 0, z) })),
  ];

  // A café terrace on the street: round tables with chairs between the guest spots (no parasols —
  // they hid guests and order bubbles).
  for (const z of [-1.3, 1.3]) {
    const t = new THREE.Group();
    const top = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 20), 0xfff6ea, { outline: 0.02 });
    top.position.y = 0.62;
    const leg = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 8), C.woodDark, { outline: false });
    leg.position.y = 0.31;
    const foot = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 14), C.woodDark, { outline: 0.015 });
    foot.position.y = 0.02;
    t.add(top, leg, foot);
    for (const dz of [-0.62, 0.62]) {
      const seat = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 14), C.wallTrim, { outline: 0.015 });
      seat.position.set(0, 0.4, dz);
      const sl = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.4, 6), C.woodDark, { outline: false });
      sl.position.set(0, 0.2, dz);
      const back = mesh(new THREE.BoxGeometry(0.34, 0.32, 0.05), C.wallTrim, { outline: 0.015 });
      back.position.set(0, 0.6, dz + Math.sign(dz) * 0.18);
      t.add(seat, sl, back);
    }
    const flowers = mesh(new THREE.SphereGeometry(0.1, 10, 8), z < 0 ? 0xff8a3d : 0x7fcfae, { outline: 0.015 });
    flowers.position.y = 0.72;
    t.add(flowers);
    t.position.set(5.85, 0, z);
    root.add(t);
  }

  const bounds = new THREE.Box3(new THREE.Vector3(-5.2, 0, -4.2), new THREE.Vector3(6.3, 2.4, 3.8));
  return { root, stations, seats, bounds };
};
