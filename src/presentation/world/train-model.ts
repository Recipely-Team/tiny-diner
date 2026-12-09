import * as THREE from 'three';
import { hasModel, model } from '@presentation/world/models';
import type { Car } from '@presentation/world/train-cars';

/**
 * The train from Kenney's Train Kit (CC0, `public/models/trains/`; owner 2026-11-28: "too much like
 * a toy — search for a free ready-made replacement", picked the Train Kit): the red steam
 * locomotive and four red passenger cars, scaled to the line. Their wheel parts turn with the speed.
 *
 * @remarks Returns null when the models did not load; `train.ts` then builds its own cars.
 */
const SCALE = 1.25;
const LOCO = 'train-locomotive-b';
const COACH = 'train-locomotive-passenger-a';
const GAP = 0.3;
const COACHES = 4;

/** The wheel parts in a model copy (named `wheel…` in the kit), each turning about its own axle. */
const wheelsOf = (o: THREE.Object3D): { o: THREE.Object3D; r: number }[] => {
  const out: { o: THREE.Object3D; r: number }[] = [];
  o.traverse((n) => {
    if (!n.name.startsWith('wheel')) return;
    n.userData['dynamic'] = true;
    out.push({ o: n, r: 0.28 * SCALE });
  });
  return out;
};

/** The cars head to tail (the engine first), the funnel's top, and the middle of the train. */
export const modelTrain = (): { cars: Car[]; funnelTop: THREE.Object3D; middle: number } | null => {
  if (!hasModel(LOCO) || !hasModel(COACH)) return null;
  const cars: Car[] = [];
  let back = 0;
  const add = (name: typeof LOCO | typeof COACH): Car => {
    const m = model(name, 2.6 * SCALE, 'width');
    const len = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()).z;
    const car: Car = { root: new THREE.Group(), back: back + len / 2, wheels: wheelsOf(m) };
    car.root.add(m);
    back += len + GAP;
    cars.push(car);
    return car;
  };
  const loco = add(LOCO);
  for (let i = 0; i < COACHES; i++) add(COACH);
  const funnelTop = new THREE.Object3D();
  funnelTop.position.set(0, 1.75 * SCALE, 0.85 * SCALE);
  loco.root.add(funnelTop);
  return { cars, funnelTop, middle: (back - GAP) / 2 };
};
