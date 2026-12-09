import type { CoopSession } from '@domain/coop';

/** Co-op rooms: open a new one (its code), or a session to join one. */
export interface RoomsPort {
  create(): Promise<string>;
  session(): CoopSession;
}
