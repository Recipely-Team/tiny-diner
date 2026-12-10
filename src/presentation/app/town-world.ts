import * as THREE from 'three';
import { mergeStatic } from '@presentation/world/merge-static';
import { Train } from '@presentation/world/train';
import { GardenView } from '@presentation/world/garden';
import { buildYard } from '@presentation/world/yard';
import { buildPizzaPlace } from '@presentation/world/pizza-place';
import { buildTown } from '@presentation/world/town';
import { buildLandscape } from '@presentation/world/landscape';
import { buildBurgerPlace } from '@presentation/world/burger-place';
import { Water } from '@presentation/world/water';

/**
 * Everything outside the open restaurant's room: the town, the land, both buildings' outsides.
 * In town it stands still; for a pizza day it moves by −`PIZZA_SITE`, so the pizza place's building
 * wraps the room while the room keeps its own coordinates (`syncPlace`).
 */
export const world = new THREE.Group();
/**
 * The farm's garden across the street (docs/garden-spec.md, `world/town-layout.ts`). Its beds are
 * merged like the room; the plants stay separate (they grow).
 */
export const garden = new GardenView(3);
mergeStatic(garden.root);
world.add(garden.root);
/** The yard around the diner: market stall, mailbox, cookbook stand (the hub, screens/title.ts). */
export const yard = buildYard();
mergeStatic(yard.root);
world.add(yard.root, yard.hits);
/** The pizza place past the garden yard: bought with coins, it opens its own kitchen and days (`@domain/places`). */
export const pizza = buildPizzaPlace();
mergeStatic(pizza.outside);
mergeStatic(pizza.terrace);
world.add(pizza.root);
/** The town around it all: grass, the main street, the farm, the market square, trees (never moves). */
const town = buildTown();
mergeStatic(town);
world.add(town);
/**
 * The burger place from outside: walls, roof, signs and umbrellas show in town and hide for a day
 * (owner: "before the user goes in they shouldn't see inside"); the low terrace always shows.
 */
export const burger = buildBurgerPlace();
mergeStatic(burger.outside);
mergeStatic(burger.extras);
mergeStatic(burger.terrace);
burger.outside.visible = false;
burger.extras.visible = false;
world.add(burger.outside, burger.extras, burger.terrace);
/** The valley around the town: mountains, the river, forest, the road running away (never moves). */
const land = buildLandscape();
mergeStatic(land);
world.add(land);
/** Moving water: the river's streaks, the waterfall, the fountain's ripples (per frame, never merged). */
export const water = new Water();
world.add(water.root);
/** The steam train that passes now and then on the railway (`world/train.ts`). */
export const train = new Train();
world.add(train.root);
