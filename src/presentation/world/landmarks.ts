import * as THREE from 'three';
import { mesh, toon } from '@presentation/world/materials';
import { CAVE, MILL } from '@presentation/world/town-layout';

/**
 * Landmarks round the valley (owner 2026-11-28: "more details on the map, like a cave and a mill,
 * for a better experience"): a windmill on the south meadow with sails that turn, and a rocky cave
 * with glowing crystals where the path past the footbridge ends, north of the river.
 *
 * @remarks
 * - Cute, chunky shapes in the town's palette (cream walls, red roof, wooden sails; lavender rock
 *   like the mountains); the cave mouth is a dark arch framed by a timber door frame.
 * - `spinLandmarks(dt)` turns the sails, per frame (the loop skips it with reduced motion).
 */
const sails = new THREE.Group();

const windmill = (): THREE.Group => {
  const g = new THREE.Group();
  const tower = mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(1.55, 0), new THREE.Vector2(1.45, 0.4), new THREE.Vector2(1.12, 4.2), new THREE.Vector2(0, 4.2)], 28), 0xf6e7cf, { outline: 0.03 });
  const band = mesh(new THREE.CylinderGeometry(1.5, 1.55, 0.35, 28), 0xc98a5a, { outline: 0.02 });
  band.position.y = 0.18;
  const roof = mesh(new THREE.ConeGeometry(1.45, 1.7, 28), 0xe0534a, { outline: 0.03 });
  roof.position.y = 5.0;
  const tip = mesh(new THREE.SphereGeometry(0.16, 12, 8), 0xffc93c, { outline: 0.015 });
  tip.position.y = 5.9;
  const door = mesh(new THREE.BoxGeometry(0.75, 1.15, 0.2), 0x8a5230, { outline: 0.02 });
  door.position.set(0, 0.62, 1.47);
  const arch = mesh(new THREE.CylinderGeometry(0.375, 0.375, 0.2, 18, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), 0x8a5230, { outline: 0.02 });
  arch.position.set(0, 1.2, 1.47);
  const win = mesh(new THREE.CircleGeometry(0.28, 18), 0x6fb7e0, { outline: false });
  win.position.set(0, 2.75, 1.31);
  win.rotation.x = -0.08;
  const sill = mesh(new THREE.BoxGeometry(0.75, 0.08, 0.2), 0xc98a5a, { outline: 0.015 });
  sill.position.set(0, 2.42, 1.33);
  g.add(tower, band, roof, tip, door, arch, win, sill);
  // Flower boxes by the door.
  for (const side of [-1, 1]) {
    const pot = mesh(new THREE.BoxGeometry(0.5, 0.3, 0.32), 0xc98a5a, { outline: 0.015 });
    pot.position.set(side * 0.78, 0.15, 1.6);
    g.add(pot);
    for (let i = 0; i < 3; i++) {
      const bloom = mesh(new THREE.SphereGeometry(0.11, 10, 8), [0xff8fab, 0xffc93c, 0xffffff][i] ?? 0xffffff, { outline: 0.01 });
      bloom.position.set(side * 0.78 + (i - 1) * 0.15, 0.38, 1.6);
      g.add(bloom);
    }
  }
  // The sails: four lattice blades with cream cloth on a hub at the front of the cap.
  const hub = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.4, 14), 0x8a5230, { outline: 0.02 });
  hub.rotation.x = Math.PI / 2;
  sails.add(hub);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Group();
    const spar = mesh(new THREE.BoxGeometry(0.12, 3.0, 0.08), 0x9c5b2c, { outline: 0.015 });
    spar.position.y = 1.6;
    const cloth = mesh(new THREE.BoxGeometry(0.72, 2.3, 0.04), 0xfff3dd, { outline: 0.015 });
    cloth.position.set(0.42, 1.85, 0.03);
    blade.add(spar, cloth);
    for (let k = 0; k < 4; k++) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.05), toon(0x9c5b2c));
      rung.position.set(0.42, 0.85 + k * 0.66, 0.06);
      blade.add(rung);
    }
    blade.rotation.z = (i * Math.PI) / 2;
    sails.add(blade);
  }
  sails.position.set(0, 4.35, 1.35);
  g.add(sails);
  for (const o of g.children) o.castShadow = true;
  return g;
};

const ROCK = [0xa49fd2, 0x958fc6, 0xb3aedb] as const;

const cave = (): THREE.Group => {
  const g = new THREE.Group();
  // Faceted rock (flat shading reads as chunky, hand-cut stone).
  const rockMat = (c: number): THREE.MeshLambertMaterial => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
  // A chunky rock hill: big boulders round a mound, a grassy cap on top.
  const mound = new THREE.Mesh(new THREE.SphereGeometry(3.4, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), rockMat(0x9d98c9));
  mound.scale.set(1.15, 0.85, 0.9);
  g.add(mound);
  const boulders: readonly [number, number, number, number][] = [
    [-2.6, 0.6, 0.9, 1.3], [2.7, 0.7, 0.7, 1.4], [-1.6, 2.1, -0.6, 1.2], [1.5, 2.3, -0.4, 1.25], [0, 2.9, -1.0, 1.1], [-3.4, 0.4, -1.4, 1.0], [3.5, 0.5, -1.2, 1.05], [-1.3, 1.4, 2.0, 0.75], [1.4, 1.4, 2.0, 0.8],
  ];
  boulders.forEach(([x, y, z, r], i) => {
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat(ROCK[i % ROCK.length] ?? 0xa49fd2));
    b.position.set(x, y, z);
    b.rotation.set(i * 0.7, i * 1.3, i * 0.4);
    g.add(b);
  });
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1.7, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon(0x7cc96a));
  cap.scale.set(1.3, 0.45, 1.1);
  cap.position.set(0, 2.85, -0.5);
  g.add(cap);
  // The dark mouth, framed by timber like an old mine.
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(1.05, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x2a2236 }));
  mouth.scale.set(1, 1.35, 1);
  mouth.position.set(0, 0.02, 3.14);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.6), new THREE.MeshBasicMaterial({ color: 0x2a2236 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.03, 2.98);
  g.add(mouth, floor);
  for (const side of [-1, 1]) {
    const post = mesh(new THREE.BoxGeometry(0.22, 1.6, 0.22), 0x9c5b2c, { outline: 0.02 });
    post.position.set(side * 1.12, 0.8, 3.22);
    g.add(post);
  }
  const beam = mesh(new THREE.BoxGeometry(2.7, 0.24, 0.26), 0x9c5b2c, { outline: 0.02 });
  beam.position.set(0, 1.66, 3.24);
  g.add(beam);
  // A lantern on the beam and glowing crystals at the mouth.
  const lamp = mesh(new THREE.BoxGeometry(0.22, 0.28, 0.22), 0xffd36b, { outline: 0.015 });
  lamp.position.set(0.7, 1.42, 3.37);
  g.add(lamp);
  const crystals: readonly [number, number, number, number, number][] = [
    [-1.55, 0.25, 2.75, 0.3, 0x7fe3ff], [-1.8, 0.2, 2.45, 0.22, 0xc59bff], [1.6, 0.25, 2.7, 0.28, 0xff9bd2], [1.85, 0.18, 2.4, 0.2, 0x7fe3ff], [-0.4, 0.18, 2.3, 0.18, 0xc59bff],
  ];
  for (const [x, y, z, r, c] of crystals) {
    const k = new THREE.Mesh(new THREE.OctahedronGeometry(r, 0), new THREE.MeshBasicMaterial({ color: c }));
    k.scale.y = 1.8;
    k.position.set(x, y + r, z + 0.55);
    k.rotation.y = x;
    g.add(k);
  }
  return g;
};

/** The windmill and the cave, placed and turned toward the town. */
export const buildLandmarks = (): THREE.Group => {
  const root = new THREE.Group();
  root.userData['dynamic'] = true;
  const mill = windmill();
  mill.position.set(MILL.x, 0, MILL.z);
  mill.rotation.y = MILL.faces;
  const c = cave();
  c.position.set(CAVE.x, 0, CAVE.z);
  c.rotation.y = CAVE.faces;
  root.add(mill, c);
  return root;
};

/** Turns the windmill's sails (per frame). */
export const spinLandmarks = (dt: number): void => {
  sails.rotation.z -= dt * 0.6;
};
