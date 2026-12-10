import * as THREE from 'three';
import { Sfx } from '@root/composition';
import { tickStation } from '@domain/kitchen/tick';
import { claimOf } from '@domain/kitchen/claim';
import type { Item } from '@domain/rules';
import { clear, itemModel, plateModel } from '@presentation/world/food';
import { pizzaModel } from '@presentation/world/pizza-food';
import type { Station } from '@presentation/world/kitchen';
import type { Diner } from './diner';

/** Stations in the scene: timers each frame (rules in @domain/kitchen/tick), their meshes and the grill glow. */
/** Redraws what sits on a station. */
export const drawStation = (d: Diner, s: Station): void => {
  const st = d.state.get(s.id);
  if (st === undefined) return;
  clear(s.slot);
  if (s.kind === 'plate') {
    if (st.plate !== null) s.slot.add(plateModel(st.plate, st.bake));
  } else if (s.kind === 'oven') {
    if (st.plate !== null) s.slot.add(pizzaModel(st.plate, st.bake));
  } else if (st.item !== null) {
    const m = itemModel(st.item);
    if (s.kind === 'board' && st.chopT > 0) m.scale.setScalar(0.9);
    s.slot.add(m);
  }
};

/** Advances every station by `dt` (cook, burn, chop, plate back) with its sounds and puffs. */
export const tickStations = (d: Diner, dt: number): void => {
  for (const s of d.kitchen.stations) {
    const st = d.state.get(s.id);
    if (st === undefined) continue;
    const r = tickStation(s.kind, st, dt, d.mods.grill, d.mods.burn);
    d.state.set(s.id, r.station);
    if (r.event !== null) {
      drawStation(d, s);
      if (r.event === 'cooked' || r.event === 'chopped') Sfx.ding();
      if (r.event === 'burnt') Sfx.burn();
    }
    const item = r.station.item;
    if (s.kind === 'grill' && item !== null && Math.random() < dt * (item.state === 'burnt' ? 6 : 4)) d.puffs.puff(s.top.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.15, (Math.random() - 0.5) * 0.3)), item.state === 'burnt' ? 0x5a5250 : 0xffffff);
    if (s.kind === 'oven' && r.station.plate !== null && Math.random() < dt * (r.station.bake === 'burnt' ? 6 : 2.5)) d.puffs.puff(s.top.clone().add(new THREE.Vector3(0.14, 0.75, -0.3)), r.station.bake === 'burnt' ? 0x5a5250 : 0xe8e4de, 0.1);
    if (s.kind === 'board' && r.station.chopT > 0 && Math.random() < dt * 10) d.puffs.puff(s.top.clone().add(new THREE.Vector3(0, 0.1, 0)), 0xb8ea8e, 0.06);
  }
};

/** The grills' and ovens' glow follows what is in them (also on a co-op guest player's mirror). */
export const glowGrills = (d: Diner, t: number): void => {
  for (const s of d.kitchen.stations) {
    if (s.glow === undefined) continue;
    const m = s.glow.material as THREE.MeshBasicMaterial;
    if (s.kind === 'oven') {
      const st = d.state.get(s.id);
      m.opacity = st === undefined || st.plate === null ? 0.25 + Math.sin(t * 3) * 0.05 : st.bake === 'burnt' ? 0.1 : 0.75 + Math.sin(t * 7) * 0.12;
      continue;
    }
    if (s.kind !== 'grill') continue;
    const item: Item | null = d.state.get(s.id)?.item ?? null;
    m.opacity = item === null ? 0 : item.state === 'burnt' ? 0.15 : 0.55 + Math.sin(t * 6) * 0.1;
  }
};

/**
 * Soft roles: each station's ring takes the colour of the cook working it (`claimOf`).
 * Solo cooks have no colour, so nothing shows; in co-op it runs on every screen from the chefs' positions.
 */
export const markClaims = (d: Diner, t: number): void => {
  const at = d.cooks.map((c) => c.chef.root.position);
  for (const s of d.kitchen.stations) {
    if (s.mark === undefined) continue;
    const who = claimOf(s.approach, at, d.claims.get(s.id) ?? null);
    d.claims.set(s.id, who);
    const color = who === null ? null : (d.cooks[who]?.chef.playerColor ?? null);
    s.mark.visible = color !== null;
    if (color === null) continue;
    const m = s.mark.material as THREE.MeshBasicMaterial;
    m.color.setHex(color);
    m.opacity = 0.8 + Math.sin(t * 4) * 0.15;
  }
};
