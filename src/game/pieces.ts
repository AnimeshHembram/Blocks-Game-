import { BOARD_WIDTH, HIDDEN_ROWS } from './constants';
import type { PieceType, Point, RotateDirection, Rotation } from './types';

/** Spawn-orientation matrices. 1 = filled. */
const BASE_SHAPES: Record<PieceType, number[][]> = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
};

function rotateClockwise(matrix: number[][]): number[][] {
  const n = matrix.length;
  return matrix.map((_, r) => matrix.map((__, c) => matrix[n - 1 - c][r]));
}

function toCells(matrix: number[][]): Point[] {
  const cells: Point[] = [];
  matrix.forEach((row, y) => row.forEach((v, x) => v && cells.push([x, y])));
  return cells;
}

/** Pre-computed cell offsets for every piece and rotation. */
const SHAPES: Record<PieceType, Point[][]> = Object.fromEntries(
  (Object.keys(BASE_SHAPES) as PieceType[]).map((type) => {
    const rotations: Point[][] = [];
    let m = BASE_SHAPES[type];
    for (let r = 0; r < 4; r++) {
      rotations.push(toCells(m));
      m = rotateClockwise(m);
    }
    return [type, rotations];
  })
) as Record<PieceType, Point[][]>;

export function pieceSize(type: PieceType): number {
  return BASE_SHAPES[type].length;
}

export function getCells(type: PieceType, rotation: Rotation): Point[] {
  return SHAPES[type][rotation];
}

export function spawnPosition(type: PieceType): { x: number; y: number } {
  const size = pieceSize(type);
  // Every spawn matrix has its lowest filled row at index 1, so this puts the
  // bottom of each piece on the first visible row.
  return { x: Math.floor((BOARD_WIDTH - size) / 2), y: HIDDEN_ROWS - 1 };
}

export function nextRotation(rotation: Rotation, direction: RotateDirection): Rotation {
  return (((rotation + direction) % 4) + 4) % 4 as Rotation;
}

// ── Wall kicks (SRS-style). Offsets are [dx, dy] with +y pointing DOWN. ──
type KickTable = Record<string, Point[]>;

const flip = (kicks: [number, number][]): Point[] => kicks.map(([x, y]) => [x, -y] as const);

const JLSTZ_KICKS: KickTable = {
  '0>1': flip([[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]]),
  '1>0': flip([[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]),
  '1>2': flip([[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]),
  '2>1': flip([[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]]),
  '2>3': flip([[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]]),
  '3>2': flip([[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]]),
  '3>0': flip([[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]]),
  '0>3': flip([[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]]),
};

const I_KICKS: KickTable = {
  '0>1': flip([[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]]),
  '1>0': flip([[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]]),
  '1>2': flip([[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]]),
  '2>1': flip([[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]]),
  '2>3': flip([[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]]),
  '3>2': flip([[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]]),
  '3>0': flip([[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]]),
  '0>3': flip([[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]]),
};

const NO_KICK: Point[] = [[0, 0]];

export function getKicks(type: PieceType, from: Rotation, to: Rotation): Point[] {
  if (type === 'O') return NO_KICK;
  const table = type === 'I' ? I_KICKS : JLSTZ_KICKS;
  return table[`${from}>${to}`] ?? NO_KICK;
}
