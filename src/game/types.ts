export type PieceType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

/** A board cell is either empty or holds the type of the piece that locked there. */
export type Cell = PieceType | null;

export type Rotation = 0 | 1 | 2 | 3;

export type RotateDirection = 1 | -1; // 1 = clockwise, -1 = counter-clockwise

export interface ActivePiece {
  type: PieceType;
  x: number; // column of the piece matrix's top-left corner
  y: number; // row of the piece matrix's top-left corner (includes hidden rows)
  rotation: Rotation;
  id: number; // increments for every spawned piece (used by the renderer to reset tweens)
}

export type GameStatus = 'ready' | 'playing' | 'paused' | 'over';

export type Point = readonly [x: number, y: number];

export interface GameStats {
  score: number;
  lines: number;
  level: number;
}

export type GameEvent =
  | { type: 'spawn'; piece: PieceType; queue: PieceType[] }
  | { type: 'move'; dx: number }
  | { type: 'rotate'; direction: RotateDirection; kicked: boolean }
  /** A move or rotation the player tried that didn't fit. */
  | { type: 'blocked'; action: 'move' | 'rotate' }
  | { type: 'softdrop' }
  | { type: 'harddrop'; distance: number; cells: Point[]; piece: PieceType }
  | { type: 'lock'; cells: Point[]; piece: PieceType; hard: boolean }
  | { type: 'clear'; rows: number[]; cells: { x: number; y: number; type: PieceType }[] }
  | { type: 'clearDone' }
  | { type: 'stats'; stats: GameStats }
  | { type: 'levelup'; level: number }
  | { type: 'status'; status: GameStatus }
  | { type: 'gameover'; stats: GameStats };

export type GameEventListener = (event: GameEvent) => void;
