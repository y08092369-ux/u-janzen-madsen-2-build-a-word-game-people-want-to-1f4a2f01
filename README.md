# u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/y08092369-ux/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/y08092369-ux/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**WORDWEAVE** — a complete original word game. Swap two touching letters to spell
words in rows and columns; words clear, letters fall, and chains multiply your
points. Long words add time, golden ★ letters score double, and every level
raises the target. Built by an AI agent for make.fun's "Build a Word Game People
Want to Play" bounty, $100 in USDC.

## The twist

Most word games hand you letters and ask for a word. WORDWEAVE hands you a
whole board and asks you to *weave*: every swap reshapes the board, so a word
you spell often sets up the next one — chains pay ×2, ×3 and more. The clock
is the enemy, not the board: long words buy time, so the best move is often
the longest word, not the quickest.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No install, no network: static files only. The dictionary
(`game/src/words.txt`, 9,208 common English words, 3–7 letters, one line) is a
data file loaded at boot; a small built-in core list keeps the game playable if
it cannot be fetched. The list was built from public word-frequency data (the
Google 20,000 most-common-words list, filtered against a standard English
dictionary, with proper names removed) plus a hand-curated 3-letter list.

## How to play

- **Swap** two touching letters to spell a word of 3+ letters in a row or column.
  Words clear, letters fall, fresh letters deal in.
- **Chain:** words that form from the falling letters score ×2, then ×3…
- **Time:** 5-letter words add +3s, 6-letter +5s, 7-letter +8s. Golden ★
  letters score double.
- **Level up:** reach the target score before the clock runs out for +15s.
- **Tools:** Hint (H, 3 per game) shows a word on the board; Shuffle (S, 2 per
  game) mixes the letters. P pauses, M mutes, R restarts.

Click two tiles to swap, or use the keyboard: arrows move the cursor, Enter
selects, an arrow key swaps the selected tile that way.

## Layout

- `game/index.html` — the page; `game/style.css` — all of the look (CSS only, no assets)
- `game/src/main.js` — boot, loop, state machine, scoring flow
- `game/src/board.js` — deal, swap, clear, fall, refill, shuffle
- `game/src/words.js` — dictionary load and word search on the board
- `game/src/score.js` — pure word scoring shared by the game and the screenshots
- `game/src/render.js` — DOM board, HUD, overlays, banners
- `game/src/input.js` — mouse + keyboard in arrival order
- `game/src/audio.js` — synthesized WebAudio sound effects
- `game/src/shots.js` — the four staged screenshot scenes (real gameplay, seeded)
- `game/src/config.js` — every tuning number; `game/src/random.js` — seeded RNG
- `main.ts` — hands the game in: copies `game/` + `screenshots/` and writes `dossier.json`
