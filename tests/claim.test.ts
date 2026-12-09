import { describe, expect, it } from 'vitest';
import { CLAIM_KEEP, CLAIM_REACH, claimOf } from '@domain/kitchen/claim';

const spot = { x: 0, z: 0 };

describe('soft roles: who a station belongs to', () => {
  it('belongs to nobody when every cook is out of reach', () => {
    expect(claimOf(spot, [{ x: CLAIM_REACH + 0.1, z: 0 }, { x: 0, z: 5 }], null)).toBeNull();
  });

  it('goes to the nearest cook in reach', () => {
    expect(claimOf(spot, [{ x: 0.6, z: 0 }, { x: 0.3, z: 0.2 }], null)).toBe(1);
  });

  it('gives a tie to the lower cook index, the same on every screen', () => {
    expect(claimOf(spot, [{ x: 0.5, z: 0 }, { x: -0.5, z: 0 }], null)).toBe(0);
  });

  it('is not taken by a cook working the station next door (1.1 away)', () => {
    expect(claimOf(spot, [{ x: 1.1, z: 0 }], null)).toBeNull();
  });

  it('stays with its cook a little past reach, so passing cooks do not make it flicker', () => {
    const owner = { x: CLAIM_REACH + 0.2, z: 0 };
    const passer = { x: 0.2, z: 0 };
    expect(claimOf(spot, [owner, passer], 0)).toBe(0);
    expect(claimOf(spot, [{ x: CLAIM_KEEP + 0.1, z: 0 }, passer], 0)).toBe(1);
  });

  it('lets go when its cook left the room (a seat that is gone)', () => {
    expect(claimOf(spot, [{ x: 0.5, z: 0 }], 3)).toBe(0);
  });
});
