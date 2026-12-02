// The letter board: deal it, swap two tiles, clear the words a swap spells, let the
// letters above fall and deal fresh ones in — and always keep at least one move on it.
import { COLS, GOLDEN_CHANCE, LETTER_BAG, ROWS } from './config.js';
import { areAdjacent, findWords, wordsTouching } from './words.js';

let nextTileId = 1;

function dealTile(random, row) {
  return {
    id: nextTileId++,
    letter: random.pick(LETTER_BAG),
    golden: random.next() < GOLDEN_CHANCE,
    row,
    fresh: true,
  };
}

/**
 * A fresh board: no word on it yet (a settled board never holds one), but at least one
 * scoring swap on it. Deals are cheap, so keep dealing until both hold.
 */
export function createBoard(random, dictionary) {
  let grid = null;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    grid = [];
    for (let r = 0; r < ROWS; r += 1) {
      const row = [];
      for (let c = 0; c < COLS; c += 1) row.push(dealTile(random, r));
      grid.push(row);
    }
    if (findWords(grid, dictionary).length === 0 && findScoringSwap(grid, dictionary)) return grid;
  }
  return grid;
}

/** The tile at a cell, or null outside the board. */
export function tileAt(grid, r, c) {
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
  return grid[r][c];
}

/** Swap two cells in place (the caller checks they are adjacent). */
export function swapCells(grid, a, b) {
  const tileA = grid[a.r][a.c];
  const tileB = grid[b.r][b.c];
  grid[a.r][a.c] = tileB;
  grid[b.r][b.c] = tileA;
}

/**
 * Try the swap; when it spells no word, swap back and report nothing. Otherwise return
 * the words it spelled — only the ones covering a swapped tile, so a word that was
 * already sitting on the board never scores by accident.
 */
export function trySwap(grid, a, b, dictionary) {
  if (!areAdjacent(a, b)) return null;
  swapCells(grid, a, b);
  const words = wordsTouching(findWords(grid, dictionary), new Set([`${a.r},${a.c}`, `${b.r},${b.c}`]));
  if (words.length === 0) {
    swapCells(grid, a, b);
    return null;
  }
  return words;
}

/**
 * Remove the tiles a set of words covers, then drop the letters above and deal new ones.
 * Returns the cleared tiles and the ids of the tiles that are fresh or fell, so the
 * caller can tell which words the refill chained into.
 */
export function clearAndRefill(grid, words, random) {
  const cleared = new Set();
  for (const word of words) {
    for (const cell of word.cells) cleared.add(`${cell.r},${cell.c}`);
  }
  const clearedTiles = [];
  for (const key of cleared) {
    const [r, c] = key.split(',').map(Number);
    clearedTiles.push(grid[r][c]);
    grid[r][c] = null;
  }
  const freshOrMoved = new Set();
  for (let c = 0; c < COLS; c += 1) {
    let write = ROWS - 1;
    for (let r = ROWS - 1; r >= 0; r -= 1) {
      if (grid[r][c] !== null) {
        grid[write][c] = grid[r][c];
        if (write !== r) {
          grid[r][c] = null;
          freshOrMoved.add(grid[write][c].id);
        }
        write -= 1;
      }
    }
    for (let r = write; r >= 0; r -= 1) {
      grid[r][c] = dealTile(random, r);
      freshOrMoved.add(grid[r][c].id);
    }
  }
  return { clearedTiles, freshOrMoved };
}

/** One swap that scores, or null when the board is stuck. */
export function findScoringSwap(grid, dictionary) {
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      for (const [dr, dc] of [[0, 1], [1, 0]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= ROWS || nc >= COLS) continue;
        swapCells(grid, { r, c }, { r: nr, c: nc });
        const words = findWords(grid, dictionary);
        swapCells(grid, { r, c }, { r: nr, c: nc });
        if (words.length > 0) return { a: { r, c }, b: { r: nr, c: nc }, words };
      }
    }
  }
  return null;
}

/** Mix the board's letters up until it holds no word but has a scoring swap. */
export function shuffleBoard(grid, random, dictionary) {
  const letters = [];
  const goldens = [];
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      letters.push(grid[r][c].letter);
      goldens.push(grid[r][c].golden);
    }
  }
  for (let attempt = 0; attempt < 60; attempt += 1) {
    for (let i = letters.length - 1; i > 0; i -= 1) {
      const j = random.int(i + 1);
      [letters[i], letters[j]] = [letters[j], letters[i]];
      [goldens[i], goldens[j]] = [goldens[j], goldens[i]];
    }
    let k = 0;
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        grid[r][c].letter = letters[k];
        grid[r][c].golden = goldens[k];
        grid[r][c].fresh = true;
        k += 1;
      }
    }
    if (findWords(grid, dictionary).length === 0 && findScoringSwap(grid, dictionary)) return true;
  }
  return false;
}

/** After a refill, make sure the board still has a move; reshuffle the letters if not. */
export function ensureSolvable(grid, random, dictionary) {
  if (findScoringSwap(grid, dictionary)) return true;
  return shuffleBoard(grid, random, dictionary);
}
