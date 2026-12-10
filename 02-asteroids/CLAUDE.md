# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Asteroids clone in plain HTML5 Canvas. No dependencies, bundler, linter, or tests. README and code comments are in Spanish.

## Run

Open `index.html` in a browser, or serve locally: `npx serve .` (http://localhost:3000).

## Architecture

All logic lives in `game.js` (loaded by `index.html`, canvas fixed at 800x600 via `W`/`H`). Sections, top to bottom:

- Input: `keys` (held) and `justPressed` (one-frame edge) maps, read via `pressed(code)`.
- Entity classes: `Bullet`, `Asteroid`, `Ship`, `Particle`. Each has its own update/draw.
- Game state: module-level `let` globals (`ship`, `bullets`, `asteroids`, `particles`, `score`, `lives`, `level`, `state`). `state` is `'playing' | 'dead' | 'gameover'`.
- `update(dt)` / `draw()` driven by `requestAnimationFrame` in `loop(ts)`.

Conventions:
- Space is toroidal: positions wrap with `wrap(v, max)`.
- Asteroid sizes are numeric 1/2/3 and index the parallel arrays `RADII`, `SPEEDS`, `POINTS`. Adding a size or tuning means editing all three. Note `POINTS` is smaller-is-worth-more.
- Destroyed asteroids split into the next smaller size.
- README mentions power-ups and shooting star, but these were removed (commit 13e713f). Do not assume they exist.

