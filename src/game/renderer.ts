import type { BoardSkin } from '../themes/types';
import { BOARD_HEIGHT, BOARD_WIDTH, HIDDEN_ROWS, LINE_CLEAR_DELAY, VISIBLE_HEIGHT } from './constants';
import type { GameEngine } from './engine';
import { getCells, pieceSize } from './pieces';
import type { GameEvent, PieceType } from './types';

export interface RenderOptions {
  ghost: boolean;
  /** Extra animations: tumbling blocks, falling rows, board nudges. */
  particles: boolean;
  grid: boolean;
}

/** A block knocked out of the board by a line clear ("tumble" skins). */
interface Debris {
  type: PieceType;
  x: number; // px, centre
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  life: number;
}

interface TextPop {
  text: string;
  y: number; // in cells (visible coordinates)
  life: number;
  total: number;
}

const FLASH_MS = 160;
const TEXT_MS = 1000;
const ROW_DROP_MS = 200;
const GAME_OVER_SWEEP_MS = 900;
const CLEAR_NAMES = ['', '', 'Double', 'Triple', 'Prism!'];

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeOutBack = (t: number) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
/** Frame-rate independent exponential approach. */
const approach = (current: number, target: number, rate: number, dt: number) =>
  target + (current - target) * Math.exp(-rate * (dt / 1000));

/**
 * Canvas renderer. Reads engine state every frame and asks the theme's skin
 * how to draw it. Owns only visual state (tweens, effects); never mutates the engine.
 */
export class Renderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly engine: GameEngine;
  private skin: BoardSkin;
  options: RenderOptions;

  private cell = 24;
  private dpr = 1;
  private pad = 0;
  private maxW = 0;
  private maxH = 0;

  /** LCD persistence layer (only used by skins that want it). */
  private layer: HTMLCanvasElement | null = null;
  private layerCtx: CanvasRenderingContext2D | null = null;

  // Active piece tween
  private pieceId = -1;
  private visX = 0;
  private visY = 0;
  private rotAngle = 0;
  private spawnAlpha = 1;

  // Effects
  private flashes = new Map<string, number>();
  private debris: Debris[] = [];
  private pops: TextPop[] = [];
  private clearedRows: number[] = [];
  private rowDrop: { offsets: number[]; t: number } | null = null;
  private bump = 0;
  private gameOverTime = 0;
  private time = 0;
  private readonly reducedMotion: boolean;

  constructor(canvas: HTMLCanvasElement, engine: GameEngine, options: RenderOptions, skin: BoardSkin) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.engine = engine;
    this.options = options;
    this.skin = skin;
    this.reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  private get animate(): boolean {
    return this.options.particles && !this.reducedMotion;
  }

  /** Fit the board into the available CSS box. */
  resize(maxWidth: number, maxHeight: number, force = false): void {
    this.maxW = maxWidth;
    this.maxH = maxHeight;
    const q = this.skin.cellQuantum;
    let cell = Math.max(8, Math.floor(Math.min(maxWidth / BOARD_WIDTH, maxHeight / VISIBLE_HEIGHT)));
    if (q > 1) cell = Math.max(q, Math.floor(cell / q) * q);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (!force && cell === this.cell && dpr === this.dpr && this.layer) return;
    this.cell = cell;
    this.dpr = dpr;
    this.pad = Math.ceil(cell * this.skin.padRatio);
    const w = cell * BOARD_WIDTH;
    const h = cell * VISIBLE_HEIGHT;
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.skin.build({ cell, dpr, grid: this.options.grid });

    const layer = document.createElement('canvas');
    layer.width = this.canvas.width;
    layer.height = this.canvas.height;
    this.layer = layer;
    this.layerCtx = layer.getContext('2d');
  }

  get cellSize(): number {
    return this.cell;
  }

  setSkin(skin: BoardSkin): void {
    this.skin = skin;
    this.debris = [];
    this.rowDrop = null;
    this.resize(this.maxW, this.maxH, true);
  }

  setOptions(options: RenderOptions): void {
    const gridChanged = options.grid !== this.options.grid;
    this.options = options;
    if (gridChanged) this.skin.build({ cell: this.cell, dpr: this.dpr, grid: options.grid });
  }

  reset(): void {
    this.pieceId = -1;
    this.flashes.clear();
    this.debris = [];
    this.pops = [];
    this.rowDrop = null;
    this.bump = 0;
    this.gameOverTime = 0;
    this.layerCtx?.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  // ── Event-driven effects ─────────────────────────────────────────────────
  handleEvent(e: GameEvent): void {
    const style = this.skin.style;
    switch (e.type) {
      case 'rotate':
        if (style.smoothMotion && !this.reducedMotion) this.rotAngle = -e.direction * (Math.PI / 2);
        break;
      case 'lock':
        if (this.skin.flash()) for (const [x, y] of e.cells) this.flashes.set(`${x},${y}`, FLASH_MS);
        if (style.cameraBump && this.animate) this.bump = Math.max(this.bump, this.cell * (e.hard ? 0.14 : 0.05));
        break;
      case 'clear': {
        this.clearedRows = e.rows;
        if (style.clear === 'tumble' && this.animate) {
          for (const c of e.cells) {
            const fromCenter = (c.x + 0.5 - BOARD_WIDTH / 2) / (BOARD_WIDTH / 2);
            this.debris.push({
              type: c.type,
              x: (c.x + 0.5) * this.cell,
              y: (c.y - HIDDEN_ROWS + 0.5) * this.cell,
              vx: (fromCenter * 5 + (Math.random() - 0.5) * 4) * this.cell,
              vy: (-5 - Math.random() * 6) * this.cell,
              angle: 0,
              spin: (Math.random() - 0.5) * 14,
              life: 0,
            });
          }
        }
        if (style.cameraBump && this.animate) this.bump = Math.max(this.bump, this.cell * (0.08 + e.rows.length * 0.05));
        const name = CLEAR_NAMES[e.rows.length];
        if (name) {
          const topRow = Math.min(...e.rows) - HIDDEN_ROWS;
          this.pops.push({ text: name, y: Math.max(1.2, topRow - 1.1), life: TEXT_MS, total: TEXT_MS });
        }
        break;
      }
      case 'clearDone':
        if (this.skin.style.dropAnimation && this.animate) this.startRowDrop();
        break;
      case 'levelup':
        this.pops.push({ text: `Level ${e.level}`, y: VISIBLE_HEIGHT * 0.35, life: TEXT_MS * 1.2, total: TEXT_MS * 1.2 });
        break;
      default:
        break;
    }
  }

  /** After a clear, rows above it slide down into place instead of jumping. */
  private startRowDrop(): void {
    const cleared = new Set(this.clearedRows);
    const kept: number[] = [];
    for (let y = 0; y < BOARD_HEIGHT; y++) if (!cleared.has(y)) kept.push(y);
    const n = cleared.size;
    const offsets = Array<number>(BOARD_HEIGHT).fill(0);
    kept.forEach((orig, i) => (offsets[n + i] = n + i - orig));
    this.rowDrop = { offsets, t: 0 };
  }

  // ── Frame ────────────────────────────────────────────────────────────────
  render(dt: number): void {
    const { ctx, cell, skin } = this;
    this.time += dt;
    const w = cell * BOARD_WIDTH;
    const h = cell * VISIBLE_HEIGHT;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = skin.cellQuantum === 1;
    ctx.drawImage(skin.background(), 0, 0, this.canvas.width, this.canvas.height);

    // Content either goes straight onto the canvas or through the LCD layer.
    let target = ctx;
    if (skin.style.persistence && this.layerCtx && this.layer) {
      const lc = this.layerCtx;
      lc.setTransform(1, 0, 0, 1, 0, 0);
      lc.globalAlpha = 1;
      // Old pixels fade out over ~70 ms — the LCD afterimage.
      lc.globalCompositeOperation = 'destination-out';
      lc.fillStyle = `rgba(0,0,0,${dt === 0 ? 0 : 1 - Math.exp(-dt / 55)})`;
      lc.fillRect(0, 0, this.layer.width, this.layer.height);
      lc.globalCompositeOperation = 'source-over';
      lc.imageSmoothingEnabled = false;
      target = lc;
    }
    target.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    this.bump = approach(this.bump, 0, 14, dt);
    target.save();
    target.translate(0, this.bump);
    this.drawStack(target, dt);
    if (this.engine.clearing) this.drawClearing(target);
    if (this.engine.active && this.engine.status !== 'over') {
      if (this.options.ghost) this.drawGhost(target);
      this.drawActive(target, dt);
    } else {
      this.pieceId = -1;
    }
    target.restore();
    this.drawDebris(target, dt, w, h);
    this.drawPops(target, dt, w);

    if (target !== ctx) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(this.layer!, 0, 0);
    }
  }

  private drawSprite(g: CanvasRenderingContext2D, sprite: CanvasImageSource | null, x: number, y: number, alpha = 1): void {
    if (!sprite) return;
    const size = this.cell + this.pad * 2;
    g.globalAlpha = alpha;
    g.drawImage(sprite, x - this.pad, y - this.pad, size, size);
    g.globalAlpha = 1;
  }

  private drawStack(g: CanvasRenderingContext2D, dt: number): void {
    const { engine, cell, skin } = this;
    const clearing = engine.clearing ? new Set(engine.clearing.rows) : null;
    const over = engine.status === 'over';
    if (over) this.gameOverTime += dt;
    const deadRows = over ? Math.floor(clamp01(this.gameOverTime / GAME_OVER_SWEEP_MS) * (VISIBLE_HEIGHT + 1)) : 0;

    let dropT = 1;
    if (this.rowDrop) {
      this.rowDrop.t += dt / ROW_DROP_MS;
      dropT = easeOutBack(clamp01(this.rowDrop.t));
      if (this.rowDrop.t >= 1) this.rowDrop = null;
    }

    for (let y = HIDDEN_ROWS; y < BOARD_HEIGHT; y++) {
      if (clearing?.has(y)) continue;
      const row = engine.board[y];
      const offset = this.rowDrop ? this.rowDrop.offsets[y] * (1 - dropT) : 0;
      const py = (y - HIDDEN_ROWS - offset) * cell;
      const dead = over && BOARD_HEIGHT - y <= deadRows;
      for (let x = 0; x < BOARD_WIDTH; x++) {
        const c = row[x];
        if (c) this.drawSprite(g, skin.sprite(dead ? 'dead' : c), x * cell, py);
      }
    }

    const flash = skin.flash();
    if (flash && this.flashes.size) {
      for (const [key, remaining] of this.flashes) {
        const left = remaining - dt;
        if (left <= 0) {
          this.flashes.delete(key);
          continue;
        }
        this.flashes.set(key, left);
        const [x, y] = key.split(',').map(Number);
        if (y >= HIDDEN_ROWS) this.drawSprite(g, flash, x * cell, (y - HIDDEN_ROWS) * cell, (left / FLASH_MS) * 0.45);
      }
    }
  }

  private drawClearing(g: CanvasRenderingContext2D): void {
    const { engine, cell, skin } = this;
    const clearing = engine.clearing!;
    const p = clamp01(clearing.elapsed / LINE_CLEAR_DELAY);
    // Tumble skins already turned these rows into debris (unless animations are off).
    if (skin.style.clear === 'tumble' && this.animate) return;
    // Blink: on/off three times, like an LCD clearing a line.
    const visible = skin.style.clear === 'blink' ? Math.floor(p * 6) % 2 === 0 : p < 0.5;
    if (!visible) return;
    for (const y of clearing.rows) {
      if (y < HIDDEN_ROWS) continue;
      for (let x = 0; x < BOARD_WIDTH; x++) {
        const c = engine.board[y][x];
        if (c) this.drawSprite(g, skin.sprite(c), x * cell, (y - HIDDEN_ROWS) * cell);
      }
    }
  }

  private drawGhost(g: CanvasRenderingContext2D): void {
    const p = this.engine.active!;
    const gy = this.engine.ghostY();
    if (gy === p.y) return;
    const sprite = this.skin.ghost(p.type);
    const x0 = this.skin.style.smoothMotion ? this.visX : p.x;
    for (const [cx, cy] of getCells(p.type, p.rotation)) {
      const y = gy + cy - HIDDEN_ROWS;
      if (y >= 0) this.drawSprite(g, sprite, (x0 + cx) * this.cell, y * this.cell);
    }
  }

  private drawActive(g: CanvasRenderingContext2D, dt: number): void {
    const { cell, engine, skin } = this;
    const p = engine.active!;
    const smooth = skin.style.smoothMotion && !this.reducedMotion;

    if (p.id !== this.pieceId) {
      this.pieceId = p.id;
      this.visX = p.x;
      this.visY = smooth ? p.y - 0.35 : p.y;
      this.rotAngle = 0;
      this.spawnAlpha = smooth ? 0 : 1;
    }
    if (smooth) {
      this.visX = approach(this.visX, p.x, 38, dt);
      this.visY = approach(this.visY, p.y, 30, dt);
      this.rotAngle = approach(this.rotAngle, 0, 26, dt);
      this.spawnAlpha = approach(this.spawnAlpha, 1, 18, dt);
      if (Math.abs(this.visX - p.x) < 0.01) this.visX = p.x;
      if (Math.abs(this.visY - p.y) < 0.01) this.visY = p.y;
    } else {
      this.visX = p.x;
      this.visY = p.y;
      this.rotAngle = 0;
    }

    const size = pieceSize(p.type);
    const pivotX = (this.visX + size / 2) * cell;
    const pivotY = (this.visY - HIDDEN_ROWS + size / 2) * cell;
    const lock = skin.style.lockPulse && engine.isGrounded() ? engine.lockProgress() : 0;
    const flash = skin.flash();

    g.save();
    g.beginPath();
    g.rect(-cell * 2, 0, cell * (BOARD_WIDTH + 4), cell * (VISIBLE_HEIGHT + 2));
    g.clip();
    g.translate(pivotX, pivotY);
    if (Math.abs(this.rotAngle) > 0.001) g.rotate(this.rotAngle);
    for (const [cx, cy] of getCells(p.type, p.rotation)) {
      const x = (cx - size / 2) * cell;
      const y = (cy - size / 2) * cell;
      this.drawSprite(g, skin.sprite(p.type), x, y, this.spawnAlpha);
      if (lock > 0 && flash) this.drawSprite(g, flash, x, y, lock * 0.28 * (0.6 + 0.4 * Math.sin(this.time / 45)));
    }
    g.restore();
  }

  private drawDebris(g: CanvasRenderingContext2D, dt: number, w: number, h: number): void {
    if (!this.debris.length) return;
    const s = dt / 1000;
    const gravity = this.cell * 34;
    const size = this.cell + this.pad * 2;
    let write = 0;
    for (const d of this.debris) {
      d.life += dt;
      d.vy += gravity * s;
      d.x += d.vx * s;
      d.y += d.vy * s;
      d.angle += d.spin * s;
      if (d.y > h + this.cell * 2 || d.x < -this.cell * 2 || d.x > w + this.cell * 2 || d.life > 2500) continue;
      g.save();
      g.translate(d.x, d.y);
      g.rotate(d.angle);
      g.drawImage(this.skin.sprite(d.type), -size / 2, -size / 2, size, size);
      g.restore();
      this.debris[write++] = d;
    }
    this.debris.length = write;
  }

  private drawPops(g: CanvasRenderingContext2D, dt: number, w: number): void {
    if (!this.pops.length) return;
    const { cell } = this;
    const { pop } = this.skin.style;
    this.pops = this.pops.filter((p) => (p.life -= dt) > 0);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const item of this.pops) {
      const t = 1 - item.life / item.total;
      const smooth = this.skin.style.smoothMotion && !this.reducedMotion;
      const scale = smooth ? 0.8 + easeOutCubic(clamp01(t / 0.2)) * 0.25 : 1;
      const alpha = smooth ? (t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3) : 1;
      // LCD text steps upward a whole dot at a time; toy text glides.
      const rise = smooth ? t * 1.2 : Math.floor(t * 4) * 0.25;
      g.save();
      g.translate(w / 2, (item.y - rise) * cell);
      g.scale(scale, scale);
      g.globalAlpha = alpha;
      g.font = pop.font(cell);
      if (pop.stroke) {
        g.lineJoin = 'round';
        g.lineWidth = Math.max(3, cell * 0.22);
        g.strokeStyle = pop.stroke;
        g.strokeText(item.text, 0, 0);
      }
      g.fillStyle = pop.fill;
      g.fillText(item.text, 0, 0);
      g.restore();
    }
  }
}
