import * as THREE from 'three';
import { mesh } from '@presentation/world/materials';
import { STATION } from '@presentation/world/town-layout';
import { painted } from '@presentation/world/textures';
import { buildStationDecor } from '@presentation/world/station-decor';
import { SW } from '@presentation/world/swedish-parts';
import { STATION_COLORS, buildStationHouse } from '@presentation/world/station-house';

/**
 * The little railway station south of the town (owner 2026-11-28: "you can make a train station
 * too — I haven't seen a train yet"): a stone platform with a yellow edge and a ramp at the town
 * end, a striped canopy, a cream station house with a red roof, a clock and a name board, benches,
 * lamps and flower tubs. The train stops here (`train.ts`); the chef walks up the ramp to watch.
 * 2026-12-10 (owner: "Swedish historical … cute"; concept `docs/concepts/station.jpg`): the house is
 * a sage-green plank station with white corner boards, a red-brown metal roof and a carved centre
 * gable on each side; the towers, shelters and canopy share its colours.
 *
 * @remarks Built in the platform's own frame (x along the rails, +z toward them) and turned to
 * the line (`STATION.yaw`); `valley.ts` uses the same frame for walking and standing on it.
 */
const { cream: CREAM, red: RED } = STATION_COLORS;
const WOOD = 0x9c5b2c;

/** A lamp post with a warm lantern. */
const lamp = (): THREE.Group => {
  const g = new THREE.Group();
  const post = mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.2, 8), 0x2d2a33, { outline: 0.012 });
  post.position.y = 1.1;
  const head = mesh(new THREE.BoxGeometry(0.26, 0.32, 0.26), 0xffe08a, { outline: 0.015 });
  head.position.y = 2.32;
  const cap = mesh(new THREE.ConeGeometry(0.22, 0.18, 4), 0x2d2a33, { outline: 0.012 });
  cap.rotation.y = Math.PI / 4;
  cap.position.y = 2.56;
  g.add(post, head, cap);
  return g;
};

/** A platform bench. */
const bench = (): THREE.Group => {
  const g = new THREE.Group();
  const seat = mesh(new THREE.BoxGeometry(1.2, 0.08, 0.38), WOOD, { outline: 0.015 });
  seat.position.y = 0.42;
  const back = mesh(new THREE.BoxGeometry(1.2, 0.34, 0.06), WOOD, { outline: 0.015 });
  back.position.set(0, 0.66, -0.17);
  g.add(seat, back);
  for (const x of [-0.5, 0.5]) {
    const leg = mesh(new THREE.BoxGeometry(0.07, 0.42, 0.32), 0x2d2a33, { outline: false });
    leg.position.set(x, 0.21, 0);
    g.add(leg);
  }
  return g;
};

/** A stair tower: a cream block with a red cap and little windows (the footbridge rises from it). */
const tower = (h: number): THREE.Group => {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(1.2, h, 1.2), CREAM, { outline: 0.025 });
  body.position.y = h / 2;
  const cap = mesh(new THREE.ConeGeometry(1.05, 0.7, 4), RED, { outline: 0.025 });
  cap.rotation.y = Math.PI / 4;
  cap.position.y = h + 0.35;
  const door = mesh(new THREE.BoxGeometry(0.55, 1.05, 0.06), WOOD, { outline: 0.015 });
  door.position.set(0, 0.53, 0.62);
  g.add(body, cap, door);
  for (const y of [1.6, 2.6]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({ color: 0xffd98a }));
    win.position.set(0.61, y, 0);
    win.rotation.y = Math.PI / 2;
    g.add(win);
  }
  return g;
};

/**
 * The covered footbridge over the rails (owner: "there might be a bridge for that — it would add
 * more detail"): a stair tower on each platform and an enclosed span between them, high over the
 * train, cream walls with lit windows under a red roof.
 */
const overpass = (x: number, z0: number, z1: number, top: number): THREE.Group => {
  const g = new THREE.Group();
  const h = 3.6;
  for (const z of [z0, z1]) {
    const t = tower(h);
    t.position.set(x, top, z);
    t.rotation.y = z === z0 ? 0 : Math.PI;
    g.add(t);
  }
  const len = z1 - z0 - 1.2;
  const mid = (z0 + z1) / 2;
  const floor = mesh(new THREE.BoxGeometry(1.1, 0.16, len), WOOD, { outline: 0.02 });
  floor.position.set(x, top + h - 0.75, mid);
  const roof = mesh(new THREE.BoxGeometry(1.4, 0.14, len + 0.2), RED, { outline: 0.02 });
  roof.position.set(x, top + h + 0.25, mid);
  g.add(floor, roof);
  for (const side of [-1, 1]) {
    const wall = mesh(new THREE.BoxGeometry(0.1, 0.95, len), CREAM, { outline: 0.015 });
    wall.position.set(x + side * 0.55, top + h - 0.2, mid);
    g.add(wall);
    for (let k = 0; k < 3; k++) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.4), new THREE.MeshBasicMaterial({ color: 0xffd98a }));
      win.position.set(x + side * 0.61, top + h - 0.15, z0 + 0.6 + ((k + 0.5) * len) / 3);
      win.rotation.y = side * Math.PI / 2;
      g.add(win);
    }
  }
  return g;
};

/** The far platform across the rails: deck, yellow edge, a little shelter, a bench and a lamp. */
const farPlatform = (z: number): THREE.Group => {
  const g = new THREE.Group();
  const { len, depth, top } = STATION;
  const deck = mesh(new THREE.BoxGeometry(len - 2, top, depth), 0xe6d8c0, { outline: 0.02 });
  deck.position.set(0.5, top / 2, z);
  const edge = mesh(new THREE.BoxGeometry(len - 2, 0.03, 0.18), 0xffd36b, { outline: false });
  edge.position.set(0.5, top + 0.015, z - depth / 2 + 0.12);
  g.add(deck, edge);
  // The shelter: a back wall and a sloping red roof on two posts.
  const back = mesh(new THREE.BoxGeometry(3.0, 1.9, 0.12), CREAM, { outline: 0.02 });
  back.position.set(0.2, top + 0.95, z + depth / 2 - 0.15);
  const roof = mesh(new THREE.BoxGeometry(3.3, 0.1, 1.5), RED, { outline: 0.02 });
  roof.position.set(0.2, top + 2.05, z + 0.25);
  roof.rotation.x = 0.18;
  g.add(back, roof);
  for (const px of [-1.2, 1.6]) {
    const post = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.95, 8), 0x3f7f6a, { outline: 0.01 });
    post.position.set(px, top + 0.97, z - 0.35);
    g.add(post);
  }
  const b = bench();
  b.position.set(0.2, top, z + 0.4);
  b.rotation.y = Math.PI;
  const l = lamp();
  l.position.set(-3.6, top, z + 0.6);
  g.add(b, l);
  return g;
};

/** The station, placed on the line; `name` is the word on its board. */
export const buildStation = (name: string): THREE.Group => {
  const root = new THREE.Group();
  const { len, depth, top, ramp } = STATION;
  // The platform: stone with a yellow safety edge on the rail side, a ramp at the town (west) end.
  const deckLen = len - ramp;
  // Stone paving on the deck (the street's painted cobbles, in a light sandy tint).
  const deck = new THREE.Mesh(new THREE.BoxGeometry(deckLen, top, depth), painted('cobble', deckLen / 2.2, depth / 2.2, 0xe6d8c0, 0xfff0dc));
  deck.receiveShadow = true;
  deck.position.set(ramp / 2, top / 2, 0);
  const edge = mesh(new THREE.BoxGeometry(deckLen, 0.03, 0.18), 0xffd36b, { outline: false });
  edge.position.set(ramp / 2, top + 0.015, depth / 2 - 0.12);
  // The ramp: a wedge from the ground up to the deck.
  const w = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(ramp, 0), new THREE.Vector2(ramp, top)]);
  const wedge = mesh(new THREE.ExtrudeGeometry(w, { depth, bevelEnabled: false }), 0xe6d8c0, { outline: 0.015 });
  wedge.position.set(-len / 2, 0, -depth / 2);
  root.add(deck, edge, wedge);
  // The canopy over the middle of the platform: four posts and a striped roof.
  for (const x of [-1.6, 3.4]) {
    for (const z of [-0.75, 0.92]) {
      const post = mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.3, 8), SW.trim, { outline: 0.012 });
      post.position.set(x, top + 1.15, z);
      root.add(post);
    }
  }
  for (let i = 0; i < 6; i++) {
    const stripe = mesh(new THREE.BoxGeometry(5.6 / 6, 0.1, 2.0), i % 2 === 0 ? RED : 0x7a3127, { outline: 0.012 });
    stripe.position.set(-1.9 + (i + 0.5) * (5.6 / 6), top + 2.35, 0.08);
    stripe.rotation.x = -0.12;
    root.add(stripe);
  }
  // Benches under the canopy, lamps at the ends, flower tubs.
  for (const x of [-0.8, 2.6]) {
    const b = bench();
    b.position.set(x, top, -0.62);
    root.add(b);
  }
  for (const [x, z] of [[-3.9, -0.7], [5.3, -0.85]] as const) {
    const l = lamp();
    l.position.set(x, top, z);
    root.add(l);
  }
  for (const [x, c] of [[-3.0, 0xff8fab], [1.0, 0xffc93c]] as const) {
    const tub = mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.34, 12), 0xc98a5a, { outline: 0.012 });
    tub.position.set(x, top + 0.17, -0.75);
    const flowers = mesh(new THREE.SphereGeometry(0.3, 10, 8), c, { outline: 0.012 });
    flowers.scale.y = 0.7;
    flowers.position.set(x, top + 0.45, -0.75);
    root.add(tub, flowers);
  }
  // Valance, flower baskets, the hanging clock, a luggage cart, the cupola (`station-decor.ts`).
  buildStationDecor(root, top);
  // The station house behind the platform (away from the rails).
  const h = buildStationHouse(name);
  h.position.set(STATION.house.x, 0, STATION.house.z);
  root.add(h);
  // Across the rails: the far platform, and the covered footbridge joining the two.
  const far = STATION.rail * 2;
  root.add(farPlatform(far), overpass(STATION.bridgeX, 0, far, top));
  root.position.set(STATION.x, 0, STATION.z);
  root.rotation.y = STATION.yaw;
  return root;
};
