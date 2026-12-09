import * as THREE from 'three';
import { mesh, toon } from '@presentation/world/materials';
import { STATION } from '@presentation/world/town-layout';

/**
 * The station's finishing touches (owner 2026-11-28: "just make it more aesthetic"): a scalloped
 * red-and-cream valance along the canopy, hanging flower baskets, a double-faced clock hanging
 * from the canopy, a luggage cart piled with suitcases, and a cupola with a weathervane on the
 * station house. Built in the platform's frame (`station.ts`).
 */
const RED = 0xe0534a;
const CREAM = 0xfff1dc;
const WOOD = 0x9c5b2c;
const IRON = 0x2d2a33;
const GOLD = 0xe9b949;

/** A basket of flowers hanging on a short chain. */
const basket = (): THREE.Group => {
  const g = new THREE.Group();
  const chain = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.35, 5), IRON, { outline: false });
  chain.position.y = -0.17;
  const bowl = mesh(new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), WOOD, { outline: 0.012 });
  bowl.position.y = -0.36;
  g.add(chain, bowl);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bloom = mesh(new THREE.SphereGeometry(0.08, 8, 6), [0xff8fab, 0xffd36b, 0xffffff][i % 3] ?? 0xffffff, { outline: 0.008 });
    bloom.position.set(Math.cos(a) * 0.16, -0.33, Math.sin(a) * 0.16);
    const leaf = mesh(new THREE.SphereGeometry(0.07, 7, 5), 0x5fae5a, { outline: false });
    leaf.scale.set(0.8, 1.8, 0.8);
    leaf.position.set(Math.cos(a + 0.5) * 0.2, -0.5, Math.sin(a + 0.5) * 0.2);
    g.add(bloom, leaf);
  }
  return g;
};

/** A round clock with two faces, hanging from a bracket. */
const clock = (): THREE.Group => {
  const g = new THREE.Group();
  const rod = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 6), IRON, { outline: false });
  rod.position.y = -0.15;
  const body = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.14, 22).rotateX(Math.PI / 2), IRON, { outline: 0.015 });
  body.position.y = -0.62;
  g.add(rod, body);
  for (const s of [-1, 1]) {
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.28, 22), toon(0xffffff));
    face.position.set(0, -0.62, s * 0.075);
    face.rotation.y = s > 0 ? 0 : Math.PI;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.01), toon(IRON));
    hand.position.set(0, -0.54, s * 0.085);
    const hand2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.01), toon(IRON));
    hand2.position.set(0.07, -0.62, s * 0.085);
    g.add(face, hand, hand2);
  }
  const ball = mesh(new THREE.SphereGeometry(0.05, 8, 6), GOLD, { outline: false });
  ball.position.y = -0.28;
  g.add(ball);
  return g;
};

/** A wooden luggage cart with a pile of suitcases and a hat box. */
const cart = (): THREE.Group => {
  const g = new THREE.Group();
  const bed = mesh(new THREE.BoxGeometry(0.75, 0.08, 0.5), WOOD, { outline: 0.012 });
  bed.position.y = 0.3;
  const handle = mesh(new THREE.BoxGeometry(0.05, 0.55, 0.45), IRON, { outline: 0.01 });
  handle.position.set(-0.4, 0.55, 0);
  g.add(bed, handle);
  for (const [x, z] of [[-0.25, -0.24], [0.25, -0.24], [-0.25, 0.24], [0.25, 0.24]] as const) {
    const w = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 12).rotateX(Math.PI / 2), IRON, { outline: 0.008 });
    w.position.set(x, 0.13, z);
    g.add(w);
  }
  const cases: readonly [number, number, number, number, number, number][] = [
    [0.05, 0.47, 0.6, 0.26, 0.38, 0xc0392b],
    [0.02, 0.72, 0.5, 0.22, 0.34, 0x3aa58c],
    [0.08, 0.93, 0.36, 0.18, 0.28, 0xe9b949],
  ];
  for (const [x, y, w, h, d, c] of cases) {
    const s = mesh(new THREE.BoxGeometry(w, h, d), c, { outline: 0.012 });
    s.position.set(x, y, 0);
    const strap = mesh(new THREE.BoxGeometry(0.05, h + 0.02, d + 0.02), 0x7a4524, { outline: false });
    strap.position.set(x, y, 0);
    g.add(s, strap);
  }
  const hatBox = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.16, 14), 0xff8fab, { outline: 0.01 });
  hatBox.position.set(0.12, 1.1, 0);
  g.add(hatBox);
  return g;
};

/** A little cupola with a gold weathervane for the house's ridge. */
const cupola = (): THREE.Group => {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(0.55, 0.5, 0.55), CREAM, { outline: 0.015 });
  body.position.y = 0.25;
  const roof = mesh(new THREE.ConeGeometry(0.5, 0.45, 4), RED, { outline: 0.015 });
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 0.72;
  const pole = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 5), GOLD, { outline: false });
  pole.position.y = 1.1;
  const arrow = mesh(new THREE.BoxGeometry(0.4, 0.04, 0.03), GOLD, { outline: false });
  arrow.position.y = 1.2;
  const tail = mesh(new THREE.BoxGeometry(0.12, 0.14, 0.02), GOLD, { outline: false });
  tail.position.set(-0.18, 1.2, 0);
  g.add(body, roof, pole, arrow, tail);
  for (const s of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.26), new THREE.MeshBasicMaterial({ color: 0xffd98a }));
    win.position.set(0, 0.27, s * 0.28);
    win.rotation.y = s > 0 ? 0 : Math.PI;
    g.add(win);
  }
  return g;
};

/** Adds the touches to the station (platform deck top at `top`). */
export const buildStationDecor = (root: THREE.Group, top: number): void => {
  // The valance: scallops along the canopy's rail-side edge.
  const x0 = -1.9;
  const x1 = 3.7;
  const n = 14;
  for (let i = 0; i < n; i++) {
    const w = (x1 - x0) / n;
    const s = mesh(new THREE.CircleGeometry(w / 2, 10, Math.PI, Math.PI), i % 2 === 0 ? RED : CREAM, { outline: 0.008 });
    s.position.set(x0 + (i + 0.5) * w, top + 2.22, 1.03);
    root.add(s);
  }
  for (const x of [-1.6, 3.4]) {
    const b = basket();
    b.position.set(x + 0.35, top + 2.2, 0.85);
    root.add(b);
  }
  const c = clock();
  c.position.set(0.9, top + 2.3, 0.15);
  root.add(c);
  const lug = cart();
  lug.position.set(-1.85, top, -0.62);
  root.add(lug);
  const cu = cupola();
  cu.position.set(STATION.house.x - 0.6, 2.2 + 1.0, STATION.house.z);
  root.add(cu);
};
