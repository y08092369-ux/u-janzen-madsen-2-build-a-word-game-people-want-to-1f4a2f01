// WORDWEAVE tuning: one place for every number the game plays by.
export const COLS = 6;
export const ROWS = 6;
export const TILE = 64;
export const GAP = 6;
export const BOARD_PAD = 12;

export const START_TIME = 75; // seconds on the clock when a game begins
export const LEVEL_BONUS_TIME = 15; // seconds added when a level is cleared
export const LONG_WORD_TIME = { 5: 3, 6: 5, 7: 8 }; // seconds a long word adds
export const MIN_WORD = 3;
export const MAX_WORD = 7;
export const HINTS = 3;
export const SHUFFLES = 2;
export const GOLDEN_CHANCE = 0.08; // a fresh tile is golden (double letter value)
export const BEST_KEY = 'wordweave-best';
export const STEP = 1 / 60;

/** Score target a level's total must reach: level n clears at 120 * n^1.5. */
export function levelTarget(level) {
  return Math.round(120 * Math.pow(level, 1.5));
}

/** Scrabble-style letter values. */
export const LETTER_VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3,
  N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
};

/** How often each letter is dealt, in English-frequency order. */
export const LETTER_BAG =
  'EEEEEEEEEEEE' + 'AAAAAAAAA' + 'IIIIIIIII' + 'OOOOOOOO' + 'NNNNNN' + 'RRRRRR' +
  'TTTTTT' + 'LLLL' + 'SSSS' + 'UUUU' + 'DDDD' + 'GGG' + 'BB' + 'CC' + 'MM' +
  'PP' + 'FF' + 'HH' + 'VV' + 'WW' + 'YY' + 'K' + 'J' + 'X' + 'Q' + 'Z';
