import { sound, type SfxName } from './audio';
import { BOARD_WIDTH, HIDDEN_ROWS } from './constants';
import { pieceSize } from './pieces';
import { GameEngine } from './engine';
import { InputController, type Action } from './input';
import { Renderer, type RenderOptions } from './renderer';
import type { BoardSkin } from '../themes/types';
import type { GameEvent, GameEventListener, GameStatus, Point } from './types';

/** Longest step we simulate in one frame — avoids huge jumps after a stall. */
const MAX_FRAME_MS = 50;

/**
 * Wires engine + renderer + input together and owns the requestAnimationFrame
 * loop. React only creates it, forwards UI commands, and listens for the few
 * events that change on-screen text (score, status, next piece).
 */
export class GameController {
  readonly engine: GameEngine;
  readonly renderer: Renderer;
  readonly input: InputController;
  private rafId = 0;
  private lastTime = 0;
  private cleanups: (() => void)[] = [];

  // Sound state
  private status: GameStatus = 'ready';
  private combo = 0;
  private clearedSinceLock = false;
  private lastBlocked: SfxName | null = null;
  private danger = false;

  constructor(canvas: HTMLCanvasElement, options: RenderOptions & { startLevel: number }, skin: BoardSkin) {
    this.engine = new GameEngine({ startLevel: options.startLevel });
    this.renderer = new Renderer(canvas, this.engine, options, skin);
    this.input = new InputController(this.engine, () => this.togglePause());

    this.cleanups.push(this.engine.on((e) => this.renderer.handleEvent(e)));
    this.cleanups.push(this.engine.on((e) => this.onSound(e)));
    this.cleanups.push(this.input.attachKeyboard());

    const onVisibility = () => {
      if (document.hidden) this.pause();
    };
    document.addEventListener('visibilitychange', onVisibility);
    this.cleanups.push(() => document.removeEventListener('visibilitychange', onVisibility));
  }

  on(listener: GameEventListener): () => void {
    return this.engine.on(listener);
  }

  start(startLevel?: number): void {
    this.renderer.reset();
    this.input.releaseAll();
    this.status = 'ready'; // a restart from the pause menu is a fresh start, not a resume
    this.engine.start(startLevel);
    if (!this.rafId) {
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame(this.frame);
    }
  }

  pause(): void {
    this.input.releaseAll();
    this.engine.pause();
  }

  resume(): void {
    this.engine.resume();
    this.lastTime = performance.now();
  }

  togglePause(): void {
    if (this.engine.status === 'playing') this.pause();
    else this.resume();
  }

  press(action: Action): void {
    sound.unlock();
    this.input.press(action);
  }

  release(action: Action): void {
    this.input.release(action);
  }

  private frame = (now: number): void => {
    const dt = Math.min(MAX_FRAME_MS, Math.max(0, now - this.lastTime));
    this.lastTime = now;
    if (this.engine.status === 'playing') {
      this.input.update(dt);
      this.engine.update(dt);
    }
    this.renderer.render(this.engine.status === 'paused' ? 0 : dt);
    this.rafId = requestAnimationFrame(this.frame);
  };

  /** Stereo position of the falling piece, so sounds follow it across the board. */
  private panOf(cells?: readonly Point[]): number {
    let x: number;
    if (cells?.length) x = cells.reduce((sum, [cx]) => sum + cx, 0) / cells.length + 0.5;
    else if (this.engine.active) x = this.engine.active.x + pieceSize(this.engine.active.type) / 2;
    else return 0;
    return ((x / BOARD_WIDTH) * 2 - 1) * 0.7;
  }

  /** Is the stack within a few rows of the top? */
  private stackIsHigh(): boolean {
    const top = this.engine.board.findIndex((row) => row.some(Boolean));
    return top !== -1 && top - HIDDEN_ROWS < 6;
  }

  private onSound(e: GameEvent): void {
    // A blocked move only bumps once, not on every auto-repeat against the wall.
    if (e.type !== 'blocked') this.lastBlocked = null;

    switch (e.type) {
      case 'move':
        sound.play('move', { pan: this.panOf() });
        break;
      case 'rotate':
        sound.play('rotate', { pan: this.panOf() });
        break;
      case 'blocked': {
        const name: SfxName = e.action === 'move' ? 'moveBlocked' : 'rotateBlocked';
        if (this.lastBlocked !== name) sound.play(name, { pan: this.panOf() });
        this.lastBlocked = name;
        break;
      }
      case 'softdrop':
        sound.play('softDrop', { pan: this.panOf() });
        break;
      case 'harddrop':
        sound.play('hardDrop', { pan: this.panOf(e.cells), distance: e.distance });
        break;
      case 'lock':
        this.clearedSinceLock = false;
        if (!e.hard) sound.play('lock', { pan: this.panOf(e.cells) });
        break;
      case 'clear':
        this.clearedSinceLock = true;
        sound.play('clear', { lines: e.rows.length, combo: this.combo });
        this.combo++;
        break;
      case 'spawn': {
        if (!this.clearedSinceLock) this.combo = 0;
        this.clearedSinceLock = false;
        const high = this.stackIsHigh();
        if (high && !this.danger) sound.play('danger');
        this.danger = high;
        sound.setDanger(high);
        break;
      }
      case 'levelup':
        sound.play('levelUp');
        sound.setLevel(e.level);
        break;
      case 'status': {
        const prev = this.status;
        this.status = e.status;
        if (e.status === 'playing' && prev === 'paused') {
          sound.play('resume');
          sound.setPaused(false);
        } else if (e.status === 'playing') {
          this.combo = 0;
          this.danger = false;
          sound.play('start');
          sound.setPaused(false);
          sound.setMusic('game');
          sound.setLevel(this.engine.level);
          sound.setDanger(false);
        } else if (e.status === 'paused') {
          sound.play('pause');
          sound.setPaused(true);
        }
        break;
      }
      case 'gameover':
        sound.setMusic(null);
        sound.play('gameOver');
        break;
      default:
        break;
    }
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.rafId = 0;
    this.cleanups.forEach((fn) => fn());
    this.cleanups = [];
  }
}
