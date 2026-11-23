import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('../src/systems/sfx', () => ({ Sfx: new Proxy({}, { get: () => () => undefined }) }));
vi.mock('../src/systems/game-kit', () => ({ GameKit: { haptic: () => undefined, isHosted: () => false } }));

const { buildKitchen } = await import('../src/world/kitchen');
const { Diner } = await import('../src/game/diner');
const { DAYS } = await import('../src/game/rules');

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
