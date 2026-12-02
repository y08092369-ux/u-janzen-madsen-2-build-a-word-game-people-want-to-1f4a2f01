// Pure scoring, shared by the live game and the staged screenshot scenes: one word's
// points are its letters' values (golden letters count double) times its length, times
// the chain it cleared on. Long words also add seconds; that table lives in config.js.
import { LETTER_VALUES, LONG_WORD_TIME } from './config.js';

export function wordPoints(grid, word, chain) {
  let base = 0;
  for (const cell of word.cells) {
    const tile = grid[cell.r][cell.c];
    base += LETTER_VALUES[tile.letter] * (tile.golden ? 2 : 1);
  }
  return base * word.word.length * chain;
}

/** Seconds a word of this length adds to the clock (0 for short words). */
export function wordTimeBonus(word) {
  return LONG_WORD_TIME[word.word.length] ?? 0;
}
