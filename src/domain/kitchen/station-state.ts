import type { Ing, Item } from '@domain/rules';

/** The kinds of station in the kitchen. */
export type StationKind = 'crate' | 'grill' | 'board' | 'plate' | 'trash';

/** What one station holds right now (plain data; the presentation draws it). */
export interface StationState {
  item: Item | null;
  /** Plates only: null while a cook carries this plate away. */
  plate: Ing[] | null;
  grillT: number;
  chopT: number;
  respawnT: number;
}

/** A station as the rules see it: its id, kind and (crates) ingredient. */
export interface StationInfo {
  readonly id: string;
  readonly kind: StationKind;
  readonly ing?: Ing;
}

export const emptyStation = (kind: StationKind): StationState => ({ item: null, plate: kind === 'plate' ? [] : null, grillT: 0, chopT: 0, respawnT: 0 });
