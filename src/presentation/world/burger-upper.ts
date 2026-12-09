import * as THREE from 'three';
import { mesh } from '@presentation/world/materials';
import { DINER } from '@presentation/world/town-layout';

/**
 * The burger place's upper floor (owner 2026-11-28: "the burger place's shape can change, not just
 * the decor on it — it doesn't have to fit inside the view"): a cottage storey over the west half
 * with a gabled red roof facing the street, a round window in the gable, shuttered windows with a
 * flower box, so the building reads as a little house, not a box. The kitchen camera never sees it
 * (the whole outside hides for a day).
 */
const C = { wall: 0xfff1de, roof: 0xe0534a, roofDark: 0xb8432f, wood: 0x9c5b2c, shutter: 0x3aa58c, glow: 0xffd98a, leaf: 0x5fae5a } as const;

/** Adds the upper floor to `building`, its floor at `base` (the flat roof's top). */
export const buildUpperFloor = (building: THREE.Group, base: number): void => {
  const a = DINER.x0 + 0.6;
  const b = DINER.x0 + 6.4;
  const z0 = DINER.z0 + 0.5;
  const z1 = DINER.z1 - 0.9;
  const W = b - a;
  const D = z1 - z0;
  const H = 2.0;
  const cx = (a + b) / 2;
  const cz = (z0 + z1) / 2;
  const walls = mesh(new THREE.BoxGeometry(W, H, D), C.wall, { outline: 0.025 });
  walls.position.set(cx, base + H / 2, cz);
  building.add(walls);
  // The gable: a cream triangle the length of the floor, and two red roof slabs over it.
  const rise = 1.45;
  const gable = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(0, rise)]);
  const gableGeo = new THREE.ExtrudeGeometry(gable, { depth: D, bevelEnabled: false }).translate(0, 0, -D / 2);
  const gableMesh = mesh(gableGeo, C.wall, { outline: 0.02 });
  gableMesh.position.set(cx, base + H, cz);
  building.add(gableMesh);
  const angle = Math.atan2(rise, W / 2);
  const slab = Math.hypot(W / 2, rise) + 0.4;
  for (const side of [-1, 1]) {
    const roof = mesh(new THREE.BoxGeometry(slab, 0.16, D + 0.6), C.roof, { outline: 0.03 });
    roof.position.set(cx + side * (W / 4 + 0.08), base + H + rise / 2 + 0.1, cz);
    roof.rotation.z = -side * angle;
    building.add(roof);
  }
  const ridge = mesh(new THREE.BoxGeometry(0.22, 0.18, D + 0.7), C.roofDark, { outline: 0.02 });
  ridge.position.set(cx, base + H + rise + 0.12, cz);
  building.add(ridge);
  // The street side: a round window in the gable, two shuttered windows and a flower box.
  const front = z1 + 0.01;
  const ring = mesh(new THREE.TorusGeometry(0.34, 0.07, 8, 20), C.wood, { outline: 0.012 });
  ring.position.set(cx, base + H + 0.55, front + 0.04);
  const round = new THREE.Mesh(new THREE.CircleGeometry(0.34, 20), new THREE.MeshBasicMaterial({ color: C.glow }));
  round.position.set(cx, base + H + 0.55, front + 0.02);
  building.add(ring, round);
  for (const x of [cx - 1.3, cx + 1.3]) {
    const frame = mesh(new THREE.BoxGeometry(0.95, 1.05, 0.1), C.wood, { outline: 0.015 });
    frame.position.set(x, base + 1.0, front + 0.03);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.85), new THREE.MeshBasicMaterial({ color: C.glow }));
    glass.position.set(x, base + 1.0, front + 0.085);
    building.add(frame, glass);
    for (const s of [-1, 1]) {
      const shutter = mesh(new THREE.BoxGeometry(0.4, 1.05, 0.06), C.shutter, { outline: 0.012 });
      shutter.position.set(x + s * 0.7, base + 1.0, front + 0.04);
      building.add(shutter);
    }
    const box = mesh(new THREE.BoxGeometry(1.0, 0.2, 0.26), C.wood, { outline: 0.012 });
    box.position.set(x, base + 0.38, front + 0.14);
    building.add(box);
    for (let i = 0; i < 4; i++) {
      const leaf = mesh(new THREE.SphereGeometry(0.12, 9, 7), i % 2 === 0 ? C.leaf : 0xff8fab, { outline: 0.01 });
      leaf.position.set(x - 0.36 + i * 0.24, base + 0.52, front + 0.16);
      building.add(leaf);
    }
  }
  // Two little windows down each side.
  for (const [x, rot] of [[a - 0.01, -Math.PI / 2], [b + 0.01, Math.PI / 2]] as const) {
    for (const z of [cz - 1.6, cz + 1.6]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ color: C.glow }));
      win.position.set(x + Math.sign(rot) * 0.01, base + 1.05, z);
      win.rotation.y = rot;
      building.add(win);
    }
  }
};
