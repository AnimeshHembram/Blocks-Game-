/**
 * Tiny synthesized sound effects via the Web Audio API — no audio files,
 * so nothing to download or cache. The context is created lazily on the
 * first user gesture (browsers block autoplay before that).
 */
export class SoundFx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  enabled = true;
  private volume = 0.6;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  setVolume(volume: number): void {
    this.volume = volume;
    if (this.master) this.master.gain.value = volume * 0.35;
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
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  private tone(
    freq: number,
    duration: number,
    { type = 'sine' as OscillatorType, gain = 0.5, delay = 0, slideTo = 0 } = {}
  ): void {
    if (!this.enabled || !this.ctx || !this.master || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(env).connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  move(): void {
    this.tone(420, 0.04, { type: 'triangle', gain: 0.18 });
  }

  rotate(): void {
    this.tone(620, 0.06, { type: 'triangle', gain: 0.22, slideTo: 760 });
  }

  softDrop(): void {
    this.tone(300, 0.03, { type: 'sine', gain: 0.1 });
  }

  lock(): void {
    this.tone(150, 0.09, { type: 'sine', gain: 0.4, slideTo: 90 });
  }

  hardDrop(): void {
    this.tone(220, 0.14, { type: 'sawtooth', gain: 0.18, slideTo: 60 });
    this.tone(110, 0.12, { type: 'sine', gain: 0.45, slideTo: 50 });
  }

  clear(lines: number): void {
    const base = [523.25, 659.25, 783.99, 1046.5]; // C major arpeggio
    for (let i = 0; i < Math.min(lines + 1, 4); i++) {
      this.tone(base[i], 0.22, { type: 'triangle', gain: 0.28, delay: i * 0.055 });
    }
    if (lines >= 4) this.tone(1318.5, 0.45, { type: 'sine', gain: 0.25, delay: 0.24 });
  }

  levelUp(): void {
    [392, 523.25, 659.25, 783.99].forEach((f, i) => this.tone(f, 0.18, { type: 'square', gain: 0.09, delay: i * 0.07 }));
  }

  gameOver(): void {
    [392, 329.63, 261.63, 196].forEach((f, i) => this.tone(f, 0.32, { type: 'triangle', gain: 0.25, delay: i * 0.16 }));
  }

  click(): void {
    this.tone(880, 0.05, { type: 'sine', gain: 0.15 });
  }
}

export const sound = new SoundFx();
