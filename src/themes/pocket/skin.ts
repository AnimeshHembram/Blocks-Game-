import { BOARD_WIDTH, VISIBLE_HEIGHT } from '../../game/constants';
import { getCells } from '../../game/pieces';
import type { PieceType } from '../../game/types';
import { rgba } from '../canvas';
import type { BoardSkin, SkinMetrics, SpriteKind } from '../types';

/** The Pocket's reflective LCD: one ink on a grey-green glass. */
export const LCD = {
  glass: '#a3ad94',
  unlit: '#99a389', // segments that are off but still faintly visible
  ink: '#27301f',
  inkSoft: '#4c5741',
};

/**
 * Each cell is an 8×8 grid of LCD dots (7×7 lit area + 1 dot gap).
 * Shapes are told apart by pattern — the way monochrome handhelds did it.
 */
type Pattern = (x: number, y: number) => boolean;
const border = (x: number, y: number) => x === 0 || y === 0 || x === 6 || y === 6;

const PATTERNS: Record<SpriteKind, Pattern> = {
  I: (x, y) => border(x, y) || (y >= 2 && y <= 4), // frame + band
  O: () => true, // solid
  T: (x, y) => border(x, y) || (x + y) % 2 === 0, // checker
  S: (x, y) => border(x, y) || x % 2 === 0, // vertical stripes
  Z: (x, y) => border(x, y), // hollow
  J: (x, y) => border(x, y) || (x >= 2 && x <= 4 && y >= 2 && y <= 4), // bullseye
  L: (x, y) => border(x, y) || y % 2 === 0, // horizontal stripes
  dead: (x, y) => (x + y) % 2 === 0, // stack fades to a half-tone at game over
};

function dotCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return [c, g];
}

/**
 * Paints a pattern into a `size`×`size` device-pixel square. Dot edges land on
 * whole pixels (some dots are a pixel wider than others), so the result stays
 * perfectly crisp at any cell size — no blurry scaling.
 */
function paintPattern(g: CanvasRenderingContext2D, size: number, pattern: Pattern, color: string, ox = 0, oy = 0): void {
  const edge = (i: number) => Math.round((i * size) / 8);
  g.fillStyle = color;
  for (let y = 0; y < 7; y++) {
    for (let x = 0; x < 7; x++) {
      if (!pattern(x, y)) continue;
      g.fillRect(ox + edge(x), oy + edge(y), edge(x + 1) - edge(x), edge(y + 1) - edge(y));
    }
  }
}

export function createPocketSkin(): BoardSkin {
  const sprites = new Map<SpriteKind, HTMLCanvasElement>();
  const ghosts = new Map<PieceType, HTMLCanvasElement>();
  let bg: HTMLCanvasElement | null = null;

  return {
    cellQuantum: 1,
    padRatio: 0,
    build(m: SkinMetrics) {
      const size = Math.round(m.cell * m.dpr);
      sprites.clear();
      ghosts.clear();
      for (const kind of Object.keys(PATTERNS) as SpriteKind[]) {
        const [c, g] = dotCanvas(size);
        paintPattern(g, size, PATTERNS[kind], kind === 'dead' ? LCD.inkSoft : LCD.ink);
        sprites.set(kind, c);
      }
      for (const type of ['I', 'O', 'T', 'S', 'Z', 'J', 'L'] as PieceType[]) {
        const [c, g] = dotCanvas(size);
        // Ghost: just the dotted outline of the cell
        paintPattern(g, size, (x, y) => border(x, y) && (x + y) % 2 === 0, rgba(LCD.ink, 0.55));
        ghosts.set(type, c);
      }

      const w = Math.round(m.cell * BOARD_WIDTH * m.dpr);
      const h = Math.round(m.cell * VISIBLE_HEIGHT * m.dpr);
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d')!;
      g.fillStyle = LCD.glass;
      g.fillRect(0, 0, w, h);
      if (m.grid) {
        // Unlit segments, like a real LCD where every dot is faintly visible.
        const cellPx = m.cell * m.dpr;
        const lit = Math.round((7 * size) / 8);
        g.fillStyle = LCD.unlit;
        for (let y = 0; y < VISIBLE_HEIGHT; y++) {
          for (let x = 0; x < BOARD_WIDTH; x++) {
            g.fillRect(Math.round(x * cellPx), Math.round(y * cellPx), lit, lit);
          }
        }
      }
      bg = c;
    },
    background: () => bg!,
    sprite: (kind) => sprites.get(kind)!,
    ghost: (type) => ghosts.get(type) ?? null,
    flash: () => null,
    drawPreview(canvas, type, cssSize) {
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = Math.round(cssSize * dpr);
      canvas.height = Math.round(cssSize * dpr);
      canvas.style.width = `${cssSize}px`;
      canvas.style.height = `${cssSize}px`;
      const g = canvas.getContext('2d');
      if (!g) return;
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, canvas.width, canvas.height);
      if (!type) return;
      const cellPx = Math.floor((cssSize * dpr) / 4.4);
      const cells = getCells(type, 0);
      const xs = cells.map(([x]) => x);
      const ys = cells.map(([, y]) => y);
      const minX = Math.min(...xs);
      const minY = Math.min(...ys);
      const wCells = Math.max(...xs) - minX + 1;
      const hCells = Math.max(...ys) - minY + 1;
      const gap = Math.round(cellPx / 8);
      const ox = Math.round((canvas.width - wCells * cellPx + gap) / 2);
      const oy = Math.round((canvas.height - hCells * cellPx + gap) / 2);
      for (const [cx, cy] of cells) {
        paintPattern(g, cellPx, PATTERNS[type], LCD.ink, ox + (cx - minX) * cellPx, oy + (cy - minY) * cellPx);
      }
    },
    style: {
      clear: 'blink',
      persistence: true,
      smoothMotion: false,
      cameraBump: false,
      dropAnimation: false,
      lockPulse: false,
      pop: { font: (cell) => `700 ${Math.round(cell * 1.1)}px "Pixelify Sans", monospace`, fill: LCD.ink, stroke: null },
    },
  };
}
