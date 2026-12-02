// The dictionary and every word search on the board.
//
// words.txt (a list of common English words, 3-7 letters) is fetched at boot; if that fails
// (opened from file://, say) a small built-in core list keeps the game playable.
import { MAX_WORD, MIN_WORD } from './config.js';

/** A core list, only used when words.txt cannot be loaded. */
const CORE_WORDS = (
  'cat dog run sun fun play game word love time happy water light music house green quick brown jump letter weave score level bonus ' +
  'star fish bird tree book ball fish king queen hand foot head eye ear nose hair arm leg toe pen cup box bed table chair door wall ' +
  'road town city rain snow wind cloud moon star night day week year spring summer winter fall fire earth air sea lake river mountain ' +
  'apple bread cake milk egg cheese rice corn bean pea soup salt sugar honey pizza pasta salad fruit grape lemon orange banana cherry ' +
  'read write speak listen learn teach school class lesson paper pencil crayon paint draw sing dance jump swim walk run climb sleep ' +
  'dream smile laugh happy glad proud brave kind gentle quiet loud fast slow big small tall short long wide deep high low near far ' +
  'first last next best good great nice fine cool warm cold hot dry wet soft hard new old young rich poor free safe glad sad mad fun ' +
  'work job home shop bank park zoo farm road street bridge train plane boat car bus bike ship horse sheep goat cow pig hen duck fox ' +
  'wolf bear lion tiger snake frog toad crab shark whale dolphin eagle owl crow sparrow robin robin egg nest wing beak tail paw claw'
).split(' ');

/** Load the word list: a Set of lowercase words plus a fast prefix index. */
export async function loadDictionary() {
  let words = null;
  try {
    const response = await fetch('./src/words.txt');
    if (response.ok) {
      const text = await response.text();
      words = text.split(/\s+/).filter((w) => w.length >= MIN_WORD && w.length <= MAX_WORD);
    }
  } catch {
    words = null;
  }
  if (!words || words.length < 100) words = CORE_WORDS;
  const set = new Set(words.map((w) => w.toLowerCase()));
  return { set, size: set.size };
}

/**
 * Find the words in one line of tiles (a row or a column): walk left to right, and at each
 * position take the longest dictionary word that starts there, so tiles are never shared
 * between two words. Returns [{ word, cells: [{r, c}] }].
 */
export function findWordsInLine(letters, cells, dictionary) {
  const found = [];
  let i = 0;
  while (i < letters.length) {
    let best = null;
    const maxLen = Math.min(MAX_WORD, letters.length - i);
    for (let len = maxLen; len >= MIN_WORD; len -= 1) {
      const word = letters.slice(i, i + len).join('').toLowerCase();
      if (dictionary.set.has(word)) { best = { word, cells: cells.slice(i, i + len) }; break; }
    }
    if (best) {
      found.push(best);
      i += best.word.length;
    } else {
      i += 1;
    }
  }
  return found;
}

/** Every word on the board, rows first, then columns. */
export function findWords(grid, dictionary) {
  const found = [];
  const rows = grid.length;
  const cols = grid[0].length;
  for (let r = 0; r < rows; r += 1) {
    const letters = grid[r].map((t) => t.letter);
    const cells = grid[r].map((_, c) => ({ r, c }));
    found.push(...findWordsInLine(letters, cells, dictionary));
  }
  for (let c = 0; c < cols; c += 1) {
    const letters = [];
    const cells = [];
    for (let r = 0; r < rows; r += 1) { letters.push(grid[r][c].letter); cells.push({ r, c }); }
    found.push(...findWordsInLine(letters, cells, dictionary));
  }
  return found;
}

/**
 * Only the words that cover at least one of `cells` (given as "r,c" strings): a swap
 * scores only the words it spells, and a refill chains only the words its falling or
 * fresh letters form. A settled board holds no words at all, so these are exactly the
 * words the last move created.
 */
export function wordsTouching(words, cellKeys) {
  return words.filter((word) => word.cells.some((cell) => cellKeys.has(`${cell.r},${cell.c}`)));
}

/** Only the words that cover at least one tile whose id is in `tileIds`. */
export function wordsWithTiles(words, grid, tileIds) {
  return words.filter((word) => word.cells.some((cell) => tileIds.has(grid[cell.r][cell.c].id)));
}

/** True when the two cells touch side by side (never diagonally). */
export function areAdjacent(a, b) {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
}
