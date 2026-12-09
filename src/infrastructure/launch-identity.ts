import type { DeviceStorePort } from '@application/ports/device-store-port';
import type { LaunchIdentity } from '@application/ports/launch-identity';

const GUEST = 'tiny-diner-guest';
const UUID = /^[0-9a-f-]{36}$/i;

/**
 * Reads the app's launch fragment once (`t` = Recipely game token, `g` = the device's guest id)
 * and wipes it from the address, so the token is not kept around. Outside the app the game keeps
 * its own guest id.
 */
export const readLaunchIdentity = (device: DeviceStorePort): LaunchIdentity => {
  const p = new URLSearchParams(location.hash.slice(1));
  const token = p.get('t');
  let guestId = p.get('g') ?? device.get(GUEST);
  if (location.hash.length > 1) history.replaceState(null, '', location.pathname + location.search);
  if (guestId === null || !UUID.test(guestId)) guestId = crypto.randomUUID();
  device.set(GUEST, guestId);
  return { token, guestId };
};
