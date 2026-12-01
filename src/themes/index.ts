import { createPocketSkin } from './pocket/skin';
import { createToySkin } from './toy/skin';
import type { Theme, ThemeId } from './types';

export const THEMES: Record<ThemeId, Theme> = {
  pocket: {
    id: 'pocket',
    name: 'Pocket',
    description: 'A handheld with an LCD screen and real buttons.',
    backdrop: '#c9ccc4',
    createSkin: createPocketSkin,
  },
  toy: {
    id: 'toy',
    name: 'Toy box',
    description: 'Painted wooden blocks in a birch tray.',
    backdrop: '#a9c9dc',
    createSkin: createToySkin,
  },
};

export const THEME_IDS = Object.keys(THEMES) as ThemeId[];
export const DEFAULT_THEME: ThemeId = 'pocket';

/** LCD digits have no comma glyph, so the Pocket shows plain numbers. */
export function formatNumber(theme: ThemeId, n: number): string {
  return theme === 'pocket' ? String(n) : n.toLocaleString();
}

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && value in THEMES;
}

export type { Theme, ThemeId } from './types';
