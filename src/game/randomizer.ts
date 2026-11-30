import { PIECE_TYPES } from './constants';
import type { PieceType } from './types';

/**
 * "Bag" randomizer: every run of 7 pieces contains each shape exactly once,
 * which avoids long droughts and floods of the same piece.
 */
export class BagRandomizer {
  private bag: PieceType[] = [];
  private readonly random: () => number;

  constructor(random: () => number = Math.random) {
    this.random = random;
  }

  next(): PieceType {
    if (this.bag.length === 0) this.refill();
    return this.bag.pop()!;
  }

  private refill(): void {
    const bag = [...PIECE_TYPES];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    this.bag = bag;
  }
}
