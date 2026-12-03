import type { KeyValueStore } from '../platform/types';
import { DEFAULT_THEME, isThemeId, type ThemeId } from '../themes';
import { MAX_LEVEL } from './constants';
import type { GameStats } from './types';

/**
 * Where settings and records are kept. Each platform supplies its own store
 * (localStorage on the web) via `configureStorage` at startup; until then an
 * in-memory store is used, which also keeps unit tests independent of a browser.
 */
let backend: KeyValueStore = createMemoryStore();

export function configureStorage(store: KeyValueStore): void {
  backend = store;
}

function createMemoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return {
    get: (key) => data.get(key) ?? null,
    set: (key, value) => void data.set(key, value),
    remove: (key) => void data.delete(key),
  };
}

export interface Settings {
  theme: ThemeId;
  /** Sound effects on/off and level (0–1). */
  sound: boolean;
  volume: number;
  /** Background music on/off and level (0–1). */
  music: boolean;
  musicVolume: number;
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
  theme: DEFAULT_THEME,
  sound: true,
  volume: 0.7,
  music: true,
  musicVolume: 0.5,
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
    const raw = backend.get(key);
    if (!raw) return { ...fallback };
    const parsed = JSON.parse(raw) as Partial<T>;
    return { ...fallback, ...parsed };
  } catch {
    return { ...fallback };
  }
}

function write(key: string, value: unknown): void {
  try {
    backend.set(key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable — the game still works */
  }
}

export function loadSettings(): Settings {
  const s = read(SETTINGS_KEY, DEFAULT_SETTINGS);
  return {
    theme: isThemeId(s.theme) ? s.theme : DEFAULT_THEME,
    sound: Boolean(s.sound),
    volume: clamp(Number(s.volume) || 0, 0, 1),
    music: s.music === undefined ? true : Boolean(s.music),
    musicVolume: clamp(s.musicVolume === undefined ? 0.5 : Number(s.musicVolume) || 0, 0, 1),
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
