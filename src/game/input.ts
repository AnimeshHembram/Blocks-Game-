import { ARR, DAS } from './constants';
import type { GameEngine } from './engine';

export type Action = 'left' | 'right' | 'softDrop' | 'hardDrop' | 'rotateCW' | 'rotateCCW' | 'pause';

const KEY_MAP: Record<string, Action> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowDown: 'softDrop',
  ArrowUp: 'rotateCW',
  KeyX: 'rotateCW',
  KeyZ: 'rotateCCW',
  Space: 'hardDrop',
  KeyP: 'pause',
  Escape: 'pause',
};

/**
 * Turns presses/releases from any source (keyboard, touch buttons) into engine
 * calls, with delayed auto-shift so holding left/right feels tight and predictable.
 */
export class InputController {
  private leftHeld = false;
  private rightHeld = false;
  private dir: -1 | 0 | 1 = 0;
  private dasTimer = 0;
  private arrTimer = 0;
  private readonly engine: GameEngine;
  private readonly onPause: () => void;

  constructor(engine: GameEngine, onPause: () => void) {
    this.engine = engine;
    this.onPause = onPause;
  }

  press(action: Action): void {
    switch (action) {
      case 'left':
        this.leftHeld = true;
        this.startShift(-1);
        break;
      case 'right':
        this.rightHeld = true;
        this.startShift(1);
        break;
      case 'softDrop':
        this.engine.setSoftDrop(true);
        break;
      case 'hardDrop':
        this.engine.hardDrop();
        break;
      case 'rotateCW':
        this.engine.rotate(1);
        break;
      case 'rotateCCW':
        this.engine.rotate(-1);
        break;
      case 'pause':
        this.releaseAll();
        this.onPause();
        break;
    }
  }

  release(action: Action): void {
    switch (action) {
      case 'left':
        this.leftHeld = false;
        if (this.dir === -1) this.rightHeld ? this.startShift(1) : (this.dir = 0);
        break;
      case 'right':
        this.rightHeld = false;
        if (this.dir === 1) this.leftHeld ? this.startShift(-1) : (this.dir = 0);
        break;
      case 'softDrop':
        this.engine.setSoftDrop(false);
        break;
      default:
        break;
    }
  }

  releaseAll(): void {
    this.leftHeld = this.rightHeld = false;
    this.dir = 0;
    this.engine.setSoftDrop(false);
  }

  private startShift(dir: -1 | 1): void {
    this.dir = dir;
    this.dasTimer = 0;
    this.arrTimer = 0;
    this.shiftOnce();
  }

  private shiftOnce(): boolean {
    return this.dir === -1 ? this.engine.moveLeft() : this.dir === 1 ? this.engine.moveRight() : false;
  }

  /** Advance auto-repeat. Call once per frame before `engine.update`. */
  update(dt: number): void {
    if (this.dir === 0 || this.engine.status !== 'playing') return;
    const before = this.dasTimer;
    this.dasTimer += dt;
    if (this.dasTimer < DAS) return;
    this.arrTimer += before < DAS ? this.dasTimer - DAS : dt;
    while (this.arrTimer >= ARR) {
      this.arrTimer -= ARR;
      if (!this.shiftOnce()) {
        this.arrTimer = 0;
        break;
      }
    }
  }

  /** Listen to the keyboard. Returns a cleanup function. */
  attachKeyboard(target: Window = window): () => void {
    const down = (e: KeyboardEvent) => {
      const action = KEY_MAP[e.code];
      if (!action) return;
      e.preventDefault(); // stop arrows/space from scrolling the page
      if (e.repeat) return; // we do our own auto-repeat
      this.press(action);
    };
    const up = (e: KeyboardEvent) => {
      const action = KEY_MAP[e.code];
      if (!action) return;
      e.preventDefault();
      this.release(action);
    };
    const blur = () => this.releaseAll();
    target.addEventListener('keydown', down, { passive: false });
    target.addEventListener('keyup', up, { passive: false });
    target.addEventListener('blur', blur);
    return () => {
      target.removeEventListener('keydown', down);
      target.removeEventListener('keyup', up);
      target.removeEventListener('blur', blur);
    };
  }
}
