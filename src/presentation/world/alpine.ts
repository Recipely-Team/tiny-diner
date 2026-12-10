import * as THREE from 'three';
import { mesh, toon, toonMap } from '@presentation/world/materials';
import { bare } from '@presentation/world/ground-detail';
import { buttercupGeo, daisyGeo, lupinGeo } from '@presentation/world/wildflower-shapes';
import { chalet } from '@presentation/world/chalet';
import { chaletSpots, open } from '@presentation/world/chalet-spots';
import { LAKE } from '@presentation/world/town-layout';
import { shore } from '@presentation/world/lake-shape';
import { edgeOf } from '@presentation/world/valley';

/**
 * Switzerland in the valley (owner 2026-11-28: "make the map like Switzerland — white snowy
 * mountains and green lands like a paradise"; ChatGPT redrew our screenshot and this follows it):
 * wooden chalets with white stone ground floors, wide roofs and red flower balconies dotted over
 * the green foothills, a white village church with a spire, and the valley floor
 * full of wildflowers — purple lupins, yellow buttercups, white daisies.
 *
 * @remarks
 * - Chalets and the church are plain meshes (the landscape's merge bakes them).
 * - The wildflowers are three instanced meshes (about 1,500 flowers) kept off the town, the road,
 *   the river and the railway.
 */
const hash = (a: number, b: number): number => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const church = (): THREE.Group => {
  const g = new THREE.Group();
  const nave = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.0, 3.6), toon(0xfbf8f2));
  nave.position.y = 1.0;
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 3.9, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), toon(0x6b4a3a));
  roof.scale.set(1, 0.65, 1);
  roof.position.y = 2.55;
  const tower = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.8, 1.1), toon(0xfbf8f2));
  tower.position.set(0, 1.9, 2.1);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.6, 4), toon(0x4a4f5e));
  spire.rotation.y = Math.PI / 4;
  spire.position.set(0, 5.1, 2.1);
  const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 16).rotateX(Math.PI / 2), toon(0xe9b949));
  clock.position.set(0, 3.2, 2.67);
  g.add(nave, roof, tower, spire, clock);
  return g;
};

/** Chalets and a church on the foothills, where `chaletSpots` put them. */
const village = (root: THREE.Group): void => {
  for (const p of chaletSpots()) {
    const c = p.church ? church() : chalet(p.s);
    c.position.set(p.x, p.h - 0.1, p.z);
    c.rotation.y = p.rot;
    root.add(c);
  }
};

/** The valley floor's wildflowers: lupins, buttercups and daisies, three instanced meshes. */
const UP = new THREE.Vector3(0, 1, 0);
const wildflowers = (root: THREE.Group): void => {
  const kinds = [
    { geo: lupinGeo(), n: 300 },
    { geo: buttercupGeo(), n: 340 },
    { geo: daisyGeo(), n: 320 },
  ];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (const [k, kind] of kinds.entries()) {
    const im = new THREE.InstancedMesh(kind.geo, toonMap(0xffffff, null, true), kind.n);
    let i = 0;
    for (let t = 0; i < kind.n && t < kind.n * 12; t++) {
      // Flowers grow in drifts: pick a drift centre, scatter round it.
      const c = Math.floor(t / 14);
      const cx = -3 + (hash(c, k + 20) - 0.5) * 60;
      const cz = 3 + (hash(c, k + 40) - 0.5) * 48;
      const x = cx + (hash(t, k + 60) - 0.5) * 4;
      const z = cz + (hash(t, k + 80) - 0.5) * 4;
      // Never on a path, a road or a plot (owner's screenshot 2026-12-10: flowers on the footpath).
      if (edgeOf(x, z) > 1.15 || !open(x, z, 0.8) || bare(x, z)) continue;
      const s = 0.8 + hash(t, k + 90) * 0.6;
      q.setFromAxisAngle(UP, hash(t, k + 95) * Math.PI * 2);
      im.setMatrixAt(i++, m.compose(new THREE.Vector3(x, -0.12, z), q, new THREE.Vector3(s, s, s)));
    }
    im.count = i;
    im.instanceMatrix.needsUpdate = true;
    im.receiveShadow = true;
    root.add(im);
  }
};


/** A flat piece of the lake: its outline grown by `grow`, at height `y`. */
const lakeShape = (grow: number, y: number, color: number): THREE.Mesh => {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const k = shore(a);
    // Shape y is world -z once laid flat (face up), so the outline matches the shore rocks.
    pts.push(new THREE.Vector2(Math.cos(a) * (LAKE.rx * k + grow), -Math.sin(a) * (LAKE.rz * k + grow)));
  }
  const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts)), toon(color));
  m.rotation.x = -Math.PI / 2;
  m.position.set(LAKE.x, y, LAKE.z);
  m.receiveShadow = true;
  return m;
};

/**
 * The turquoise alpine lake from ChatGPT's redraw (owner: "make the lake like in the ChatGPT
 * image"): a wavy shore of pale sand, light turquoise shallows round deep turquoise water, grey
 * rocks and low bushes on the shore, and a little white sailboat.
 */
const lake = (root: THREE.Group): void => {
  root.add(lakeShape(1.4, -0.118, 0xe3d6b4), lakeShape(0, -0.113, 0x6fe0d6), lakeShape(-2.6, -0.108, 0x23a9b8), lakeShape(-6, -0.104, 0x1d93a8));
  for (let i = 0; i < 14; i++) {
    const a = hash(i, 3) * Math.PI * 2;
    const k = shore(a);
    const x = LAKE.x + Math.cos(a) * (LAKE.rx * k + 0.6);
    const z = LAKE.z + Math.sin(a) * (LAKE.rz * k + 0.6);
    if (i % 2 === 0) {
      const rock = mesh(new THREE.DodecahedronGeometry(0.35 + hash(i, 4) * 0.4, 0), 0x9aa0a8, { outline: 0.012 });
      rock.scale.y = 0.6;
      rock.position.set(x, 0, z);
      rock.rotation.y = a;
      root.add(rock);
    } else {
      // A low bush on the shore (reeds read as wooden poles, ChatGPT's review).
      const bush = mesh(new THREE.SphereGeometry(0.45, 9, 7), 0x7cc96a, { outline: false });
      bush.scale.y = 0.65;
      bush.position.set(x, 0.1, z);
      root.add(bush);
    }
  }
  const boat = new THREE.Group();
  const hull = mesh(new THREE.BoxGeometry(0.6, 0.25, 1.5), 0xfff6ea, { outline: 0.015 });
  hull.position.y = 0.05;
  const mast = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), 0x9c5b2c, { outline: false });
  mast.position.y = 0.9;
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0, 1.35), new THREE.Vector2(0.85, 0)])), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
  sail.rotation.y = Math.PI / 2;
  sail.position.set(0, 0.25, 0.05);
  boat.add(hull, mast, sail);
  boat.position.set(LAKE.x + 3, -0.1, LAKE.z - 1);
  boat.rotation.y = 0.7;
  root.add(boat);
};

/** Everything Swiss in the valley. */
export const buildAlpine = (): THREE.Group => {
  const root = new THREE.Group();
  lake(root);
  village(root);
  wildflowers(root);
  return root;
};
