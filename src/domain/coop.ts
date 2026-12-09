import type { Difficulty } from './rules';
import type { DinerSnap } from './diner-snap';

/** Co-op vocabulary (docs/research/multiplayer.md): who is in a room and what its members send. */
export interface CoopPlayer {
  readonly seat: number;
  readonly name: string;
  /** The player's Recipely chef outfit, if they have one. */
  readonly look?: Readonly<Record<string, string>>;
}

/** What the host broadcasts besides state: the day starting, coin pop-ups, the day ending, the host's farm. */
export type CoopEvent =
  | { readonly kind: 'start'; readonly day: number; readonly mode?: Difficulty }
  | { readonly kind: 'coins'; readonly x: number; readonly y: number; readonly z: number; readonly text: string; readonly cls?: string }
  | { readonly kind: 'menu' }
  /** The room is the host's own farm: their decor (and later garden), shown to every visitor. */
  | { readonly kind: 'home'; readonly owner: string; readonly decor: readonly string[] };

/** Quick pings (ROADMAP §7.2 R5): fixed phrases only — the room refuses anything else. */
export const SAYS = ['help', 'onit', 'thanks', 'nice'] as const;

/** A chef's place in the town: ground position, the way it faces, and whether it sits on a bench. */
export interface TownPos {
  readonly x: number;
  readonly z: number;
  readonly r: number;
  readonly sit?: boolean;
}
export type Say = (typeof SAYS)[number];

export interface CoopHandlers {
  /** Joined (or rejoined after a drop — `again` is then true). */
  welcome(seat: number, again: boolean): void;
  roster(players: readonly CoopPlayer[]): void;
  /** Host only: a guest's tap. */
  intent(from: number, target: { station?: string; seat?: number }): void;
  /** Guests only: the host's state, with which cook each seat drives. */
  state(snap: DinerSnap, seats: readonly number[]): void;
  /** Guests only. */
  event(e: CoopEvent): void;
  /** Anyone: another player's quick ping. */
  say(from: number, what: Say): void;
  /** Anyone: where another player's chef stands in the town (town co-op). */
  pos(from: number, p: TownPos): void;
  /** This phone's connection dropped and is being restored (true), or is back (false). */
  reconnecting(on: boolean): void;
  /** Guests only: the host's connection dropped (true) or came back (false). */
  hostAway(on: boolean): void;
  /** The room ended (host left, no such room, full) or the connection could not be restored. */
  ended(why: string): void;
}

/** One player's connection to a room (the rooms WebSocket implements it). */
export interface CoopSession {
  readonly seat: number;
  readonly isHost: boolean;
  join(code: string, name: string, look: object, h: CoopHandlers): void;
  intent(target: { station?: string; seat?: number }): void;
  state(snap: DinerSnap, seats: readonly number[]): void;
  event(e: CoopEvent): void;
  say(what: Say): void;
  /** This player's chef in the town (sent only while it moves, a few times a second). */
  pos(p: TownPos): void;
  leave(): void;
}
