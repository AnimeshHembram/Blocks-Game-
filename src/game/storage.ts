import { MAX_LEVEL } from './constants';
import type { GameStats } from './types';

export interface Settings {
  sound: boolean;
  volume: number; // 0–1
  ghost: boolean;
  particles: boolean;
  grid: boolean;
  startLevel: number;
}

export interface Records {
  bestScore: number;
  bestLines: number;
  bestLevel: number;
  gamesPlayed: number;
}

export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  volume: 0.6,
  ghost: true,
  particles: true,
  grid: true,
  startLevel: 1,
};

const DEFAULT_RECORDS: Records = { bestScore: 0, bestLines: 0, bestLevel: 1, gamesPlayed: 0 };

const SETTINGS_KEY = 'prismfall:settings:v1';
const RECORDS_KEY = 'prismfall:records:v1';

function read<T extends object>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { ...fallback };
    const parsed = JSON.parse(raw) as Partial<T>;
    return { ...fallback, ...parsed };
  } catch {
    return { ...fallback };
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable (private mode) — the game still works */
  }
}

export function loadSettings(): Settings {
  const s = read(SETTINGS_KEY, DEFAULT_SETTINGS);
  return {
    sound: Boolean(s.sound),
    volume: clamp(Number(s.volume) || 0, 0, 1),
    ghost: Boolean(s.ghost),
    particles: Boolean(s.particles),
    grid: Boolean(s.grid),
    startLevel: clamp(Math.round(Number(s.startLevel) || 1), 1, Math.min(MAX_LEVEL, 15)),
  };
}

export function saveSettings(settings: Settings): void {
  write(SETTINGS_KEY, settings);
}

export function loadRecords(): Records {
  const r = read(RECORDS_KEY, DEFAULT_RECORDS);
  return {
    bestScore: Math.max(0, Number(r.bestScore) || 0),
    bestLines: Math.max(0, Number(r.bestLines) || 0),
    bestLevel: Math.max(1, Number(r.bestLevel) || 1),
    gamesPlayed: Math.max(0, Number(r.gamesPlayed) || 0),
  };
}

/** Records a finished game. Returns updated records and whether it set a new best score. */
export function recordGame(stats: GameStats): { records: Records; newBest: boolean } {
  const prev = loadRecords();
  const newBest = stats.score > prev.bestScore;
  const records: Records = {
    bestScore: Math.max(prev.bestScore, stats.score),
    bestLines: Math.max(prev.bestLines, stats.lines),
    bestLevel: Math.max(prev.bestLevel, stats.level),
    gamesPlayed: prev.gamesPlayed + 1,
  };
  write(RECORDS_KEY, records);
  return { records, newBest };
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(Math.max(v, min), max);
}
