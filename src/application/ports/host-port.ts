/** Game Kit v1 — the only channel between this game and Recipely (the app hosts the game). */
export interface LaunchPayload {
  readonly kitVersion: number;
  readonly gameId: string;
  readonly sessionId: string;
  readonly locale: string;
  readonly chef?: unknown;
  /** The signed-in Recipely user's display name (null for a guest), shown to co-op friends. */
  readonly player?: { readonly name?: string | null };
  readonly settings?: { readonly sound?: boolean; readonly reducedMotion?: boolean; readonly haptics?: boolean };
}

export type HostMessage =
  | { type: 'launch'; payload: LaunchPayload }
  | { type: 'pause' | 'resume'; payload?: undefined }
  | { type: 'chefChanged'; payload: { chef: unknown } }
  | { type: 'settingsChanged'; payload: NonNullable<LaunchPayload['settings']> };

/** The host bridge: messages from the app, and what the game tells it. Outside the app every call is a no-op. */
export interface HostPort {
  isHosted(): boolean;
  on(l: (m: HostMessage) => void): () => void;
  ready(): void;
  submitScore(levelId: string, score: number, proof: { durationMs: number; stars: number; ingredients: number; hits: number }): void;
  haptic(pattern: 'light' | 'success' | 'fail'): void;
  exit(): void;
}
