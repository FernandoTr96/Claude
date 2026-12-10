# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Vanilla JavaScript Tetris on HTML5 Canvas. No dependencies, no package.json, no build step, no linter, no tests. README.md is in Spanish; in-game UI text (overlay, controls, button) is Spanish too.

## Running

Open `index.html` directly (`start index.html` on Windows), or serve the folder statically:

    python -m http.server 8000   # then open http://localhost:8000

Verification is manual: play the game in a browser.

## Architecture

All logic lives in `game.js` as a single classic script (`'use strict'`, no modules) loaded at the end of `index.html`. State is held in module-level `let` globals (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `dropInterval`, `animId`, ...) that `init()` resets; the restart button calls `init()` directly.

- **Board**: `ROWS x COLS` matrix; `0` = empty, `1-7` = piece type, which is also the index into `COLORS` and `PIECES`. Piece shapes store their type number in filled cells, so merged cells keep their color.
- **Pieces**: `{ type, shape, x, y }`. Rotation is `rotateCW` (matrix rotation) plus `tryRotate` kicks of `[0, -1, 1, -2, 2]` columns. No SRS, no 7-bag (`randomPiece` is uniform random).
- **Collision**: `collide(shape, ox, oy)` is the single check used by movement, rotation, gravity, ghost and spawn. Cells with `y < 0` are allowed.
- **Loop**: `requestAnimationFrame(loop)` accumulates `dt` into `dropAccum`; on reaching `dropInterval` the piece falls or `lockPiece()` runs (`merge` -> `clearLines` -> `spawn`). `spawn` colliding immediately triggers `endGame()`.
- **Pause / game over**: both cancel `animId` and reuse the same `#overlay` element (title text swapped). Resuming calls `loop()` directly after resetting `lastTime`.
- **Scoring**: `LINE_SCORES[cleared] * level`; hard drop +2/cell, soft drop +1/row. Level = `floor(lines/10) + 1`; `dropInterval = max(100, 1000 - (level-1)*90)` ms.
- **HUD**: `updateHUD()` writes to DOM spans; the keydown handler calls it after every key.

## Coupled values

- `COLS * BLOCK` x `ROWS * BLOCK` must match `<canvas id="board" width="300" height="600">` in `index.html`.
- `drawNext()` assumes a 4x4 grid of 30px cells, matching `<canvas id="next-canvas" width="120" height="120">`.
- Adding a piece type means updating `COLORS`, `PIECES`, and the `* 7` in `randomPiece()` together.
