import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

// The composition root wires real infrastructure (Web Audio, postMessage); the simulation test needs none.
vi.mock('@root/composition', () => ({ Sfx: new Proxy({}, { get: () => () => undefined }), GameKit: { haptic: () => undefined, isHosted: () => false } }));

const { buildKitchen } = await import('@presentation/world/kitchen');
const { Diner } = await import('@presentation/game/diner');
const { DAYS, RECIPES } = await import('@domain/rules');
const { Guest } = await import('@presentation/world/guests');

const events = { coins: () => undefined, end: () => undefined };
const run = (d: InstanceType<typeof Diner>, seconds: number): void => {
  for (let i = 0; i < seconds * 30; i++) d.update(1 / 30, i / 30);
};

/**
 * Co-op: the host runs the day; a guest player's mirror diner applies the host's snapshots and
 * must show the same kitchen — cooks, what they hold, stations, guests and the score.
 */
describe('co-op mirror', () => {
  it('shows what the host shows after a few seconds of two cooks working', () => {
    const day = DAYS[0];
    if (day === undefined) throw new Error('no day 1');
    const host = new Diner(new THREE.Scene(), buildKitchen(), day, events);
    const mirror = new Diner(new THREE.Scene(), buildKitchen(), day, events);
    mirror.mirror = true;
    const two = host.addCook();
    host.tap({ station: 'crate-bun' }, 0);
    host.tap({ station: 'crate-patty' }, two);
    host.tap({ station: 'grill-1' }, two);
    for (let step = 0; step < 12; step++) {
      run(host, 0.5);
      mirror.apply(host.snap());
      run(mirror, 0.5);
    }
    mirror.apply(host.snap());
    run(mirror, 3);
    expect(mirror.cooks).toHaveLength(2);
    expect(mirror.cooks.map((c) => c.hand)).toEqual(host.cooks.map((c) => c.hand));
    expect(mirror.state.get('grill-1')).toMatchObject({ item: host.state.get('grill-1')?.item });
    expect(mirror.guests.map((g) => g?.id ?? null)).toEqual(host.guests.map((g) => (g === null || g.state === 'gone' ? null : g.id)));
    for (const [i, c] of host.cooks.entries()) {
      expect(mirror.cooks[i]?.chef.root.position.distanceTo(c.chef.root.position)).toBeLessThan(0.1);
    }
    expect(mirror.coins).toBe(host.coins);
  });

  it('mirrors a team order: both dishes, and the one already served', () => {
    const day = DAYS[0];
    const burger = RECIPES['burger'];
    const salad = RECIPES['salad'];
    if (day === undefined || burger === undefined || salad === undefined) throw new Error('no data');
    const host = new Diner(new THREE.Scene(), buildKitchen(), day, events);
    const mirror = new Diner(new THREE.Scene(), buildKitchen(), day, events);
    mirror.mirror = true;
    const spot = host.kitchen.seats[0]?.spot ?? new THREE.Vector3();
    const g = new Guest(burger, 40, 0, spot, 0, false, salad);
    g.id = 99;
    host.seatGuest(g, 0);
    mirror.apply(host.snap());
    expect(mirror.guests[0]?.dishes.map((r) => r.id)).toEqual(['burger', 'salad']);
    g.got = 0b01;
    mirror.apply(host.snap());
    expect(mirror.guests[0]?.got).toBe(0b01);
    expect(mirror.guests[0]?.order.id).toBe('salad');
  });

  it('never runs the day on a mirror (no guests spawn, the clock does not tick)', () => {
    const day = DAYS[0];
    if (day === undefined) throw new Error('no day 1');
    const mirror = new Diner(new THREE.Scene(), buildKitchen(), day, events);
    mirror.mirror = true;
    run(mirror, 10);
    expect(mirror.guests.every((g) => g === null)).toBe(true);
    expect(mirror.timeLeft).toBe(day.seconds);
  });

  it('keeps a snapshot small enough to send five times a second', () => {
    const day = DAYS[0];
    if (day === undefined) throw new Error('no day 1');
    const host = new Diner(new THREE.Scene(), buildKitchen(), day, events);
    host.addCook();
    run(host, 6);
    expect(JSON.stringify({ t: 'state', s: host.snap() }).length).toBeLessThan(4096);
  });
});
