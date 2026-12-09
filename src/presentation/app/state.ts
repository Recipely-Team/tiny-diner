import type { Place } from '@domain/places';
import type { Diner } from '@presentation/game/diner';
import type { CoopPlayer, CoopSession } from '@domain/coop';
import { Progress } from '@root/composition';
import type { ChefLook } from '@presentation/world/chef-look';

/**
 * The game's shared, changing state — one object every screen reads and writes, so the screens
 * can live in their own modules (ROADMAP Phase 1: split main.ts, no behaviour change).
 */
export const S = {
  diner: null as Diner | null,
  paused: false,
  /** The co-op connection is being restored (ours, or the host's): the day waits for it. */
  netStall: false,
  /** Easy / normal / hard (saved); the host's mode applies to a co-op day. */
  difficulty: Progress.get().mode,
  selectedDay: 1,
  /** The restaurant whose days the inside menu shows (the burger place, or the bought pizza place). */
  place: 'burger' as Place,
  /** The garden is live (beds tappable, their bubbles shown): in the yard and its plant picker. */
  gardenOpen: false,
  /** The yard hub is showing: place labels drawn, taps walk the chef (screens/title.ts). */
  world: false,
  /** Inside the burger place with its day menu (screens/inside.ts), where the game opens. */
  inside: false,

  // --- Co-op (docs/research/multiplayer.md): the host runs the day, guests mirror it ---
  coop: null as CoopSession | null,
  roster: [] as readonly CoopPlayer[],
  /** Which seat drives each cook (cook index → seat). */
  cookSeats: [0] as number[],
  lastStateAt: 0,
  roomCode: '',
  /** The farm's owner while visiting a friend's room (null at home). */
  hostName: null as string | null,
  /** In a friend's farm the room shows the host's decor; otherwise the player's own. */
  visitingDecor: null as readonly string[] | null,

  /** The Recipely account's name from the launch message; a guest has none. */
  appName: null as string | null,
  /** This player's Recipely chef outfit (from the launch message; the default chef outside the app). */
  myLook: {} as ChefLook,
};

export const STATE_EVERY_MS = 200;

export const isGuest = (): boolean => S.coop !== null && !S.coop.isHost;
export const myCook = (): number => (S.coop === null ? 0 : Math.max(0, S.cookSeats.indexOf(S.coop.seat)));
export const nameOfSeat = (seat: number): string => S.roster.find((p) => p.seat === seat)?.name ?? `Chef ${seat + 1}`;

/** A name the player typed wins; otherwise the Recipely name; "Chef" only for a guest who typed nothing. */
export const myName = (): string => {
  const typed = Progress.get().name;
  if (typed.length > 0 && typed !== 'Chef') return typed;
  return S.appName ?? 'Chef';
};

export const esc = (t: string): string => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);
