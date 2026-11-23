/**
 * Game Kit v1 — the only channel between this game and Recipely (docs/games-architecture-research.md).
 *
 * - Envelope `{ kit: 1, id, type, payload }`; anything else is ignored.
 * - Host → game: `launch`, `pause`, `resume`, `chefChanged`, `settingsChanged`.
 * - Game → host: `ready`, `score.submit`, `haptic`, `exit`, `log`.
 * - Outside Recipely (a plain browser) every send is a no-op and the game uses defaults.
 */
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

type HostMessage =
  | { type: 'launch'; payload: LaunchPayload }
  | { type: 'pause' | 'resume'; payload?: undefined }
  | { type: 'chefChanged'; payload: { chef: unknown } }
  | { type: 'settingsChanged'; payload: NonNullable<LaunchPayload['settings']> };

type Listener = (m: HostMessage) => void;

interface RnWindow {
  ReactNativeWebView?: { postMessage: (data: string) => void };
}

const KIT = 1;
let seq = 0;
const listeners = new Set<Listener>();

const isHostMessage = (v: unknown): v is HostMessage & { kit: number } => {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return o['kit'] === KIT && typeof o['type'] === 'string' && ['launch', 'pause', 'resume', 'chefChanged', 'settingsChanged'].includes(o['type'] as string);
};

const onMessage = (e: MessageEvent): void => {
  let data: unknown = e.data;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      return;
    }
  }
  if (isHostMessage(data)) listeners.forEach((l) => l(data));
};

window.addEventListener('message', onMessage);
document.addEventListener('message', onMessage as EventListener);

const send = (type: string, payload: unknown = {}): void => {
  const msg = JSON.stringify({ kit: KIT, id: `g${++seq}`, type, payload });
  const rn = (window as unknown as RnWindow).ReactNativeWebView;
  if (rn !== undefined) rn.postMessage(msg);
  else if (window.parent !== window) window.parent.postMessage(msg, '*');
};

export const GameKit = {
  isHosted: (): boolean => (window as unknown as RnWindow).ReactNativeWebView !== undefined || window.parent !== window,
  on: (l: Listener): (() => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  ready: (): void => send('ready', { kitVersion: KIT }),
  submitScore: (levelId: string, score: number, proof: { durationMs: number; stars: number; ingredients: number; hits: number }): void =>
    send('score.submit', { levelId, score, proof }),
  haptic: (pattern: 'light' | 'success' | 'fail'): void => {
    send('haptic', { pattern });
    if ((window as unknown as RnWindow).ReactNativeWebView === undefined && 'vibrate' in navigator) navigator.vibrate(pattern === 'light' ? 10 : pattern === 'success' ? [20, 40, 30] : 40);
  },
  exit: (): void => send('exit'),
};
