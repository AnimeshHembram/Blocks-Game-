import type { PieceType } from './types';

export const BOARD_WIDTH = 10;
export const VISIBLE_HEIGHT = 20;
/** Rows above the visible area where pieces spawn. */
export const HIDDEN_ROWS = 2;
export const BOARD_HEIGHT = VISIBLE_HEIGHT + HIDDEN_ROWS;

export const PIECE_TYPES: readonly PieceType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

export const NEXT_QUEUE_SIZE = 3;

/** Prismfall's own palette — one distinct colour per shape. */
export const PIECE_COLORS: Record<PieceType, string> = {
  I: '#ff4fd8', // magenta
  O: '#ffd23f', // amber
  T: '#9d6bff', // violet
  S: '#3ef0a0', // mint
  Z: '#ff5a6e', // coral
  J: '#4f8bff', // azure
  L: '#ff9f43', // tangerine
};

// ── Timing (milliseconds) ──────────────────────────────────────────────
export const LOCK_DELAY = 500;
export const MAX_LOCK_RESETS = 15;
export const LINE_CLEAR_DELAY = 380;
export const SOFT_DROP_FACTOR = 20;
export const MIN_SOFT_DROP_INTERVAL = 25;

// Keyboard auto-repeat (delayed auto shift / auto repeat rate)
export const DAS = 150;
export const ARR = 45;

// ── Scoring ─────────────────────────────────────────────────────────────
export const LINE_SCORES = [0, 100, 300, 500, 800] as const;
export const SOFT_DROP_POINTS = 1;
export const HARD_DROP_POINTS = 2;
export const LINES_PER_LEVEL = 10;
export const MAX_LEVEL = 20;

/** Milliseconds per row of gravity at a given level (guideline-style curve). */
export function gravityInterval(level: number): number {
  const l = Math.min(Math.max(level, 1), MAX_LEVEL);
  return Math.pow(0.8 - (l - 1) * 0.007, l - 1) * 1000;
}
