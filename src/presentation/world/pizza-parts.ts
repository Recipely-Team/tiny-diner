import * as THREE from 'three';
import { mesh, toon } from '@presentation/world/materials';
import { SW, detail, sbox, skinBox } from '@presentation/world/swedish-parts';

/**
 * The pizza inn's own pieces (concept `docs/concepts/pizza.jpg`): the carved oval sign with a
 * painted pizza on its hanging post, the brick bread oven at the back, a café table under a
 * checked cloth, and the striped awning; `pizza-place.ts` puts them on the building.
 */
export const PZ = {
  wall: 0xb8473a,
  batten: 0xa13e33,
  roof: 0x4f5b4c,
  seam: 0x404a3e,
  crust: 0xe0a458,
  sauce: 0xd8452f,
  cheese: 0xffd36e,
  basil: 0x4f9a3a,
  board: 0x8a5a33,
  chalk: 0x3b3a36,
  stripeRed: 0xd94a3c,
} as const;

/** A painted pizza face (crust, sauce, cheese, toppings) of radius `r`, facing +z. */
export const pizzaFace = (r: number): THREE.Group => {
  const g = new THREE.Group();
  const disc = (rr: number, z: number, color: number): void => {
    const d = mesh(new THREE.CylinderGeometry(rr, rr, 0.03, 24), color, { outline: false });
    d.rotation.x = Math.PI / 2;
    d.position.z = z;
    g.add(d);
  };
  disc(r, 0, PZ.crust);
  disc(r * 0.82, 0.02, PZ.sauce);
  disc(r * 0.7, 0.035, PZ.cheese);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.3;
    const top = mesh(new THREE.CylinderGeometry(r * 0.12, r * 0.12, 0.02, 12), i % 2 === 0 ? PZ.sauce : PZ.basil, { outline: false });
    top.rotation.x = Math.PI / 2;
    top.position.set(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, 0.055);
    g.add(top);
  }
  return g;
};

/** The carved oval sign hanging from an arm on a wooden post: `h` the post's height. */
export const hangingSign = (h: number): THREE.Group => {
  const g = new THREE.Group();
  const post = sbox(0.2, h, 0.2, SW.woodDark, 0.015);
  post.position.y = h / 2;
  const arm = sbox(1.9, 0.16, 0.18, SW.woodDark, 0.015);
  arm.position.set(0.85, h - 0.25, 0);
  const brace = sbox(0.12, 0.8, 0.12, SW.woodDark, 0.01);
  brace.position.set(0.3, h - 0.55, 0);
  brace.rotation.z = -0.75;
  g.add(post, arm, brace);
  const board = mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.14, 32), PZ.board, { outline: 0.02 });
  board.rotation.x = Math.PI / 2;
  board.scale.set(1.45, 1, 1);
  board.position.set(1.15, h - 1.15, 0);
  const rim = mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 32), PZ.cheese, { outline: false });
  rim.scale.set(1.45, 1, 1);
  rim.position.set(1.15, h - 1.15, 0.08);
  const face = pizzaFace(0.42);
  face.position.set(1.15, h - 1.15, 0.09);
  g.add(board, rim, face);
  for (const dx of [-0.5, 0.5]) {
    const chain = detail(0.03, 0.38, 0.03, SW.iron);
    chain.position.set(1.15 + dx, h - 0.47, 0);
    g.add(chain);
  }
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: SW.glass }));
  lamp.position.set(1.15, h - 0.42, 0.1);
  g.add(lamp);
  return g;
};

/** The brick bread oven against the back wall: a dome on a square base, its mouth glowing, a tall flue. */
export const breadOven = (flue: number): THREE.Group => {
  const g = new THREE.Group();
  const { part: base } = skinBox(2.0, 0.9, 1.6, 'brick', 0xffffff, SW.brick, 0.02);
  base.position.y = 0.45;
  const dome = mesh(new THREE.SphereGeometry(0.95, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), SW.brick, { outline: 0.02 });
  dome.scale.set(1, 0.85, 0.8);
  dome.position.y = 0.9;
  const lip = sbox(2.1, 0.12, 1.7, SW.brickDark, 0.012);
  lip.position.y = 0.92;
  const mouth = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 20, 1, false, Math.PI / 2, Math.PI), SW.brickDark, { outline: 0.01 });
  mouth.rotation.x = Math.PI / 2;
  mouth.position.set(0, 0.98, 0.75);
  const fire = new THREE.Mesh(new THREE.CircleGeometry(0.3, 16, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0xffa040 }));
  fire.position.set(0, 1.0, 0.81);
  const { part: stack } = skinBox(0.6, flue, 0.6, 'brick', 0xffffff, SW.brick, 0.02);
  stack.position.set(0, 0.9 + flue / 2, -0.35);
  const cap = sbox(0.76, 0.16, 0.76, SW.brickDark, 0.015);
  cap.position.set(0, 0.9 + flue + 0.08, -0.35);
  g.add(base, dome, lip, mouth, fire, stack, cap);
  return g;
};

let cloth: THREE.Material | null = null;
/** Red-and-cream checks for the café tables (plain red without a browser). */
const checkedCloth = (): THREE.Material => {
  if (cloth !== null) return cloth;
  if (typeof document === 'undefined') return (cloth = toon(0xe0453a));
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  if (x === null) return (cloth = toon(0xe0453a));
  for (let i = 0; i < 64; i++) {
    x.fillStyle = (Math.floor(i / 8) + (i % 8)) % 2 === 0 ? '#e0453a' : '#fff6ea';
    x.fillRect((i % 8) * 8, Math.floor(i / 8) * 8, 8, 8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  return (cloth = new THREE.MeshToonMaterial({ map: tex }));
};

/** A square café table under a checked cloth with a wooden chair on each side. */
export const cafeTable = (): THREE.Group => {
  const g = new THREE.Group();
  const leg = sbox(0.1, 0.7, 0.1, SW.woodDark, 0.01);
  leg.position.y = 0.35;
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.9), checkedCloth());
  top.position.y = 0.72;
  top.castShadow = true;
  const drape = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.16, 0.94), checkedCloth());
  drape.position.y = 0.64;
  g.add(leg, top, drape);
  for (const s of [-1, 1]) {
    const seat = sbox(0.42, 0.06, 0.42, SW.wood, 0.01);
    seat.position.set(s * 0.72, 0.44, 0);
    const back = sbox(0.06, 0.5, 0.42, SW.wood, 0.01);
    back.position.set(s * 0.92, 0.7, 0);
    g.add(seat, back);
    for (const [dx, dz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]] as const) {
      const l = detail(0.05, 0.42, 0.05, SW.woodDark);
      l.position.set(s * 0.72 + dx, 0.21, dz);
      g.add(l);
    }
  }
  return g;
};

/** A red-and-white striped awning `w` long sloping out from the wall, with a scalloped valance. */
export const stripedAwning = (w: number, out = 1.0): THREE.Group => {
  const g = new THREE.Group();
  const n = Math.max(6, Math.round(w / 0.42));
  const tilt = 0.45;
  for (let i = 0; i < n; i++) {
    const st = detail(w / n, 0.05, out, i % 2 === 0 ? PZ.stripeRed : SW.white);
    st.rotation.x = tilt;
    st.position.set(-w / 2 + (i + 0.5) * (w / n), -Math.sin(tilt) * out / 2, Math.cos(tilt) * out / 2);
    g.add(st);
    const flap = mesh(new THREE.CylinderGeometry(w / n / 2, w / n / 2, 0.04, 12, 1, false, -Math.PI / 2, Math.PI), i % 2 === 0 ? PZ.stripeRed : SW.white, { outline: false });
    flap.rotation.x = Math.PI / 2;
    flap.position.set(-w / 2 + (i + 0.5) * (w / n), -Math.sin(tilt) * out - 0.02, Math.cos(tilt) * out);
    g.add(flap);
  }
  const bar = mesh(new THREE.CylinderGeometry(0.04, 0.04, w, 8), SW.iron, { outline: false });
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, -Math.sin(tilt) * out, Math.cos(tilt) * out);
  g.add(bar);
  return g;
};
