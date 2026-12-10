import * as THREE from 'three';
import { mesh, toon } from '@presentation/world/materials';
import { SW, brickChimney, cornerBoard, doubleDoor, paneWindow, plankWall, type WallColors } from '@presentation/world/swedish-parts';
import { gableRoof } from '@presentation/world/swedish-roof';

/**
 * The station house (owner 2026-12-10: "Swedish historical … cute"; concept
 * `docs/concepts/station.jpg`): a sage-green plank house with white corner boards, a red-brown
 * metal roof, a carved centre gable with a finial on each long side, many-paned windows with flower
 * boxes, small double doors, a clock and the name board. `station.ts` stands it behind the platform.
 */
export const STATION_COLORS = { cream: 0xb5cba5, red: 0x8e3b2e } as const;
const HOUSE: WallColors = { wall: 0xa9c29a, batten: 0x97b188, roof: STATION_COLORS.red, seam: 0x76302a, skin: 'boards' };

/** The name board's canvas (a train and the word, in the player's language). */
const board = (name: string): THREE.Mesh => {
  const w = 2.2;
  const h = 0.5;
  if (typeof document === 'undefined') return new THREE.Mesh(new THREE.PlaneGeometry(w, h), toon(STATION_COLORS.cream));
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 116;
  const c = cv.getContext('2d');
  if (c !== null) {
    c.fillStyle = '#2f6f5e';
    c.beginPath();
    c.roundRect(4, 4, 504, 108, 30);
    c.fill();
    c.strokeStyle = '#ffd36b';
    c.lineWidth = 6;
    c.stroke();
    c.fillStyle = '#fff6ea';
    c.font = "900 60px 'Baloo 2', Fredoka, system-ui, sans-serif";
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(name, 256, 62, 470);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
};

/** A carved centre gable over a face: a little gable roof, a window in it and a white finial. */
const crossGable = (): THREE.Group => {
  const g = new THREE.Group();
  const roof = gableRoof(0.9, 1.6, 0.85, HOUSE, 0.12);
  roof.rotation.y = Math.PI / 2;
  const win = paneWindow(0.42, 0.36, 2, 2, false);
  win.position.set(0, 0.12, 0.46);
  const finial = mesh(new THREE.ConeGeometry(0.07, 0.45, 6), SW.trim, { outline: 0.008 });
  finial.position.set(0, 1.12, 0.45);
  const knob = mesh(new THREE.SphereGeometry(0.08, 8, 6), SW.trim, { outline: 0.008 });
  knob.position.set(0, 0.92, 0.45);
  g.add(roof, win, finial, knob);
  return g;
};

/** The station house, its fronts on both long sides; `name` is the word on its boards. */
export const buildStationHouse = (name: string): THREE.Group => {
  const g = new THREE.Group();
  const W = 4.0;
  const D = 2.3;
  const H = 2.4;
  for (const [w, x, z, rot] of [[W, 0, D / 2 - 0.1, 0], [W, 0, -D / 2 + 0.1, Math.PI], [D, -W / 2 + 0.1, 0, -Math.PI / 2], [D, W / 2 - 0.1, 0, Math.PI / 2]] as const) {
    const wall = plankWall(w, H, HOUSE, 0.2);
    wall.position.set(x, 0, z);
    wall.rotation.y = rot;
    g.add(wall);
  }
  for (const [x, z] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]] as const) {
    const c = cornerBoard(H);
    c.scale.set(0.7, 1, 0.7);
    c.position.set(x, 0, z);
    g.add(c);
  }
  const roof = gableRoof(W, D, 1.0, HOUSE, 0.3);
  roof.position.y = H;
  const chimney = brickChimney(0.75);
  chimney.scale.set(0.7, 1, 0.7);
  chimney.position.set(-1.25, H + 0.45, -0.35);
  g.add(roof, chimney);
  // A front on both sides (owner: "the station should be on the other side too, so the user can
  // see it"): the platform side and the town side each get doors, two windows, a centre gable, a
  // clock and the name board.
  for (const side of [1, -1]) {
    const face = new THREE.Group();
    const door = doubleDoor();
    door.scale.set(0.62, 0.72, 1);
    door.position.set(0.95, 0, D / 2 - 0.02);
    face.add(door);
    for (const x of [-1.3, -0.35]) {
      const win = paneWindow(0.58, 0.72, 2, 3);
      win.position.set(x, 0.95, D / 2);
      face.add(win);
    }
    const gable = crossGable();
    gable.position.set(-0.8, H, D / 2 - 0.25);
    face.add(gable);
    // The clock under the centre gable's eaves, and the name board over the door.
    const clock = mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.08, 20), 0xffffff, { outline: 0.02 });
    clock.rotation.x = Math.PI / 2;
    clock.position.set(-0.8, H - 0.32, D / 2 + 0.06);
    const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.01), toon(0x2d2a33));
    hourHand.position.set(-0.8, H - 0.27, D / 2 + 0.11);
    const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.01), toon(0x2d2a33));
    minHand.position.set(-0.73, H - 0.32, D / 2 + 0.11);
    const sign = board(name);
    sign.scale.set(0.62, 0.62, 1);
    sign.position.set(0.95, 1.98, D / 2 + 0.07);
    face.add(clock, hourHand, minHand, sign);
    face.rotation.y = side > 0 ? 0 : Math.PI;
    g.add(face);
  }
  return g;
};
