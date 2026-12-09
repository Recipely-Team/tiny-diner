import * as THREE from 'three';
import { C, mesh, toon } from '@presentation/world/materials';
import { painted } from '@presentation/world/textures';

/**
 * The burger place's dining room (2026-11-27, owner: "tables and customers should be inside"):
 * past the service counter, a warm wooden floor, two framed pictures on the low back wall, and the café tables the guests wait by (seats 3 and 4 are their outer chairs).
 * Guests walk in through the front door (`guests.ts`).
 */
const X0 = 4.4;
const X1 = 6.9;
const Z0 = -4.2;
const Z1 = 4.0;
const WOOD = 0xd9a26b;

export const buildDining = (root: THREE.Group): void => {
  const floor = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0, 0.1, Z1 - Z0), painted('planks', 1.4, 4.4, WOOD));
  floor.position.set((X0 + X1) / 2, -0.05, (Z0 + Z1) / 2);
  floor.receiveShadow = true;
  root.add(floor);
  // The low walls round the room come from `kitchen-shell.ts`.
  // Two framed pictures: a burger and a sunny field.
  for (const [x, art] of [[5.2, 0xffc93c], [6.3, 0x7cc96a]] as const) {
    const frame = mesh(new THREE.BoxGeometry(0.7, 0.55, 0.05), C.wood, { outline: 0.015 });
    frame.position.set(x, 1.7, -3.91);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.41), toon(art));
    pic.position.set(x, 1.7, -3.88);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), toon(art === 0xffc93c ? 0xe85d4a : 0xfff1a8));
    dot.position.set(x + 0.08, 1.75, -3.875);
    root.add(frame, pic, dot);
  }
  // Round café tables, two chairs each, a little vase.
  for (const z of [-1.3, 1.3]) {
    const t = new THREE.Group();
    const top = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 24), 0xfff6ea, { outline: 0.02 });
    top.position.y = 0.62;
    const leg = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 8), C.woodDark, { outline: false });
    leg.position.y = 0.31;
    const foot = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 20), C.woodDark, { outline: 0.015 });
    foot.position.y = 0.02;
    t.add(top, leg, foot);
    for (const dz of [-0.62, 0.62]) {
      const seat = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 20), C.wallTrim, { outline: 0.015 });
      seat.position.set(0, 0.4, dz);
      const sl = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.4, 6), C.woodDark, { outline: false });
      sl.position.set(0, 0.2, dz);
      const back = mesh(new THREE.BoxGeometry(0.36, 0.34, 0.07), C.wallTrim, { outline: 0.015 });
      back.position.set(0, 0.62, dz + Math.sign(dz) * 0.18);
      t.add(seat, sl, back);
    }
    const vase = mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.14, 12), 0x8fb8d9, { outline: 0.01 });
    vase.position.y = 0.72;
    const bloom = mesh(new THREE.SphereGeometry(0.09, 12, 9), z < 0 ? 0xff8a3d : 0xff8fab, { outline: 0.012 });
    bloom.position.y = 0.84;
    t.add(vase, bloom);
    t.position.set(5.85, 0, z);
    root.add(t);
  }
};
