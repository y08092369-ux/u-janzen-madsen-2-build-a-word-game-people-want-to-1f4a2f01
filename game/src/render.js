// The DOM renderer: the board is absolutely-positioned tile buttons, so a swap, a fall or
// a fresh deal is just a transform change and the CSS transition animates it. Tiles are
// keyed by id, so a tile keeps its element while it falls.
import { BOARD_PAD, COLS, GAP, LETTER_VALUES, ROWS, TILE } from './config.js';

function cellXY(r, c) {
  return { x: BOARD_PAD + c * (TILE + GAP), y: BOARD_PAD + r * (TILE + GAP) };
}

export function createRenderer() {
  const boardEl = document.getElementById('board');
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best');
  const levelEl = document.getElementById('level');
  const timeBar = document.getElementById('timebar');
  const timeText = document.getElementById('timeText');
  const levelBar = document.getElementById('levelbar');
  const levelText = document.getElementById('levelText');
  const wordListEl = document.getElementById('wordList');
  const wordCountEl = document.getElementById('wordCount');
  const bestWordEl = document.getElementById('bestWord');
  const hintBtn = document.getElementById('hintBtn');
  const hintCountEl = document.getElementById('hintCount');
  const shuffleBtn = document.getElementById('shuffleBtn');
  const shuffleCountEl = document.getElementById('shuffleCount');
  const pauseBtn = document.getElementById('pauseBtn');
  const soundBtn = document.getElementById('soundBtn');
  const bannerEl = document.getElementById('banner');
  const overlayEl = document.getElementById('overlay');
  const overlayCard = document.getElementById('overlayCard');
  const statusEl = document.getElementById('status');

  const tiles = new Map(); // tile id -> element
  let bannerTimer = 0;

  function tileElement(tile, r, c) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'tile';
    el.dataset.id = String(tile.id);
    const letter = document.createElement('span');
    letter.className = 'letter';
    letter.textContent = tile.letter;
    const value = document.createElement('span');
    value.className = 'value';
    value.textContent = tile.golden ? `★ ${LETTER_VALUES[tile.letter] * 2}` : String(LETTER_VALUES[tile.letter]);
    el.append(letter, value);
    place(el, r, c);
    if (tile.golden) el.classList.add('golden');
    if (tile.fresh) el.classList.add('fresh');
    return el;
  }

  function place(el, r, c) {
    const { x, y } = cellXY(r, c);
    el.style.setProperty('--tx', `${x}px`);
    el.style.setProperty('--ty', `${y}px`);
    el.style.transform = `translate(${x}px, ${y}px)`;
    el.dataset.r = String(r);
    el.dataset.c = String(c);
  }

  function syncBoard(grid, selected, cursor, highlight, hintCells) {
    const seen = new Set();
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const tile = grid[r][c];
        seen.add(tile.id);
        let el = tiles.get(tile.id);
        if (!el) {
          el = tileElement(tile, r, c);
          tiles.set(tile.id, el);
          boardEl.appendChild(el);
        }
        place(el, r, c);
        el.classList.toggle('selected', !!selected && selected.r === r && selected.c === c);
        el.classList.toggle('cursor', !!cursor && cursor.r === r && cursor.c === c && !selected);
        el.classList.toggle('golden', tile.golden);
        el.classList.toggle('word', highlight.has(`${r},${c}`));
        el.classList.toggle('hint', hintCells.has(`${r},${c}`));
        if (tile.fresh) {
          el.classList.add('fresh');
          tile.fresh = false;
        } else {
          el.classList.remove('fresh');
        }
      }
    }
    for (const [id, el] of tiles) {
      if (!seen.has(id)) {
        tiles.delete(id);
        el.classList.add('clearing');
        window.setTimeout(() => el.remove(), 200);
      }
    }
  }

  function updateHud(s) {
    scoreEl.textContent = String(s.score);
    bestEl.textContent = String(s.best);
    levelEl.textContent = String(s.level);
    const timeFrac = Math.max(0, s.timeLeft / s.timeMax);
    timeBar.style.width = `${timeFrac * 100}%`;
    timeBar.classList.toggle('low', s.timeLeft <= 10);
    timeText.textContent = `${Math.ceil(Math.max(0, s.timeLeft))}s`;
    levelBar.style.width = `${Math.min(1, s.levelProgress) * 100}%`;
    levelText.textContent = `${s.score} / ${s.levelTarget} to Level ${s.level + 1}`;
    hintCountEl.textContent = `(${s.hintsLeft})`;
    shuffleCountEl.textContent = `(${s.shufflesLeft})`;
    hintBtn.disabled = s.hintsLeft <= 0 || s.screen !== 'play';
    shuffleBtn.disabled = s.shufflesLeft <= 0 || s.screen !== 'play';
    pauseBtn.disabled = s.screen !== 'play' && s.screen !== 'paused';
    soundBtn.textContent = s.muted ? '🔇 Sound M' : '🔊 Sound M';
  }

  function updateWordList(wordsFound, bestWord) {
    wordCountEl.textContent = String(wordsFound.length);
    wordListEl.innerHTML = '';
    if (wordsFound.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'No words yet — swap two letters to spell one.';
      wordListEl.appendChild(li);
    } else {
      for (const entry of wordsFound.slice(-8).reverse()) {
        const li = document.createElement('li');
        const w = document.createElement('span');
        w.className = 'w';
        w.textContent = entry.word.toUpperCase();
        const p = document.createElement('span');
        p.className = 'p';
        p.textContent = `+${entry.points}`;
        li.append(w, p);
        wordListEl.appendChild(li);
      }
    }
    bestWordEl.textContent = bestWord
      ? `Best word: ${bestWord.word.toUpperCase()} (+${bestWord.points})`
      : 'Best word: —';
  }

  function showBanner(text, sub = '') {
    bannerEl.innerHTML = '';
    bannerEl.append(document.createTextNode(text));
    if (sub) {
      const small = document.createElement('small');
      small.textContent = sub;
      bannerEl.appendChild(small);
    }
    bannerEl.classList.add('show');
    window.clearTimeout(bannerTimer);
    bannerTimer = window.setTimeout(() => bannerEl.classList.remove('show'), 1600);
  }

  function addFloater(r, c, text, kind = '') {
    const { x, y } = cellXY(r, c);
    const el = document.createElement('div');
    el.className = `floater ${kind}`;
    el.textContent = text;
    el.style.left = `${x + TILE / 2 - 20}px`;
    el.style.top = `${y}px`;
    boardEl.appendChild(el);
    window.setTimeout(() => el.remove(), 1050);
  }

  function showOverlay(html) {
    overlayCard.innerHTML = html;
    overlayEl.classList.remove('hidden');
  }

  function hideOverlay() {
    overlayEl.classList.add('hidden');
  }

  function announce(message) {
    statusEl.textContent = message;
  }

  return {
    syncBoard,
    updateHud,
    updateWordList,
    showBanner,
    addFloater,
    showOverlay,
    hideOverlay,
    announce,
    boardEl,
    overlayCard,
    overlayEl,
  };
}
