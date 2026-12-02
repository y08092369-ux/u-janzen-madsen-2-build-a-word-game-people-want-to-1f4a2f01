// The screenshot scenes behind ?shot=start|play|combo|end. Each one plays the real rules
// forward from a fresh board with the seeded deal, steered by the same move finder the Hint
// button uses, so the frame is what a short game really looks like and the same seed
// always gives the same frame.
import { LEVEL_BONUS_TIME, START_TIME, levelTarget } from './config.js';
import { clearAndRefill, createBoard, findScoringSwap, trySwap } from './board.js';
import { findWords, wordsWithTiles } from './words.js';
import { wordPoints, wordTimeBonus } from './score.js';

/**
 * Play scoring swaps on `state` until `stop` says enough, scoring exactly like the game.
 * When `freezeOnChain` is set, stop the moment a swap chains into a second wave of words
 * and return those words still on the board, unscored, so the caller can freeze on them.
 */
function playSwaps(state, random, dictionary, stop, freezeOnChain = false) {
  for (let step = 0; step < 40 && !stop(state); step += 1) {
    const move = findScoringSwap(state.grid, dictionary);
    if (!move) break;
    const words = trySwap(state.grid, move.a, move.b, dictionary);
    if (!words) break;
    let chain = 1;
    let current = words;
    while (current.length > 0) {
      for (const word of current) {
        const points = wordPoints(state.grid, word, chain);
        state.score += points;
        state.wordsFound.push({ word: word.word, points });
        if (!state.bestWord || points > state.bestWord.points) state.bestWord = { word: word.word, points };
        state.timeLeft += wordTimeBonus(word);
      }
      while (state.score >= levelTarget(state.level)) {
        state.level += 1;
        state.timeLeft += LEVEL_BONUS_TIME;
      }
      const { freshOrMoved } = clearAndRefill(state.grid, current, random);
      current = wordsWithTiles(findWords(state.grid, dictionary), state.grid, freshOrMoved);
      if (current.length > 0 && freezeOnChain) return current;
      chain += 1;
    }
  }
  return null;
}

function freshGame(state, random, dictionary) {
  state.grid = createBoard(random, dictionary);
  state.score = 0;
  state.level = 1;
  state.timeLeft = START_TIME;
  state.wordsFound = [];
  state.bestWord = null;
  state.hintsLeft = 3;
  state.shufflesLeft = 2;
  state.selected = null;
  state.cursor = { r: 2, c: 2 };
  state.resolving = false;
  state.hintCells = new Set();
  state.highlight = new Set();
}

/**
 * Set `state` to the named scene (start, play, combo or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, state, random, dictionary, renderer) {
  if (name === 'play' || name === 'combo' || name === 'end') {
    freshGame(state, random, dictionary);
    if (name === 'play') {
      playSwaps(state, random, dictionary, (s) => s.score >= 80);
      state.timeLeft = 52;
      const move = findScoringSwap(state.grid, dictionary);
      if (move) {
        state.highlight = new Set(move.words.flatMap((w) => w.cells.map((c) => `${c.r},${c.c}`)));
        state.selected = move.a;
      }
      return { screen: 'play' };
    }
    if (name === 'combo') {
      // Keep playing until a swap chains into a second wave of words, then freeze on it.
      let chained = null;
      for (let attempt = 0; attempt < 12 && !chained; attempt += 1) {
        freshGame(state, random, dictionary);
        chained = playSwaps(state, random, dictionary, (s) => s.score >= 60, true);
      }
      if (chained) {
        for (const word of chained) {
          const points = wordPoints(state.grid, word, 2);
          state.score += points;
          state.wordsFound.push({ word: word.word, points });
          if (!state.bestWord || points > state.bestWord.points) state.bestWord = { word: word.word, points };
        }
        state.highlight = new Set(chained.flatMap((w) => w.cells.map((c) => `${c.r},${c.c}`)));
        renderer.showBanner('CHAIN ×2!', 'words keep falling into place');
      }
      state.timeLeft = 47;
      return { screen: 'play' };
    }
    // end: a full game played out, then the clock runs dry.
    playSwaps(state, random, dictionary, (s) => s.score >= 220);
    state.timeLeft = 0;
    if (state.score > state.best) state.best = state.score;
    return { screen: 'over' };
  }
  state.screen = 'title';
  return { screen: 'title' };
}
