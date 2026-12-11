import * as THREE from 'three';
import { mesh } from '@presentation/world/materials';
import { DINER } from '@presentation/world/town-layout';
import { SW, sbox } from '@presentation/world/swedish-parts';
import { faceUv } from '@presentation/world/face-uv';
import { windowView } from '@presentation/world/textures';
import { BG } from '@presentation/world/burger-palette';

/**
 * The rounded corner bay: a big quarter-plus drum on the front-left corner (ChatGPT review
 * 2026-12-10: "add the concept's rounded corner bay"). Its arc runs from the west wall round to the
 * front wall, ending on both, so no gap shows; it stands 0.4 out west and 0.85 out front.
 */
export const BAY = { x: DINER.x0 + 1.2, z: DINER.z1 - 0.75, r: 1.6 } as const;
/** Arc angles (CylinderGeometry: x = r·sin θ, z = r·cos θ): from the west wall to the front wall. */
const BAY_A0 = -Math.PI + Math.asin((BAY.x - DINER.x0) / BAY.r);
const BAY_A1 = Math.acos((DINER.z1 - BAY.z) / BAY.r);
/** Where the bay meets the front wall. */
export const BAY_FRONT_X = BAY.x + BAY.r * Math.sin(BAY_A1);

/** A curved band of the bay: an arc of a cylinder around its corner. */
const arc = (r: number, h: number, color: number, glass = false): THREE.Mesh => {
  const geo = new THREE.CylinderGeometry(r, r, h, 36, 1, !glass, BAY_A0, BAY_A1 - BAY_A0);
  if (glass) return new THREE.Mesh(faceUv(geo, 2.4), windowView('diner', BG.glassBlue, 2.4));
  return mesh(geo, color, { outline: 0.015 });
};

/** The rounded glass bay on the front-left corner: a yellow sill, curved glass with white mullions, a tiled cap. */
export const bay = (g: THREE.Group): void => {
  const b = new THREE.Group();
  const sill = arc(BAY.r, 0.75, BG.wall);
  sill.position.y = 0.375;
  const plinth = arc(BAY.r + 0.04, 0.4, SW.stone);
  plinth.position.y = 0.2;
  const glass = arc(BAY.r - 0.02, 1.7, 0, true);
  glass.position.y = 0.75 + 0.85;
  // A cream header up to the main roof, whose eave now sweeps round the bay (rounded-hip-roof.ts),
  // with the diner's red stripe through it.
  const head = arc(BAY.r + 0.03, 0.56, SW.trim);
  head.position.y = 2.45 + 0.28;
  const rim = arc(BAY.r + 0.04, 0.07, BG.red);
  rim.position.y = 2.66;
  b.add(sill, plinth, glass, head, rim);
  for (let i = 1; i < 5; i++) {
    const a = BAY_A0 + (i / 5) * (BAY_A1 - BAY_A0);
    const light = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 10), new THREE.MeshBasicMaterial({ color: 0xffe3a0 }));
    light.position.set(Math.sin(a) * (BAY.r + 0.13), 2.955, Math.cos(a) * (BAY.r + 0.13));
    b.add(light);
  }
  for (let i = 0; i <= 7; i++) {
    const a = BAY_A0 + (i / 7) * (BAY_A1 - BAY_A0);
    const m = sbox(0.07, 1.75, 0.07, SW.trim, false);
    m.position.set(Math.sin(a) * BAY.r, 1.6, Math.cos(a) * BAY.r);
    b.add(m);
  }
  b.position.set(BAY.x, 0, BAY.z);
  g.add(b);
};

