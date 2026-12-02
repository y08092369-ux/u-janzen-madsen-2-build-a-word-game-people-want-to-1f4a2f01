// Boot and the one loop: input is read every frame in arrival order, the clock runs while
// a round plays, and a swap that spells words resolves in steps — highlight, score, clear,
// fall, chain — before the next move is taken.
//
// ?seed=N fixes the deal. ?shot=start|play|combo|end (with &seed=N) stages that scene
// instead of running the loop, paints it, and sets window.__shotReady for a screenshot.
import {
  BEST_KEY, COLS, HINTS, LEVEL_BONUS_TIME, ROWS, SHUFFLES, START_TIME, levelTarget,
} from './config.js';
import { createRandom } from './random.js';
import { findWords, loadDictionary, wordsWithTiles } from './words.js';
import { wordPoints, wordTimeBonus } from './score.js';
import { clearAndRefill, createBoard, ensureSolvable, findScoringSwap, shuffleBoard, trySwap } from './board.js';
import { createRenderer } from './render.js';
import { ACTION, createInput } from './input.js';
import { isMuted, setMuted, sfx } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const renderer = createRenderer();
const dictionary = await loadDictionary();
const random = createRandom(seed);

const state = {
  screen: 'title',
  grid: createBoard(random, dictionary),
  score: 0,
  best: readBest(),
  level: 1,
  timeLeft: START_TIME,
  timeMax: START_TIME,
  hintsLeft: HINTS,
  shufflesLeft: SHUFFLES,
  wordsFound: [],
  bestWord: null,
  selected: null,
  cursor: { r: 2, c: 2 },
  resolving: false,
  hintCells: new Set(),
  highlight: new Set(),
};
let runId = 0;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function sleep(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function draw() {
  renderer.syncBoard(state.grid, state.selected, state.cursor, state.highlight, state.hintCells);
  renderer.updateHud({
    score: state.score,
    best: state.best,
    level: state.level,
    timeLeft: state.timeLeft,
    timeMax: state.timeMax,
    levelProgress: state.score / levelTarget(state.level),
    levelTarget: levelTarget(state.level),
    hintsLeft: state.hintsLeft,
    shufflesLeft: state.shufflesLeft,
    muted: isMuted(),
    screen: state.screen,
  });
  renderer.updateWordList(state.wordsFound, state.bestWord);
}

function scoreWords(words, chain) {
  let gained = 0;
  let topCell = null;
  for (const word of words) {
    const points = wordPoints(state.grid, word, chain);
    gained += points;
    state.wordsFound.push({ word: word.word, points });
    if (!state.bestWord || points > state.bestWord.points) state.bestWord = { word: word.word, points };
    topCell = word.cells[0];
    const bonus = wordTimeBonus(word);
    if (bonus > 0) {
      state.timeLeft += bonus;
      renderer.addFloater(word.cells[0].r, word.cells[0].c, `+${bonus}s`, 'time');
    }
  }
  state.score += gained;
  if (topCell) renderer.addFloater(topCell.r, topCell.c, `+${gained}`);
  while (state.score >= levelTarget(state.level)) {
    state.level += 1;
    state.timeLeft += LEVEL_BONUS_TIME;
    renderer.showBanner(`LEVEL ${state.level}!`, `+${LEVEL_BONUS_TIME}s on the clock`);
    sfx.levelUp();
    renderer.announce(`Level ${state.level}. ${LEVEL_BONUS_TIME} seconds added.`);
  }
  return gained;
}

/** Resolve a scoring swap: highlight, score, clear, fall, then chain any new words. */
async function resolveSwap(words, myRun) {
  state.resolving = true;
  let chain = 1;
  let current = words;
  while (current.length > 0) {
    state.highlight = new Set(current.flatMap((w) => w.cells.map((c) => `${c.r},${c.c}`)));
    sfx.word(chain);
    draw();
    await sleep(260);
    if (myRun !== runId) return;
    scoreWords(current, chain);
    const { freshOrMoved } = clearAndRefill(state.grid, current, random);
    state.highlight = new Set();
    draw();
    await sleep(200);
    if (myRun !== runId) return;
    current = wordsWithTiles(findWords(state.grid, dictionary), state.grid, freshOrMoved);
    chain += 1;
    if (current.length > 0) renderer.showBanner(`CHAIN ×${chain - 1}!`, 'words keep falling into place');
  }
  if (!ensureSolvable(state.grid, random, dictionary)) {
    state.grid = createBoard(random, dictionary);
    renderer.showBanner('Fresh board!', 'no moves were left');
  }
  state.resolving = false;
  draw();
}

function attemptSwap(a, b) {
  if (state.resolving || state.screen !== 'play') return;
  const words = trySwap(state.grid, a, b, dictionary);
  state.selected = null;
  if (!words) {
    sfx.invalid();
    renderer.announce('No word there — try another swap.');
    draw();
    return;
  }
  sfx.swap();
  const myRun = runId;
  void resolveSwap(words, myRun);
}

function useHint() {
  if (state.screen !== 'play' || state.resolving || state.hintsLeft <= 0) return;
  const move = findScoringSwap(state.grid, dictionary);
  if (!move) {
    renderer.announce('No word on the board right now.');
    return;
  }
  state.hintsLeft -= 1;
  state.hintCells = new Set(move.words.flatMap((w) => w.cells.map((c) => `${c.r},${c.c}`)));
  sfx.click();
  draw();
  window.setTimeout(() => {
    state.hintCells = new Set();
    draw();
  }, 2200);
  renderer.announce(`Hint: a word hides in the glowing tiles — ${move.words.map((w) => w.word.toUpperCase()).join(', ')}.`);
}

function useShuffle() {
  if (state.screen !== 'play' || state.resolving || state.shufflesLeft <= 0) return;
  if (!shuffleBoard(state.grid, random, dictionary)) return;
  state.shufflesLeft -= 1;
  state.selected = null;
  sfx.swap();
  renderer.showBanner('Shuffled!', 'fresh letters, same tiles');
  draw();
}

function titleHtml() {
  return `
    <h1>WORD<span class="accent">WEAVE</span></h1>
    <p><b>Swap letters. Spell words. Beat the clock.</b></p>
    <ul class="rules">
      <li><b>Swap</b> two touching letters to spell a word of 3+ letters in a row or column.</li>
      <li>Words <b>clear</b>, letters fall, and new words that form pay <b>chain bonuses ×2, ×3…</b></li>
      <li>Long words add <b>time</b> (+3s for 5 letters, +5s for 6, +8s for 7) and <b>golden ★ letters score double</b>.</li>
      <li>Reach the target score to <b>level up</b> (+15s). Hints and shuffles are limited — spend them wisely.</li>
    </ul>
    <p class="sub">Click two tiles to swap &middot; Arrows move, Enter selects, Arrow swaps &middot; H hint &middot; S shuffle &middot; P pause</p>
    <p class="sub">Best score: <b>${state.best}</b> &middot; Dictionary: ${dictionary.size.toLocaleString('en-US')} common words</p>
    <button class="big" type="button">▶ &nbsp;START WEAVING</button>`;
}

function overHtml() {
  const words = state.wordsFound.length;
  return `
    <h2>Time's up!</h2>
    <p>You wove <b>${words} word${words === 1 ? '' : 's'}</b> to Level ${state.level}.</p>
    <div class="stats">
      <div class="stat"><span class="stat-label">SCORE</span><span class="stat-value">${state.score}</span></div>
      <div class="stat"><span class="stat-label">BEST</span><span class="stat-value">${state.best}</span></div>
      <div class="stat"><span class="stat-label">LEVEL</span><span class="stat-value">${state.level}</span></div>
      <div class="stat"><span class="stat-label">WORDS</span><span class="stat-value">${words}</span></div>
    </div>
    <p>${state.bestWord ? `Best word: <b>${state.bestWord.word.toUpperCase()}</b> (+${state.bestWord.points})` : ''}</p>
    <p class="sub">${state.score >= state.best && state.score > 0 ? '🏆 New best score!' : 'Can you beat your best?'}</p>
    <button class="big" type="button">↻ &nbsp;PLAY AGAIN</button>`;
}

function pauseHtml() {
  return `
    <h2>Paused</h2>
    <p>Score ${state.score} &middot; Level ${state.level} &middot; ${Math.ceil(Math.max(0, state.timeLeft))}s left</p>
    <button class="big" type="button">▶ &nbsp;RESUME</button>
    <p class="sub">P / Esc resumes &middot; R restarts</p>`;
}

function startGame() {
  runId += 1;
  state.grid = createBoard(random, dictionary);
  state.score = 0;
  state.level = 1;
  state.timeLeft = START_TIME;
  state.wordsFound = [];
  state.bestWord = null;
  state.hintsLeft = HINTS;
  state.shufflesLeft = SHUFFLES;
  state.selected = null;
  state.cursor = { r: 2, c: 2 };
  state.resolving = false;
  state.hintCells = new Set();
  state.highlight = new Set();
  state.screen = 'play';
  renderer.hideOverlay();
  renderer.announce('Playing. Swap two letters to spell a word.');
  draw();
}

function endGame() {
  state.screen = 'over';
  state.resolving = false;
  if (state.score > state.best) {
    state.best = state.score;
    saveBest(state.best);
  }
  sfx.over();
  renderer.showOverlay(overHtml());
  renderer.announce(`Time up. Score ${state.score}. Best ${state.best}.`);
  draw();
}

function handleTile(r, c) {
  if (state.screen !== 'play' || state.resolving) return;
  state.cursor = { r, c };
  if (!state.selected) {
    state.selected = { r, c };
    sfx.select();
  } else if (state.selected.r === r && state.selected.c === c) {
    state.selected = null;
    sfx.click();
  } else if (Math.abs(state.selected.r - r) + Math.abs(state.selected.c - c) === 1) {
    attemptSwap(state.selected, { r, c });
  } else {
    state.selected = { r, c };
    sfx.select();
  }
  draw();
}

function handleArrow(dr, dc) {
  if (state.screen !== 'play' || state.resolving) return;
  if (state.selected) {
    const target = { r: state.selected.r + dr, c: state.selected.c + dc };
    if (target.r < 0 || target.r >= ROWS || target.c < 0 || target.c >= COLS) return;
    attemptSwap(state.selected, target);
    return;
  }
  state.cursor = {
    r: Math.min(ROWS - 1, Math.max(0, state.cursor.r + dr)),
    c: Math.min(COLS - 1, Math.max(0, state.cursor.c + dc)),
  };
  draw();
}

function handleEvents(events) {
  for (const event of events) {
    if (event.action === 'tile') {
      handleTile(event.r, event.c);
      continue;
    }
    if (event.action === ACTION.CONFIRM) {
      if (state.screen === 'title' || state.screen === 'over') startGame();
      else if (state.screen === 'paused') {
        state.screen = 'play';
        renderer.hideOverlay();
        draw();
      } else if (state.screen === 'play') {
        handleTile(state.cursor.r, state.cursor.c);
      }
      continue;
    }
    if (event.action === ACTION.PAUSE) {
      if (state.screen === 'play') {
        state.screen = 'paused';
        renderer.showOverlay(pauseHtml());
        draw();
      } else if (state.screen === 'paused') {
        state.screen = 'play';
        renderer.hideOverlay();
        draw();
      }
      continue;
    }
    if (event.action === ACTION.HINT) useHint();
    else if (event.action === ACTION.SHUFFLE) useShuffle();
    else if (event.action === ACTION.MUTE) {
      setMuted(!isMuted());
      draw();
    } else if (event.action === ACTION.RESTART) {
      if (state.screen === 'over' || state.screen === 'paused') startGame();
    } else if (event.action === ACTION.ARROW) {
      handleArrow(event.dr, event.dc);
    }
  }
}

// A read-only hook for play-tests and screenshots: the game itself never reads it.
window.__world = {
  get state() { return state; },
  get dictionary() { return dictionary; },
  swap(a, b) { attemptSwap(a, b); },
  findScoringSwap() { return findScoringSwap(state.grid, dictionary); },
  startGame,
};

const input = createInput(renderer.boardEl, renderer.overlayCard);
document.getElementById('hintBtn').addEventListener('click', useHint);
document.getElementById('shuffleBtn').addEventListener('click', useShuffle);
document.getElementById('pauseBtn').addEventListener('click', () => {
  if (state.screen === 'play') {
    state.screen = 'paused';
    renderer.showOverlay(pauseHtml());
    draw();
  }
});
document.getElementById('soundBtn').addEventListener('click', () => {
  setMuted(!isMuted());
  draw();
});

if (shot) {
  const scene = await stageShot(shot, state, random, dictionary, renderer);
  state.screen = scene.screen;
  if (scene.screen === 'title') renderer.showOverlay(titleHtml());
  else if (scene.screen === 'over') renderer.showOverlay(overHtml());
  draw();
  window.__shotReady = true;
} else {
  renderer.showOverlay(titleHtml());
  renderer.announce('WORDWEAVE. Press Space or click Start to play.');
  draw();
  let last = performance.now();
  let lastTickSecond = -1;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    handleEvents(input.takeEvents());
    if (state.screen === 'play' && !state.resolving) {
      state.timeLeft -= dt;
      const whole = Math.ceil(Math.max(0, state.timeLeft));
      if (whole <= 10 && whole !== lastTickSecond && whole > 0) {
        lastTickSecond = whole;
        sfx.tick();
      }
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        endGame();
      }
      draw();
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.screen === 'play') {
      state.screen = 'paused';
      renderer.showOverlay(pauseHtml());
      draw();
    }
  });
  requestAnimationFrame(frame);
}
