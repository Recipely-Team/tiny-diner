import * as THREE from 'three';
import { buildKitchen } from '@presentation/world/kitchen';
import { mergeStatic } from '@presentation/world/merge-static';
import { Train } from '@presentation/world/train';
import { Hud } from '@presentation/ui/hud';
import { GardenView } from '@presentation/world/garden';
import { TipsJar } from '@presentation/world/tips-jar';
import { buildYard } from '@presentation/world/yard';
import { buildPizzaLot, setPizzaOpen } from '@presentation/world/pizza-lot';
import { buildTown } from '@presentation/world/town';
import { buildLandscape } from '@presentation/world/landscape';
import { HAZE, resizeTown, skyTexture, snap, townCamera } from '@presentation/app/town-camera';
import { buildBurgerPlace } from '@presentation/world/burger-place';
import { Clouds } from '@presentation/world/clouds';
import { Water } from '@presentation/world/water';

/**
 * The stage: renderer, scene, lights, the kitchen, the camera fitted to it, and the HUD.
 *
 * - **Rendering:** Three.js WebGL, orthographic "diorama" camera fitted to the room for any aspect
 *   (portrait phones included), toon materials, one soft shadow light, pixel ratio capped at 2.
 * - Performance and looks (docs/research/performance.md): pixel ratio up to 2 with antialiasing
 *   (1.5 without it looked jagged on 2.5–3× phones), lowered step by step only when frames run long;
 *   the room's shadows are drawn once (characters carry their own shadow discs).
 */
const app = document.getElementById('app') as HTMLElement;
const DPR = window.devicePixelRatio || 1;
const PIXEL_CAP = Math.min(2, DPR);
// A logarithmic depth buffer: the town camera sees from 0.3 to 400 away, and close layers (road on
// grass, snow on rock) flickered as it moved (owner 2026-11-27: "objects are flickering").
export const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', logarithmicDepthBuffer: true });
renderer.setPixelRatio(PIXEL_CAP);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0xcdeaf9, 1);
app.append(renderer.domElement);

export const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xfff4e6, 0xb88a6a, 1.25));
const sun = new THREE.DirectionalLight(0xfff2dc, 2.4);
sun.position.set(6, 12, 7);
sun.castShadow = true;
const SHADOW = Math.min(matchMedia('(pointer: coarse)').matches ? 2048 : 4096, renderer.capabilities.maxTextureSize);
sun.shadow.mapSize.set(SHADOW, SHADOW);
// The sun's shadows cover the whole town (centred on it), not just the kitchen.
sun.target.position.set(-3.6, 0, 5.6);
sun.position.set(2.4, 12, 12.6);
scene.add(sun.target);
sun.shadow.camera.left = -19;
sun.shadow.camera.right = 19;
sun.shadow.camera.top = 19;
sun.shadow.camera.bottom = -19;
sun.shadow.camera.far = 60;
sun.shadow.bias = -0.0008;
sun.shadow.radius = 3;
scene.add(sun);

export const kitchen = buildKitchen();
for (const s of kitchen.stations) s.slot.userData['dynamic'] = true;
export const merge = mergeStatic(kitchen.root);
scene.add(kitchen.root);
/**
 * The farm's garden across the street (docs/garden-spec.md, `world/town-layout.ts`). Its beds are
 * merged like the room; the plants stay separate (they grow).
 */
export const garden = new GardenView(3);
/** The tips jar on the service counter's back end (fills while the player is away). */
export const tipsJar = new TipsJar();
tipsJar.root.position.set(4.0, 0.9, -2.9);
kitchen.root.add(tipsJar.root);
mergeStatic(garden.root);
kitchen.root.add(garden.root);
/** The yard around the diner: market stall, mailbox, cookbook stand (the hub, screens/title.ts). */
export const yard = buildYard();
mergeStatic(yard.root);
kitchen.root.add(yard.root, yard.hits);
/** The pizza place next door: bought with coins, it opens its own kitchen and days (`@domain/places`). */
const pizzaLot = buildPizzaLot();
mergeStatic(pizzaLot);
kitchen.root.add(pizzaLot);
/** The pizza place's front: lanterns and a painted menu once bought, planks on the door before. */
export const showPizzaOpen = (open: boolean): void => setPizzaOpen(pizzaLot, open);
/** The town around it all: grass, the main street, the farm, the market square, trees (never moves). */
const town = buildTown();
mergeStatic(town);
kitchen.root.add(town);
/**
 * The burger place from outside: walls, roof, signs and umbrellas show in town and hide for a day
 * (owner: "before the user goes in they shouldn't see inside"); the low terrace always shows.
 */
const burger = buildBurgerPlace();
mergeStatic(burger.outside);
mergeStatic(burger.extras);
mergeStatic(burger.terrace);
burger.outside.visible = false;
burger.extras.visible = false;
/** Redraws the burger place's name board in the player's language (after the app says which). */
export const relabelBurger = (): void => {
  burger.relabel();
  view.needsRender = true;
};
kitchen.root.add(burger.outside, burger.extras, burger.terrace);
/** The valley around the town: mountains, the river, forest, the road running away (never moves). */
const land = buildLandscape();
mergeStatic(land);
kitchen.root.add(land);
/** Clouds drifting over the mountains and the valley's edges (moved per frame, never merged). */
export const clouds = new Clouds();
clouds.root.visible = false;
/** Moving water: the river's streaks, the waterfall, the fountain's ripples (per frame, never merged). */
export const water = new Water();
kitchen.root.add(water.root);
/** The steam train that passes now and then on the railway (`world/train.ts`). */
export const train = new Train();
scene.add(train.root);
clouds.root.userData['dynamic'] = true;
scene.add(clouds.root);
/** Bought decor, rebuilt whenever the shop changes it (added after the merge: a handful of meshes). */
export const decorGroup = new THREE.Group();
kitchen.root.add(decorGroup);

/** Bakes the room's shadow map once: only static room parts cast; everything that moves has a disc. */
export const bakeShadows = (): void => {
  const isStatic = (o: THREE.Object3D): boolean => {
    let inRoom = false;
    for (let p: THREE.Object3D | null = o; p !== null; p = p.parent) {
      if (p.userData['dynamic'] === true) return false;
      if (p === kitchen.root) inRoom = true;
    }
    return inRoom;
  };
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh && o.castShadow && !isStatic(o)) o.castShadow = false;
  });
  renderer.shadowMap.needsUpdate = true;
};

/** The kitchen's diorama camera (a day). */
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 260);
/** The camera drawing now: the kitchen's for a day, the follow camera in town (`town-camera.ts`). */
export let camera: THREE.OrthographicCamera | THREE.PerspectiveCamera = ortho;
const sky = skyTexture();
if (sky !== null) scene.background = sky;
const LOOK = new THREE.Vector3(0.9, 0.6, -0.1);

export const hud = new Hud(document.body);

/**
 * The cameras.
 *
 * @remarks
 * - **Room** (a day): the kitchen centred in the diorama camera, fitted to the screen with room
 *   for the HUD bar.
 * - **Yard** (the town): the perspective follow camera (`town-camera.ts`), with the sky, the haze
 *   and the clouds; the burger place shows from outside.
 */
export const cam = { mode: 'room' as 'yard' | 'room', scale: 1, roomScale: 1, panel: { right: 0, bottom: 0 } };
let base = { cx: 0, cy: 0 };

const extents = (b: THREE.Box3): { minX: number; maxX: number; minY: number; maxY: number } => {
  const inv = ortho.matrixWorldInverse;
  const e = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  for (const x of [b.min.x, b.max.x]) {
    for (const y of [b.min.y, b.max.y]) {
      for (const z of [b.min.z, b.max.z]) {
        const p = new THREE.Vector3(x, y, z).applyMatrix4(inv);
        e.minX = Math.min(e.minX, p.x);
        e.maxX = Math.max(e.maxX, p.x);
        e.minY = Math.min(e.minY, p.y);
        e.maxY = Math.max(e.maxY, p.y);
      }
    }
  }
  return e;
};

/** Puts the kitchen's camera where the room framing says. */
export const applyView = (): void => {
  const halfW = window.innerWidth / 2 / cam.scale;
  const halfH = window.innerHeight / 2 / cam.scale;
  ortho.left = base.cx - halfW;
  ortho.right = base.cx + halfW;
  ortho.top = base.cy + halfH;
  ortho.bottom = base.cy - halfH;
  ortho.updateProjectionMatrix();
  view.needsRender = true;
};

/** Fits the room into the view for the current aspect, leaving room for the HUD bar. */
const fit = (): void => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  resizeTown(w, h);
  // Portrait phones look from the street side, so the room's long axis runs up the screen.
  const portrait = h > w * 1.15;
  ortho.position.copy(LOOK).add(portrait ? new THREE.Vector3(15, 17, 5.5) : new THREE.Vector3(9, 13, 15));
  ortho.lookAt(LOOK);
  ortho.updateMatrixWorld();
  const e = extents(kitchen.bounds);
  const short = h < 520;
  const topPad = short ? 52 : 70;
  const botPad = short ? 34 : 56;
  const { right, bottom } = cam.panel;
  const usableH = Math.max(100, h - topPad - botPad - bottom);
  cam.roomScale = Math.min(Math.max(100, w - right) / (e.maxX - e.minX), usableH / (e.maxY - e.minY)) * 0.98;
  cam.scale = cam.roomScale;
  base = { cx: (e.minX + e.maxX) / 2 + right / 2 / cam.roomScale, cy: (e.minY + e.maxY) / 2 + ((botPad - topPad) / 2 - bottom / 2) / cam.roomScale };
  applyView();
};

/** Keeps the kitchen clear of a panel on the right or at the bottom (the burger place's menu, in pixels). */
export const reserveRoom = (right: number, bottom: number): void => {
  if (cam.panel.right === right && cam.panel.bottom === bottom) return;
  cam.panel = { right, bottom };
  fit();
};

/** Switches between the day's kitchen camera and the town's follow camera. */
export const setCameraMode = (mode: 'yard' | 'room'): void => {
  if (cam.mode === mode) return;
  cam.mode = mode;
  camera = mode === 'yard' ? townCamera : ortho;
  const town = mode === 'yard';
  burger.outside.visible = town;
  burger.extras.visible = town;
  clouds.root.visible = town;
  scene.fog = town ? HAZE : null;
  renderer.shadowMap.needsUpdate = true;
  applyView();
};

/** Puts the town camera on a world point (the chef, when the town opens). */
export const focusOn = (p: THREE.Vector3): void => {
  snap(p);
  view.needsRender = true;
};

/** Set when the scene must be drawn even while paused (resize). */
export const view = { needsRender: true };
/** Grows the garden to the farm's bed count (the farm's grid has room for all nine). */
export const growGarden = (beds: number): void => {
  if (!garden.setCount(beds, (g) => mergeStatic(g))) return;
  bakeShadows();
  view.needsRender = true;
};
window.addEventListener('resize', () => {
  fit();
  bakeShadows();
  view.needsRender = true;
});
fit();

/**
 * Adaptive resolution: only a really slow run (under ~25 fps over ~1 s) lowers the pixel ratio a
 * step, never below 1.5 on sharp screens; a steady run near 50+ fps raises it back.
 * @remarks
 * - **Why not 22 ms:** phones in Low Power Mode and some WebViews cap the loop at 30 fps (33 ms),
 *   which used to read as "slow" and left the game blurry at 1× for good.
 * - **Gaps are skipped:** an interval over 100 ms (pause, app switch, loading) is not a frame.
 */
const PIXEL_FLOOR = Math.min(1.5, PIXEL_CAP);
export const quality = { ratio: PIXEL_CAP, sum: 0, n: 0, fast: 0, last: performance.now() };
export const adaptQuality = (): void => {
  const now = performance.now();
  const gap = now - quality.last;
  quality.last = now;
  if (gap > 100) return;
  quality.sum += gap;
  quality.n += 1;
  if (quality.n < 60) return;
  const avg = quality.sum / quality.n;
  quality.sum = 0;
  quality.n = 0;
  if (avg > 40 && quality.ratio > PIXEL_FLOOR) {
    quality.ratio = Math.max(PIXEL_FLOOR, quality.ratio - 0.25);
    quality.fast = 0;
  } else if (avg < 20 && quality.ratio < PIXEL_CAP && ++quality.fast >= 3) {
    quality.ratio = Math.min(PIXEL_CAP, quality.ratio + 0.25);
    quality.fast = 0;
  } else return;
  renderer.setPixelRatio(quality.ratio);
  fit();
};

/** Where `p` is on screen, or null when it is behind the camera or more than `margin` px off screen. */
export const onScreen = (p: THREE.Vector3, margin = 40): { x: number; y: number } | null => {
  const v = p.clone().project(camera);
  if (v.z > 1) return null;
  const s = { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight };
  return s.x < -margin || s.y < -margin || s.x > window.innerWidth + margin || s.y > window.innerHeight + margin ? null : s;
};

export const toScreen = (p: THREE.Vector3): { x: number; y: number } => {
  const v = p.clone().project(camera);
  return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight };
};
