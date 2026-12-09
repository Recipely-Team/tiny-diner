import * as THREE from 'three';
import { Chef } from '@presentation/world/chef';
import { mesh } from '@presentation/world/materials';
import { FARM } from '@presentation/world/town-layout';
import { readLook } from '@presentation/world/chef-look';
import { S } from '@presentation/app/state';

/** Co-op player colours by room seat (the ring under each chef and its name tag), the same on every screen. */
const PLAYER_COLORS = [0xff7a45, 0x3d9bff, 0x3fbf62, 0xb26bff] as const;

/** The player's chef in the town (the hub): starts on the main street in front of the diner. */
export const titleChef = new Chef();
titleChef.root.position.set(3.4, 0, 6.35);
titleChef.root.rotation.y = 0.9;
/** The town is far bigger than the kitchen: the chef strolls it a little quicker than it cooks. */
titleChef.speed = 5.4;

/** A farmer's straw hat: a wide brim, a round crown, a red band. */
const strawHat = (): THREE.Group => {
  const g = new THREE.Group();
  const brim = mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 32), 0xf2cf6e, { outline: 0.015 });
  brim.position.y = 0.02;
  const crown = mesh(new THREE.SphereGeometry(0.34, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), 0xf2cf6e, { outline: 0.018 });
  crown.scale.y = 0.85;
  const band = mesh(new THREE.CylinderGeometry(0.345, 0.345, 0.08, 28), 0xd9534f, { outline: false });
  band.position.y = 0.06;
  g.add(brim, crown, band);
  g.rotation.z = 0.08;
  return g;
};
/** A casual baseball cap for walking round town: a soft dome and a brim facing forward. */
const townCap = (): THREE.Group => {
  const g = new THREE.Group();
  const dome = mesh(new THREE.SphereGeometry(0.36, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), 0x4f8fd1, { outline: 0.018 });
  dome.scale.y = 0.7;
  const brim = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 24, 1, false, -Math.PI / 2, Math.PI), 0x3b6ea3, { outline: 0.012 });
  brim.position.set(0, 0.02, 0.22);
  const button = mesh(new THREE.SphereGeometry(0.05, 10, 8), 0xffffff, { outline: false });
  button.position.y = 0.26;
  g.add(dome, brim, button);
  g.position.y = -0.04;
  return g;
};
const farmerHat = strawHat();
farmerHat.visible = false;
const cap = townCap();
cap.visible = false;
titleChef.headTop.add(farmerHat, cap);

/** What the player's chef is dressed for now (null: not dressed yet, the next frame dresses it). */
let dressedFor: 'town' | 'farm' | null = null;

const onFarm = (p: THREE.Vector3): boolean => p.x > FARM.x0 && p.x < FARM.x1 && p.z > FARM.z0 - 0.2 && p.z < FARM.z1;

/**
 * Clothes by place (2026-11-27, owner: "chef should wear what the place needs, like farmer
 * clothes on the farm", then "different outside too"): in town casual clothes (a cap, no apron, a
 * polo — or the player's own top when it is not the chef's jacket); through the farm gate a straw
 * hat, a red shirt and denim overalls; the chef's whites only in the kitchen (`dressCooks`). A
 * little hop on every change. Per frame in town; it only re-dresses when the place changes.
 */
export const dressForPlace = (): void => {
  const want = onFarm(titleChef.root.position) ? 'farm' : 'town';
  if (want === dressedFor) return;
  const first = dressedFor === null;
  dressedFor = want;
  farmerHat.visible = want === 'farm';
  cap.visible = want === 'town';
  const top = S.myLook.top === undefined || S.myLook.top === 'jacket' ? 'polo' : S.myLook.top;
  titleChef.wear(want === 'farm' ? { ...S.myLook, top: 'plaid', apron: 'denim', hat: 'none' } : { ...S.myLook, top, apron: 'none', hat: 'none' });
  if (!first) titleChef.hop();
};

/** Dresses every chef: in co-op each wears its player's outfit, solo the local player's. */
export const dressCooks = (): void => {
  dressedFor = null;
  farmerHat.visible = false;
  cap.visible = false;
  const diner = S.diner;
  if (diner === null) return;
  for (const [i, c] of diner.cooks.entries()) {
    const seat = S.cookSeats[i];
    const coop = S.coop;
    const look = coop === null || seat === undefined ? (i === 0 ? S.myLook : {}) : seat === coop.seat ? S.myLook : readLook(S.roster.find((p) => p.seat === seat)?.look);
    c.chef.wear(look);
    c.chef.setPlayerColor(coop === null || seat === undefined ? null : (PLAYER_COLORS[seat % PLAYER_COLORS.length] as number));
  }
};
