import { BOARD_HEIGHT, BOARD_WIDTH, HIDDEN_ROWS, LINE_CLEAR_DELAY, PIECE_COLORS, VISIBLE_HEIGHT } from './constants';
import type { GameEngine } from './engine';
import { getCells, pieceSize } from './pieces';
import type { GameEvent, PieceType, Point } from './types';

export interface RenderOptions {
  ghost: boolean;
  particles: boolean;
  grid: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface Trail {
  cells: Point[];
  distance: number;
  color: string;
  life: number;
}

interface TextPop {
  text: string;
  y: number; // in cells (visible coordinates)
  life: number;
  color: string;
}

const MAX_PARTICLES = 450;
const LAND_FLASH_MS = 170;
const TRAIL_MS = 220;
const TEXT_MS = 1000;
const GAME_OVER_SWEEP_MS = 900;
const DEAD_COLOR = '#2c3150';
export const FONT_STACK = '"Segoe UI Variable Display", "Segoe UI", system-ui, -apple-system, Roboto, sans-serif';
const CLEAR_NAMES = ['', '', 'DOUBLE', 'TRIPLE', 'PRISM!'];

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInQuad = (t: number) => t * t;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
/** Frame-rate independent exponential approach. */
const approach = (current: number, target: number, rate: number, dt: number) =>
  target + (current - target) * Math.exp(-rate * (dt / 1000));

/**
 * Canvas renderer. Reads engine state every frame and layers purely visual
 * effects (tweens, flashes, particles) on top. Never mutates the engine.
 */
export class Renderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly engine: GameEngine;
  options: RenderOptions;

  private cell = 24;
  private dpr = 1;
  private pad = 0;
  private sprites = new Map<string, HTMLCanvasElement>();
  private ghostSprites = new Map<PieceType, HTMLCanvasElement>();
  private background: HTMLCanvasElement | null = null;

  // Tween state for the active piece
  private pieceId = -1;
  private visX = 0;
  private visY = 0;
  private rotAngle = 0;
  private spawnAlpha = 1;

  // Effects
  private landFlash = new Map<string, number>();
  private particles: Particle[] = [];
  private trails: Trail[] = [];
  private pops: TextPop[] = [];
  private bump = 0;
  private shake = 0;
  private levelFlash = 0;
  private gameOverTime = 0;
  private time = 0;
  private readonly reducedMotion: boolean;

  constructor(canvas: HTMLCanvasElement, engine: GameEngine, options: RenderOptions) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.engine = engine;
    this.options = options;
    this.reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /** Fit the board into the available CSS box. */
  resize(maxWidth: number, maxHeight: number): void {
    const cell = Math.max(8, Math.floor(Math.min(maxWidth / BOARD_WIDTH, maxHeight / VISIBLE_HEIGHT)));
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (cell === this.cell && dpr === this.dpr && this.background) return;
    this.cell = cell;
    this.dpr = dpr;
    this.pad = Math.ceil(cell * 0.45);
    const w = cell * BOARD_WIDTH;
    const h = cell * VISIBLE_HEIGHT;
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.buildSprites();
    this.buildBackground();
  }

  get cellSize(): number {
    return this.cell;
  }

  reset(): void {
    this.pieceId = -1;
    this.landFlash.clear();
    this.particles = [];
    this.trails = [];
    this.pops = [];
    this.bump = this.shake = this.levelFlash = 0;
    this.gameOverTime = 0;
  }

  // ── Pre-rendered sprites (one per colour) keep per-frame cost low ─────────
  private buildSprites(): void {
    this.sprites.clear();
    this.ghostSprites.clear();
    const types = Object.keys(PIECE_COLORS) as PieceType[];
    for (const t of types) {
      this.sprites.set(t, this.makeCellSprite(PIECE_COLORS[t], true));
      this.ghostSprites.set(t, this.makeGhostSprite(PIECE_COLORS[t]));
    }
    this.sprites.set('dead', this.makeCellSprite(DEAD_COLOR, false));
    this.sprites.set('white', this.makeCellSprite('#ffffff', true));
  }

  private makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(size * this.dpr);
    const g = c.getContext('2d')!;
    g.scale(this.dpr, this.dpr);
    return [c, g];
  }

  private makeCellSprite(color: string, glow: boolean): HTMLCanvasElement {
    const { cell, pad } = this;
    const [c, g] = this.makeCanvas(cell + pad * 2);
    const inset = Math.max(1, cell * 0.06);
    const x = pad + inset;
    const y = pad + inset;
    const s = cell - inset * 2;
    const r = Math.max(2, cell * 0.18);

    if (glow) {
      g.save();
      g.shadowColor = hexToRgba(color, 0.55);
      g.shadowBlur = cell * 0.55;
      g.fillStyle = color;
      roundRect(g, x, y, s, s, r);
      g.fill();
      g.restore();
    }

    const grad = g.createLinearGradient(x, y, x + s, y + s);
    grad.addColorStop(0, shade(color, 0.35));
    grad.addColorStop(0.55, color);
    grad.addColorStop(1, shade(color, -0.35));
    g.fillStyle = grad;
    roundRect(g, x, y, s, s, r);
    g.fill();

    // Glassy top highlight
    g.save();
    roundRect(g, x, y, s, s, r);
    g.clip();
    const hi = g.createLinearGradient(0, y, 0, y + s * 0.5);
    hi.addColorStop(0, 'rgba(255,255,255,0.45)');
    hi.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = hi;
    g.fillRect(x, y, s, s * 0.5);
    g.restore();

    // Inner rim
    g.strokeStyle = 'rgba(255,255,255,0.28)';
    g.lineWidth = Math.max(1, cell * 0.05);
    roundRect(g, x + g.lineWidth / 2, y + g.lineWidth / 2, s - g.lineWidth, s - g.lineWidth, r * 0.8);
    g.stroke();
    return c;
  }

  private makeGhostSprite(color: string): HTMLCanvasElement {
    const { cell, pad } = this;
    const [c, g] = this.makeCanvas(cell + pad * 2);
    const inset = Math.max(2, cell * 0.12);
    const r = Math.max(2, cell * 0.16);
    g.fillStyle = hexToRgba(color, 0.1);
    g.strokeStyle = hexToRgba(color, 0.55);
    g.lineWidth = Math.max(1, cell * 0.06);
    roundRect(g, pad + inset, pad + inset, cell - inset * 2, cell - inset * 2, r);
    g.fill();
    g.stroke();
    return c;
  }

  private buildBackground(): void {
    const w = this.cell * BOARD_WIDTH;
    const h = this.cell * VISIBLE_HEIGHT;
    const c = document.createElement('canvas');
    c.width = Math.round(w * this.dpr);
    c.height = Math.round(h * this.dpr);
    const g = c.getContext('2d')!;
    g.scale(this.dpr, this.dpr);
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0d0f22');
    bg.addColorStop(1, '#090a18');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    // Soft vignette glow from the bottom
    const glow = g.createRadialGradient(w / 2, h * 1.05, 0, w / 2, h * 1.05, h * 0.75);
    glow.addColorStop(0, 'rgba(120, 90, 255, 0.10)');
    glow.addColorStop(1, 'rgba(120, 90, 255, 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);

    if (this.options.grid) {
      g.strokeStyle = 'rgba(255,255,255,0.045)';
      g.lineWidth = 1;
      g.beginPath();
      for (let x = 1; x < BOARD_WIDTH; x++) {
        const px = Math.round(x * this.cell) + 0.5;
        g.moveTo(px, 0);
        g.lineTo(px, h);
      }
      for (let y = 1; y < VISIBLE_HEIGHT; y++) {
        const py = Math.round(y * this.cell) + 0.5;
        g.moveTo(0, py);
        g.lineTo(w, py);
      }
      g.stroke();
    }
    this.background = c;
  }

  setOptions(options: RenderOptions): void {
    const gridChanged = options.grid !== this.options.grid;
    this.options = options;
    if (gridChanged) this.buildBackground();
  }

  // ── Event-driven effects ─────────────────────────────────────────────────
  handleEvent(e: GameEvent): void {
    switch (e.type) {
      case 'rotate':
        if (!this.reducedMotion) this.rotAngle = -e.direction * (Math.PI / 2);
        break;
      case 'lock':
        for (const [x, y] of e.cells) this.landFlash.set(`${x},${y}`, LAND_FLASH_MS);
        // Hard drops get a bigger bump from their own 'harddrop' event.
        if (!e.hard && !this.reducedMotion) this.bump = Math.max(this.bump, this.cell * 0.06);
        break;
      case 'harddrop': {
        const color = PIECE_COLORS[e.piece];
        if (e.distance > 0) this.trails.push({ cells: e.cells, distance: e.distance, color, life: TRAIL_MS });
        if (!this.reducedMotion) this.bump = Math.max(this.bump, this.cell * Math.min(0.32, 0.08 + e.distance * 0.015));
        if (this.options.particles) this.spawnDust(e.cells, color);
        break;
      }
      case 'clear': {
        const rows = e.rows.length;
        if (this.options.particles) this.spawnClearParticles(e.cells);
        if (!this.reducedMotion) this.shake = Math.max(this.shake, this.cell * (0.06 + rows * 0.05));
        const name = CLEAR_NAMES[rows];
        if (name) {
          // Float the label just above the cleared rows so the white flash doesn't wash it out.
          const topRow = Math.min(...e.rows) - HIDDEN_ROWS;
          const y = Math.max(1.2, topRow - 1.1);
          this.pops.push({ text: name, y, life: TEXT_MS, color: rows >= 4 ? '#ffffff' : '#e6dcff' });
        }
        break;
      }
      case 'levelup':
        this.levelFlash = 1;
        this.pops.push({ text: `LEVEL ${e.level}`, y: VISIBLE_HEIGHT * 0.35, life: TEXT_MS * 1.2, color: '#ffd23f' });
        break;
      default:
        break;
    }
  }

  private spawnDust(cells: Point[], color: string): void {
    const bottom = new Map<number, number>();
    for (const [x, y] of cells) bottom.set(x, Math.max(bottom.get(x) ?? -1, y));
    for (const [x, y] of bottom) {
      for (let i = 0; i < 3; i++) {
        this.addParticle({
          x: (x + Math.random()) * this.cell,
          y: (y - HIDDEN_ROWS + 1) * this.cell,
          vx: (Math.random() - 0.5) * this.cell * 4,
          vy: -Math.random() * this.cell * 4,
          life: 0,
          maxLife: 260 + Math.random() * 200,
          size: this.cell * (0.06 + Math.random() * 0.08),
          color,
        });
      }
    }
  }

  private spawnClearParticles(cells: { x: number; y: number; type: PieceType }[]): void {
    const perCell = cells.length > 30 ? 3 : 4;
    for (const c of cells) {
      const color = PIECE_COLORS[c.type];
      const cx = (c.x + 0.5) * this.cell;
      const cy = (c.y - HIDDEN_ROWS + 0.5) * this.cell;
      const fromCenter = (c.x + 0.5 - BOARD_WIDTH / 2) / (BOARD_WIDTH / 2);
      for (let i = 0; i < perCell; i++) {
        this.addParticle({
          x: cx + (Math.random() - 0.5) * this.cell * 0.6,
          y: cy + (Math.random() - 0.5) * this.cell * 0.6,
          vx: (fromCenter * 6 + (Math.random() - 0.5) * 8) * this.cell,
          vy: (-Math.random() * 9 - 2) * this.cell,
          life: 0,
          maxLife: 550 + Math.random() * 450,
          size: this.cell * (0.08 + Math.random() * 0.14),
          color: Math.random() < 0.25 ? '#ffffff' : color,
        });
      }
    }
  }

  private addParticle(p: Particle): void {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    this.particles.push(p);
  }

  // ── Frame ────────────────────────────────────────────────────────────────
  render(dt: number): void {
    const { ctx, engine, cell } = this;
    this.time += dt;
    const w = cell * BOARD_WIDTH;
    const h = cell * VISIBLE_HEIGHT;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (this.background) ctx.drawImage(this.background, 0, 0, w, h);

    // Camera: landing bump + clear shake
    this.bump = approach(this.bump, 0, 16, dt);
    this.shake = approach(this.shake, 0, 10, dt);
    const shakeX = this.shake > 0.3 ? (Math.random() - 0.5) * this.shake : 0;
    const shakeY = this.shake > 0.3 ? (Math.random() - 0.5) * this.shake : 0;
    ctx.save();
    ctx.translate(shakeX, this.bump + shakeY);

    this.drawStack(dt);
    this.drawTrails(dt);
    if (engine.active && engine.status !== 'over') {
      if (this.options.ghost) this.drawGhost();
      this.drawActive(dt);
    } else {
      this.pieceId = -1;
    }
    if (engine.clearing) this.drawClearing();
    ctx.restore();

    this.drawParticles(dt);
    this.drawPops(dt);

    if (this.levelFlash > 0.01) {
      ctx.fillStyle = `rgba(255, 210, 63, ${this.levelFlash * 0.12})`;
      ctx.fillRect(0, 0, w, h);
      this.levelFlash = approach(this.levelFlash, 0, 5, dt);
    }
  }

  private drawSprite(key: string, x: number, y: number, alpha = 1): void {
    const sprite = this.sprites.get(key);
    if (!sprite) return;
    const size = this.cell + this.pad * 2;
    this.ctx.globalAlpha = alpha;
    this.ctx.drawImage(sprite, x - this.pad, y - this.pad, size, size);
    this.ctx.globalAlpha = 1;
  }

  private drawStack(dt: number): void {
    const { engine, cell, ctx } = this;
    const clearingRows = engine.clearing ? new Set(engine.clearing.rows) : null;
    const over = engine.status === 'over';
    if (over) this.gameOverTime += dt;
    const deadRows = over ? Math.floor(clamp01(this.gameOverTime / GAME_OVER_SWEEP_MS) * (VISIBLE_HEIGHT + 1)) : 0;

    for (let y = HIDDEN_ROWS; y < BOARD_HEIGHT; y++) {
      if (clearingRows?.has(y)) continue;
      const row = engine.board[y];
      const py = (y - HIDDEN_ROWS) * cell;
      const isDead = over && BOARD_HEIGHT - y <= deadRows;
      for (let x = 0; x < BOARD_WIDTH; x++) {
        const c = row[x];
        if (!c) continue;
        this.drawSprite(isDead ? 'dead' : c, x * cell, py);
      }
    }

    // Landing flash
    if (this.landFlash.size) {
      ctx.globalCompositeOperation = 'lighter';
      for (const [key, remaining] of this.landFlash) {
        const left = remaining - dt;
        if (left <= 0) {
          this.landFlash.delete(key);
          continue;
        }
        this.landFlash.set(key, left);
        const [x, y] = key.split(',').map(Number);
        if (y < HIDDEN_ROWS) continue;
        this.drawSprite('white', x * cell, (y - HIDDEN_ROWS) * cell, (left / LAND_FLASH_MS) * 0.55);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  private drawGhost(): void {
    const p = this.engine.active!;
    const gy = this.engine.ghostY();
    if (gy === p.y) return;
    const sprite = this.ghostSprites.get(p.type)!;
    const size = this.cell + this.pad * 2;
    for (const [cx, cy] of getCells(p.type, p.rotation)) {
      const y = gy + cy - HIDDEN_ROWS;
      if (y < 0) continue;
      this.ctx.drawImage(sprite, (this.visX + cx) * this.cell - this.pad, y * this.cell - this.pad, size, size);
    }
  }

  private drawActive(dt: number): void {
    const { ctx, cell, engine } = this;
    const p = engine.active!;

    if (p.id !== this.pieceId) {
      this.pieceId = p.id;
      this.visX = p.x;
      this.visY = p.y - 0.35; // tiny drop-in
      this.rotAngle = 0;
      this.spawnAlpha = 0;
    }
    this.visX = approach(this.visX, p.x, 38, dt);
    this.visY = approach(this.visY, p.y, 30, dt);
    this.rotAngle = approach(this.rotAngle, 0, 26, dt);
    this.spawnAlpha = approach(this.spawnAlpha, 1, 18, dt);
    if (Math.abs(this.visX - p.x) < 0.01) this.visX = p.x;
    if (Math.abs(this.visY - p.y) < 0.01) this.visY = p.y;

    const size = pieceSize(p.type);
    const pivotX = (this.visX + size / 2) * cell;
    const pivotY = (this.visY - HIDDEN_ROWS + size / 2) * cell;
    const lock = engine.isGrounded() ? engine.lockProgress() : 0;

    ctx.save();
    // Clip so cells above the visible field don't render outside the board.
    ctx.beginPath();
    ctx.rect(-cell, 0, cell * (BOARD_WIDTH + 2), cell * (VISIBLE_HEIGHT + 2));
    ctx.clip();
    ctx.translate(pivotX, pivotY);
    if (Math.abs(this.rotAngle) > 0.001) ctx.rotate(this.rotAngle);
    for (const [cx, cy] of getCells(p.type, p.rotation)) {
      const x = (cx - size / 2) * cell;
      const y = (cy - size / 2) * cell;
      this.drawSprite(p.type, x, y, this.spawnAlpha);
      if (lock > 0) {
        ctx.globalCompositeOperation = 'lighter';
        this.drawSprite('white', x, y, lock * 0.3 * (0.6 + 0.4 * Math.sin(this.time / 40)));
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.restore();
  }

  private drawTrails(dt: number): void {
    const { ctx, cell } = this;
    this.trails = this.trails.filter((t) => (t.life -= dt) > 0);
    for (const t of this.trails) {
      const a = t.life / TRAIL_MS;
      const cols = new Map<number, number>(); // column → top-most cell row
      for (const [x, y] of t.cells) cols.set(x, Math.min(cols.get(x) ?? Infinity, y));
      for (const [x, topY] of cols) {
        const y1 = (topY - HIDDEN_ROWS) * cell;
        const y0 = Math.max(0, y1 - t.distance * cell);
        if (y1 <= 0) continue;
        const grad = ctx.createLinearGradient(0, y0, 0, y1);
        grad.addColorStop(0, hexToRgba(t.color, 0));
        grad.addColorStop(1, hexToRgba(t.color, 0.35 * a));
        ctx.fillStyle = grad;
        const inset = cell * 0.18;
        ctx.fillRect(x * cell + inset, y0, cell - inset * 2, y1 - y0);
      }
    }
  }

  private drawClearing(): void {
    const { ctx, cell, engine } = this;
    const clearing = engine.clearing!;
    const p = clamp01(clearing.elapsed / LINE_CLEAR_DELAY);
    const flash = clamp01(p / 0.3);
    const collapse = easeInQuad(clamp01((p - 0.25) / 0.75));
    const w = cell * BOARD_WIDTH;

    for (const y of clearing.rows) {
      if (y < HIDDEN_ROWS) continue;
      const row = engine.board[y];
      const cy = (y - HIDDEN_ROWS + 0.5) * cell;
      ctx.save();
      ctx.translate(0, cy);
      ctx.scale(1, 1 - collapse * 0.9);
      ctx.translate(0, -cell / 2);
      for (let x = 0; x < BOARD_WIDTH; x++) {
        const c = row[x];
        if (!c) continue;
        // Cells dissolve from the centre outwards
        const dist = Math.abs(x + 0.5 - BOARD_WIDTH / 2) / (BOARD_WIDTH / 2);
        const local = clamp01((collapse - (1 - dist) * 0.25) / 0.75);
        const alpha = 1 - local;
        if (alpha <= 0) continue;
        this.drawSprite(c, x * cell, 0, alpha);
        ctx.globalCompositeOperation = 'lighter';
        this.drawSprite('white', x * cell, 0, flash * 0.75 * alpha);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();

      // Bright sweep line
      const sweep = easeOutCubic(clamp01(p / 0.6));
      const lineW = w * sweep;
      const alpha = 1 - clamp01((p - 0.4) / 0.6);
      const grad = ctx.createLinearGradient((w - lineW) / 2, 0, (w + lineW) / 2, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, `rgba(255,255,255,${0.9 * alpha})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      const lh = Math.max(2, cell * 0.12);
      ctx.fillRect((w - lineW) / 2, cy - lh / 2, lineW, lh);
    }
  }

  private drawParticles(dt: number): void {
    if (!this.particles.length) return;
    const { ctx, cell } = this;
    const s = dt / 1000;
    const gravity = cell * 22;
    ctx.globalCompositeOperation = 'lighter';
    let write = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) continue;
      p.vy += gravity * s;
      p.vx *= Math.exp(-2.2 * s);
      p.x += p.vx * s;
      p.y += p.vy * s;
      const a = 1 - p.life / p.maxLife;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      const size = p.size * (0.5 + a * 0.5);
      ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
      this.particles[write++] = p;
    }
    this.particles.length = write;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  private drawPops(dt: number): void {
    if (!this.pops.length) return;
    const { ctx, cell } = this;
    const w = cell * BOARD_WIDTH;
    this.pops = this.pops.filter((p) => (p.life -= dt) > 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const pop of this.pops) {
      const total = pop.text.startsWith('LEVEL') ? TEXT_MS * 1.2 : TEXT_MS;
      const t = 1 - pop.life / total;
      const scale = 0.8 + easeOutCubic(clamp01(t / 0.2)) * 0.25;
      const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      const y = (pop.y - t * 1.2) * cell;
      ctx.save();
      ctx.translate(w / 2, y);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${Math.round(cell * 1.05)}px ${FONT_STACK}`;
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(2, cell * 0.14);
      ctx.strokeStyle = 'rgba(10, 8, 30, 0.85)';
      ctx.strokeText(pop.text, 0, 0);
      ctx.shadowColor = pop.text.startsWith('LEVEL') ? pop.color : '#b98cff';
      ctx.shadowBlur = cell * 0.8;
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, 0, 0);
      ctx.restore();
    }
  }
}

/** Draws the upcoming pieces into a small canvas. */
export function drawPreview(canvas: HTMLCanvasElement, type: PieceType | null, cssSize: number): void {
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
  const ox = (cssSize - wCells * cell) / 2;
  const oy = (cssSize - hCells * cell) / 2;
  const color = PIECE_COLORS[type];
  const inset = Math.max(1, cell * 0.07);
  const r = Math.max(2, cell * 0.2);

  for (const [cx, cy] of cells) {
    const x = ox + (cx - minX) * cell + inset;
    const y = oy + (cy - minY) * cell + inset;
    const s = cell - inset * 2;
    g.save();
    g.shadowColor = hexToRgba(color, 0.6);
    g.shadowBlur = cell * 0.5;
    const grad = g.createLinearGradient(x, y, x + s, y + s);
    grad.addColorStop(0, shade(color, 0.35));
    grad.addColorStop(0.55, color);
    grad.addColorStop(1, shade(color, -0.35));
    g.fillStyle = grad;
    roundRect(g, x, y, s, s, r);
    g.fill();
    g.restore();
    const hi = g.createLinearGradient(0, y, 0, y + s * 0.5);
    hi.addColorStop(0, 'rgba(255,255,255,0.4)');
    hi.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = hi;
    roundRect(g, x, y, s, s * 0.5, r);
    g.fill();
  }
}

// ── Colour helpers ─────────────────────────────────────────────────────────
function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

function hexToRgb(hex: string): [number, number, number] {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Lighten (amount > 0) or darken (amount < 0) a hex colour. */
function shade(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  const f = (c: number) =>
    Math.round(amount >= 0 ? c + (255 - c) * amount : c * (1 + amount));
  return `rgb(${f(r)}, ${f(g)}, ${f(b)})`;
}
