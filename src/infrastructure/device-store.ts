import type { DeviceStorePort } from '@application/ports/device-store-port';

/** `localStorage`, quiet where it is unavailable (private mode): the server keeps the save. */
export class LocalDeviceStore implements DeviceStorePort {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  set(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // private mode
    }
  }
}
