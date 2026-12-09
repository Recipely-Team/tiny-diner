import * as THREE from 'three';
import { mesh } from '@presentation/world/materials';

/**
 * The pizza place's wood-fired oven, on the back counter where the burger place has a grill.
 *
 * @remarks
 * - **Look:** a terracotta dome on a stone base, a dark arched mouth with a brick rim facing the cook,
 *   a little chimney, and a log pile beside it.
 * - **The pizza** sits half inside the mouth (`top`): the dome hides its back half, so it reads as in the oven.
 * - **The glow** (transparent, so the static merge leaves it alone) lights the mouth while a pizza bakes.
 */
export const buildOven = (root: THREE.Object3D, x: number, topY: number, backZ: number): { readonly glow: THREE.Mesh; readonly top: THREE.Vector3 } => {
  const cz = backZ - 0.14;
  const base = mesh(new THREE.BoxGeometry(0.98, 0.1, 0.86), 0xb9b2a8, { outline: 0.02 });
  base.position.set(x, topY + 0.05, backZ - 0.02);
  const dome = mesh(new THREE.SphereGeometry(0.42, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2), 0xd9774a, { outline: 0.025 });
  dome.scale.y = 0.95;
  dome.position.set(x, topY + 0.1, cz);
  const mouthZ = cz + 0.425;
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.21, 20, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x2b1a14 }));
  mouth.position.set(x, topY + 0.1, mouthZ);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.19, 20, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0xff7a2e, transparent: true, opacity: 0 }));
  glow.position.set(x, topY + 0.1, mouthZ + 0.004);
  const rim = mesh(new THREE.TorusGeometry(0.225, 0.04, 8, 18, Math.PI), 0xb4532f, { outline: 0.012 });
  rim.position.set(x, topY + 0.1, mouthZ + 0.01);
  const chimney = mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.3, 12), 0x8e8a86, { outline: 0.015 });
  chimney.position.set(x + 0.14, topY + 0.1 + 0.4 + 0.1, cz - 0.12);
  const cap = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 12), 0x6c6864, { outline: 0.01 });
  cap.position.set(x + 0.14, topY + 0.1 + 0.4 + 0.27, cz - 0.12);
  root.add(base, dome, mouth, glow, rim, chimney, cap);
  for (const [i, dy] of [0.05, 0.05, 0.13].entries()) {
    const log = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.3, 10), 0x8a5a3a, { outline: 0.012 });
    log.rotation.x = Math.PI / 2;
    log.position.set(x - 0.4 + (i === 2 ? 0.045 : i * 0.09), topY + 0.1 + dy, backZ + 0.18);
    root.add(log);
  }
  return { glow, top: new THREE.Vector3(x, topY + 0.11, mouthZ - 0.05) };
};

/** A wooden pizza peel hanging on the wall over the ovens (the pizza place's answer to the grill hood). */
export const buildPeel = (root: THREE.Object3D, x: number, y: number, z: number): void => {
  const blade = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 24), 0xd9a066, { outline: 0.015 });
  blade.rotation.x = Math.PI / 2;
  blade.position.set(x, y, z);
  const handle = mesh(new THREE.BoxGeometry(0.07, 0.55, 0.03), 0xb27a45, { outline: 0.012 });
  handle.position.set(x, y + 0.52, z);
  const hook = mesh(new THREE.SphereGeometry(0.035, 10, 8), 0x6b6f7a, { outline: false });
  hook.position.set(x, y + 0.8, z + 0.02);
  root.add(blade, handle, hook);
};
