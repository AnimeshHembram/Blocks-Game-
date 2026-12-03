import { describe, expect, it } from 'vitest';
import { BOARD_HEIGHT, BOARD_WIDTH, HIDDEN_ROWS, LINE_CLEAR_DELAY, LOCK_DELAY, PIECE_TYPES } from './constants';
import { GameEngine } from './engine';
import { BagRandomizer } from './randomizer';
import type { GameEvent, PieceType } from './types';

function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function engineWith(type: PieceType, startLevel = 1) {
  const engine = new GameEngine({ random: seeded(), startLevel });
  engine.start();
  engine.active = { type, x: 3, y: HIDDEN_ROWS - 1, rotation: 0, id: 99 };
  return engine;
}

function fillRow(engine: GameEngine, y: number, holes: number[] = []) {
  for (let x = 0; x < BOARD_WIDTH; x++) engine.board[y][x] = holes.includes(x) ? null : 'O';
}

const bottom = BOARD_HEIGHT - 1;

describe('BagRandomizer', () => {
  it('deals each shape exactly once per bag of seven', () => {
    const r = new BagRandomizer(seeded(7));
    for (let bag = 0; bag < 5; bag++) {
      const pieces = Array.from({ length: 7 }, () => r.next());
      expect(new Set(pieces).size).toBe(7);
      expect([...pieces].sort()).toEqual([...PIECE_TYPES].sort());
    }
  });
});

describe('GameEngine', () => {
  it('starts playing with an active piece and a next queue', () => {
    const engine = new GameEngine({ random: seeded() });
    engine.start();
    expect(engine.status).toBe('playing');
    expect(engine.active).not.toBeNull();
    expect(engine.queue).toHaveLength(3);
    // Lowest cell of a freshly spawned piece sits on the first visible row.
    const maxY = Math.max(...engine.pieceCells().map(([, y]) => y));
    expect(maxY).toBe(HIDDEN_ROWS);
  });

  it('moves left and right but stops at the walls', () => {
    const engine = engineWith('O'); // O occupies columns x+0..x+1
    let moves = 0;
    while (engine.moveLeft()) moves++;
    expect(engine.active!.x).toBe(0);
    expect(moves).toBe(3);
    while (engine.moveRight()) moves++;
    expect(engine.active!.x).toBe(BOARD_WIDTH - 2);
  });

  it('reports moves and rotations that hit something (for the bump sound)', () => {
    const engine = engineWith('O');
    const events: GameEvent[] = [];
    engine.on((e) => events.push(e));
    while (engine.moveLeft());
    expect(events.filter((e) => e.type === 'blocked' && e.action === 'move')).toHaveLength(1);
    // A vertical I walled in on both sides can't turn flat.
    const t = engineWith('I');
    t.active!.y = 10;
    t.rotate(1);
    for (let y = 0; y < BOARD_HEIGHT; y++) for (let x = 0; x < BOARD_WIDTH; x++) if (x !== t.active!.x + 2) t.board[y][x] = 'O';
    const tEvents: GameEvent[] = [];
    t.on((e) => tEvents.push(e));
    expect(t.rotate(1)).toBe(false);
    expect(tEvents.some((e) => e.type === 'blocked' && e.action === 'rotate')).toBe(true);
  });

  it('rotates clockwise and counter-clockwise, returning to spawn orientation', () => {
    const engine = engineWith('T');
    engine.active!.y = 10;
    expect(engine.rotate(1)).toBe(true);
    expect(engine.active!.rotation).toBe(1);
    expect(engine.rotate(-1)).toBe(true);
    expect(engine.active!.rotation).toBe(0);
    engine.rotate(-1);
    expect(engine.active!.rotation).toBe(3);
  });

  it('wall-kicks a vertical I piece away from the wall when rotating', () => {
    const engine = engineWith('I');
    engine.active!.y = 10;
    engine.rotate(1); // vertical
    while (engine.moveLeft()); // hug the left wall
    expect(engine.pieceCells().some(([x]) => x === 0)).toBe(true);
    expect(engine.rotate(1)).toBe(true); // would poke out of the wall without a kick
    expect(engine.pieceCells().every(([x]) => x >= 0 && x < BOARD_WIDTH)).toBe(true);
  });

  it('hard drops to the floor, scores 2 points per row and locks immediately', () => {
    const engine = engineWith('O');
    const startY = engine.active!.y;
    const events: GameEvent[] = [];
    engine.on((e) => events.push(e));
    engine.hardDrop();
    expect(engine.board[bottom][3]).toBe('O');
    expect(engine.board[bottom - 1][4]).toBe('O');
    const distance = bottom - 1 - startY;
    expect(engine.score).toBe(distance * 2);
    expect(events.some((e) => e.type === 'lock' && e.hard)).toBe(true);
    expect(events.some((e) => e.type === 'spawn')).toBe(true);
  });

  it('applies gravity over time and locks after the lock delay', () => {
    const engine = engineWith('O');
    const y0 = engine.active!.y;
    engine.update(1001); // level 1 gravity is 1 row per second
    expect(engine.active!.y).toBe(y0 + 1);

    engine.active!.y = bottom - 1; // resting on the floor
    engine.update(LOCK_DELAY - 10);
    expect(engine.board[bottom][3]).toBeNull();
    engine.update(20);
    expect(engine.board[bottom][3]).toBe('O');
  });

  it('soft drop moves faster and awards a point per row', () => {
    const engine = engineWith('O');
    const y0 = engine.active!.y;
    engine.setSoftDrop(true); // immediate one-row nudge
    expect(engine.active!.y).toBe(y0 + 1);
    engine.update(200);
    expect(engine.active!.y).toBeGreaterThan(y0 + 3);
    expect(engine.score).toBe(engine.active!.y - y0);
  });

  it('clears a completed row, scores it, and shifts the stack down', () => {
    const engine = engineWith('I');
    fillRow(engine, bottom, [3, 4, 5, 6]);
    fillRow(engine, bottom - 1, [0, 1, 2, 3, 4, 5, 6, 7, 8]); // a lone block at x=9
    engine.hardDrop(); // flat I fills the gap

    expect(engine.clearing?.rows).toEqual([bottom]);
    expect(engine.lines).toBe(1);
    const dropScore = engine.score - 100;
    expect(dropScore).toBeGreaterThan(0);

    engine.update(LINE_CLEAR_DELAY + 1);
    expect(engine.clearing).toBeNull();
    expect(engine.board[bottom][9]).toBe('O'); // the lone block fell into the cleared row
    expect(engine.board[bottom].filter(Boolean)).toHaveLength(1);
  });

  it('clears four rows at once for the top line score', () => {
    const engine = engineWith('I');
    for (let i = 0; i < 4; i++) fillRow(engine, bottom - i, [0]);
    engine.rotate(1);
    while (engine.moveLeft());
    const scoreBefore = engine.score;
    const events: GameEvent[] = [];
    engine.on((e) => events.push(e));
    engine.hardDrop();
    const clear = events.find((e) => e.type === 'clear');
    expect(clear && clear.type === 'clear' && clear.rows.length).toBe(4);
    expect(engine.lines).toBe(4);
    expect(engine.score - scoreBefore).toBeGreaterThanOrEqual(800);
    engine.update(LINE_CLEAR_DELAY + 1);
    expect(engine.board.flat().filter(Boolean)).toHaveLength(0);
  });

  it('levels up every 10 lines and gets faster', () => {
    const engine = engineWith('I');
    const events: GameEvent[] = [];
    engine.on((e) => events.push(e));
    engine.lines = 9;
    fillRow(engine, bottom, [3, 4, 5, 6]);
    engine.hardDrop();
    expect(engine.level).toBe(2);
    expect(events.some((e) => e.type === 'levelup' && e.level === 2)).toBe(true);
  });

  it('multiplies line scores by level', () => {
    const engine = engineWith('I', 5);
    fillRow(engine, bottom, [3, 4, 5, 6]);
    const before = engine.score;
    engine.active!.y = bottom - 1; // flat I: filled row is matrix row 1 → lands on bottom row
    engine.hardDrop();
    expect(engine.score - before).toBe(100 * 5);
  });

  it('ends the game when a new piece cannot spawn', () => {
    const engine = engineWith('O');
    for (let y = HIDDEN_ROWS; y < BOARD_HEIGHT; y++) fillRow(engine, y, [y % BOARD_WIDTH]);
    const events: GameEvent[] = [];
    engine.on((e) => events.push(e));
    engine.active!.x = 0;
    engine.hardDrop();
    expect(engine.status).toBe('over');
    expect(events.some((e) => e.type === 'gameover')).toBe(true);
  });

  it('ignores input while paused and resumes cleanly', () => {
    const engine = engineWith('O');
    engine.pause();
    expect(engine.status).toBe('paused');
    const x = engine.active!.x;
    expect(engine.moveLeft()).toBe(false);
    engine.update(5000);
    expect(engine.active!.x).toBe(x);
    engine.resume();
    expect(engine.status).toBe('playing');
    expect(engine.moveLeft()).toBe(true);
  });

  it('restarts with a clean board and score', () => {
    const engine = engineWith('O');
    engine.hardDrop();
    engine.start();
    expect(engine.score).toBe(0);
    expect(engine.lines).toBe(0);
    expect(engine.board.flat().filter(Boolean)).toHaveLength(0);
  });
});
