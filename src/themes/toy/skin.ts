import { BOARD_WIDTH, VISIBLE_HEIGHT } from '../../game/constants';
import { getCells } from '../../game/pieces';
import type { PieceType } from '../../game/types';
import { makeCanvas, rgba, roundRect, seeded, shade } from '../canvas';
import type { BoardSkin, SkinMetrics, SpriteKind } from '../types';

/** Matte toy paints — one per shape — plus the bare wood underneath. */
export const PAINT: Record<SpriteKind, string> = {
  I: '#2f7fc1', // cobalt
  O: '#f2c14e', // mustard
  T: '#8e5ea2', // plum
  S: '#4c9f70', // leaf
  Z: '#e4572e', // tomato
  J: '#3fb0c6', // sky
  L: '#f08a24', // tangerine
  dead: '#d6b585', // paint worn off at game over
};

export const WOOD = {
  birch: '#ead5b0',
  grain: '#c9a676',
  frame: '#a8713f',
  frameDark: '#7a4a22',
  ink: '#4a2c14',
};

const PAD_RATIO = 0.3;

/** One painted wooden cube, with its contact shadow. */
function paintBlock(color: string, cell: number, dpr: number, seed: number): HTMLCanvasElement {
  const pad = Math.ceil(cell * PAD_RATIO);
  const size = cell + pad * 2;
  const [c, g] = makeCanvas(size, size, dpr);
  const inset = Math.max(1, cell * 0.035);
  const x = pad + inset;
  const y = pad + inset;
  const s = cell - inset * 2;
  const r = Math.max(2, cell * 0.16);

  // Soft contact shadow on the tray, cast down-right by the "window" light.
  g.save();
  g.shadowColor = 'rgba(70, 40, 15, 0.38)';
  g.shadowBlur = cell * 0.22;
  g.shadowOffsetX = cell * 0.07;
  g.shadowOffsetY = cell * 0.11;
  g.fillStyle = shade(color, -0.25);
  roundRect(g, x, y, s, s, r);
  g.fill();
  g.restore();

  // Body (the chamfered edges) — a little darker than the face.
  g.fillStyle = shade(color, -0.14);
  roundRect(g, x, y, s, s, r);
  g.fill();

  // Edge lighting: light from the top-left.
  g.save();
  roundRect(g, x, y, s, s, r);
  g.clip();
  const lightV = g.createLinearGradient(0, y, 0, y + s);
  lightV.addColorStop(0, 'rgba(255,255,255,0.35)');
  lightV.addColorStop(0.3, 'rgba(255,255,255,0)');
  lightV.addColorStop(0.75, 'rgba(0,0,0,0)');
  lightV.addColorStop(1, 'rgba(40,20,5,0.22)');
  g.fillStyle = lightV;
  g.fillRect(x, y, s, s);
  g.restore();

  // Flat painted face.
  const face = s * 0.14;
  const fx = x + face * 0.85;
  const fy = y + face * 0.75;
  const fs = s - face * 1.7;
  g.save();
  roundRect(g, fx, fy, fs, fs, r * 0.6);
  g.fillStyle = color;
  g.fill();
  g.clip();
  // Wood grain showing through the paint.
  const rand = seeded(seed);
  g.strokeStyle = 'rgba(60, 30, 5, 0.09)';
  g.lineWidth = Math.max(0.6, cell * 0.025);
  for (let i = 0; i < 5; i++) {
    const gy = fy + (fs * (i + 0.5 + (rand() - 0.5) * 0.6)) / 5;
    g.beginPath();
    g.moveTo(fx, gy);
    g.bezierCurveTo(fx + fs * 0.33, gy + (rand() - 0.5) * cell * 0.12, fx + fs * 0.66, gy + (rand() - 0.5) * cell * 0.12, fx + fs, gy);
    g.stroke();
  }
  // Slight sheen across the top of the face.
  const sheen = g.createLinearGradient(0, fy, 0, fy + fs);
  sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  g.fillStyle = sheen;
  g.fillRect(fx, fy, fs, fs);
  g.restore();
  return c;
}

function trayFloor(m: SkinMetrics): HTMLCanvasElement {
  const w = m.cell * BOARD_WIDTH;
  const h = m.cell * VISIBLE_HEIGHT;
  const [c, g] = makeCanvas(w, h, m.dpr);
  g.fillStyle = WOOD.birch;
  g.fillRect(0, 0, w, h);

  // Long vertical birch grain (the tray floor is one board, grain running top to bottom).
  const rand = seeded(1234);
  for (let i = 0; i < 70; i++) {
    const x0 = rand() * w;
    const wobble = m.cell * (0.2 + rand() * 0.6);
    g.strokeStyle = rgba(WOOD.grain, 0.12 + rand() * 0.22);
    g.lineWidth = 0.5 + rand() * 1.4;
    g.beginPath();
    g.moveTo(x0, 0);
    g.bezierCurveTo(x0 + wobble, h * 0.33, x0 - wobble, h * 0.66, x0 + wobble * 0.3, h);
    g.stroke();
  }
  // A couple of knots.
  for (let i = 0; i < 2; i++) {
    const kx = w * (0.25 + rand() * 0.5);
    const ky = h * (0.2 + rand() * 0.6);
    for (let r = 1; r <= 4; r++) {
      g.strokeStyle = rgba(WOOD.grain, 0.3 - r * 0.05);
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(kx, ky, m.cell * 0.12 * r, m.cell * 0.32 * r, 0, 0, Math.PI * 2);
      g.stroke();
    }
  }

  if (m.grid) {
    // Shallow routed grooves: a dark line with a light lip below it.
    for (let x = 1; x < BOARD_WIDTH; x++) {
      const px = Math.round(x * m.cell);
      g.fillStyle = 'rgba(110, 70, 30, 0.13)';
      g.fillRect(px - 0.5, 0, 1, h);
      g.fillStyle = 'rgba(255, 255, 255, 0.3)';
      g.fillRect(px + 0.5, 0, 1, h);
    }
    for (let y = 1; y < VISIBLE_HEIGHT; y++) {
      const py = Math.round(y * m.cell);
      g.fillStyle = 'rgba(110, 70, 30, 0.13)';
      g.fillRect(0, py - 0.5, w, 1);
      g.fillStyle = 'rgba(255, 255, 255, 0.3)';
      g.fillRect(0, py + 0.5, w, 1);
    }
  }

  // The tray walls throw a soft shadow onto the floor along the top and left.
  const edge = m.cell * 0.7;
  const top = g.createLinearGradient(0, 0, 0, edge);
  top.addColorStop(0, 'rgba(80, 45, 15, 0.28)');
  top.addColorStop(1, 'rgba(80, 45, 15, 0)');
  g.fillStyle = top;
  g.fillRect(0, 0, w, edge);
  const left = g.createLinearGradient(0, 0, edge, 0);
  left.addColorStop(0, 'rgba(80, 45, 15, 0.2)');
  left.addColorStop(1, 'rgba(80, 45, 15, 0)');
  g.fillStyle = left;
  g.fillRect(0, 0, edge, h);
  return c;
}

function ghostSprite(cell: number, dpr: number): HTMLCanvasElement {
  const pad = Math.ceil(cell * PAD_RATIO);
  const [c, g] = makeCanvas(cell + pad * 2, cell + pad * 2, dpr);
  const inset = cell * 0.12;
  g.setLineDash([cell * 0.14, cell * 0.1]);
  g.lineWidth = Math.max(1, cell * 0.06);
  g.strokeStyle = 'rgba(122, 74, 34, 0.55)';
  g.fillStyle = 'rgba(110, 70, 30, 0.07)';
  roundRect(g, pad + inset, pad + inset, cell - inset * 2, cell - inset * 2, cell * 0.14);
  g.fill();
  g.stroke();
  return c;
}

export function createToySkin(): BoardSkin {
  const sprites = new Map<SpriteKind, HTMLCanvasElement>();
  const ghosts = new Map<PieceType, HTMLCanvasElement>();
  let bg: HTMLCanvasElement | null = null;
  let flash: HTMLCanvasElement | null = null;

  return {
    cellQuantum: 1,
    padRatio: PAD_RATIO,
    build(m) {
      sprites.clear();
      ghosts.clear();
      (Object.keys(PAINT) as SpriteKind[]).forEach((kind, i) => {
        sprites.set(kind, paintBlock(PAINT[kind], m.cell, m.dpr, 97 + i * 31));
        if (kind !== 'dead') ghosts.set(kind, ghostSprite(m.cell, m.dpr));
      });
      // Flash: a pale face over a freshly placed block.
      const pad = Math.ceil(m.cell * PAD_RATIO);
      const [fc, fg] = makeCanvas(m.cell + pad * 2, m.cell + pad * 2, m.dpr);
      fg.fillStyle = 'rgba(255, 250, 235, 1)';
      roundRect(fg, pad + m.cell * 0.08, pad + m.cell * 0.08, m.cell * 0.84, m.cell * 0.84, m.cell * 0.14);
      fg.fill();
      flash = fc;
      bg = trayFloor(m);
    },
    background: () => bg!,
    sprite: (kind) => sprites.get(kind)!,
    ghost: (type) => ghosts.get(type) ?? null,
    flash: () => flash,
    drawPreview(canvas, type, cssSize) {
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = Math.round(cssSize * dpr);
      canvas.height = Math.round(cssSize * dpr);
      canvas.style.width = `${cssSize}px`;
      canvas.style.height = `${cssSize}px`;
      const g = canvas.getContext('2d');
      if (!g) return;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, cssSize, cssSize);
      if (!type) return;
      const cells = getCells(type, 0);
      const xs = cells.map(([x]) => x);
      const ys = cells.map(([, y]) => y);
      const minX = Math.min(...xs);
      const minY = Math.min(...ys);
      const wCells = Math.max(...xs) - minX + 1;
      const hCells = Math.max(...ys) - minY + 1;
      const cell = Math.floor(cssSize / 4.6);
      const sprite = paintBlock(PAINT[type], cell, dpr, 7);
      const pad = Math.ceil(cell * PAD_RATIO);
      const ox = (cssSize - wCells * cell) / 2;
      const oy = (cssSize - hCells * cell) / 2;
      for (const [cx, cy] of cells) {
        g.drawImage(sprite, ox + (cx - minX) * cell - pad, oy + (cy - minY) * cell - pad, cell + pad * 2, cell + pad * 2);
      }
    },
    style: {
      clear: 'tumble',
      persistence: false,
      smoothMotion: true,
      cameraBump: true,
      dropAnimation: true,
      lockPulse: true,
      pop: { font: (cell) => `${Math.round(cell * 1.15)}px "Alfa Slab One", Georgia, serif`, fill: '#fff8ea', stroke: WOOD.frameDark },
    },
  };
}
