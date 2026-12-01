/**
 * Synthesized sound effects (Web Audio) — nothing to download or cache.
 * Each theme has its own voice: 'chip' (handheld bleeps) or 'wood' (blocks
 * knocking together). The context starts on the first user gesture.
 */
export type SoundProfile = 'chip' | 'wood';

export class SoundFx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  enabled = true;
  private volume = 0.6;
  private profile: SoundProfile = 'chip';

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  setVolume(volume: number): void {
    this.volume = volume;
    if (this.master) this.master.gain.value = volume * 0.35;
  }

  setProfile(profile: SoundProfile): void {
    this.profile = profile;
  }

  /** Call from a user gesture (click / key press) to unlock audio. */
  unlock(): void {
    if (!this.enabled) return;
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.volume * 0.35;
        this.master.connect(this.ctx.destination);
        // Half a second of white noise, reused for every knock.
        const len = Math.floor(this.ctx.sampleRate * 0.5);
        this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  private ready(): boolean {
    return this.enabled && !!this.ctx && !!this.master && this.ctx.state === 'running';
  }

  private tone(freq: number, duration: number, { type = 'square' as OscillatorType, gain = 0.3, delay = 0, slideTo = 0 } = {}): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(env).connect(this.master!);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  /** A short filtered noise burst plus a low body tone: wood hitting wood. */
  private knock(pitch: number, { gain = 0.5, delay = 0, decay = 0.07 } = {}): void {
    if (!this.ready() || !this.noise) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = pitch * 4;
    band.Q.value = 6;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    src.connect(band).connect(env).connect(this.master!);
    src.start(t, Math.random() * 0.3);
    src.stop(t + decay + 0.02);
    this.tone(pitch, decay * 1.6, { type: 'sine', gain: gain * 0.7, delay, slideTo: pitch * 0.8 });
  }

  move(): void {
    if (this.profile === 'chip') this.tone(880, 0.025, { gain: 0.08 });
    else this.knock(520, { gain: 0.18, decay: 0.035 });
  }

  rotate(): void {
    if (this.profile === 'chip') this.tone(1320, 0.04, { gain: 0.09, slideTo: 1760 });
    else this.knock(700, { gain: 0.22, decay: 0.04 });
  }

  softDrop(): void {
    if (this.profile === 'chip') this.tone(440, 0.02, { gain: 0.05 });
  }

  lock(): void {
    if (this.profile === 'chip') this.tone(220, 0.05, { gain: 0.12, slideTo: 160 });
    else this.knock(260, { gain: 0.5, decay: 0.09 });
  }

  hardDrop(): void {
    if (this.profile === 'chip') {
      this.tone(660, 0.08, { gain: 0.1, slideTo: 110 });
    } else {
      this.knock(200, { gain: 0.7, decay: 0.12 });
      this.knock(320, { gain: 0.25, delay: 0.05, decay: 0.05 });
    }
  }

  clear(lines: number): void {
    if (this.profile === 'chip') {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      for (let i = 0; i < Math.min(lines + 1, 4); i++) this.tone(notes[i], 0.09, { gain: 0.12, delay: i * 0.07 });
      if (lines >= 4) [1046.5, 1318.5, 1568, 2093].forEach((f, i) => this.tone(f, 0.08, { gain: 0.1, delay: 0.3 + i * 0.06 }));
    } else {
      // Blocks clattering out of the tray.
      const hits = 3 + lines * 3;
      for (let i = 0; i < hits; i++) this.knock(300 + Math.random() * 500, { gain: 0.25 + Math.random() * 0.2, delay: i * 0.035 + Math.random() * 0.02, decay: 0.06 });
    }
  }

  levelUp(): void {
    if (this.profile === 'chip') [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.07, { gain: 0.1, delay: i * 0.06 }));
    else [392, 523.25, 659.25, 783.99].forEach((f, i) => this.tone(f, 0.22, { type: 'triangle', gain: 0.2, delay: i * 0.09 }));
  }

  gameOver(): void {
    if (this.profile === 'chip') [523.25, 392, 329.63, 261.63, 196].forEach((f, i) => this.tone(f, 0.14, { gain: 0.11, delay: i * 0.13 }));
    else [392, 329.63, 261.63, 196].forEach((f, i) => this.tone(f, 0.35, { type: 'triangle', gain: 0.22, delay: i * 0.18 }));
  }

  click(): void {
    if (this.profile === 'chip') this.tone(1760, 0.02, { gain: 0.06 });
    else this.knock(600, { gain: 0.2, decay: 0.035 });
  }
}

export const sound = new SoundFx();
