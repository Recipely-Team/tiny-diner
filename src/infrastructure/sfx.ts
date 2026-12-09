import type { SoundPort } from '@application/ports/sound-port';
/**
 * Sound effects synthesised with Web Audio — no audio files to download.
 * The context starts on the first touch (browsers block audio before a gesture).
 */
let ctx: AudioContext | null = null;
let muted = false;

const audio = (): AudioContext | null => {
  if (muted) return null;
  if (ctx === null) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor === undefined) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
};

interface Tone {
  readonly type: OscillatorType;
  readonly from: number;
  readonly to: number;
  readonly dur: number;
  readonly vol?: number;
  readonly delay?: number;
}

const tone = ({ type, from, to, dur, vol = 0.18, delay = 0 }: Tone): void => {
  const a = audio();
  if (a === null) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
};

const noise = (dur: number, vol = 0.12, freq = 900): void => {
  const a = audio();
  if (a === null) return;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource();
  const f = a.createBiquadFilter();
  const g = a.createGain();
  src.buffer = buf;
  f.type = 'lowpass';
  f.frequency.value = freq;
  g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination);
  src.start();
};

export const Sfx = {
  unlock: (): void => void audio(),
  setMuted: (m: boolean): void => {
    muted = m;
  },
  isMuted: (): boolean => muted,
  jump: (): void => tone({ type: 'square', from: 320, to: 640, dur: 0.12, vol: 0.08 }),
  land: (): void => noise(0.06, 0.08, 500),
  star: (): void => {
    tone({ type: 'triangle', from: 1320, to: 1320, dur: 0.07, vol: 0.12 });
    tone({ type: 'triangle', from: 1760, to: 1760, dur: 0.12, vol: 0.12, delay: 0.06 });
  },
  ingredient: (): void => [523, 659, 784, 1047].forEach((f, i) => tone({ type: 'triangle', from: f, to: f, dur: 0.14, vol: 0.14, delay: i * 0.07 })),
  stomp: (): void => {
    tone({ type: 'square', from: 260, to: 90, dur: 0.14, vol: 0.12 });
    noise(0.08, 0.1, 700);
  },
  spring: (): void => tone({ type: 'sine', from: 220, to: 900, dur: 0.28, vol: 0.18 }),
  hurt: (): void => {
    tone({ type: 'sawtooth', from: 420, to: 140, dur: 0.3, vol: 0.1 });
  },
  splash: (): void => noise(0.35, 0.16, 1400),
  checkpoint: (): void => [880, 1175].forEach((f, i) => tone({ type: 'sine', from: f, to: f, dur: 0.25, vol: 0.14, delay: i * 0.12 })),
  win: (): void => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone({ type: 'triangle', from: f, to: f, dur: 0.2, vol: 0.14, delay: i * 0.11 })),
  chop: (): void => [0, 0.16, 0.32, 0.48, 0.64].forEach((d) => {
    tone({ type: 'square', from: 900, to: 500, dur: 0.04, vol: 0.06, delay: d });
  }),
  sizzle: (): void => noise(0.5, 0.07, 3200),
  ding: (): void => tone({ type: 'sine', from: 1568, to: 1568, dur: 0.25, vol: 0.12 }),
  burn: (): void => tone({ type: 'sawtooth', from: 200, to: 120, dur: 0.4, vol: 0.08 }),
  bell: (): void => [1046, 1318].forEach((f, i) => tone({ type: 'sine', from: f, to: f, dur: 0.3, vol: 0.1, delay: i * 0.1 })),
  click: (): void => tone({ type: 'sine', from: 600, to: 800, dur: 0.06, vol: 0.08 }),
  /**
   * A train horn (owner 2026-11-28: "the train's voice should just be the horn"): two notes, each a
   * soft chord of reedy tones through a low-pass filter, bending up as they start.
   */
  horn: (vol: number): void => {
    const a = audio();
    if (a === null || vol <= 0) return;
    const blow = (start: number, dur: number): void => {
      const t = a.currentTime + start;
      const f = a.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 1100;
      const g = a.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.08);
      g.gain.setValueAtTime(vol, t + dur - 0.2);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      f.connect(g).connect(a.destination);
      for (const hz of [311, 370, 466]) {
        const o = a.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(hz * 0.96, t);
        o.frequency.linearRampToValueAtTime(hz, t + 0.12);
        o.connect(f);
        o.start(t);
        o.stop(t + dur + 0.05);
      }
    };
    blow(0, 0.55);
    blow(0.7, 1.1);
  },
};

/** The parts of the sound set the diner uses. */
export const sound: SoundPort = Sfx;
