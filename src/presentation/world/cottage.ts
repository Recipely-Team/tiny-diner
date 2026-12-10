import * as THREE from 'three';
import { dirtPath } from '@presentation/world/dirt-path';
import { roadZ } from '@presentation/world/town-layout';
import { COTTAGES, LANE } from '@presentation/world/village-plan';
import { SW, brickChimney, cornerBoard, flowerBox, paneWindow, plankWall, sbox, wallLantern, type WallColors } from '@presentation/world/swedish-parts';
import { gableRoof } from '@presentation/world/swedish-roof';

/**
 * The village's cottages and the lane they stand on (ChatGPT review 2026-12-10: the town map
 * scored 5.5/10 — "too much empty green space", "add houses", "winding village paths"): small
 * one-storey Swedish houses in Falu red, ochre, sage and cream, white corner boards, a metal gable
 * roof, a green door between two flower-boxed windows, a brick chimney, a lantern by the door.
 *
 * @remarks
 * - Placed and sized by `COTTAGES` in `town-layout.ts` (walls, obstacles and camera boxes come
 *   from that list), each turned to face the lane.
 * - The lane (`LANE`) is a dirt path; short paths join each door to it.
 */
const H = 2.4;
const RISE = 1.25;
/** Roof colours by cottage, mostly warm reds like the concept map's roofs, one slate. */
const ROOFS = [0x4f5a63, 0xa8452f, 0x9a3b2c, 0xb5523a, 0xa8452f, 0x9a3b2c, 0xb5523a, 0xa8452f] as const;
const DOOR = 0x4d6b45;

const darker = (c: number, k: number): number => new THREE.Color(c).multiplyScalar(k).getHex();

const cottage = (w: number, d: number, wall: number, roofColor: number): THREE.Group => {
  const g = new THREE.Group();
  const colors: WallColors = { wall, batten: darker(wall, 0.88), roof: roofColor, seam: darker(roofColor, 0.8), skin: 'boards' };
  const side = (len: number, x: number, z: number, rot: number): void => {
    const p = plankWall(len, H, colors, 0.2);
    p.position.set(x, 0, z);
    p.rotation.y = rot;
    g.add(p);
  };
  side(w, 0, d / 2 - 0.1, 0);
  side(w, 0, -d / 2 + 0.1, Math.PI);
  side(d - 0.4, -w / 2 + 0.1, 0, -Math.PI / 2);
  side(d - 0.4, w / 2 - 0.1, 0, Math.PI / 2);
  for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]] as const) {
    const c = cornerBoard(H);
    c.scale.set(0.7, 1, 0.7);
    c.position.set(x, 0, z);
    g.add(c);
  }
  const roof = gableRoof(w, d, RISE, colors, 0.3);
  roof.position.y = H;
  g.add(roof);
  const chimney = brickChimney(1.1);
  chimney.scale.setScalar(0.75);
  chimney.position.set(w * 0.25, H + RISE * 0.45, -d * 0.15);
  g.add(chimney);
  // The front: a green door in a white frame between two windows with flower boxes.
  const frame = sbox(0.98, 1.98, 0.08, SW.trim, 0.012);
  frame.position.set(0, 0.99, d / 2 + 0.02);
  const door = sbox(0.8, 1.86, 0.08, DOOR, 0.012);
  door.position.set(0, 0.93, d / 2 + 0.06);
  const knob = sbox(0.06, 0.06, 0.06, SW.iron, false);
  knob.position.set(0.28, 0.95, d / 2 + 0.12);
  g.add(frame, door, knob);
  for (const s of [-1, 1]) {
    const win = paneWindow(0.78, 0.82, 2, 2, false, 'home');
    win.position.set(s * (w / 2 - 0.85), 0.95, d / 2);
    const box = flowerBox(0.86);
    box.position.set(s * (w / 2 - 0.85), 0.72, d / 2 + 0.17);
    g.add(win, box);
  }
  const lamp = wallLantern();
  lamp.position.set(0.72, 1.7, d / 2);
  g.add(lamp);
  const back = paneWindow(0.7, 0.74, 2, 2, false, 'home');
  back.rotation.y = Math.PI;
  back.position.set(-w * 0.2, 1.0, -d / 2);
  g.add(back);
  return g;
};

/** Whether (x, z) is on the main street (paths stop at its kerb). */
const onStreet = (x: number, z: number): boolean => Math.abs(z - roadZ(x)) < 1.25;

export const buildCottages = (): THREE.Group => {
  const root = new THREE.Group();
  root.add(dirtPath(LANE, 1.2, -0.106, 0xd8bf94, 120, onStreet));
  COTTAGES.forEach((c, i) => {
    const house = cottage(c.w, c.d, c.wall, ROOFS[i % ROOFS.length] ?? 0xa8452f);
    house.position.set(c.x, 0, c.z);
    house.rotation.y = c.rot;
    house.userData['prop'] = 'cottage';
    root.add(house);
    // A short path from the door to the nearest point of the lane.
    const up = new THREE.Vector3(0, 1, 0);
    const door = new THREE.Vector3(0, 0, c.d / 2 + 0.3).applyAxisAngle(up, c.rot).add(new THREE.Vector3(c.x, 0, c.z));
    // A step straight out from the door before the path bends toward the lane.
    const out = new THREE.Vector3(0, 0, c.d / 2 + 1.3).applyAxisAngle(up, c.rot).add(new THREE.Vector3(c.x, 0, c.z));
    let best: readonly [number, number] = LANE[0] ?? [door.x, door.z];
    for (const p of LANE) if (Math.hypot(p[0] - door.x, p[1] - door.z) < Math.hypot(best[0] - door.x, best[1] - door.z)) best = p;
    if (Math.hypot(best[0] - door.x, best[1] - door.z) < 6) root.add(dirtPath([[door.x, door.z], [out.x, out.z], [best[0], best[1]]], 0.8, -0.107, 0xd8bf94, 16));
  });
  return root;
};
