import { describe, expect, it } from 'vitest';
import * as THREE from 'three';

const { buildKitchenShell } = await import('@presentation/world/kitchen-shell');
const { DINER, MILL, CAVE, RAIL_LINE, inLake } = await import('@presentation/world/town-layout');
const { FOREST, distTo } = await import('@presentation/world/valley');
const { RAIL_CURVE, RAIL_LENGTH } = await import('@presentation/world/railway');
const { Train } = await import('@presentation/world/train');
const { buildBurgerPlace, ROOF_TOP } = await import('@presentation/world/burger-place');

/**
 * This round's world pieces (owner 2026-11-28): the kitchen's walls, the railway and its train,
 * the windmill and the cave.
 */
describe('kitchen walls', () => {
  // "The back of the diner flickers when the angle changes": the kitchen's back wall shared its
  // faces with the building's own back wall, and the two fought for the same pixels.
  it('never share a face with the burger place walls (no flicker)', () => {
    const root = new THREE.Group();
    buildKitchenShell(root);
    root.updateMatrixWorld(true);
    const T = 0.2;
    const xs = [DINER.x0, DINER.x0 + T, DINER.x1 - T, DINER.x1];
    const zs = [DINER.z0, DINER.z0 + T];
    const clash: string[] = [];
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh) return;
      const b = new THREE.Box3().setFromObject(o);
      if (b.max.y < 0.1) return;
      for (const x of xs) for (const v of [b.min.x, b.max.x]) if (Math.abs(v - x) < 0.01) clash.push(`x ${v.toFixed(2)}`);
      for (const z of zs) for (const v of [b.min.z, b.max.z]) if (Math.abs(v - z) < 0.01) clash.push(`z ${v.toFixed(2)}`);
    });
    expect(clash).toEqual([]);
  });
});

describe('railway and train', () => {
  it('runs on its rails, then rests out of sight, and comes back the other way', () => {
    const train = new Train();
    train.depart();
    const onRail = (o: THREE.Object3D): number => {
      let best = Infinity;
      for (let i = 0; i <= 2000; i++) {
        const p = RAIL_CURVE.getPointAt(i / 2000);
        best = Math.min(best, Math.hypot(p.x - o.position.x, p.z - o.position.z));
      }
      return best;
    };
    let worst = 0;
    let seen = false;
    for (let f = 0; f < 3000 && !(seen && !train.running); f++) {
      train.update(1 / 20);
      if (!train.running) continue;
      seen = true;
      if (f % 50 === 0) for (const c of train.root.children) if (c instanceof THREE.Group && c.visible) worst = Math.max(worst, onRail(c));
    }
    expect(seen).toBe(true);
    expect(worst).toBeLessThan(0.3);
    expect(train.running).toBe(false);
    expect(train.root.visible).toBe(false);
    expect(RAIL_LENGTH).toBeGreaterThan(300);
  });

  it('keeps trees off the line, the windmill and the cave', () => {
    const onLine = FOREST.filter((t) => distTo(RAIL_LINE, t.x, t.z) < 2.6);
    const onMill = FOREST.filter((t) => Math.hypot(t.x - MILL.x, t.z - MILL.z) < MILL.r + 1);
    const onCave = FOREST.filter((t) => Math.hypot(t.x - CAVE.x, t.z - CAVE.z) < CAVE.r + 1);
    // The lake (owner: "like in the ChatGPT image") is open water: no tree stands in it.
    const inWater = FOREST.filter((t) => inLake(t.x, t.z, 0.5));
    expect([...onLine, ...onMill, ...onCave, ...inWater]).toEqual([]);
  });
});

describe('burger place', () => {
  // "The burger flies": the big burger stood 0.8 over the roof with nothing under it.
  it('stands its big burger on the roof, not in the air', () => {
    const b = buildBurgerPlace();
    b.outside.updateMatrixWorld(true);
    const burger = b.outside.getObjectByName('roof burger');
    expect(burger).toBeDefined();
    const box = new THREE.Box3().setFromObject(burger as THREE.Object3D);
    const under = new THREE.Box3();
    b.outside.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o.parent === burger || burger?.getObjectById(o.id) !== undefined) return;
      const ob = new THREE.Box3().setFromObject(o);
      if (ob.max.x > box.min.x && ob.min.x < box.max.x && ob.max.z > box.min.z && ob.min.z < box.max.z && ob.max.y <= box.min.y + 0.05) under.union(ob);
    });
    expect(box.min.y - under.max.y).toBeLessThan(0.05);
    expect(under.max.y).toBeGreaterThan(ROOF_TOP - 0.01);
  });

  // "The door is inside the tent": a leftover awning ran across the door.
  it('keeps every awning clear of the front door', () => {
    const b = buildBurgerPlace();
    b.outside.updateMatrixWorld(true);
    const awning = b.outside.children.find((c) => c.userData['prop'] === 'awning');
    expect(awning).toBeDefined();
    const box = new THREE.Box3().setFromObject(awning as THREE.Object3D);
    expect(box.max.x).toBeLessThan(DINER.doorX - 0.85);
  });
});

describe('chalets', () => {
  // "Flying roofs": the chalet roof sat 0.25 over its walls with daylight under the eaves.
  it('rest their roofs on the walls (nothing between roof and wall)', async () => {
    const { chalet } = await import('@presentation/world/chalet');
    const c = chalet(1);
    c.updateMatrixWorld(true);
    const ray = new THREE.Raycaster();
    for (const x of [-1.45, 1.45]) {
      ray.set(new THREE.Vector3(x, 10, 0), new THREE.Vector3(0, -1, 0));
      const hits = ray.intersectObject(c, true);
      expect(hits.length).toBeGreaterThan(1);
      const roof = hits[0]!.point.y;
      // The first surface under the roof slab itself (the slab's own underside does not count).
      const below = hits.find((h) => h.object !== hits[0]!.object);
      expect(below).toBeDefined();
      expect(roof - below!.point.y).toBeLessThan(0.3);
    }
  });
});

describe('road bridges', () => {
  // "The bridge is not sitting right and the road is not right": a fixed 7-long bridge at the
  // closest point missed the road's gap where it crosses the river at a slant.
  it('meet the road on dry land at both ends and run along it', async () => {
    const { ROAD_CROSSINGS, ROAD_WET, riverDist, curvePoints } = await import('@presentation/world/curves');
    const { ROAD_LINE } = await import('@presentation/world/town-layout');
    const road = curvePoints(ROAD_LINE, 1400);
    expect(ROAD_CROSSINGS.length).toBeGreaterThan(0);
    for (const c of ROAD_CROSSINGS) {
      for (const s of [-1, 1]) {
        const x = c.x + Math.sin(c.heading) * (c.len / 2) * s;
        const z = c.z + Math.cos(c.heading) * (c.len / 2) * s;
        const onRoad = Math.min(...road.map((p) => Math.hypot(p.x - x, p.z - z)));
        expect(onRoad).toBeLessThan(0.35);
        expect(riverDist(x, z)).toBeGreaterThan(ROAD_WET - 0.05);
      }
    }
  });
});

describe('town camera', () => {
  // A brown wall filled the view: the trattoria had grown past the box the camera keeps out of,
  // so the camera stood inside its walls.
  it('keeps out of every building, whatever its size now', async () => {
    const { inside } = await import('@presentation/app/town-camera');
    const { buildPizzaPlace } = await import('@presentation/world/pizza-place');
    const { buildBurgerPlace } = await import('@presentation/world/burger-place');
    const lot = buildPizzaPlace().root;
    lot.updateMatrixWorld(true);
    const walls: THREE.Object3D[] = [];
    lot.traverse((o: THREE.Object3D) => {
      if (o.userData['prop'] === 'pizza place') walls.push(o);
    });
    // The burger place part by part (walls, bay, porch): its roof sweeps round the corner bay, so
    // the whole thing's box is an L's bounding box and its far corner is open ground.
    const burger = buildBurgerPlace().outside;
    const parts = burger.children.filter((c: THREE.Object3D) => ['burger place', 'bay', 'porch'].includes(c.userData['prop'] as string));
    expect(parts.length).toBe(3);
    for (const o of [...(walls.length > 0 ? walls : [lot]), ...parts]) {
      o.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(o);
      for (const x of [b.min.x + 0.2, b.max.x - 0.2]) for (const z of [b.min.z + 0.2, b.max.z - 0.2]) expect(inside(x, 2.5, z)).toBe(true);
    }
  });
});
