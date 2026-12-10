import * as THREE from 'three';
import { mesh, toon } from '@presentation/world/materials';
import { CAVE, MILL } from '@presentation/world/town-layout';
import { gableRoof } from '@presentation/world/swedish-roof';

/**
 * Landmarks round the valley (owner 2026-11-28: "more details on the map, like a cave and a mill,
 * for a better experience"): a windmill on the south meadow with sails that turn, and a rocky cave
 * with glowing crystals where the path past the footbridge ends, north of the river.
 *
 * @remarks
 * - Cute, chunky shapes: an Öland post mill in dark wood with lattice sails; lavender rock like the
 *   mountains; the cave mouth is a dark arch framed by a timber door frame.
 * - `spinLandmarks(dt)` turns the sails, per frame (the loop skips it with reduced motion).
 */
const sails = new THREE.Group();
// Only the sails turn: they stay out of the static merge, the mill and the cave bake in.
sails.userData['dynamic'] = true;

/** The Öland mill's dark wood, its stones and the pale lattice of its sails. */
const MW = { body: 0x6b4a33, batten: 0x5a3d2a, roof: 0x5e4433, seam: 0x4d3727, stone: 0xa9a39a, stoneDark: 0x8d877f, sail: 0xd9b98a, sack: 0xe8d6b0 } as const;

/**
 * A post mill like the ones on Öland (owner 2026-12-10: "Swedish historical … cute"; concept
 * `docs/concepts/windmill.jpg`): a dark plank body under a gabled roof, raised on stone piers round
 * its post, a ladder up to the door under the sails, a tail pole down to the ground behind, lattice
 * sails, and flour sacks and flowers at its foot.
 */
const windmill = (): THREE.Group => {
  const g = new THREE.Group();
  const W = 2.2;
  const D = 2.5;
  const lift = 1.25;
  const H = 3.0;
  for (const [x, z] of [[-0.75, -0.85], [0.75, -0.85], [-0.75, 0.85], [0.75, 0.85]] as const) {
    const pier = mesh(new THREE.DodecahedronGeometry(0.42), x < 0 === z < 0 ? MW.stone : MW.stoneDark, { outline: 0.02 });
    pier.scale.set(1, 0.75, 1);
    pier.position.set(x, 0.3, z);
    g.add(pier);
  }
  const post = mesh(new THREE.CylinderGeometry(0.2, 0.24, lift + 0.2, 10), MW.batten, { outline: 0.015 });
  post.position.y = (lift + 0.2) / 2;
  const body = mesh(new THREE.BoxGeometry(W, H, D), MW.body, { outline: 0.03 });
  for (const [x, z] of [[-0.75, -0.85], [0.75, -0.85], [-0.75, 0.85], [0.75, 0.85]] as const) {
    const leg = mesh(new THREE.BoxGeometry(0.14, lift - 0.4, 0.14), MW.batten, { outline: 0.01 });
    leg.position.set(x, 0.4 + (lift - 0.4) / 2, z);
    g.add(leg);
  }
  body.position.y = lift + H / 2;
  g.add(post, body);
  for (let i = 1; i < 7; i++) {
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, H - 0.1, 0.03), toon(MW.batten));
      b.position.set(-W / 2 + (i * W) / 7, lift + H / 2, s * (D / 2 + 0.015));
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.03, H - 0.1, 0.05), toon(MW.batten));
      side.position.set(s * (W / 2 + 0.015), lift + H / 2, -D / 2 + (i * D) / 7);
      g.add(b, side);
    }
  }
  // The roof's ridge runs front to back, so a gable faces the sails.
  const roof = gableRoof(D, W, 1.25, { wall: MW.body, batten: MW.batten, roof: MW.roof, seam: MW.seam }, 0.22);
  roof.rotation.y = Math.PI / 2;
  roof.position.y = lift + H;
  g.add(roof);
  const door = mesh(new THREE.BoxGeometry(0.7, 1.3, 0.08), 0x8a5a33, { outline: 0.015 });
  door.position.set(0, lift + 0.7, D / 2 + 0.04);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({ color: 0xffd27a }));
  win.position.set(W / 2 + 0.035, lift + 1.9, 0);
  win.rotation.y = Math.PI / 2;
  const frame = mesh(new THREE.BoxGeometry(0.05, 0.46, 0.46), 0xf3eadb, { outline: 0.01 });
  frame.position.set(W / 2 + 0.02, lift + 1.9, 0);
  g.add(door, win, frame);
  // The ladder up to the door, and the tail pole behind (the miller turns the mill by it).
  for (const s of [-1, 1]) {
    const rail = mesh(new THREE.BoxGeometry(0.07, 1.9, 0.07), 0x8a5a33, { outline: 0.01 });
    rail.position.set(s * 0.32, 0.72, D / 2 + 0.55);
    rail.rotation.x = 0.42;
    g.add(rail);
  }
  for (let k = 0; k < 5; k++) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.05, 0.07), toon(0x8a5a33));
    rung.position.set(0, 0.12 + k * 0.3, D / 2 + 0.88 - k * 0.13);
    g.add(rung);
  }
  const tail = mesh(new THREE.BoxGeometry(0.14, 0.14, 2.6), 0x8a5a33, { outline: 0.012 });
  tail.position.set(0, lift * 0.62, -D / 2 - 0.85);
  tail.rotation.x = 0.55;
  const stone = mesh(new THREE.DodecahedronGeometry(0.32), MW.stoneDark, { outline: 0.015 });
  stone.position.set(0, 0.2, -D / 2 - 1.75);
  g.add(tail, stone);
  // Flour sacks and flowers at its foot.
  for (const [x, z] of [[0.95, D / 2 + 0.2], [1.3, D / 2 - 0.1], [-1.15, -0.6]] as const) {
    const sack = mesh(new THREE.SphereGeometry(0.24, 10, 8), MW.sack, { outline: 0.012 });
    sack.scale.set(1, 1.2, 0.85);
    sack.position.set(x, 0.27, z);
    g.add(sack);
  }
  for (const [x, z] of [[-1.15, D / 2 + 0.05], [1.2, -0.95]] as const) {
    for (let i = 0; i < 3; i++) {
      const bloom = mesh(new THREE.SphereGeometry(0.13, 10, 8), [0xffffff, 0xb79be0, 0x7cc96a][i] ?? 0xffffff, { outline: 0.01 });
      bloom.position.set(x + (i - 1) * 0.18, 0.16 + (i === 1 ? 0.08 : 0), z);
      g.add(bloom);
    }
  }
  // The sails: four open lattice blades on a hub high on the front gable.
  const hub = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.45, 14), 0x8a5a33, { outline: 0.02 });
  hub.rotation.x = Math.PI / 2;
  sails.add(hub);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Group();
    const spar = mesh(new THREE.BoxGeometry(0.12, 3.1, 0.09), 0x8a5a33, { outline: 0.015 });
    spar.position.y = 1.6;
    blade.add(spar);
    for (const x of [0.12, 0.82]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.3, 0.06), toon(MW.sail));
      rail.position.set(x, 1.95, 0.04);
      blade.add(rail);
    }
    for (let k = 0; k < 6; k++) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.05, 0.05), toon(MW.sail));
      rung.position.set(0.47, 0.85 + k * 0.45, 0.06);
      blade.add(rung);
    }
    blade.rotation.z = (i * Math.PI) / 2 + Math.PI / 4;
    sails.add(blade);
  }
  sails.position.set(0, lift + H + 0.35, D / 2 + 0.45);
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
