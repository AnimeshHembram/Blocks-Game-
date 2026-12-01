import type { PieceType } from '../game/types';

export type ThemeId = 'pocket' | 'toy';

/** What a skin needs to know to pre-render its sprites. */
export interface SkinMetrics {
  /** Size of one board cell in CSS pixels. */
  cell: number;
  /** Device pixel ratio (backing-store scale). */
  dpr: number;
  /** Whether the player wants grid lines on the board. */
  grid: boolean;
}

export type SpriteKind = PieceType | 'dead';

/**
 * How a theme draws the board. The renderer owns timing and game state;
 * a skin only decides what things look like and which effects apply.
 */
export interface BoardSkin {
  /** Cell sizes snap to a multiple of this (pixel art stays crisp). */
  cellQuantum: number;
  /** Extra room drawn around each sprite for bevels/shadows, as a fraction of a cell. */
  padRatio: number;
  /** Pre-render sprites and background for the given size. */
  build(metrics: SkinMetrics): void;
  background(): HTMLCanvasElement;
  sprite(kind: SpriteKind): HTMLCanvasElement;
  ghost(type: PieceType): HTMLCanvasElement | null;
  /** Small overlay drawn on freshly locked cells, or null for none. */
  flash(): HTMLCanvasElement | null;
  /** Draws one piece centred in a small canvas (the "next" preview). */
  drawPreview(canvas: HTMLCanvasElement, type: PieceType | null, cssSize: number): void;
  style: SkinStyle;
}

export interface SkinStyle {
  /** 'blink' flashes cleared rows on and off; 'tumble' knocks the blocks out of the tray. */
  clear: 'blink' | 'tumble';
  /** LCD-style: moving pixels leave a short fading afterimage. */
  persistence: boolean;
  /** Tween position and rotation between cells, or snap like real hardware. */
  smoothMotion: boolean;
  /** Board nudges when pieces land / rows clear. */
  cameraBump: boolean;
  /** Rows above a clear fall into place instead of jumping. */
  dropAnimation: boolean;
  /** Pulse a resting piece while its lock delay runs out. */
  lockPulse: boolean;
  /** "Double", "Level 3"… text drawn over the board. */
  pop: { font: (cell: number) => string; fill: string; stroke: string | null };
}

export interface Theme {
  id: ThemeId;
  name: string;
  description: string;
  /** Page background before/around the frame (also used for the browser/OS chrome). */
  backdrop: string;
  createSkin(): BoardSkin;
}
