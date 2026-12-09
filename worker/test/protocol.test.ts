import { describe, expect, it } from 'vitest';
import { CODE_ALPHABET, MAX_MSGS_PER_SEC, allow, cleanLook, cleanName, freeSeat, isCode, makeCode, parseClientMsg, route } from '../src/protocol';

describe('room codes', () => {
  it('are four unambiguous letters', () => {
    for (let i = 0; i < 200; i++) expect(isCode(makeCode())).toBe(true);
    expect(CODE_ALPHABET).not.toMatch(/[ILO01]/);
    expect(isCode('ABCD')).toBe(true);
    expect(isCode('abcd')).toBe(false);
    expect(isCode('ABIO')).toBe(false);
  });
});

describe('seats', () => {
  it('fills the lowest free seat, host first, and refuses a fifth player', () => {
    expect(freeSeat([])).toBe(0);
    expect(freeSeat([0, 2])).toBe(1);
    expect(freeSeat([0, 1, 2, 3])).toBeNull();
  });
});

describe('messages', () => {
  it('accepts an intent for exactly one station or seat', () => {
    expect(parseClientMsg('{"t":"intent","station":"grill-1"}')).toEqual({ t: 'intent', station: 'grill-1' });
    expect(parseClientMsg('{"t":"intent","seat":2}')).toEqual({ t: 'intent', seat: 2 });
    expect(parseClientMsg('{"t":"intent"}')).toBeNull();
    expect(parseClientMsg('{"t":"intent","station":"a","seat":1}')).toBeNull();
    expect(parseClientMsg('{"t":"intent","seat":-1}')).toBeNull();
    expect(parseClientMsg('not json')).toBeNull();
    expect(parseClientMsg(`{"t":"state","s":"${'x'.repeat(9000)}"}`)).toBeNull();
  });

  it('sends host state to guests and guest intents to the host, nothing else', () => {
    const host = { seat: 0, name: 'A' };
    const guest = { seat: 2, name: 'B' };
    expect(route(host, { t: 'state', s: 1 })).toEqual({ to: 'guests', payload: { t: 'state', s: 1 } });
    expect(route(host, { t: 'intent', station: 'x' })).toBeNull();
    expect(route(guest, { t: 'intent', seat: 1 })).toEqual({ to: 'host', payload: { t: 'intent', seat: 1, from: 2 } });
    expect(route(guest, { t: 'state', s: 1 })).toBeNull();
  });

  it('relays a known quick ping to everyone else, tagged with the sender', () => {
    expect(parseClientMsg('{"t":"say","w":"onit"}')).toEqual({ t: 'say', w: 'onit' });
    expect(parseClientMsg('{"t":"say","w":"<b>free text</b>"}')).toBeNull();
    expect(route({ seat: 2, name: 'B' }, { t: 'say', w: 'help' })).toEqual({ to: 'others', payload: { t: 'say', w: 'help', from: 2 } });
    expect(route({ seat: 0, name: 'A' }, { t: 'say', w: 'thanks' })).toEqual({ to: 'others', payload: { t: 'say', w: 'thanks', from: 0 } });
  });

  it('relays a town position to everyone else, tagged with the sender, and refuses bad ones', () => {
    const msg = parseClientMsg('{"t":"pos","x":3.456,"z":-7.2,"r":1.57}');
    expect(msg).toEqual({ t: 'pos', x: 3.46, z: -7.2, r: 1.57 });
    if (msg === null) return;
    expect(route({ seat: 2, name: 'Mert' }, msg)).toEqual({ to: 'others', payload: { t: 'pos', x: 3.46, z: -7.2, r: 1.57, from: 2 } });
    expect(route({ seat: 0, name: 'Ayse' }, msg)?.to).toBe('others');
    expect(parseClientMsg('{"t":"pos","x":3,"z":-7,"r":0,"sit":true}')).toEqual({ t: 'pos', x: 3, z: -7, r: 0, sit: true });
    for (const bad of ['{"t":"pos","x":500,"z":0,"r":0}', '{"t":"pos","x":"1","z":0,"r":0}', '{"t":"pos","x":1,"z":0}', '{"t":"pos","x":1e999,"z":0,"r":0}']) expect(parseClientMsg(bad)).toBeNull();
  });

  it('caps each client at the per-second budget', () => {
    const times: number[] = [];
    let ok = 0;
    for (let i = 0; i < 30; i++) if (allow(times, 1000 + i * 10)) ok++;
    expect(ok).toBe(MAX_MSGS_PER_SEC);
    expect(allow(times, 2500)).toBe(true);
  });

  it('cleans display names', () => {
    expect(cleanName('  Ayşe  ')).toBe('Ayşe');
    expect(cleanName('<script>')).toBe('script');
    expect(cleanName('')).toBe('Chef');
    expect(cleanName('x'.repeat(30))).toHaveLength(16);
  });

  it('keeps only known outfit slots with short lowercase ids', () => {
    expect(cleanLook('{"hat":"beret","apron":"denim","evil":"x","top":"<b>"}')).toEqual({ hat: 'beret', apron: 'denim' });
    expect(cleanLook('nope')).toBeUndefined();
    expect(cleanLook(null)).toBeUndefined();
    expect(cleanLook(`{"hat":"${'a'.repeat(300)}"}`)).toBeUndefined();
  });
});
