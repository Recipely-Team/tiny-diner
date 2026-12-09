import * as THREE from 'three';
import type { Crop } from '@domain/rules';
import type { Stage } from '@domain/garden';
import { mesh } from '@presentation/world/materials';

/**
 * The garden's plants, one clump per growth stage (docs/garden-spec.md): primitives with toon
 * shading and ink outlines, like the room. A bed shows `CLUMPS[crop]` of them (its harvest).
 */
const C = { soil: 0x8a5636, lettuce: 0x78be4c, lettuceDark: 0x5ea33a, tomato: 0xff6b4f, stem: 0x4f9a3a, wheat: 0xffd86e, wheatStem: 0xd9b24f, berry: 0xff4f6d, pumpkin: 0xff9a3c } as const;
export const CLUMPS: Readonly<Record<Crop, number>> = { lettuce: 3, tomato: 3, wheat: 2, strawberry: 3, pumpkin: 2 };

export const clump = (crop: Crop, stage: Stage): THREE.Group => {
  const g = new THREE.Group();
  if (stage === 'seeded') {
    const mound = mesh(new THREE.SphereGeometry(0.2, 14, 8), C.soil, { outline: 0.02 });
    mound.scale.y = 0.32;
    g.add(mound);
    for (const [x, z] of [[-0.06, 0.02], [0.05, -0.04], [0.02, 0.07]] as const) {
      const seed = mesh(new THREE.SphereGeometry(0.03, 8, 6), crop === 'wheat' ? C.wheat : 0xf3e3b5, { outline: false });
      seed.position.set(x, 0.06, z);
      g.add(seed);
    }
    return g;
  }
  if (crop === 'lettuce') {
    if (stage === 'sprouting') {
      for (let i = 0; i < 3; i++) {
        const leaf = mesh(new THREE.SphereGeometry(0.085, 10, 8), C.lettuce, { outline: 0.015 });
        leaf.scale.set(0.7, 1, 1.2);
        const a = (i / 3) * Math.PI * 2;
        leaf.position.set(Math.cos(a) * 0.06, 0.08, Math.sin(a) * 0.06);
        leaf.rotation.y = -a;
        g.add(leaf);
      }
      const c = mesh(new THREE.SphereGeometry(0.05, 8, 6), C.lettuceDark, { outline: false });
      c.position.y = 0.09;
      g.add(c);
      return g;
    }
    const head = mesh(new THREE.SphereGeometry(0.2, 14, 10), C.lettuce, { outline: 0.02 });
    head.position.y = 0.17;
    g.add(head);
    for (let i = 0; i < 5; i++) {
      const leaf = mesh(new THREE.SphereGeometry(0.16, 10, 8), C.lettuceDark, { outline: 0.015 });
      leaf.scale.y = 0.65;
      const a = (i / 5) * Math.PI * 2;
      leaf.position.set(Math.cos(a) * 0.14, 0.09, Math.sin(a) * 0.14);
      g.add(leaf);
    }
    return g;
  }
  if (crop === 'tomato') {
    const h = stage === 'ready' ? 0.5 : 0.28;
    const stem = mesh(new THREE.CylinderGeometry(0.025, 0.03, h, 6), C.stem, { outline: false });
    stem.position.y = h / 2;
    g.add(stem);
    for (const [y, s] of [[h * 0.55, 1], [h * 0.85, -1]] as const) {
      const leaf = mesh(new THREE.SphereGeometry(0.08, 8, 6), C.stem, { outline: 0.012 });
      leaf.scale.set(1.4, 0.5, 0.8);
      leaf.position.set(0.08 * s, y, 0);
      g.add(leaf);
    }
    if (stage === 'ready') {
      const fruit = mesh(new THREE.SphereGeometry(0.13, 14, 10), C.tomato, { outline: 0.02 });
      fruit.position.set(0.02, 0.24, 0.07);
      const cap = mesh(new THREE.ConeGeometry(0.06, 0.05, 6), C.stem, { outline: false });
      cap.position.set(0.02, 0.37, 0.07);
      g.add(fruit, cap);
    }
    return g;
  }
  if (crop === 'strawberry') {
    // A low leafy plant; red berries hang off it once ready.
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const leaf = mesh(new THREE.SphereGeometry(0.09, 10, 8), C.stem, { outline: 0.012 });
      leaf.scale.set(1.2, 0.45, 0.8);
      leaf.position.set(Math.cos(a) * 0.08, 0.07, Math.sin(a) * 0.08);
      leaf.rotation.y = -a;
      g.add(leaf);
    }
    if (stage === 'ready') {
      for (const [x, z] of [[0.12, 0.08], [-0.1, 0.1], [0.02, -0.12]] as const) {
        const berry = mesh(new THREE.ConeGeometry(0.06, 0.12, 10), C.berry, { outline: 0.012 });
        berry.rotation.x = Math.PI;
        berry.position.set(x, 0.1, z);
        g.add(berry);
      }
    }
    return g;
  }
  if (crop === 'pumpkin') {
    // A curling vine with broad leaves; a round orange pumpkin once ready.
    const vine = mesh(new THREE.TorusGeometry(0.14, 0.018, 6, 16, Math.PI * 1.4), C.stem, { outline: false });
    vine.rotation.x = Math.PI / 2;
    vine.position.y = 0.03;
    g.add(vine);
    for (const a of [0.4, 2.4, 4.4]) {
      const leaf = mesh(new THREE.SphereGeometry(0.1, 10, 8), C.lettuceDark, { outline: 0.012 });
      leaf.scale.set(1.3, 0.35, 1.1);
      leaf.position.set(Math.cos(a) * 0.16, 0.06, Math.sin(a) * 0.16);
      g.add(leaf);
    }
    if (stage === 'ready') {
      const fruit = mesh(new THREE.SphereGeometry(0.19, 16, 12), C.pumpkin, { outline: 0.02 });
      fruit.scale.set(1.15, 0.8, 1.15);
      fruit.position.y = 0.15;
      const stalk = mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.09, 6), C.stem, { outline: false });
      stalk.position.y = 0.32;
      g.add(fruit, stalk);
    }
    return g;
  }
  // Wheat: a clump of 5 stalks, ears once ready.
  const h = stage === 'ready' ? 0.62 : 0.3;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const stalk = mesh(new THREE.CylinderGeometry(0.014, 0.018, h, 5), stage === 'ready' ? C.wheatStem : C.stem, { outline: false });
    stalk.position.set(Math.cos(a) * 0.07, h / 2, Math.sin(a) * 0.07);
    stalk.rotation.z = Math.cos(a) * 0.12;
    g.add(stalk);
    if (stage === 'ready') {
      const ear = mesh(new THREE.SphereGeometry(0.05, 8, 6), C.wheat, { outline: 0.012 });
      ear.scale.y = 2;
      ear.position.set(Math.cos(a) * 0.09, h + 0.05, Math.sin(a) * 0.09);
      g.add(ear);
    }
  }
  return g;
};

