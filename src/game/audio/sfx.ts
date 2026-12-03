import type { Mixer } from './mixer';
import { hz, modal, noise, tone, vary } from './synth';

export type SfxName =
  | 'move'
  | 'moveBlocked'
  | 'rotate'
  | 'rotateBlocked'
  | 'softDrop'
  | 'hardDrop'
  | 'lock'
  | 'clear'
  | 'levelUp'
  | 'gameOver'
  | 'newBest'
  | 'start'
  | 'pause'
  | 'resume'
  | 'danger'
  | 'menuMove'
  | 'menuSelect'
  | 'menuBack'
  | 'toggle';

export interface SfxParams {
  /** Stereo position, -1 … 1 (follows the piece across the board). */
  pan?: number;
  lines?: number;
  /** Consecutive clears so far (0 = first). Raises the pitch of clear sounds. */
  combo?: number;
  /** Rows fallen by a hard drop. */
  distance?: number;
}

export type SfxSet = Record<SfxName, (mx: Mixer, p: SfxParams) => void>;

const semis = (f: number, n: number) => f * Math.pow(2, n / 12);

// ── Pocket: a handheld's pulse-wave voice, nearly dry ─────────────────────────
export const CHIP_SFX: SfxSet = {
  move: (mx, { pan }) => tone(mx, { wave: 'pulse12', freq: vary(1046, 0.02), dur: 0.035, gain: 0.11, pan }),
  moveBlocked: (mx, { pan }) => {
    tone(mx, { wave: 'pulse50', freq: 140, to: 110, dur: 0.05, gain: 0.08, filter: 1200, pan });
    noise(mx, { dur: 0.03, gain: 0.05, type: 'lowpass', freq: 900, pan });
  },
  rotate: (mx, { pan }) => {
    tone(mx, { wave: 'pulse25', freq: vary(1318, 0.015), dur: 0.03, gain: 0.08, pan });
    tone(mx, { wave: 'pulse25', freq: vary(1760, 0.015), dur: 0.04, gain: 0.07, at: 0.028, pan });
  },
  rotateBlocked: (mx, { pan }) => {
    tone(mx, { wave: 'pulse25', freq: 233, dur: 0.045, gain: 0.08, filter: 2000, pan });
    tone(mx, { wave: 'pulse25', freq: 196, dur: 0.06, gain: 0.08, filter: 2000, at: 0.045, pan });
  },
  softDrop: (mx, { pan }) => tone(mx, { wave: 'pulse12', freq: 523, dur: 0.018, gain: 0.045, pan }),
  hardDrop: (mx, { pan, distance = 10 }) => {
    const d = Math.min(1, distance / 18);
    tone(mx, { wave: 'triangle', freq: 900 + d * 600, to: 90, dur: 0.07 + d * 0.06, gain: 0.16, pan });
    noise(mx, { at: 0.05 + d * 0.04, dur: 0.12, gain: 0.12 + d * 0.06, type: 'lowpass', freq: 1800, freqTo: 200, pan });
    tone(mx, { wave: 'pulse50', freq: 82, to: 55, dur: 0.12, gain: 0.1, filter: 600, at: 0.05 + d * 0.04, pan });
  },
  lock: (mx, { pan }) => {
    tone(mx, { wave: 'pulse50', freq: vary(196, 0.02), to: 147, dur: 0.06, gain: 0.08, filter: 1400, pan });
    noise(mx, { dur: 0.02, gain: 0.04, type: 'highpass', freq: 4000, pan });
  },
  clear: (mx, { lines = 1, combo = 0 }) => {
    const root = semis(hz('C5'), Math.min(combo, 7) * 2);
    const chord = [0, 4, 7, 12, 16, 19];
    const n = lines >= 4 ? 6 : lines + 2;
    for (let i = 0; i < n; i++) {
      tone(mx, { wave: 'pulse25', freq: semis(root, chord[i]), dur: 0.1, gain: 0.13, at: i * 0.055, pan: (i % 2 ? 0.3 : -0.3) });
    }
    if (lines >= 4) {
      // Four rows: a sparkling run on top and a held chord underneath.
      for (let i = 0; i < 8; i++) tone(mx, { wave: 'pulse12', freq: semis(root, 24 + chord[i % 4]), dur: 0.05, gain: 0.05, at: 0.33 + i * 0.04, pan: i % 2 ? 0.5 : -0.5 });
      tone(mx, { wave: 'pulse25', freq: semis(root, 12), dur: 0.5, gain: 0.07, sustain: 0.6, release: 0.3, at: 0.33, vibrato: { rate: 6, depth: 0.012 } });
      tone(mx, { wave: 'triangle', freq: semis(root, -12), dur: 0.5, gain: 0.14, sustain: 0.7, release: 0.3, at: 0.33 });
    }
  },
  levelUp: (mx) => {
    const run = ['C5', 'E5', 'G5', 'C6', 'E6', 'G6'];
    run.forEach((n, i) => tone(mx, { wave: 'pulse25', freq: hz(n), dur: 0.06, gain: 0.11, at: i * 0.05 }));
    ['C6', 'E6', 'G6'].forEach((n, i) =>
      tone(mx, { wave: i === 0 ? 'pulse25' : 'pulse12', freq: hz(n), dur: 0.35, gain: 0.06, sustain: 0.5, release: 0.25, at: 0.32, vibrato: { rate: 7, depth: 0.01 }, pan: (i - 1) * 0.4 })
    );
  },
  gameOver: (mx) => {
    const notes = ['E5', 'D#5', 'D5', 'C#5'];
    notes.forEach((n, i) => tone(mx, { wave: 'pulse25', freq: hz(n), dur: 0.2, gain: 0.08, sustain: 0.7, release: 0.06, at: i * 0.22 }));
    tone(mx, { wave: 'pulse25', freq: hz('C5'), to: hz('A3'), dur: 0.9, gain: 0.08, sustain: 0.8, release: 0.4, at: 0.9, vibrato: { rate: 5, depth: 0.02, delay: 0.3 } });
    tone(mx, { wave: 'triangle', freq: hz('A2'), dur: 1.2, gain: 0.16, sustain: 0.8, release: 0.5, at: 0.9 });
  },
  newBest: (mx) => {
    const melody: [string, number, number][] = [['G5', 0, 0.1], ['G5', 0.12, 0.1], ['G5', 0.24, 0.1], ['C6', 0.36, 0.45]];
    melody.forEach(([n, at, dur]) => tone(mx, { wave: 'pulse25', freq: hz(n), dur, gain: 0.09, sustain: 0.7, release: 0.1, at, vibrato: { rate: 7, depth: 0.012, delay: 0.1 } }));
    ['E5', 'G5'].forEach((n, i) => tone(mx, { wave: 'pulse12', freq: hz(n), dur: 0.45, gain: 0.05, sustain: 0.6, release: 0.15, at: 0.36, pan: i ? 0.4 : -0.4 }));
    for (let i = 0; i < 6; i++) tone(mx, { wave: 'pulse12', freq: hz(i % 2 ? 'E7' : 'C7'), dur: 0.04, gain: 0.035, at: 0.85 + i * 0.05 });
    tone(mx, { wave: 'triangle', freq: hz('C3'), dur: 0.6, gain: 0.15, sustain: 0.7, release: 0.3, at: 0.36 });
  },
  start: (mx) => {
    tone(mx, { wave: 'pulse25', freq: hz('G5'), dur: 0.07, gain: 0.08 });
    tone(mx, { wave: 'pulse25', freq: hz('C6'), dur: 0.16, gain: 0.08, sustain: 0.6, release: 0.1, at: 0.08 });
    tone(mx, { wave: 'triangle', freq: hz('C4'), dur: 0.2, gain: 0.12, at: 0.08 });
  },
  pause: (mx) => {
    tone(mx, { wave: 'pulse25', freq: hz('C6'), dur: 0.05, gain: 0.07 });
    tone(mx, { wave: 'pulse25', freq: hz('G5'), dur: 0.08, gain: 0.07, at: 0.06 });
  },
  resume: (mx) => {
    tone(mx, { wave: 'pulse25', freq: hz('G5'), dur: 0.05, gain: 0.07 });
    tone(mx, { wave: 'pulse25', freq: hz('C6'), dur: 0.08, gain: 0.07, at: 0.06 });
  },
  danger: (mx) => {
    for (let i = 0; i < 2; i++) {
      tone(mx, { wave: 'pulse50', freq: 988, dur: 0.06, gain: 0.1, at: i * 0.16 });
      tone(mx, { wave: 'pulse50', freq: 740, dur: 0.06, gain: 0.1, at: i * 0.16 + 0.07 });
    }
  },
  menuMove: (mx) => tone(mx, { wave: 'pulse12', freq: 1568, dur: 0.025, gain: 0.06 }),
  menuSelect: (mx) => {
    tone(mx, { wave: 'pulse25', freq: hz('C6'), dur: 0.04, gain: 0.07 });
    tone(mx, { wave: 'pulse25', freq: hz('G6'), dur: 0.07, gain: 0.07, at: 0.045 });
  },
  menuBack: (mx) => {
    tone(mx, { wave: 'pulse25', freq: hz('G5'), dur: 0.04, gain: 0.07 });
    tone(mx, { wave: 'pulse25', freq: hz('C5'), dur: 0.07, gain: 0.07, at: 0.045 });
  },
  toggle: (mx) => tone(mx, { wave: 'pulse12', freq: 1318, dur: 0.03, gain: 0.06 }),
};

// ── Toy box: struck wood in a small room ─────────────────────────────────────
type Partials = [number, number, number][];
/** A small hardwood block — bright, short. */
const WOODBLOCK: Partials = [[1, 1, 0.08], [2.57, 0.45, 0.045], [4.18, 0.2, 0.025]];
/** A painted toy brick landing on a wooden tray — low, thick. */
const BRICK: Partials = [[1, 1, 0.16], [2.31, 0.5, 0.08], [3.62, 0.22, 0.05], [5.1, 0.08, 0.03]];
/** Rosewood marimba bar — warm, ringing. */
export const MARIMBA: Partials = [[1, 1, 0.7], [3.99, 0.28, 0.2], [10.6, 0.06, 0.06]];
/** Xylophone — harder mallets, brighter. */
export const XYLO: Partials = [[1, 1, 0.45], [3.0, 0.32, 0.18], [6.1, 0.1, 0.07]];
/** Small chime / music-box tine. */
export const BELL: Partials = [[1, 1, 1.4], [2.76, 0.4, 0.7], [5.4, 0.18, 0.35], [8.93, 0.06, 0.18]];

const ROOM = 0.22;

export const WOOD_SFX: SfxSet = {
  move: (mx, { pan }) => modal(mx, { freq: vary(880, 0.05), gain: 0.16, partials: WOODBLOCK, click: 0.4, pan, reverb: ROOM * 0.5 }),
  moveBlocked: (mx, { pan }) => {
    modal(mx, { freq: vary(260, 0.03), gain: 0.16, partials: BRICK, click: 0.6, clickFreq: 900, pan, reverb: ROOM });
  },
  rotate: (mx, { pan }) => {
    modal(mx, { freq: vary(1180, 0.04), gain: 0.12, partials: WOODBLOCK, click: 0.3, pan, reverb: ROOM * 0.5 });
    modal(mx, { freq: vary(1480, 0.04), gain: 0.1, partials: WOODBLOCK, click: 0.2, pan, at: 0.035, reverb: ROOM * 0.5 });
  },
  rotateBlocked: (mx, { pan }) => {
    modal(mx, { freq: 330, gain: 0.18, partials: BRICK, click: 0.4, pan, reverb: ROOM });
    modal(mx, { freq: 300, gain: 0.14, partials: BRICK, click: 0.3, pan, at: 0.06, reverb: ROOM });
  },
  softDrop: (mx, { pan }) => noise(mx, { dur: 0.04, gain: 0.16, freq: vary(2200, 0.1), q: 1.5, pan }),
  hardDrop: (mx, { pan, distance = 10 }) => {
    const d = Math.min(1, distance / 18);
    // Whoosh of the block falling, then the thud on the tray and the table ringing.
    noise(mx, { dur: 0.05 + d * 0.08, gain: 0.04 + d * 0.06, attack: 0.03 + d * 0.04, freq: 3500, freqTo: 900, q: 0.8, pan });
    const hit = 0.05 + d * 0.08;
    modal(mx, { freq: vary(150, 0.03), gain: 0.42, partials: BRICK, click: 0.9, clickFreq: 700, pan, at: hit, reverb: ROOM * 1.2 });
    tone(mx, { freq: 72, to: 58, dur: 0.35, gain: 0.22, at: hit, pan, reverb: ROOM });
    noise(mx, { at: hit, dur: 0.12, gain: 0.08, type: 'lowpass', freq: 600, pan });
  },
  lock: (mx, { pan }) => modal(mx, { freq: vary(190, 0.04), gain: 0.32, partials: BRICK, click: 0.7, clickFreq: 800, pan, reverb: ROOM }),
  clear: (mx, { lines = 1, combo = 0 }) => {
    const root = semis(hz('C5'), Math.min(combo, 7) * 2);
    const scale = [0, 4, 7, 12, 16, 19, 24];
    const n = lines >= 4 ? 7 : lines + 2;
    for (let i = 0; i < n; i++) modal(mx, { freq: semis(root, scale[i]), gain: 0.2, partials: MARIMBA, click: 0.15, at: i * 0.06, pan: (i / (n - 1) - 0.5) * 0.8, reverb: ROOM * 1.5 });
    // The blocks clattering out of the tray.
    const hits = 4 + lines * 3;
    for (let i = 0; i < hits; i++) {
      modal(mx, { freq: 300 + Math.random() * 700, gain: 0.08 + Math.random() * 0.1, partials: Math.random() < 0.5 ? WOODBLOCK : BRICK, click: 0.5, at: 0.03 + i * 0.03 + Math.random() * 0.02, pan: Math.random() * 1.6 - 0.8, reverb: ROOM });
    }
    if (lines >= 4) {
      for (let i = 0; i < 10; i++) modal(mx, { freq: semis(root, 12 + [0, 2, 4, 7, 9][i % 5] + Math.floor(i / 5) * 12), gain: 0.12, partials: XYLO, click: 0.2, at: 0.45 + i * 0.035, pan: (i % 2 ? 0.4 : -0.4), reverb: ROOM * 1.5 });
    }
  },
  levelUp: (mx) => {
    ['C5', 'D5', 'E5', 'G5', 'A5', 'C6'].forEach((n, i) => modal(mx, { freq: hz(n), gain: 0.2, partials: MARIMBA, click: 0.15, at: i * 0.07, reverb: ROOM * 1.5 }));
    ['C6', 'E6', 'G6'].forEach((n, i) => modal(mx, { freq: hz(n), gain: 0.12, partials: BELL, at: 0.45 + i * 0.02, pan: (i - 1) * 0.5, reverb: ROOM * 2 }));
  },
  gameOver: (mx) => {
    ['E5', 'C5', 'A4', 'F4', 'E4'].forEach((n, i) => modal(mx, { freq: hz(n), gain: 0.2, partials: MARIMBA, click: 0.1, at: i * 0.24, reverb: ROOM * 2 }));
    modal(mx, { freq: 110, gain: 0.35, partials: BRICK, click: 0.6, at: 1.25, reverb: ROOM * 2 });
    tone(mx, { freq: hz('A2'), dur: 1.4, gain: 0.12, at: 1.25, reverb: ROOM * 2 });
  },
  newBest: (mx) => {
    ([['G5', 0], ['G5', 0.12], ['G5', 0.24], ['C6', 0.38], ['E6', 0.5], ['G6', 0.62]] as [string, number][]).forEach(([n, at]) =>
      modal(mx, { freq: hz(n), gain: 0.18, partials: XYLO, click: 0.2, at, reverb: ROOM * 1.5 })
    );
    ['C6', 'E6', 'G6', 'C7'].forEach((n, i) => modal(mx, { freq: hz(n), gain: 0.05, partials: BELL, at: 0.8 + i * 0.06, pan: (i - 1.5) * 0.3, reverb: ROOM * 2 }));
    for (let i = 0; i < 8; i++) noise(mx, { at: 0.38 + i * 0.07, dur: 0.05, gain: 0.03, type: 'highpass', freq: 6000, pan: i % 2 ? 0.3 : -0.3 });
  },
  start: (mx) => {
    modal(mx, { freq: hz('G4'), gain: 0.2, partials: MARIMBA, click: 0.2, reverb: ROOM });
    modal(mx, { freq: hz('C5'), gain: 0.22, partials: MARIMBA, click: 0.2, at: 0.1, reverb: ROOM });
    modal(mx, { freq: 900, gain: 0.12, partials: WOODBLOCK, click: 0.4, at: 0.1 });
  },
  pause: (mx) => {
    modal(mx, { freq: hz('G4'), gain: 0.16, partials: MARIMBA, click: 0.1, reverb: ROOM });
    modal(mx, { freq: hz('C4'), gain: 0.16, partials: MARIMBA, click: 0.1, at: 0.08, reverb: ROOM });
  },
  resume: (mx) => {
    modal(mx, { freq: hz('C4'), gain: 0.16, partials: MARIMBA, click: 0.1, reverb: ROOM });
    modal(mx, { freq: hz('G4'), gain: 0.16, partials: MARIMBA, click: 0.1, at: 0.08, reverb: ROOM });
  },
  danger: (mx) => {
    for (let i = 0; i < 4; i++) modal(mx, { freq: i % 2 ? 1250 : 1650, gain: 0.14, partials: WOODBLOCK, click: 0.5, at: i * 0.09 });
  },
  menuMove: (mx) => modal(mx, { freq: vary(1400, 0.02), gain: 0.1, partials: WOODBLOCK, click: 0.3 }),
  menuSelect: (mx) => {
    modal(mx, { freq: hz('G5'), gain: 0.16, partials: MARIMBA, click: 0.2, reverb: ROOM });
    modal(mx, { freq: 1000, gain: 0.08, partials: WOODBLOCK, click: 0.3 });
  },
  menuBack: (mx) => {
    modal(mx, { freq: hz('D5'), gain: 0.14, partials: MARIMBA, click: 0.15, reverb: ROOM });
    modal(mx, { freq: hz('G4'), gain: 0.14, partials: MARIMBA, click: 0.15, at: 0.07, reverb: ROOM });
  },
  toggle: (mx) => modal(mx, { freq: vary(1050, 0.02), gain: 0.12, partials: WOODBLOCK, click: 0.4 }),
};
