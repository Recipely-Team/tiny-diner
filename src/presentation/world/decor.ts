import * as THREE from 'three';
import { C, mesh, toon } from '@presentation/world/materials';
import { pot, pottedPlant } from '@presentation/world/plants';

/**
 * Diner decor bought with saved coins (cosmetic; the "make it yours" loop from the research).
 * Each piece is built from primitives in the toon style and has a fixed spot in the room
 * (back wall z ≈ −4.1, left wall x ≈ −5.1, window on the left wall around z = 1.8).
 */
export interface DecorItem {
  readonly id: string;
  readonly name: string;
  readonly desc: string;
  readonly cost: number;
  build(): THREE.Object3D;
}

const lightsColors = [0xffc94a, 0xff8a3d, 0x7fcfae, 0xff6b81];

export const DECOR: readonly DecorItem[] = [
  {
    id: 'plant',
    name: 'Big monstera',
    desc: 'A leafy friend in the corner.',
    cost: 40,
    build: () => {
      const g = pottedPlant(1.05, C.wallTrim, 8);
      g.position.set(-4.3, 0, 3.05);
      return g;
    },
  },
  {
    id: 'clock',
    name: 'Spoon clock',
    desc: 'Always time for lunch.',
    cost: 50,
    build: () => {
      const g = new THREE.Group();
      const face = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 24), 0xfff6e0, { outline: 0.02 });
      face.rotation.x = Math.PI / 2;
      g.add(face);
      for (const [len, rot] of [[0.22, 0.6], [0.15, 2.2]] as const) {
        const hand = new THREE.Mesh(new THREE.BoxGeometry(0.03, len, 0.02), toon(C.eye));
        hand.position.set(Math.sin(rot) * len / 2, Math.cos(rot) * len / 2, 0.05);
        hand.rotation.z = -rot;
        g.add(hand);
      }
      // Standing on the back wall's top, between the herbs and the backsplash.
      g.position.set(0.6, 1.71, -3.91);
      return g;
    },
  },
  {
    id: 'lights',
    name: 'String lights',
    desc: 'Warm bulbs along the back wall.',
    cost: 80,
    build: () => {
      // One instanced mesh: 18 bulbs in a single draw call (three-performance skill).
      const n = 18;
      const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
      const m = new THREE.Matrix4();
      const c = new THREE.Color();
      for (let i = 0; i < n; i++) {
        m.makeTranslation(-4.8 + i * 0.52, 2.5 - Math.abs(Math.sin(i * 0.9)) * 0.12, -3.92);
        bulbs.setMatrixAt(i, m);
        bulbs.setColorAt(i, c.setHex(lightsColors[i % lightsColors.length] ?? 0xffc94a));
      }
      return bulbs;
    },
  },
  {
    id: 'rug',
    name: 'Round rug',
    desc: 'Soft steps in the middle of the room.',
    cost: 70,
    build: () => {
      const g = new THREE.Group();
      const rug = new THREE.Mesh(new THREE.CircleGeometry(1.15, 40), toon(0xe7a77c));
      rug.rotation.x = -Math.PI / 2;
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.9, 40), toon(0xfff1e2));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.003;
      rug.receiveShadow = true;
      g.add(rug, ring);
      g.position.set(-1.9, 0.012, 2.2);
      return g;
    },
  },
  {
    id: 'neon',
    name: 'Neon OPEN sign',
    desc: 'Tells the whole street you are cooking.',
    cost: 120,
    build: () => {
      const g = new THREE.Group();
      const plate = mesh(new THREE.BoxGeometry(0.06, 0.42, 0.95), 0x3b3570, { outline: 0.02 });
      g.add(plate);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.18, 0.7), new THREE.MeshBasicMaterial({ color: 0xff6b81 }));
      glow.position.x = 0.04;
      g.add(glow);
      // Standing on the left wall's top, facing the room.
      g.position.set(-4.91, 1.6, -2.6);
      return g;
    },
  },
  {
    id: 'flowers',
    name: 'Window flowers',
    desc: 'A flower box under the window.',
    cost: 60,
    build: () => {
      const g = new THREE.Group();
      const box = mesh(new THREE.BoxGeometry(0.28, 0.2, 1.3), C.wood, { outline: 0.02 });
      g.add(box);
      for (let i = 0; i < 5; i++) {
        const f = mesh(new THREE.SphereGeometry(0.09, 16, 12), [0xff6b81, 0xffc94a, 0xcdb8ff][i % 3] ?? 0xff6b81, { outline: 0.015 });
        f.position.set(0, 0.18, -0.5 + i * 0.25);
        g.add(f);
      }
      g.position.set(-4.91, 1.47, 1.8);
      return g;
    },
  },
  // --- The yard (2026-11-27): decor outside, around the walkway; never on it or on a garden row. ---
  {
    id: 'pots',
    name: 'Flower pots',
    desc: 'Two pots of flowers on the terrace.',
    cost: 60,
    build: () => {
      const g = new THREE.Group();
      // Each pot with its flowers is its own group (the overlap test checks them one by one).
      for (const x of [-0.34, 2.8]) {
        const one = new THREE.Group();
        const p = pot(0.24, 0.36, 0xe07a4f);
        p.position.set(x, 0, 4.6);
        one.add(p);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          const f = mesh(new THREE.SphereGeometry(0.1, 16, 12), [0xff6b81, 0xffc94a, 0xcdb8ff, 0xffffff][i] ?? 0xff6b81, { outline: 0.012 });
          f.position.set(x + Math.cos(a) * 0.1, 0.45, 4.6 + Math.sin(a) * 0.1);
          one.add(f);
        }
        g.add(one);
      }
      return g;
    },
  },
  {
    id: 'lamps',
    name: 'Street lamps',
    desc: 'Warm lights along the street.',
    cost: 110,
    build: () => {
      const g = new THREE.Group();
      for (const [x, z] of [[7.5, 4.4], [7.5, -3.0]] as const) {
        const post = mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 10), 0x3e4a52, { outline: 0.015 });
        post.position.set(x, 1.1, z);
        const base = mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.18, 12), 0x3e4a52, { outline: 0.015 });
        base.position.set(x, 0.09, z);
        const head = mesh(new THREE.SphereGeometry(0.2, 14, 10), 0xffe7a3, { outline: 0.02 });
        head.position.set(x, 2.3, z);
        const cap = mesh(new THREE.ConeGeometry(0.24, 0.16, 12), 0x3e4a52, { outline: 0.015 });
        cap.position.set(x, 2.5, z);
        g.add(post, base, head, cap);
      }
      return g;
    },
  },
  {
    id: 'bench',
    name: 'Garden bench',
    desc: 'A seat beside the burger place.',
    cost: 140,
    build: () => {
      const g = new THREE.Group();
      const seat = mesh(new THREE.BoxGeometry(0.5, 0.08, 1.3), C.wood, { outline: 0.02 });
      seat.position.y = 0.45;
      const back = mesh(new THREE.BoxGeometry(0.08, 0.42, 1.3), C.wood, { outline: 0.02 });
      back.position.set(0.24, 0.72, 0);
      g.add(seat, back);
      for (const z of [-0.55, 0.55]) {
        const leg = mesh(new THREE.BoxGeometry(0.42, 0.42, 0.08), C.woodDark, { outline: 0.015 });
        leg.position.set(0, 0.21, z);
        g.add(leg);
      }
      g.position.set(7.95, 0, 0.6);
      g.rotation.y = Math.PI;
      return g;
    },
  },
];
