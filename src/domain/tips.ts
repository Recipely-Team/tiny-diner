/**
 * The farm's tips jar as the game shows it (the games API's tips.ts decides and pays; same maths):
 * coins build up on server time at `perMinute`, capped at `capMs` of time away.
 */
export interface TipsState {
  readonly since: number;
  readonly perMinute: number;
  readonly capMs: number;
}

/** Whole coins in the jar at `now`. */
export const tipsIn = (t: TipsState, now: number): number => {
  if (t.since <= 0) return 0;
  const ms = Math.max(0, Math.min(t.capMs, now - t.since));
  return Math.floor((ms / 60_000) * t.perMinute);
};

/** How full the jar looks (0–1). */
export const tipsFill = (t: TipsState, now: number): number => (t.since <= 0 ? 0 : Math.max(0, Math.min(1, (now - t.since) / t.capMs)));
