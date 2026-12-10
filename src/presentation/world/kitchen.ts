import * as THREE from 'three';
import { C, mesh, toon } from '@presentation/world/materials';
import { itemModel, plateModel } from '@presentation/world/food';
import type { Ing } from '@domain/rules';
import { stationMark } from '@presentation/world/station-mark';
import { pottedPlant } from '@presentation/world/plants';
import { buildDining } from '@presentation/world/dining';
import { packCrate, packExtras, packJars } from '@presentation/world/kitchen-props';
import { KITCHEN_COL, buildKitchenShell } from '@presentation/world/kitchen-shell';
import { buildKitchenDecor } from '@presentation/world/kitchen-decor';
import { buildOven, buildPeel } from '@presentation/world/oven';
import { buildPizzaDecor } from '@presentation/world/pizza-decor';
import { buildPizzaRoom } from '@presentation/world/pizza-room';
import { mergeStatic } from '@presentation/world/merge-static';
import type { StationKind } from '@domain/kitchen/station-state';
import type { Place } from '@domain/places';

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
  /** Soft roles: a ring around the station in the colour of the cook working here (co-op only). */
  readonly mark?: THREE.Mesh;
}

export interface Kitchen {
  readonly root: THREE.Group;
  /** The open restaurant's stations (shared board and bin + its own set); `usePlace` swaps them in place. */
  readonly stations: Station[];
  /** Each restaurant's own crates, grills or ovens and plates, in a group shown only while it is open. */
  readonly sets: Readonly<Record<Place, { readonly group: THREE.Group; readonly stations: readonly Station[] }>>;
  place: Place;
  /** Customer spots (where guests stand) and the chef's serving spots. */
  readonly seats: { readonly spot: THREE.Vector3; readonly approach: THREE.Vector3 }[];
  /** Floor area the camera must show. */
  readonly bounds: THREE.Box3;
}

const COUNTER_H = 0.9;
const hitMat = new THREE.MeshBasicMaterial({ visible: false });


const box = (w: number, h: number, d: number, color: number, outline: number | false = 0.03): THREE.Mesh => mesh(new THREE.BoxGeometry(w, h, d), color, { outline });

type Face = 'z+' | 'z-' | 'x+' | 'x-';

/** A counter: a blue cabinet with doors and round knobs on `face` (the cook's side), a honey-wood top. */
const counter = (w: number, d: number, face: Face): THREE.Group => {
  const g = new THREE.Group();
  const base = box(w, COUNTER_H - 0.12, d, KITCHEN_COL.cabinet);
  base.position.y = (COUNTER_H - 0.12) / 2;
  g.add(base);
  // A thick, round-edged worktop (a thin slab read as a sharp blade).
  const top = box(w + 0.14, 0.14, d + 0.14, KITCHEN_COL.top);
  top.position.y = COUNTER_H - 0.07;
  g.add(top);
  const alongX = face === 'z+' || face === 'z-';
  const len = alongX ? w : d;
  const out = (alongX ? d : w) / 2 + 0.012;
  const sign = face === 'z+' || face === 'x+' ? 1 : -1;
  const n = Math.max(1, Math.round(len / 0.9));
  const step = len / n;
  for (let i = 0; i < n; i++) {
    const c = -len / 2 + step * (i + 0.5);
    const door = new THREE.Mesh(new THREE.BoxGeometry(alongX ? step - 0.1 : 0.02, 0.5, alongX ? 0.02 : step - 0.1), toon(KITCHEN_COL.panel));
    const knob = mesh(new THREE.SphereGeometry(0.045, 12, 8), KITCHEN_COL.knob, { outline: 0.01 });
    if (alongX) {
      door.position.set(c, 0.42, sign * out);
      knob.position.set(c, 0.6, sign * (out + 0.03));
    } else {
      door.position.set(sign * out, 0.42, c);
      knob.position.set(sign * (out + 0.03), 0.6, c);
    }
    g.add(door, knob);
  }
  const kick = new THREE.Mesh(new THREE.BoxGeometry(alongX ? w - 0.04 : 0.02, 0.1, alongX ? 0.02 : d - 0.04), toon(KITCHEN_COL.kick));
  if (alongX) kick.position.set(0, 0.05, sign * (out - 0.004));
  else kick.position.set(sign * (out - 0.004), 0.05, 0);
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
  return { ...s, slot, hit, ...(s.kind === 'trash' ? {} : { mark: stationMark(root, s.top) }) };
};

/** Builds the diner diorama: floor, walls, window, counters, stations, the service counter and the dining room. */
export const buildKitchen = (): Kitchen => {
  const root = new THREE.Group();
  const stations: Station[] = [];

  // The room: warm tiles, low teal walls, a curtained window, the hood (`kitchen-shell.ts`).
  const burger = { group: new THREE.Group(), stations: [] as Station[] };
  const pizza = { group: new THREE.Group(), stations: [] as Station[] };
  buildKitchenShell(root, burger.group);
  buildPeel(pizza.group, 2.25, 1.55, -3.83);
  buildPizzaRoom(pizza.group);
  // The dining room past the service counter: floor, tables (`dining.ts`).
  buildDining(root);

  // Shelf with jars.
  // A little shelf on two brackets standing on the back wall, over the crates.
  const shelf = box(2.2, 0.08, 0.4, KITCHEN_COL.top);
  shelf.position.set(-3.75, 1.75, -3.85);
  root.add(shelf);
  for (const dx of [-0.85, 0.85]) {
    const post = box(0.08, 0.36, 0.08, C.woodDark, false);
    post.position.set(-3.75 + dx, 1.53, -3.91);
    root.add(post);
  }
  if (!packJars(root, 1.79, -4.53)) [0xe85d4a, 0x7cc96a, 0xffc93c, 0x8fb8d9].forEach((c, i) => {
    const jar = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.36, 14), c, { outline: 0.02 });
    jar.position.set(-4.53 + i * 0.52, 1.97, -3.85);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 14), toon(C.woodDark));
    lid.position.y = 0.2;
    jar.add(lid);
    root.add(jar);
  });
  // Back counter: crates and grills.
  const back = counter(8.4, 1, 'z+');
  back.position.set(-0.3, 0, -3.45);
  root.add(back);
  const topY = COUNTER_H;
  const backZ = -3.45;
  let set = burger;
  const crate = (x: number, ing: Ing, color: number): void => {
    if (!packCrate(set.group, x, ing, topY, backZ)) crateShape(x, ing, color);
    set.stations.push(makeStation(set.group, { id: `crate-${ing}`, kind: 'crate', ing, top: new THREE.Vector3(x, topY + 0.32, backZ), approach: new THREE.Vector3(x, 0, backZ + 1.05) }));
  };
  const crateShape = (x: number, ing: Ing, color: number): void => {
    const root = set.group;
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
  };
  crate(-3.9, 'bun', C.wood);
  crate(-2.8, 'patty', 0xa9c6dd);
  crate(-1.7, 'cheese', C.wood);
  crate(-0.6, 'lettuce', C.wood);
  crate(0.5, 'tomato', C.wood);

  const grill = (x: number, n: number): void => {
    const root = set.group;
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
    for (const dx of [-0.2, 0.2]) {
      const knob = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 14), 0xfff1de, { outline: 0.015 });
      knob.rotation.x = Math.PI / 2;
      knob.position.set(x + dx, topY + 0.06, backZ + 0.43);
      root.add(knob);
    }
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0x7dff8a }));
    led.position.set(x, topY + 0.07, backZ + 0.43);
    root.add(led);
    set.stations.push(makeStation(root, { id: `grill-${n}`, kind: 'grill', top: new THREE.Vector3(x, topY + 0.2, backZ), approach: new THREE.Vector3(x, 0, backZ + 1.05), glow }));
  };
  grill(1.7, 1);
  grill(2.8, 2);
  // The pizza place: dough, sauce, cheese, mushrooms and peppers in the crates, two ovens for the grills.
  set = pizza;
  crate(-3.9, 'dough', C.wood);
  crate(-2.8, 'sauce', 0xa9c6dd);
  crate(-1.7, 'cheese', C.wood);
  crate(-0.6, 'mushroom', C.wood);
  crate(0.5, 'pepper', C.wood);
  for (const [i, x] of [1.7, 2.8].entries()) {
    const oven = buildOven(pizza.group, x, topY, backZ);
    pizza.stations.push(makeStation(pizza.group, { id: `oven-${i + 1}`, kind: 'oven', top: oven.top, approach: new THREE.Vector3(x, 0, backZ + 1.05), glow: oven.glow }));
  }
  // Ketchup and mustard at the burger place; checked cloths, pizza boxes, oil and basil at the pizza place.
  packExtras(burger.group, COUNTER_H);
  buildPizzaDecor(pizza.group, COUNTER_H);
  // Cute little things: a coffee machine, mugs, utensils, herbs, a pot and a kettle (`kitchen-decor.ts`).
  buildKitchenDecor(root, COUNTER_H);

  // Left counter: cutting board.
  const left = counter(1, 3.2, 'x+');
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
  const plant = pottedPlant(0.62, C.wallTrim, 6);
  plant.position.set(-4.45, topY, 0.1);
  root.add(plant);

  // Trash bin by the left wall.
  const bin = mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.26, 0), new THREE.Vector2(0.3, 0.05), new THREE.Vector2(0.33, 0.66), new THREE.Vector2(0.3, 0.68)], 28), 0xe0483e);
  bin.position.set(-4.4, 0, 2.2);
  const lid = mesh(new THREE.SphereGeometry(0.35, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0xc23a32, { outline: 0.02 });
  lid.scale.y = 0.3;
  lid.position.set(-4.4, 0.67, 2.2);
  const knob = mesh(new THREE.SphereGeometry(0.06, 14, 10), 0xfff1de, { outline: 0.012 });
  knob.position.set(-4.4, 0.78, 2.2);
  root.add(bin, lid, knob);
  stations.push(makeStation(root, { id: 'trash', kind: 'trash', top: new THREE.Vector3(-4.4, 0.8, 2.2), approach: new THREE.Vector3(-3.5, 0, 2.2) }));

  // Centre island with two plates.
  const island = counter(2.6, 0.9, 'z-');
  island.position.set(0, 0, 0.45);
  root.add(island);
  // Two plates at the burger place; three at the pizza place, where a plate waits in the oven.
  for (const [s, xs] of [[burger, [-0.6, 0.6]], [pizza, [-0.85, 0, 0.85]]] as const) {
    for (const [i, x] of xs.entries()) {
      const st = makeStation(s.group, { id: `plate-${i + 1}`, kind: 'plate', top: new THREE.Vector3(x, topY + 0.03, 0.45), approach: new THREE.Vector3(x, 0, -0.5), hitSize: [xs.length > 2 ? 0.85 : 1.1, 1.6, 1.3] });
      st.slot.add(plateModel([]));
      s.stations.push(st);
    }
  }

  // Service counter on the right with the dining room behind it.
  const service = counter(0.8, 6.4, 'x-');
  service.position.set(4.0, 0, -0.1);
  root.add(service);
  // Seats spread along the whole counter so guests (and their order bubbles) never crowd.
  // Seats 3 and 4 are the café tables' outer chairs; only a 3–4 cook co-op day seats guests there.
  const seats = [
    ...[-2.6, 0.0, 2.6].map((z) => ({ spot: new THREE.Vector3(5.05, 0, z), approach: new THREE.Vector3(3.15, 0, z) })),
    ...[-1.92, 1.92].map((z) => ({ spot: new THREE.Vector3(5.85, 0, z), approach: new THREE.Vector3(3.15, 0, z) })),
  ];

  const bounds = new THREE.Box3(new THREE.Vector3(-5.2, 0, -4.2), new THREE.Vector3(6.9, 2.4, 3.8));
  // Each set merges on its own (station slots stay live), then the whole set is kept out of the room's merge.
  for (const s of [burger, pizza]) {
    for (const st of s.stations) st.slot.userData['dynamic'] = true;
    mergeStatic(s.group);
    s.group.userData['dynamic'] = true;
    root.add(s.group);
  }
  // `stations` holds only the shared board and bin here; starting as 'pizza' makes usePlace keep them all.
  const k: Kitchen = { root, stations, seats, bounds, sets: { burger, pizza }, place: 'pizza' };
  usePlace(k, 'burger');
  return k;
};

/**
 * Opens one restaurant in the kitchen: shows its set, hides the other, and swaps the station list
 * in place (code holding `kitchen.stations` sees the change). The board and the bin are shared.
 */
export const usePlace = (k: Kitchen, place: Place): void => {
  const shared = k.stations.filter((s) => !k.sets[k.place].stations.includes(s));
  k.place = place;
  k.sets.burger.group.visible = place === 'burger';
  k.sets.pizza.group.visible = place === 'pizza';
  k.stations.length = 0;
  k.stations.push(...shared, ...k.sets[place].stations);
};
