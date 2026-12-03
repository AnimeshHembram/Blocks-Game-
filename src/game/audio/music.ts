import type { Mixer } from './mixer';
import { BELL, MARIMBA, XYLO } from './sfx';
import { hz, modal, noise, tone } from './synth';

/** What a song's step function is told about the moment it's playing. */
export interface StepInfo {
  /** Absolute audio time of this 16th note. */
  time: number;
  /** Length of one 16th note, seconds. */
  sixteenth: number;
  /** 16th index within the bar (0–15) and bar index within the song. */
  step: number;
  bar: number;
  /** The stack is near the top: add the tension layer. */
  danger: boolean;
}

export interface Song {
  name: string;
  bpm: number;
  bars: number;
  play(mx: Mixer, s: StepInfo): void;
}

/**
 * Melody lines written one bar per string, one token per 8th note:
 * a note name, "-" to hold the previous note, or "." for a rest.
 */
interface Note {
  bar: number;
  step: number; // 16th index in the bar
  note: string;
  eighths: number;
}

function parseLine(bars: string[]): Note[] {
  const notes: Note[] = [];
  let last: Note | null = null;
  bars.forEach((line, bar) => {
    line.trim().split(/\s+/).forEach((tok, i) => {
      if (tok === '-') {
        if (last) last.eighths += 1;
        return;
      }
      last = null;
      if (tok === '.') return;
      last = { bar, step: i * 2, note: tok, eighths: 1 };
      notes.push(last);
    });
  });
  return notes;
}

function index(notes: Note[]): Map<string, Note> {
  return new Map(notes.map((n) => [`${n.bar}:${n.step}`, n]));
}

const CHORD_TONES: Record<string, string[]> = {
  Am: ['A', 'C', 'E'],
  F: ['F', 'A', 'C'],
  C: ['C', 'E', 'G'],
  G: ['G', 'B', 'D'],
  E: ['E', 'G#', 'B'],
  Dm: ['D', 'F', 'A'],
};

/** Notes of a chord spread upward from a starting octave: C → C4 E4 G4 C5 … */
function voicing(chord: string, octave: number, count: number): string[] {
  const tones = CHORD_TONES[chord];
  const order = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const out: string[] = [];
  let oct = octave;
  let prev = -1;
  for (let i = 0; i < count; i++) {
    const name = tones[i % tones.length];
    const idx = order.indexOf(name);
    if (idx <= prev) oct++;
    prev = idx;
    out.push(`${name}${oct}`);
  }
  return out;
}

// ── Pocket: "Pocket Change", in-game ─────────────────────────────────────────
const CHIP_CHORDS = ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'E'];
const CHIP_LEAD = index(
  parseLine([
    'A4 C5 E5 - D5 C5 B4 C5',
    'A4 - F4 A4 C5 - A4 -',
    'G4 C5 E5 G5 - E5 D5 C5',
    'D5 - B4 G4 B4 D5 - -',
    'E5 - A5 - G5 E5 D5 C5',
    'C5 D5 - C5 A4 - F4 A4',
    'B4 C5 D5 - G5 - F5 D5',
    'E5 - D5 - C5 B4 G#4 -',
  ])
);

function chipKick(mx: Mixer, time: number, gain = 0.32): void {
  tone(mx, { bus: 'music', time, wave: 'sine', freq: 160, to: 42, dur: 0.14, gain });
}
function chipSnare(mx: Mixer, time: number): void {
  noise(mx, { bus: 'music', time, dur: 0.11, gain: 0.13, freq: 1900, q: 0.7 });
  tone(mx, { bus: 'music', time, wave: 'triangle', freq: 230, to: 170, dur: 0.06, gain: 0.08 });
}
function chipHat(mx: Mixer, time: number, gain = 0.035, pan = 0.25): void {
  noise(mx, { bus: 'music', time, dur: 0.025, gain, type: 'highpass', freq: 7500, pan });
}

const CHIP_GAME: Song = {
  name: 'Pocket Change',
  bpm: 132,
  bars: 8,
  play(mx, s) {
    const { time, sixteenth, step, bar, danger } = s;
    const chord = CHIP_CHORDS[bar];
    const root = CHORD_TONES[chord][0];

    // Bass: octave-jumping eighths on the triangle channel.
    if (step % 2 === 0) {
      const note = step % 4 === 0 ? `${root}2` : `${root}3`;
      tone(mx, { bus: 'music', time, wave: 'triangle', freq: hz(note), dur: sixteenth * 1.6, gain: 0.2, sustain: 0.8, release: 0.03 });
    }

    // Arpeggio: quiet 12.5% pulse rippling through the chord.
    const arp = voicing(chord, 4, 4);
    tone(mx, { bus: 'music', time, wave: 'pulse12', freq: hz(arp[step % 4]), dur: sixteenth * 0.9, gain: 0.03, filter: 3200, pan: -0.35 });

    // Lead melody with a touch of delayed vibrato.
    const n = CHIP_LEAD.get(`${bar}:${step}`);
    if (n) {
      tone(mx, {
        bus: 'music',
        time,
        wave: 'pulse25',
        freq: hz(n.note),
        dur: n.eighths * 2 * sixteenth * 0.92,
        gain: 0.065,
        sustain: 0.75,
        release: 0.05,
        vibrato: n.eighths > 1 ? { rate: 6, depth: 0.012, delay: 0.12 } : undefined,
        pan: 0.15,
      });
    }

    // Drums
    if (step === 0 || step === 8 || (danger && (step === 6 || step === 14))) chipKick(mx, time);
    if (step === 4 || step === 12) chipSnare(mx, time);
    if (danger ? true : step % 2 === 0) chipHat(mx, time, step % 4 === 2 ? 0.045 : 0.03, step % 2 ? -0.3 : 0.3);

    // Tension: a stabbing high ostinato on the off-beats.
    if (danger && step % 4 === 2) {
      tone(mx, { bus: 'music', time, wave: 'pulse50', freq: hz(`${root}5`), dur: sixteenth * 0.6, gain: 0.03, filter: 2500, pan: 0.45 });
    }
  },
};

// ── Pocket: "Power On", menu ─────────────────────────────────────────────────
const CHIP_MENU_CHORDS = ['Am', 'F', 'C', 'G'];
const CHIP_MENU_LEAD = index(parseLine(['E5 - - - C5 - D5 -', 'C5 - - - A4 - - -', 'G4 - C5 - E5 - D5 -', 'D5 - - - B4 - - -']));

const CHIP_MENU: Song = {
  name: 'Power On',
  bpm: 96,
  bars: 4,
  play(mx, s) {
    const { time, sixteenth, step, bar } = s;
    const chord = CHIP_MENU_CHORDS[bar];
    const root = CHORD_TONES[chord][0];
    if (step === 0 || step === 8) {
      tone(mx, { bus: 'music', time, wave: 'triangle', freq: hz(`${root}2`), dur: sixteenth * 7, gain: 0.16, sustain: 0.7, release: 0.15 });
    }
    if (step % 2 === 0) {
      const arp = voicing(chord, 4, 4);
      tone(mx, { bus: 'music', time, wave: 'pulse12', freq: hz(arp[(step / 2) % 4]), dur: sixteenth * 1.5, gain: 0.028, filter: 2600, pan: (step / 2) % 2 ? 0.3 : -0.3 });
    }
    const n = CHIP_MENU_LEAD.get(`${bar}:${step}`);
    if (n) tone(mx, { bus: 'music', time, wave: 'pulse25', freq: hz(n.note), dur: n.eighths * 2 * sixteenth * 0.9, gain: 0.05, sustain: 0.7, release: 0.12, filter: 4000, vibrato: { rate: 5, depth: 0.01, delay: 0.2 } });
    if (step % 4 === 2) chipHat(mx, time, 0.018);
  },
};

// ── Toy box: "Birch and Paint", in-game ──────────────────────────────────────
const TOY_CHORDS = ['C', 'Am', 'F', 'G', 'C', 'Am', 'Dm', 'G'];
const TOY_MELODY = index(
  parseLine([
    'E5 - G5 - C6 - B5 G5',
    'A5 - - E5 - G5 A5 -',
    'F5 - A5 - C6 - A5 F5',
    'G5 - D5 - B5 - - -',
    'E5 G5 C6 - E6 - D6 C6',
    'B5 A5 - E5 - C6 B5 A5',
    'F5 - A5 D6 - C6 A5 F5',
    'G5 - B5 - D6 - - -',
  ])
);
const ROOM = 0.3;

const TOY_GAME: Song = {
  name: 'Birch and Paint',
  bpm: 108,
  bars: 8,
  play(mx, s) {
    const { time, step, bar, danger } = s;
    const chord = TOY_CHORDS[bar];
    const tones = CHORD_TONES[chord];

    // Low marimba: root on the beat, fifth on beat 4.
    if (step === 0 || step === 8) modal(mx, { bus: 'music', time, freq: hz(`${tones[0]}3`), gain: 0.22, partials: MARIMBA, click: 0.1, reverb: ROOM, pan: -0.1 });
    if (step === 12) modal(mx, { bus: 'music', time, freq: hz(`${tones[2]}3`), gain: 0.16, partials: MARIMBA, click: 0.1, reverb: ROOM, pan: -0.1 });

    // Marimba arpeggio: up and back down through the chord in eighths.
    if (step % 2 === 0) {
      const up = voicing(chord, 4, 4);
      const shape = [0, 1, 2, 3, 2, 1, 2, 1];
      modal(mx, { bus: 'music', time, freq: hz(up[shape[step / 2]]), gain: 0.1, partials: MARIMBA, click: 0.08, reverb: ROOM, pan: -0.4 });
    }

    // Xylophone melody.
    const n = TOY_MELODY.get(`${bar}:${step}`);
    if (n) modal(mx, { bus: 'music', time, freq: hz(n.note), gain: 0.13, partials: XYLO, click: 0.15, reverb: ROOM * 1.3, pan: 0.3 });

    // Soft table thump, wood-block back-beat, shaker.
    if (step === 0 || step === 8) tone(mx, { bus: 'music', time, freq: 95, to: 55, dur: 0.16, gain: 0.13 });
    if (step === 4 || step === 12) modal(mx, { bus: 'music', time, freq: 820, gain: 0.08, partials: [[1, 1, 0.07], [2.57, 0.4, 0.04]], click: 0.4, reverb: ROOM, pan: 0.2 });
    noise(mx, { bus: 'music', time, dur: 0.04, gain: step % 2 === 0 ? 0.022 : 0.012, attack: 0.012, type: 'highpass', freq: 6500, pan: 0.5 });

    // Tension: a tick-tock clock, every 16th.
    if (danger) modal(mx, { bus: 'music', time, freq: step % 2 ? 1250 : 1650, gain: 0.05, partials: [[1, 1, 0.04], [2.57, 0.3, 0.02]], click: 0.3, pan: step % 2 ? -0.5 : 0.5 });
  },
};

// ── Toy box: "Music Box", menu ───────────────────────────────────────────────
const TOY_MENU_CHORDS = ['C', 'Am', 'F', 'G'];
const TOY_MENU_TUNE = index(parseLine(['E6 - G6 - C6 - - -', 'C6 - E6 - A5 - - -', 'A5 - C6 - F6 - E6 -', 'D6 - - - B5 - - -']));

const TOY_MENU: Song = {
  name: 'Music Box',
  bpm: 84,
  bars: 4,
  play(mx, s) {
    const { time, step, bar } = s;
    const chord = TOY_MENU_CHORDS[bar];
    if (step % 2 === 0) {
      const notes = voicing(chord, 4, 4);
      modal(mx, { bus: 'music', time, freq: hz(notes[(step / 2) % 4]), gain: 0.07, partials: MARIMBA, click: 0.05, reverb: ROOM * 1.5, pan: -0.3 });
    }
    if (step === 0) modal(mx, { bus: 'music', time, freq: hz(`${CHORD_TONES[chord][0]}3`), gain: 0.16, partials: MARIMBA, click: 0.05, reverb: ROOM * 1.5 });
    const n = TOY_MENU_TUNE.get(`${bar}:${step}`);
    if (n) modal(mx, { bus: 'music', time, freq: hz(n.note), gain: 0.1, partials: BELL, reverb: ROOM * 2, pan: 0.25 });
  },
};

export const SONGS = {
  chip: { game: CHIP_GAME, menu: CHIP_MENU },
  wood: { game: TOY_GAME, menu: TOY_MENU },
} as const;

/**
 * Lookahead sequencer: a coarse timer wakes up every 25 ms and schedules
 * every 16th note falling in the next ~120 ms on the audio clock, so timing
 * stays sample-accurate even when the main thread is busy.
 */
export class Sequencer {
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextTime = 0;
  private stepIndex = 0;
  private song: Song | null = null;
  bpm = 120;
  danger = false;
  private readonly mx: Mixer;

  constructor(mx: Mixer) {
    this.mx = mx;
  }

  get playing(): Song | null {
    return this.song;
  }

  start(song: Song, bpm = song.bpm): void {
    this.stop();
    this.song = song;
    this.bpm = bpm;
    this.stepIndex = 0;
    this.nextTime = this.mx.now + 0.06;
    this.timer = setInterval(() => this.tick(), 25);
    this.tick();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.song = null;
  }

  /** Schedule everything due before `until` (used by the timer and by offline rendering). */
  schedule(until: number): void {
    const song = this.song;
    if (!song) return;
    while (this.nextTime < until) {
      const sixteenth = 60 / this.bpm / 4;
      const total = song.bars * 16;
      const i = this.stepIndex % total;
      song.play(this.mx, { time: this.nextTime, sixteenth, step: i % 16, bar: Math.floor(i / 16), danger: this.danger });
      this.nextTime += sixteenth;
      this.stepIndex++;
    }
  }

  /** Offline rendering: play `song` from time 0 for `seconds`, no timers. */
  renderInto(song: Song, seconds: number, bpm = song.bpm): void {
    this.song = song;
    this.bpm = bpm;
    this.stepIndex = 0;
    this.nextTime = 0.02;
    this.schedule(seconds);
    this.song = null;
  }

  private tick(): void {
    this.schedule(this.mx.now + 0.12);
  }
}
