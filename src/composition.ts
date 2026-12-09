import { ProgressStore } from '@application/progress-store';
import { LocalDeviceStore } from '@infrastructure/device-store';
import { GameKit as hostBridge } from '@infrastructure/game-kit';
import { GamesApiClient } from '@infrastructure/games-api-client';
import { readLaunchIdentity } from '@infrastructure/launch-identity';
import { rooms } from '@infrastructure/rooms-client';
import { sound } from '@infrastructure/sfx';

/**
 * The composition root: the only module that picks concrete infrastructure. Presentation imports
 * these through their ports (application/ports) — never `@infrastructure` directly.
 */
const GAMES_API = (import.meta.env['VITE_GAMES_API_URL'] as string | undefined) ?? (location.hostname === 'localhost' ? 'http://localhost:8787' : 'https://games-api.recipely.net');
const device = new LocalDeviceStore();

export const Progress = new ProgressStore({ api: new GamesApiClient(GAMES_API), device, game: 'tiny-diner', now: () => Date.now(), newId: () => crypto.randomUUID() });
export const GameKit = hostBridge;
export const Sfx = sound;
export const Rooms = rooms;

/** Opens the server session with whoever launched the game; sends what is waiting when the page hides. */
export const startServices = (): void => {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) Progress.flush();
  });
  void Progress.start(readLaunchIdentity(device));
};
