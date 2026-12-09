import * as THREE from 'three';
import { mesh, toon } from '@presentation/world/materials';

/**
 * What makes the pizza place look like a pizzeria, shown only while it is open (its station set's group).
 *
 * @remarks
 * - **Tables:** red-and-white checked cloths over the two café tables (a painted canvas; plain red
 *   where there is no DOM, as in the unit tests).
 * - **Service counter:** a stack of pizza boxes between the guests, and olive oil with a pot of basil
 *   where the burger place keeps its ketchup and mustard.
 */
const checked = (): THREE.Material => {
  if (typeof document === 'undefined') return toon(0xe0453a);
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (g === null) return toon(0xe0453a);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    g.fillStyle = (x + y) % 2 === 0 ? '#e0453a' : '#fff6ea';
    g.fillRect(x * 8, y * 8, 8, 8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.magFilter = THREE.NearestFilter;
  return new THREE.MeshToonMaterial({ map: tex });
};

export const buildPizzaDecor = (root: THREE.Group, counterY: number): void => {
  const cloth = checked();
  for (const z of [-1.3, 1.3]) {
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.02, 28), cloth);
    top.position.set(5.85, 0.66, z);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.5, 0.14, 28, 1, true), cloth);
    skirt.position.set(5.85, 0.6, z);
    root.add(top, skirt);
  }
  // Pizza boxes: kraft card, a red stamp on top, slightly askew like a real stack.
  for (let i = 0; i < 3; i++) {
    const box = mesh(new THREE.BoxGeometry(0.46, 0.07, 0.46), 0xd9b07a, { outline: 0.012 });
    box.position.set(4.0, counterY + 0.035 + i * 0.075, -1.3);
    box.rotation.y = [0.05, -0.08, 0.12][i] ?? 0;
    root.add(box);
  }
  const stamp = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.006, 16), 0xe0453a, { outline: false });
  stamp.position.set(4.0, counterY + 0.228, -1.3);
  root.add(stamp);
  // Olive oil and a pot of basil.
  const oil = mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.26, 12), 0xc9c24a, { outline: 0.012 });
  oil.position.set(4.0, counterY + 0.13, 2.75);
  const neck = mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.08, 8), 0xa8a03a, { outline: 0.008 });
  neck.position.set(4.0, counterY + 0.3, 2.75);
  const pot = mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.14, 14), 0xd9774a, { outline: 0.012 });
  pot.position.set(4.0, counterY + 0.07, 3.0);
  root.add(oil, neck, pot);
  for (const [dx, dz, s] of [[0, 0, 0.09], [0.06, 0.04, 0.07], [-0.05, 0.05, 0.07], [0.02, -0.06, 0.06]] as const) {
    const leaf = mesh(new THREE.SphereGeometry(s, 10, 8), 0x4f9a3a, { outline: 0.008 });
    leaf.position.set(4.0 + dx, counterY + 0.18 + s * 0.4, 3.0 + dz);
    root.add(leaf);
  }
};
