/** The game's sound effects. */
export interface SoundPort {
  unlock(): void;
  setMuted(on: boolean): void;
  click(): void;
  win(): void;
  bell(): void;
  burn(): void;
  chop(): void;
  ding(): void;
  hurt(): void;
  ingredient(): void;
  land(): void;
  sizzle(): void;
  /** A train horn at volume `vol` (0–1, already scaled for distance). */
  horn(vol: number): void;
}
