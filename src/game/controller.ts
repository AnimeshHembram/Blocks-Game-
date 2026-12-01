import { sound } from './audio';
import { GameEngine } from './engine';
import { InputController, type Action } from './input';
import { Renderer, type RenderOptions } from './renderer';
import type { BoardSkin } from '../themes/types';
import type { GameEvent, GameEventListener } from './types';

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

  constructor(canvas: HTMLCanvasElement, options: RenderOptions & { startLevel: number }, skin: BoardSkin) {
    this.engine = new GameEngine({ startLevel: options.startLevel });
    this.renderer = new Renderer(canvas, this.engine, options, skin);
    this.input = new InputController(this.engine, () => this.togglePause());

    this.cleanups.push(this.engine.on((e) => this.renderer.handleEvent(e)));
    this.cleanups.push(this.engine.on(playSound));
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

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.rafId = 0;
    this.cleanups.forEach((fn) => fn());
    this.cleanups = [];
  }
}

function playSound(e: GameEvent): void {
  switch (e.type) {
    case 'move':
      sound.move();
      break;
    case 'rotate':
      sound.rotate();
      break;
    case 'softdrop':
      sound.softDrop();
      break;
    case 'harddrop':
      sound.hardDrop();
      break;
    case 'lock':
      if (!e.hard) sound.lock();
      break;
    case 'clear':
      sound.clear(e.rows.length);
      break;
    case 'levelup':
      sound.levelUp();
      break;
    case 'gameover':
      sound.gameOver();
      break;
    default:
      break;
  }
}
