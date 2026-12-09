import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mesh, toonVertex } from '@presentation/world/materials';

/**
 * The steam train's cars (`train.ts` runs them): a crimson-and-gold engine with a boiler, funnel,
 * cab and cow-catcher, turning driving wheels and coupling rods; a coal tender; passenger coaches
 * with warm lit windows. Each car is built round its own middle, facing +z.
 */
const CRIMSON = 0xb3262c;
const GOLD = 0xe9b949;
const BLACK = 0x2d2a33;

export interface Car {
  readonly root: THREE.Group;
  /** Distance from the head of the train to this car's middle. */
  readonly back: number;
  readonly wheels: { readonly o: THREE.Object3D; readonly r: number }[];
}

/** Paints one colour into a part's vertices (for one merged, vertex-coloured wheel). */
const painted = (g: THREE.BufferGeometry, color: number): THREE.BufferGeometry => {
  const geo = g.index === null ? g : g.toNonIndexed();
  geo.deleteAttribute('uv');
  const c = new THREE.Color(color);
  const n = geo.getAttribute('position').count;
  const cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) cols.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geo;
};

const wheelGeos = new Map<string, THREE.BufferGeometry>();
/** A wheel's geometry: disc, gold rim and spokes across the face (so the turning shows), merged. */
const wheelGeo = (r: number, color: number): THREE.BufferGeometry => {
  const key = `${r}|${color}`;
  const hit = wheelGeos.get(key);
  if (hit !== undefined) return hit;
  const disc = new THREE.CylinderGeometry(r, r, 0.12, 18).rotateZ(Math.PI / 2);
  const rim = new THREE.TorusGeometry(r * 0.92, 0.035, 5, 18).rotateY(Math.PI / 2);
  const spokes = [0, 1, 2].map((k) => new THREE.BoxGeometry(0.03, r * 1.7, 0.05).rotateX((k * Math.PI) / 3).translate(0.07, 0, 0));
  const geo = mergeGeometries([painted(disc, color), painted(rim, GOLD), ...spokes.map((s) => painted(s, 0x5a1a1c))], false) ?? new THREE.CylinderGeometry(r, r, 0.12);
  wheelGeos.set(key, geo);
  return geo;
};

const wheel = (r: number, color: number): THREE.Mesh => new THREE.Mesh(wheelGeo(r, color), toonVertex);

/** Adds a wheel at (x, y, z) on `car`, turning with the train. */
const addWheel = (car: Car, x: number, y: number, z: number, r: number, color: number): THREE.Object3D => {
  const w = wheel(r, color);
  w.position.set(x, y, z);
  w.userData['dynamic'] = true;
  car.root.add(w);
  car.wheels.push({ o: w, r });
  return w;
};

export const engine = (): { car: Car; funnelTop: THREE.Object3D; rods: THREE.Object3D[] } => {
  const car: Car = { root: new THREE.Group(), back: 2.2, wheels: [] };
  const g = car.root;
  const chassis = mesh(new THREE.BoxGeometry(1.25, 0.24, 4.3), BLACK, { outline: 0.02 });
  chassis.position.set(0, 0.62, 0.1);
  const boiler = mesh(new THREE.CylinderGeometry(0.56, 0.56, 2.7, 22), CRIMSON, { outline: 0.025 });
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 1.25, 0.55);
  const smokebox = mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.5, 22), BLACK, { outline: 0.025 });
  smokebox.rotation.x = Math.PI / 2;
  smokebox.position.set(0, 1.25, 2.1);
  const door = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 20), 0x4a4652, { outline: 0.015 });
  door.rotation.x = Math.PI / 2;
  door.position.set(0, 1.25, 2.37);
  const lamp = mesh(new THREE.SphereGeometry(0.13, 12, 8), 0xfff0a8, { outline: 0.015 });
  lamp.position.set(0, 1.92, 2.3);
  g.add(chassis, boiler, smokebox, door, lamp);
  for (const z of [-0.5, 0.4, 1.3]) {
    const band = mesh(new THREE.CylinderGeometry(0.575, 0.575, 0.07, 22), GOLD, { outline: false });
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 1.25, z);
    g.add(band);
  }
  const funnel = mesh(new THREE.LatheGeometry([new THREE.Vector2(0.2, 0), new THREE.Vector2(0.17, 0.45), new THREE.Vector2(0.3, 0.75), new THREE.Vector2(0.34, 0.8), new THREE.Vector2(0.26, 0.82)], 18), BLACK, { outline: 0.02 });
  funnel.position.set(0, 1.7, 1.85);
  const dome = mesh(new THREE.SphereGeometry(0.28, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), GOLD, { outline: 0.015 });
  dome.position.set(0, 1.76, 0.6);
  const cab = mesh(new THREE.BoxGeometry(1.35, 1.25, 1.25), CRIMSON, { outline: 0.025 });
  cab.position.set(0, 1.4, -1.25);
  const roof = mesh(new THREE.BoxGeometry(1.55, 0.14, 1.5), BLACK, { outline: 0.02 });
  roof.position.set(0, 2.1, -1.25);
  const catcher = mesh(new THREE.ConeGeometry(0.62, 0.5, 4), CRIMSON, { outline: 0.02 });
  catcher.rotation.set(Math.PI / 2, Math.PI / 4, 0);
  catcher.scale.set(1, 1, 0.6);
  catcher.position.set(0, 0.45, 2.45);
  g.add(funnel, dome, cab, roof, catcher);
  for (const side of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.45), new THREE.MeshBasicMaterial({ color: 0xffd97a }));
    win.position.set(side * 0.68, 1.6, -1.25);
    win.rotation.y = side * Math.PI / 2;
    const cyl = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.7, 12), 0x5c5866, { outline: 0.015 });
    cyl.rotation.x = Math.PI / 2;
    cyl.position.set(side * 0.68, 0.6, 1.75);
    g.add(win, cyl);
  }
  const funnelTop = new THREE.Object3D();
  funnelTop.position.set(0, 2.6, 1.85);
  g.add(funnelTop);
  // Three big driving wheels a side, two small leading wheels; coupling rods on the crank pins.
  const rods: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    for (const z of [-0.85, 0.05, 0.95]) addWheel(car, side * 0.62, 0.45, z, 0.43, CRIMSON);
    addWheel(car, side * 0.62, 0.28, 1.85, 0.26, CRIMSON);
    const rod = mesh(new THREE.BoxGeometry(0.06, 0.08, 1.95), 0xc9ccd6, { outline: 0.012 });
    rod.userData['dynamic'] = true;
    rod.userData['side'] = side;
    g.add(rod);
    rods.push(rod);
  }
  return { car, funnelTop, rods };
};

export const tender = (): Car => {
  const car: Car = { root: new THREE.Group(), back: 5.75, wheels: [] };
  const body = mesh(new THREE.BoxGeometry(1.3, 0.85, 2.3), CRIMSON, { outline: 0.025 });
  body.position.y = 1.0;
  const trim = mesh(new THREE.BoxGeometry(1.34, 0.08, 2.34), GOLD, { outline: false });
  trim.position.y = 1.4;
  const coal = mesh(new THREE.DodecahedronGeometry(0.55, 0), 0x222027, { outline: 0.015 });
  coal.scale.set(1.05, 0.45, 1.75);
  coal.position.y = 1.45;
  const base = mesh(new THREE.BoxGeometry(1.2, 0.2, 2.4), BLACK, { outline: 0.02 });
  base.position.y = 0.5;
  car.root.add(body, trim, coal, base);
  for (const side of [-1, 1]) for (const z of [-0.7, 0.7]) addWheel(car, side * 0.6, 0.3, z, 0.28, BLACK);
  return car;
};

export const coach = (i: number): Car => {
  const car: Car = { root: new THREE.Group(), back: 9.5 + i * 5.0, wheels: [] };
  const g = car.root;
  const body = mesh(new THREE.BoxGeometry(1.4, 1.25, 4.5), CRIMSON, { outline: 0.025 });
  body.position.y = 1.25;
  const roof = mesh(new THREE.BoxGeometry(1.6, 0.2, 4.75), 0x3b3742, { outline: 0.02 });
  roof.position.y = 1.96;
  const stripe = mesh(new THREE.BoxGeometry(1.44, 0.08, 4.52), GOLD, { outline: false });
  stripe.position.y = 0.82;
  const base = mesh(new THREE.BoxGeometry(1.2, 0.2, 4.3), BLACK, { outline: 0.02 });
  base.position.y = 0.52;
  g.add(body, roof, stripe, base);
  // A row of warm lit windows each side.
  for (const side of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.45), new THREE.MeshBasicMaterial({ color: 0xffd97a }));
      win.position.set(side * 0.71, 1.38, -1.7 + k * 0.85);
      win.rotation.y = side * Math.PI / 2;
      g.add(win);
    }
    for (const z of [-1.6, -1.1, 1.1, 1.6]) addWheel(car, side * 0.6, 0.3, z, 0.27, BLACK);
  }
  return car;
};
