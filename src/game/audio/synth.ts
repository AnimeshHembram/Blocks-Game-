import type { Mixer } from './mixer';

export type Bus = 'sfx' | 'music';
export type Wave = OscillatorType | 'pulse12' | 'pulse25' | 'pulse50';

interface Placement {
  /** Seconds from now (or an absolute time with `time`). */
  at?: number;
  time?: number;
  bus?: Bus;
  /** -1 (left) … 1 (right). */
  pan?: number;
  /** Amount sent to the reverb. */
  reverb?: number;
}

/** Routes a voice to its bus, through a stereo panner and an optional reverb send. */
function output(mx: Mixer, p: Placement): AudioNode {
  const ctx = mx.ctx;
  const panner = ctx.createStereoPanner();
  panner.pan.value = Math.max(-1, Math.min(1, p.pan ?? 0));
  panner.connect(p.bus === 'music' ? mx.music : mx.sfx);
  if (p.reverb) {
    const send = ctx.createGain();
    send.gain.value = p.reverb;
    panner.connect(send).connect(mx.reverbIn);
  }
  return panner;
}

const start = (mx: Mixer, p: Placement) => p.time ?? mx.now + (p.at ?? 0);

export interface ToneOpts extends Placement {
  wave?: Wave;
  freq: number;
  /** Glide to this frequency over the note. */
  to?: number;
  dur: number;
  gain: number;
  attack?: number;
  /** Sustained notes: level after the attack (0–1 of gain) and release time. */
  sustain?: number;
  release?: number;
  /** Low-pass cutoff, optionally sweeping to `filterTo`. */
  filter?: number;
  filterTo?: number;
  q?: number;
  vibrato?: { rate: number; depth: number; delay?: number };
  detune?: number;
}

/** One oscillator note with a proper envelope. */
export function tone(mx: Mixer, o: ToneOpts): void {
  const ctx = mx.ctx;
  const t = start(mx, o);
  const osc = ctx.createOscillator();
  if (o.wave === 'pulse12') osc.setPeriodicWave(mx.pulse(0.125));
  else if (o.wave === 'pulse25') osc.setPeriodicWave(mx.pulse(0.25));
  else if (o.wave === 'pulse50') osc.setPeriodicWave(mx.pulse(0.5));
  else osc.type = o.wave ?? 'sine';
  osc.frequency.setValueAtTime(o.freq, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
  if (o.detune) osc.detune.value = o.detune;

  if (o.vibrato) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = o.vibrato.rate;
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(o.freq * o.vibrato.depth, t + (o.vibrato.delay ?? 0.08));
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + o.dur + (o.release ?? 0) + 0.05);
  }

  const env = ctx.createGain();
  const attack = o.attack ?? 0.004;
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(o.gain, t + attack);
  let end: number;
  if (o.sustain !== undefined) {
    const release = o.release ?? 0.08;
    env.gain.setTargetAtTime(o.gain * o.sustain, t + attack, 0.06);
    env.gain.setValueAtTime(o.gain * o.sustain, t + Math.max(attack, o.dur));
    env.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(attack, o.dur) + release);
    end = t + Math.max(attack, o.dur) + release;
  } else {
    env.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    end = t + o.dur;
  }

  let node: AudioNode = osc;
  if (o.filter) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = o.q ?? 0.8;
    f.frequency.setValueAtTime(o.filter, t);
    if (o.filterTo) f.frequency.exponentialRampToValueAtTime(o.filterTo, end);
    node.connect(f);
    node = f;
  }
  node.connect(env).connect(output(mx, o));
  osc.start(t);
  osc.stop(end + 0.03);
}

export interface NoiseOpts extends Placement {
  dur: number;
  gain: number;
  attack?: number;
  type?: BiquadFilterType;
  freq: number;
  freqTo?: number;
  q?: number;
}

let noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();

function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  let buf = noiseCache.get(ctx);
  if (!buf) {
    const len = Math.floor(ctx.sampleRate * 1.5);
    buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(ctx, buf);
  }
  return buf;
}

/** Filtered noise burst: hats, snares, shakers, sawdust, impacts. */
export function noise(mx: Mixer, o: NoiseOpts): void {
  const ctx = mx.ctx;
  const t = start(mx, o);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const f = ctx.createBiquadFilter();
  f.type = o.type ?? 'bandpass';
  f.Q.value = o.q ?? 1;
  f.frequency.setValueAtTime(o.freq, t);
  if (o.freqTo) f.frequency.exponentialRampToValueAtTime(o.freqTo, t + o.dur);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(o.gain, t + (o.attack ?? 0.002));
  env.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  src.connect(f).connect(env).connect(output(mx, o));
  src.start(t, Math.random() * 1.2);
  src.stop(t + o.dur + 0.02);
}

export interface ModalOpts extends Placement {
  freq: number;
  gain: number;
  /** Partials of the struck object: frequency ratio, relative level, decay seconds. */
  partials: [ratio: number, level: number, decay: number][];
  /** Strike noise (the "tock" of the mallet), 0 for none. */
  click?: number;
  clickFreq?: number;
}

/**
 * A struck object (marimba bar, wood block, toy brick): a few sine partials at
 * inharmonic ratios, each fading at its own rate, plus a short mallet click.
 */
export function modal(mx: Mixer, o: ModalOpts): void {
  const ctx = mx.ctx;
  const t = start(mx, o);
  const out = output(mx, o);
  for (const [ratio, level, decay] of o.partials) {
    const f = o.freq * ratio;
    if (f > ctx.sampleRate / 2.2) continue;
    const osc = ctx.createOscillator();
    osc.frequency.value = f;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(o.gain * level, t + 0.0015);
    env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc.connect(env).connect(out);
    osc.start(t);
    osc.stop(t + decay + 0.02);
  }
  if (o.click) {
    noise(mx, { time: t, dur: 0.018, gain: o.gain * o.click, freq: o.clickFreq ?? o.freq * 3, q: 1.2, bus: o.bus, pan: o.pan, reverb: o.reverb });
  }
}

/** Equal-tempered frequency of a note name like "A4", "C#5", "Bb3". */
export function hz(note: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(note);
  if (!m) throw new Error(`Bad note ${note}`);
  const base: Record<string, number> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
  const semis = base[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) - 4) * 12;
  return 440 * Math.pow(2, semis / 12);
}

/** Small random pitch/level variation so repeated sounds don't feel robotic. */
export const vary = (value: number, amount = 0.03) => value * (1 + (Math.random() * 2 - 1) * amount);

/** Resets cached noise (tests create many contexts). */
export function resetSynthCache(): void {
  noiseCache = new WeakMap();
}
