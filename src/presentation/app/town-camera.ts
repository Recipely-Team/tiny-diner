import * as THREE from 'three';
import { DINER, FARM, PIZZA, SHOPS } from '@presentation/world/town-layout';

/**
 * The town's camera (2026-11-27, owner picked "Option B — follow the chef"; 2026-11-28: "make the
 * game top angle again — zoom in and out, but not too much"): a perspective camera high above and
 * behind the chef, looking down on it at about 47°, like the kitchen's diorama view. A vertical drag
 * tilts it down toward the horizon (owner: "users can change the camera angle to see the mountains,
 * the train and the clouds"). A day keeps the kitchen's own diorama camera (stage.ts).
 *
 * @remarks
 * - **Follows** the chef smoothly (`follow`, per frame); `snap` jumps there (opening the town).
 * - **Turn and zoom:** a sideways drag turns the view round the chef (`turn`), the wheel or a pinch
 *   moves it nearer or further (`zoom`); arrow keys walk relative to where it looks.
 * - **Sky:** a soft gradient behind everything and a light haze toward the horizon (only in town:
 *   the kitchen view is short-range and stays crisp).
 */
export const townCamera = new THREE.PerspectiveCamera(48, 1, 0.3, 700);

const state = {
  /** Where the camera looks from, round the chef (0 = from the south, looking north). */
  yaw: 0,
  dist: 11,
  /** Height over the chef as a share of the distance: 0.5 is the default follow view. */
  rise: 0.5,
  target: new THREE.Vector3(0, 0, 6),
};
/** Zoom range: near enough to see the chef's face, far enough to see the square (not the whole map). */
const DIST = { min: 8, max: 15 } as const;
/** How far the view tilts: from looking across the valley (low) to the top-down view (high). */
const TILT = { low: 0.3, high: 0.75 } as const;

/** Portrait phones stand the camera a little further back (their view is narrow). */
let reach = 1;

/** Buildings the camera never goes into (ground box and roof height). */
const BUILDINGS = [
  { x0: DINER.x0 - 0.9, x1: DINER.x1 + 0.4, z0: DINER.z0 - 0.7, z1: DINER.z1 + 0.9, h: 7.4 },
  // The whole inn with its bread oven at the back and the porch at the door (the camera once stood inside its walls).
  { x0: PIZZA.x0 - 0.7, x1: PIZZA.x1 + 0.7, z0: PIZZA.z0 - 2.0, z1: PIZZA.z1 + 1.6, h: 7.0 },
  { x0: FARM.barn.x - 1.5, x1: FARM.barn.x + 1.5, z0: FARM.barn.z - 1.7, z1: FARM.barn.z + 1.7, h: 4.6 },
  { x0: SHOPS.x0 - 0.8, x1: SHOPS.x1 + 0.3, z0: SHOPS.z0 - 0.2, z1: SHOPS.z1 + 0.2, h: 4.8 },
] as const;
export const inside = (x: number, y: number, z: number): boolean => BUILDINGS.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && y < b.h);

/**
 * How far back the camera can stand without a building between it and the chef (owner 2026-11-28:
 * turning the view put the camera inside the burger place's roof): it steps in along the line of
 * sight until the way is clear.
 */
const blocked = (t: THREE.Vector3, back: THREE.Vector3, d: number, top: number): boolean => {
  for (let k = 0.05; k <= 1; k += 0.05) {
    const y = t.y + 1 + (top - t.y - 1) * k;
    if (inside(t.x + back.x * d * k, y, t.z + back.z * d * k)) return true;
  }
  return false;
};

/**
 * Where the camera can stand without a building between it and the chef (owner 2026-11-28: turning
 * the view put the camera inside the burger place's roof): first it rises over the roof and looks
 * down; only if that is still blocked does it step in along the line of sight.
 */
const clearView = (t: THREE.Vector3, back: THREE.Vector3, want: number): { d: number; y: number } => {
  const y = t.y + want * state.rise;
  if (!blocked(t, back, want, y)) return { d: want, y };
  // Behind a building: first come closer at the same angle (a roof filling the screen hides the chef).
  for (let d = want - 0.5; d >= 4; d -= 0.5) if (!blocked(t, back, d, t.y + d * state.rise)) return { d, y: t.y + d * state.rise };
  for (const lift of [1.3, 1.6]) if (!blocked(t, back, want, y * lift)) return { d: want, y: y * lift };
  for (let d = want; d > 2.4; d -= 0.4) if (!blocked(t, back, d, y * 1.3)) return { d, y: y * 1.3 };
  return { d: 2.4, y: y * 1.3 };
};

const place = (): void => {
  const t = state.target;
  const back = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
  const v = clearView(t, back, state.dist * reach);
  townCamera.position.set(t.x + back.x * v.d, v.y, t.z + back.z * v.d);
  // Looking down: at the chef, a little ahead. Tilted low: further ahead and higher, so the
  // horizon, the mountains and the sky come into view.
  const low = 1 - (state.rise - TILT.low) / (TILT.high - TILT.low);
  const ahead = 3 + low * 4;
  townCamera.lookAt(t.x - back.x * ahead, t.y + 1.2 + low * 1.4, t.z - back.z * ahead);
  townCamera.updateMatrixWorld();
};

/** When the player last turned the view by hand (auto-turning waits a moment after it). */
let turnedAt = -Infinity;
const HAND_PAUSE_MS = 2000;

/**
 * Eases the camera after the chef at `p` (dt seconds since the last frame). While the chef walks,
 * the view swings round behind it, the way it faces (owner 2026-11-27: "the camera can turn with
 * the chef's face automatically, and the user can change the angle too") — unless the player
 * turned the view by hand in the last two seconds.
 */
export const follow = (p: THREE.Vector3, dt: number, facing?: number, walking = false): void => {
  state.target.lerp(new THREE.Vector3(p.x, p.y, p.z), Math.min(1, dt * 5));
  if (walking && facing !== undefined && performance.now() - turnedAt > HAND_PAUSE_MS) {
    const want = facing + Math.PI;
    const diff = Math.atan2(Math.sin(want - state.yaw), Math.cos(want - state.yaw));
    state.yaw += diff * Math.min(1, dt * 1.6);
  }
  place();
};

/** Jumps straight to the chef (the town opens). */
export const snap = (p: THREE.Vector3): void => {
  state.target.set(p.x, 0, p.z);
  place();
};

/** Turns the view round the chef by a drag of `dx` pixels. */
export const turn = (dx: number): void => {
  turnedAt = performance.now();
  state.yaw -= dx * 0.006;
  place();
};

/** Tilts the view by a vertical drag of `dy` pixels (down: toward the horizon). */
export const tilt = (dy: number): void => {
  turnedAt = performance.now();
  state.rise = Math.min(TILT.high, Math.max(TILT.low, state.rise - dy * 0.004));
  place();
};

/** Moves the camera nearer (negative) or further (positive). */
export const zoom = (amount: number): void => {
  state.dist = Math.min(DIST.max, Math.max(DIST.min, state.dist * (1 + amount)));
  place();
};

/** The view's current turn (tests read it). */
export const townYaw = (): number => state.yaw;

/** Which way the view looks (as a chef's facing angle) and how far it is tilted toward the horizon (0–1). */
export const townView = (): { facing: number; up: number; byHand: boolean } => ({ facing: state.yaw + Math.PI, up: 1 - (state.rise - TILT.low) / (TILT.high - TILT.low), byHand: performance.now() - turnedAt < 4000 });

/** Keeps the lens matched to the screen. */
export const resizeTown = (w: number, h: number): void => {
  townCamera.aspect = w / Math.max(1, h);
  // Portrait phones see less across: a wider lens and a step back keep the street in view.
  townCamera.fov = h > w ? 72 : 48;
  reach = h > w ? 1.35 : 1;
  townCamera.updateProjectionMatrix();
};

/** A sky gradient (top blue to a pale horizon) for the scene's background. */
export const skyTexture = (): THREE.Texture | null => {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 4;
  cv.height = 256;
  const c = cv.getContext('2d');
  if (c === null) return null;
  const g = c.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#7ec4f0');
  g.addColorStop(0.55, '#bfe3f7');
  g.addColorStop(1, '#eaf6fb');
  c.fillStyle = g;
  c.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/**
 * The haze toward the horizon (town only): the panorama's own soft ground green, reached just before
 * the backdrop, so the grass, the road and the river fade into it with no seam.
 */
export const HAZE = new THREE.Fog(0xcfe6f5, 90, 320);

/**
 * Trees standing between the camera and the chef step aside (hidden while they would block the
 * view; owner 2026-11-27: a tree in front of the camera hid everything). `trees` are the town's
 * trees (tagged `userData.occluder`), each checked on the ground plane against the line of sight.
 */
export const hideBlockingTrees = (trees: readonly THREE.Object3D[], chef: THREE.Vector3): void => {
  const c = townCamera.position;
  const dx = chef.x - c.x;
  const dz = chef.z - c.z;
  const len2 = dx * dx + dz * dz;
  for (const t of trees) {
    const p = t.position;
    const u = len2 === 0 ? 1 : ((p.x - c.x) * dx + (p.z - c.z) * dz) / len2;
    const near = Math.hypot(p.x - c.x, p.z - c.z) < 3.2;
    const off = Math.hypot(c.x + dx * u - p.x, c.z + dz * u - p.z);
    t.visible = !(near || (u > 0 && u < 0.92 && off < 1.6 * t.scale.x + 0.6));
  }
};
