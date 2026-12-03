import type { SoundProfile } from './index';

/**
 * Loudness trims per look, set by measuring rendered output so both looks
 * play at the same level (pulse waves read quieter than struck wood).
 */
export const PROFILE_TRIM: Record<SoundProfile, { sfx: number; music: number }> = {
  chip: { sfx: 2.4, music: 1.7 },
  wood: { sfx: 1, music: 1.8 },
};
