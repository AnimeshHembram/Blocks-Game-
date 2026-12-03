import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  HARD_DROP_POINTS,
  HIDDEN_ROWS,
  LINE_CLEAR_DELAY,
  LINE_SCORES,
  LINES_PER_LEVEL,
  LOCK_DELAY,
  MAX_LEVEL,
  MAX_LOCK_RESETS,
  MIN_SOFT_DROP_INTERVAL,
  NEXT_QUEUE_SIZE,
  SOFT_DROP_FACTOR,
  SOFT_DROP_POINTS,
  gravityInterval,
} from './constants';
import { getCells, getKicks, nextRotation, spawnPosition } from './pieces';
import { BagRandomizer } from './randomizer';
import type {
  ActivePiece,
  Cell,
  GameEvent,
  GameEventListener,
  GameStats,
  GameStatus,
  PieceType,
  Point,
  RotateDirection,
  Rotation,
} from './types';

export interface EngineOptions {
  random?: () => number;
  startLevel?: number;
}

const emptyRow = (): Cell[] => Array<Cell>(BOARD_WIDTH).fill(null);
const emptyBoard = (): Cell[][] => Array.from({ length: BOARD_HEIGHT }, emptyRow);

/**
 * Pure game logic. Knows nothing about React, the DOM or rendering —
 * it is advanced with `update(dt)` and reports what happened through events.
 */
export class GameEngine {
  board: Cell[][] = emptyBoard();
  active: ActivePiece | null = null;
  queue: PieceType[] = [];
  status: GameStatus = 'ready';
  score = 0;
  lines = 0;
  level = 1;
  /** Rows currently playing their clear animation (board indices) and elapsed ms. */
  clearing: { rows: number[]; elapsed: number } | null = null;

  private startLevel: number;
  private randomizer: BagRandomizer;
  private readonly random: () => number;
  private gravityTimer = 0;
  private lockTimer = 0;
  private lockResets = 0;
  private lowestY = 0;
  private softDropping = false;
  private pieceCounter = 0;
  private readonly listeners = new Set<GameEventListener>();

  constructor(options: EngineOptions = {}) {
    this.random = options.random ?? Math.random;
    this.randomizer = new BagRandomizer(this.random);
    this.startLevel = clampLevel(options.startLevel ?? 1);
    this.level = this.startLevel;
  }

  // ── Events ─────────────────────────────────────────────────────────────
  on(listener: GameEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(event: GameEvent): void {
    this.listeners.forEach((l) => l(event));
  }

  private emitStats(): void {
    this.emit({ type: 'stats', stats: this.getStats() });
  }

  private setStatus(status: GameStatus): void {
    if (this.status === status) return;
    this.status = status;
    this.emit({ type: 'status', status });
  }

  getStats(): GameStats {
    return { score: this.score, lines: this.lines, level: this.level };
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────
  start(startLevel: number = this.startLevel): void {
    this.startLevel = clampLevel(startLevel);
    this.board = emptyBoard();
    this.randomizer = new BagRandomizer(this.random);
    this.queue = Array.from({ length: NEXT_QUEUE_SIZE }, () => this.randomizer.next());
    this.score = 0;
    this.lines = 0;
    this.level = this.startLevel;
    this.clearing = null;
    this.active = null;
    this.softDropping = false;
    this.status = 'ready';
    this.setStatus('playing');
    this.emitStats();
    this.spawn();
  }

  pause(): void {
    if (this.status === 'playing') {
      this.softDropping = false;
      this.setStatus('paused');
    }
  }

  resume(): void {
    if (this.status === 'paused') this.setStatus('playing');
  }

  togglePause(): void {
    if (this.status === 'playing') this.pause();
    else if (this.status === 'paused') this.resume();
  }

  // ── Main tick ──────────────────────────────────────────────────────────
  update(dt: number): void {
    if (this.status !== 'playing') return;

    if (this.clearing) {
      this.clearing.elapsed += dt;
      if (this.clearing.elapsed >= LINE_CLEAR_DELAY) this.finishClear();
      return;
    }

    const piece = this.active;
    if (!piece) return;

    if (this.isGrounded()) {
      this.gravityTimer = 0;
      this.lockTimer += dt;
      if (this.lockTimer >= LOCK_DELAY) this.lock(false);
      return;
    }

    this.lockTimer = 0;
    this.gravityTimer += dt;
    const interval = this.currentDropInterval();
    let moved = 0;
    while (this.gravityTimer >= interval) {
      this.gravityTimer -= interval;
      if (!this.fits(piece.type, piece.rotation, piece.x, piece.y + 1)) {
        this.gravityTimer = 0;
        break;
      }
      piece.y += 1;
      moved++;
      if (piece.y > this.lowestY) {
        // Reaching new depth refreshes the lock-reset allowance.
        this.lowestY = piece.y;
        this.lockResets = 0;
      }
    }
    if (moved > 0 && this.softDropping) {
      this.score += moved * SOFT_DROP_POINTS;
      this.emitStats();
    }
  }

  private currentDropInterval(): number {
    const gravity = gravityInterval(this.level);
    return this.softDropping ? Math.max(MIN_SOFT_DROP_INTERVAL, gravity / SOFT_DROP_FACTOR) : gravity;
  }

  // ── Player actions ─────────────────────────────────────────────────────
  private canAct(): boolean {
    return this.status === 'playing' && this.active !== null && this.clearing === null;
  }

  moveLeft(): boolean {
    return this.shift(-1);
  }

  moveRight(): boolean {
    return this.shift(1);
  }

  private shift(dx: number): boolean {
    if (!this.canAct()) return false;
    const p = this.active!;
    if (!this.fits(p.type, p.rotation, p.x + dx, p.y)) {
      this.emit({ type: 'blocked', action: 'move' });
      return false;
    }
    p.x += dx;
    this.onManipulated();
    this.emit({ type: 'move', dx });
    return true;
  }

  rotate(direction: RotateDirection): boolean {
    if (!this.canAct()) return false;
    const p = this.active!;
    const to = nextRotation(p.rotation, direction);
    const kicks = getKicks(p.type, p.rotation, to);
    for (let i = 0; i < kicks.length; i++) {
      const [dx, dy] = kicks[i];
      if (this.fits(p.type, to, p.x + dx, p.y + dy)) {
        p.x += dx;
        p.y += dy;
        p.rotation = to;
        this.onManipulated();
        this.emit({ type: 'rotate', direction, kicked: i > 0 });
        return true;
      }
    }
    this.emit({ type: 'blocked', action: 'rotate' });
    return false;
  }

  setSoftDrop(on: boolean): void {
    if (on === this.softDropping) return;
    this.softDropping = on;
    if (on && this.canAct()) {
      // Respond instantly on press rather than waiting for the next gravity tick.
      const p = this.active!;
      if (this.fits(p.type, p.rotation, p.x, p.y + 1)) {
        p.y += 1;
        if (p.y > this.lowestY) {
          this.lowestY = p.y;
          this.lockResets = 0;
        }
        this.score += SOFT_DROP_POINTS;
        this.emitStats();
        this.emit({ type: 'softdrop' });
      }
      this.gravityTimer = 0;
    }
  }

  hardDrop(): boolean {
    if (!this.canAct()) return false;
    const p = this.active!;
    const targetY = this.ghostY();
    const distance = targetY - p.y;
    p.y = targetY;
    this.score += distance * HARD_DROP_POINTS;
    this.emit({ type: 'harddrop', distance, cells: this.pieceCells(p), piece: p.type });
    this.lock(true);
    return true;
  }

  /** Movement/rotation while resting on the stack postpones locking, up to a limit. */
  private onManipulated(): void {
    if (this.lockTimer > 0 || this.isGrounded()) {
      if (this.lockResets < MAX_LOCK_RESETS) {
        this.lockTimer = 0;
        this.lockResets++;
      }
    }
  }

  // ── Piece lifecycle ────────────────────────────────────────────────────
  private spawn(): void {
    const type = this.queue.shift()!;
    this.queue.push(this.randomizer.next());
    const { x, y } = spawnPosition(type);
    const rotation: Rotation = 0;

    if (!this.fits(type, rotation, x, y)) {
      // Block out: the new piece overlaps the stack.
      this.active = null;
      this.gameOver();
      return;
    }

    this.active = { type, x, y, rotation, id: ++this.pieceCounter };
    this.gravityTimer = 0;
    this.lockTimer = 0;
    this.lockResets = 0;
    this.lowestY = y;
    this.emit({ type: 'spawn', piece: type, queue: [...this.queue] });
  }

  private lock(hard: boolean): void {
    const p = this.active;
    if (!p) return;
    const cells = this.pieceCells(p);
    for (const [x, y] of cells) this.board[y][x] = p.type;
    this.active = null;
    this.emit({ type: 'lock', cells, piece: p.type, hard });

    // Lock out: the piece came to rest entirely above the visible field.
    if (cells.every(([, y]) => y < HIDDEN_ROWS)) {
      this.emitStats();
      this.gameOver();
      return;
    }

    const fullRows: number[] = [];
    for (let y = 0; y < BOARD_HEIGHT; y++) {
      if (this.board[y].every((c) => c !== null)) fullRows.push(y);
    }

    if (fullRows.length > 0) {
      const clearedCells = fullRows.flatMap((y) =>
        this.board[y].map((type, x) => ({ x, y, type: type as PieceType }))
      );
      this.awardLines(fullRows.length);
      this.clearing = { rows: fullRows, elapsed: 0 };
      this.emit({ type: 'clear', rows: fullRows, cells: clearedCells });
    } else {
      this.emitStats();
      this.spawn();
    }
  }

  private awardLines(count: number): void {
    this.score += LINE_SCORES[count] * this.level;
    this.lines += count;
    const newLevel = clampLevel(this.startLevel + Math.floor(this.lines / LINES_PER_LEVEL));
    const leveledUp = newLevel > this.level;
    this.level = newLevel;
    this.emitStats();
    if (leveledUp) this.emit({ type: 'levelup', level: newLevel });
  }

  private finishClear(): void {
    if (!this.clearing) return;
    const rows = new Set(this.clearing.rows);
    const kept = this.board.filter((_, y) => !rows.has(y));
    const added = Array.from({ length: rows.size }, emptyRow);
    this.board = [...added, ...kept];
    this.clearing = null;
    this.emit({ type: 'clearDone' });
    this.spawn();
  }

  private gameOver(): void {
    this.softDropping = false;
    this.setStatus('over');
    this.emit({ type: 'gameover', stats: this.getStats() });
  }

  // ── Queries ────────────────────────────────────────────────────────────
  fits(type: PieceType, rotation: Rotation, x: number, y: number): boolean {
    for (const [cx, cy] of getCells(type, rotation)) {
      const bx = x + cx;
      const by = y + cy;
      if (bx < 0 || bx >= BOARD_WIDTH || by >= BOARD_HEIGHT) return false;
      if (by < 0) continue;
      if (this.board[by][bx] !== null) return false;
    }
    return true;
  }

  isGrounded(): boolean {
    const p = this.active;
    return !!p && !this.fits(p.type, p.rotation, p.x, p.y + 1);
  }

  /** Row the active piece would land on if hard-dropped. */
  ghostY(): number {
    const p = this.active;
    if (!p) return 0;
    let y = p.y;
    while (this.fits(p.type, p.rotation, p.x, y + 1)) y++;
    return y;
  }

  pieceCells(p: ActivePiece = this.active!): Point[] {
    return getCells(p.type, p.rotation).map(([cx, cy]) => [p.x + cx, p.y + cy] as const);
  }

  /** Fraction (0–1) of lock delay elapsed — lets the renderer fade a resting piece. */
  lockProgress(): number {
    return Math.min(1, this.lockTimer / LOCK_DELAY);
  }
}

function clampLevel(level: number): number {
  return Math.min(Math.max(Math.round(level), 1), MAX_LEVEL);
}
