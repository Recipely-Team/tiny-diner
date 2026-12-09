/** Small key → text storage on this device (null / no-op where storage is unavailable). */
export interface DeviceStorePort {
  get(key: string): string | null;
  set(key: string, value: string): void;
}
