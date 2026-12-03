import { PROFILE_TRIM } from './levels';
import { Mixer } from './mixer';
import { SONGS, Sequencer } from './music';
import { CHIP_SFX, WOOD_SFX, type SfxName, type SfxParams, type SfxSet } from './sfx';

/**
 * All of Prismfall's sound: effects and music, synthesized live with the
 * Web Audio API (no audio files). Each look has its own voice:
 * 'chip' (Pocket's pulse waves) or 'wood' (Toy box's marimba and blocks).
 */
export type SoundProfile = 'chip' | 'wood';
export type MusicMode = 'menu' | 'game' | null;
export type { SfxName, SfxParams } from './sfx';

const SETS: Record<SoundProfile, SfxSet> = { chip: CHIP_SFX, wood: WOOD_SFX };

/** Rooms per look: Pocket is nearly dry, the toy box has a small wooden room. */
const ROOMS: Record<SoundProfile, [seconds: number, wet: number]> = { chip: [0.35, 0.1], wood: [1.1, 0.32] };

/** Minimum gap between repeats of very frequent sounds, in seconds. */
const THROTTLE: Partial<Record<SfxName, number>> = { move: 0.02, softDrop: 0.035, moveBlocked: 0.14, rotateBlocked: 0.1, menuMove: 0.03 };

/** Music speeds up three beats per minute each level, up to +36. */
const tempoFor = (base: number, level: number) => base + Math.min(36, (level - 1) * 3);

export class SoundManager {
  private ctx: AudioContext | null = null;
  private mx: Mixer | null = null;
  private seq: Sequencer | null = null;
  private profile: SoundProfile = 'chip';
  private sfxOn = true;
  private sfxVolume = 0.7;
  private musicOn = true;
  private musicVolume = 0.5;
  private mode: MusicMode = null;
  private level = 1;
  private paused = false;
  private stopTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly lastPlayed = new Map<SfxName, number>();

  configure(o: { sfx: boolean; sfxVolume: number; music: boolean; musicVolume: number }): void {
    this.sfxOn = o.sfx;
    this.sfxVolume = o.sfxVolume;
    const musicChanged = o.music !== this.musicOn;
    this.musicOn = o.music;
    this.musicVolume = o.musicVolume;
    if (this.mx) this.mx.sfx.gain.value = this.sfxGain;
    if (musicChanged) this.applyMusic();
    else this.setMusicGain(this.paused ? 0.45 : 1, 0.1);
  }

  setProfile(profile: SoundProfile): void {
    if (profile === this.profile) return;
    this.profile = profile;
    if (this.mx) {
      this.mx.setRoom(...ROOMS[profile]);
      this.mx.sfx.gain.value = this.sfxGain;
    }
    this.applyMusic(true);
  }

  /** Call from a user gesture (click / key press) — browsers block audio until then. */
  unlock(): void {
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.ctx = new Ctor({ latencyHint: 'interactive' });
        this.mx = new Mixer(this.ctx);
        this.mx.setRoom(...ROOMS[this.profile]);
        this.mx.sfx.gain.value = this.sfxGain;
        this.mx.music.gain.value = 0;
        this.seq = new Sequencer(this.mx);
        // Save battery: no sound processing while the game is in the background.
        document.addEventListener('visibilitychange', () => {
          if (!this.ctx) return;
          if (document.hidden) void this.ctx.suspend();
          else void this.ctx.resume();
        });
        this.ctx.addEventListener('statechange', () => this.ctx?.state === 'running' && this.applyMusic());
      }
      if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  private get sfxGain(): number {
    return this.sfxVolume * PROFILE_TRIM[this.profile].sfx;
  }

  private get ready(): boolean {
    return !!this.ctx && !!this.mx && this.ctx.state === 'running';
  }

  /** Play one sound effect. */
  play(name: SfxName, params: SfxParams = {}): void {
    if (!this.sfxOn || !this.ready) return;
    const now = this.mx!.now;
    const gap = THROTTLE[name];
    if (gap && now - (this.lastPlayed.get(name) ?? -1) < gap) return;
    this.lastPlayed.set(name, now);
    SETS[this.profile][name](this.mx!, params);
  }

  // ── Music ────────────────────────────────────────────────────────────────
  setMusic(mode: MusicMode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    if (mode !== 'game') {
      this.level = 1;
      this.setDanger(false);
    }
    this.paused = false;
    this.applyMusic();
  }

  setLevel(level: number): void {
    this.level = level;
    if (this.seq && this.mode === 'game') this.seq.bpm = tempoFor(SONGS[this.profile].game.bpm, level);
  }

  setDanger(danger: boolean): void {
    if (this.seq) this.seq.danger = danger;
  }

  /** Paused: the music drops back and goes muffled, as if heard from another room. */
  setPaused(paused: boolean): void {
    this.paused = paused;
    if (!this.mx) return;
    const t = this.mx.now;
    const f = this.mx.musicFilter.frequency;
    f.cancelScheduledValues(t);
    f.setValueAtTime(f.value, t);
    f.exponentialRampToValueAtTime(paused ? 520 : 20000, t + 0.35);
    this.setMusicGain(paused ? 0.45 : 1, 0.35);
  }

  private setMusicGain(factor: number, seconds: number): void {
    if (!this.mx) return;
    const g = this.mx.music.gain;
    const t = this.mx.now;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(this.musicOn ? this.musicVolume * PROFILE_TRIM[this.profile].music * factor : 0, t + seconds);
  }

  private applyMusic(restart = false): void {
    if (!this.ready || !this.seq) return;
    const want = this.musicOn && this.mode ? SONGS[this.profile][this.mode] : null;
    if (this.stopTimer) {
      clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    if (!want) {
      // Fade out, then stop scheduling.
      this.setMusicGain(0, 0.4);
      this.stopTimer = setTimeout(() => this.seq?.stop(), 450);
      return;
    }
    if (this.seq.playing === want && !restart) {
      this.setMusicGain(this.paused ? 0.45 : 1, 0.2);
      return;
    }
    const begin = () => {
      if (!this.mx || !this.seq) return;
      this.mx.musicFilter.frequency.setValueAtTime(20000, this.mx.now);
      this.seq.start(want, this.mode === 'game' ? tempoFor(want.bpm, this.level) : want.bpm);
      this.setMusicGain(1, 0.6);
    };
    if (this.seq.playing) {
      this.setMusicGain(0, 0.25);
      this.stopTimer = setTimeout(begin, 280);
    } else {
      begin();
    }
  }
}

export const sound = new SoundManager();
if (import.meta.env.DEV) (window as unknown as { __sound?: SoundManager }).__sound = sound;
