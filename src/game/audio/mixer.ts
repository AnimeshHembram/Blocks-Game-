/**
 * The mixing desk every sound goes through:
 *
 *   effects ─┐
 *   music ───┼─ (pause filter) ─┬─ master ─ limiter ─ speakers
 *   reverb ◄─┘ send             │
 *   reverb ─────────────────────┘
 *
 * Works with a live AudioContext or an OfflineAudioContext (used to render
 * previews and to test levels).
 */
export class Mixer {
  readonly ctx: BaseAudioContext;
  readonly master: GainNode;
  readonly sfx: GainNode;
  readonly music: GainNode;
  /** Low-pass on the music bus — closes down while the game is paused. */
  readonly musicFilter: BiquadFilterNode;
  readonly reverbIn: GainNode;
  private readonly convolver: ConvolverNode;
  private readonly reverbOut: GainNode;
  private readonly waves = new Map<string, PeriodicWave>();

  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx;

    // Safety limiter: a soft-knee wave shaper. It's perfectly linear up to
    // 0.7 (about -3 dB) and only rounds off peaks above that, so stacked
    // sounds never clip. (The built-in DynamicsCompressor was avoided on
    // purpose: it flattens short, percussive sounds even below its threshold.)
    const limiter = ctx.createWaveShaper();
    limiter.curve = softLimitCurve();
    limiter.oversample = '2x';

    this.master = ctx.createGain();
    this.master.connect(limiter).connect(ctx.destination);

    this.sfx = ctx.createGain();
    this.sfx.connect(this.master);

    this.musicFilter = ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 20000;
    this.musicFilter.Q.value = 0.7;
    this.music = ctx.createGain();
    this.music.connect(this.musicFilter).connect(this.master);

    this.reverbIn = ctx.createGain();
    this.convolver = ctx.createConvolver();
    this.reverbOut = ctx.createGain();
    this.reverbIn.connect(this.convolver).connect(this.reverbOut).connect(this.master);
    this.setRoom(0.6, 0.25);
  }

  get now(): number {
    return this.ctx.currentTime;
  }

  /** Builds a synthetic room: decaying stereo noise, darker towards the tail. */
  setRoom(seconds: number, wet: number): void {
    const rate = this.ctx.sampleRate;
    const length = Math.max(1, Math.floor(rate * seconds));
    const ir = this.ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const white = Math.random() * 2 - 1;
        lp += (white - lp) * (0.9 - t * 0.75); // gets duller as it decays
        data[i] = lp * Math.pow(1 - t, 3.2);
      }
    }
    this.convolver.buffer = ir;
    this.reverbOut.gain.value = wet;
  }

  /** Band-limited pulse wave (duty 0.125, 0.25…) — the classic handheld voice. */
  pulse(duty: number): PeriodicWave {
    const key = `pulse${duty}`;
    let wave = this.waves.get(key);
    if (!wave) {
      const n = 48;
      const real = new Float32Array(n);
      const imag = new Float32Array(n);
      for (let k = 1; k < n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
      wave = this.ctx.createPeriodicWave(real, imag, { disableNormalization: false });
      this.waves.set(key, wave);
    }
    return wave;
  }
}

/** Linear to ±0.7, then a smooth tanh shoulder that never quite reaches ±1. */
function softLimitCurve(): Float32Array<ArrayBuffer> {
  const n = 4096;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  const knee = 0.7;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    const y = a <= knee ? a : knee + (1 - knee) * 0.98 * Math.tanh((a - knee) / (1 - knee));
    curve[i] = Math.sign(x) * y;
  }
  return curve;
}
